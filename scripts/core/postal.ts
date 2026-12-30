/**
 * 郵便番号 → 自治体の対応表(screens.md §9「郵便番号で選ぶ」)。
 * 元データ: 日本郵便「郵便番号データ(住所の郵便番号、1レコード1行、UTF-8形式)」utf_ken_all.csv。
 * 「郵便番号データに限っては日本郵便株式会社は著作権を主張しません。自由に配布していただいて結構です。」
 * (日本郵便 utf-readme.html)。
 *
 * 1行目の全国地方公共団体コード(5桁)を、レジストリの団体コード(6桁)の頭5桁につなぐ。
 * 政令指定都市の区(例: 大阪市北区 27127)はレジストリに無いので、市区町村名の頭が
 * 同じ県の市の名前と一致し、番号もその市(27100)の続きにあるもの(大阪市)にまとめる。東京23区はそれぞれが1つの自治体。
 */
import type { PostalShard } from "../../src/lib/postal"

export interface RegistryLike {
  slug: string
  lg_code: string
  pref: string
  name_ja: string
  name_en: string
  status: "supported" | "unsupported"
}

export interface KenAllRow {
  code5: string
  zip: string
  pref: string
  city: string
}

/** 北方領土の6村(郵便番号データにはあるが、レジストリ=総務省の団体コード一覧の対象外) */
export const NORTHERN_TERRITORIES_CODES = new Set([
  "01695",
  "01696",
  "01697",
  "01698",
  "01699",
  "01700",
])

/** utf_ken_all.csv の1行(引用符つき CSV。町域名にカンマが入る行がある)→ 必要な列だけ */
export function parseKenAllLine(line: string): KenAllRow | null {
  if (!line.trim()) return null
  const cols: string[] = []
  let cur = ""
  let quoted = false
  for (const ch of line) {
    if (ch === '"') quoted = !quoted
    else if (ch === "," && !quoted) {
      cols.push(cur)
      cur = ""
    } else cur += ch
  }
  cols.push(cur)
  if (cols.length < 9)
    throw new Error(`郵便番号データの列が足りません: ${line}`)
  const [code5, , zip, , , , pref, city] = cols
  if (!/^\d{5}$/.test(code5) || !/^\d{7}$/.test(zip)) {
    throw new Error(`郵便番号データの形式が違います: ${line}`)
  }
  return { code5, zip, pref, city }
}

/** 郵便番号データとレジストリで字体が違う自治体名(郵便番号データの表記 → レジストリの表記) */
const NAME_VARIANTS: Record<string, string> = { 檮原町: "梼原町" }

/**
 * 郵便番号データの市区町村名が、レジストリの自治体名と同じか。
 * 郵便番号データは町村に郡や島の名前が付く(「下北郡東通村」「三宅島三宅村」)ので、それだけは許す
 */
function sameCityName(city: string, nameJa: string): boolean {
  let name = city
  for (const [from, to] of Object.entries(NAME_VARIANTS))
    name = name.replace(from, to)
  if (!name.endsWith(nameJa)) return false
  const head = name.slice(0, name.length - nameJa.length)
  return head === "" || /[郡島]$/.test(head)
}

/**
 * 団体コード(5桁)と市区町村名 → レジストリの自治体。
 * 見つからなければ null(呼び出し側で止める)。
 */
export function makeResolver(registry: RegistryLike[]) {
  const byCode5 = new Map(registry.map((e) => [e.lg_code.slice(0, 5), e]))
  const cities = registry.filter((e) => e.name_ja.endsWith("市"))
  const code5s = [...byCode5.keys()].sort()
  /** 行政区の番号は親の市の番号のすぐ後に続く(大阪市 27100 → 27102〜、堺市 27140 → 27141〜)。同じ県で直前にある番号を返す */
  const precedingCode5 = (code5: string) =>
    code5s
      .filter((c) => c.slice(0, 2) === code5.slice(0, 2) && c < code5)
      .at(-1)
  return (row: KenAllRow): RegistryLike | null => {
    const direct = byCode5.get(row.code5)
    // 団体コードが合っても都道府県か名前が違えば、つながない(合併で番号が使い回されたときに、別の町へ静かにつながないため)
    if (direct)
      return direct.pref === row.pref && sameCityName(row.city, direct.name_ja)
        ? direct
        : null
    // 政令指定都市の区: 「大阪市北区」→ 同じ県の「大阪市」(名前の長いほうを優先)
    const parents = cities
      .filter((c) => c.pref === row.pref && row.city.startsWith(c.name_ja))
      .filter((c) => row.city.slice(c.name_ja.length).endsWith("区"))
      .sort((a, b) => b.name_ja.length - a.name_ja.length)
    const parent = parents[0]
    // 番号と名前が別の市を指していたら(大阪市北区の番号に「堺市北区」など)、つながない
    return parent && parent.lg_code.slice(0, 5) === precedingCode5(row.code5)
      ? parent
      : null
  }
}

/** 対応表の原本(data/postal-codes.json)。自治体ごとに、郵便番号を空白区切りで持つ */
export interface PostalSourceFile {
  source: {
    name: string
    url: string
    terms: string
    last_modified: string
    fetched_at: string
  }
  by_slug: Record<string, string>
}

/** 行の並び → 自治体ごとの郵便番号(重複を除いて昇順)。解決できない団体コードがあれば止める */
export function buildBySlug(
  rows: KenAllRow[],
  registry: RegistryLike[]
): Record<string, string> {
  const resolve = makeResolver(registry)
  const sets = new Map<string, Set<string>>()
  const unresolved = new Set<string>()
  for (const row of rows) {
    if (NORTHERN_TERRITORIES_CODES.has(row.code5)) continue
    const entry = resolve(row)
    if (!entry) {
      unresolved.add(`${row.code5} ${row.pref}${row.city}`)
      continue
    }
    if (!sets.has(entry.slug)) sets.set(entry.slug, new Set())
    sets.get(entry.slug)!.add(row.zip)
  }
  if (unresolved.size > 0) {
    throw new Error(
      `レジストリにつなげない団体コードがあります(合併・改称ならレジストリの更新が先):\n${[...unresolved].join("\n")}`
    )
  }
  const out: Record<string, string> = {}
  for (const e of registry) {
    const set = sets.get(e.slug)
    if (set) out[e.slug] = [...set].sort().join(" ")
  }
  return out
}

/**
 * 原本 → 上3桁ごとの配信ファイル(000〜999 の1,000本)。
 * 自治体の無い上3桁も空のファイルを作る。画面で「存在しない番号」と「ファイルの配信の失敗(404)」を区別するため
 */
export function buildPostalShards(
  bySlug: Record<string, string>,
  registry: RegistryLike[]
): Map<string, PostalShard> {
  const entries = new Map(registry.map((e) => [e.slug, e]))
  const shards = new Map<string, PostalShard>(
    Array.from({ length: 1000 }, (_, i) => [
      String(i).padStart(3, "0"),
      { m: [], z: {} },
    ])
  )
  for (const [slug, codes] of Object.entries(bySlug)) {
    const e = entries.get(slug)
    if (!e)
      throw new Error(
        `郵便番号の対応表に、レジストリに無い自治体があります: ${slug}`
      )
    for (const code of codes.split(" ")) {
      const prefix = code.slice(0, 3)
      const shard = shards.get(prefix)
      if (!shard)
        throw new Error(`郵便番号の対応表の形式が違います: ${slug} ${code}`)
      let index = shard.m.findIndex((m) => m[0] === slug)
      if (index < 0) {
        index = shard.m.length
        shard.m.push([
          slug,
          e.pref,
          e.name_ja,
          e.name_en,
          e.status === "supported" ? 1 : 0,
        ])
      }
      const suffix = code.slice(3)
      const list = (shard.z[suffix] ??= [])
      if (!list.includes(index)) list.push(index)
    }
  }
  return shards
}

/** レジストリの自治体のうち、郵便番号が1つも無いもの(検査用) */
export function slugsWithoutPostal(
  bySlug: Record<string, string>,
  registry: RegistryLike[]
): string[] {
  return registry.filter((e) => !bySlug[e.slug]).map((e) => e.slug)
}
