/**
 * 利用条件の表記が無い自治体(サイトポリシーに転載の禁止の記載が無い。2026-12-20 Kaz 判断)の品目データは、
 * 品目名と区分だけを使う。市の注意書きの文は写さず、出し方に関わる事実だけを自分の言葉で書く。
 * ここは、そのための共通の道具(docs/data-model.md「利用条件の表記が無い自治体」)。
 *
 * - 市の注意書きに正規表現(OwnWordsRule.test)を当て、当たった規則の「自分の言葉の文」(note)だけを並べる
 * - 市の注意書きそのものは、変換の結果(標準形式の CSV)に一文字も入れない
 * - 写していないことは findCopiedPhrases で確かめる(テストと検証の道具で使う)
 */
import { existsSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parseCsv } from "./csv"
import { fetchWithCache } from "./fetch-cache"
import { CACHE_DIR } from "./paths"
import type { MunicipalityAdapter } from "./types"

export interface OwnWordsRule {
  /** 市の注意書きに当てる正規表現 */
  test: RegExp
  /** 自分の言葉で書いた文。関数なら一致の結果(大きさの数字など)から作る */
  note: string | ((m: RegExpMatchArray) => string)
}

/** 品目名・区分・市の注意書き(注意書きは規則を当てるのに使うだけで、出力には入れない) */
export interface NamesOnlyRow {
  name: string
  label: string
  cityNote: string
}

/** 市の注意書きに当たった規則の文を、規則の順に重複なく並べる(当たらなければ空文字) */
export function ownWordsNote(
  rules: readonly OwnWordsRule[],
  cityNote: string
): string {
  const text = cityNote.normalize("NFKC").replace(/\s+/g, " ").trim()
  if (!text) return ""
  const out: string[] = []
  for (const rule of rules) {
    const m = text.match(rule.test)
    if (!m) continue
    const s = typeof rule.note === "function" ? rule.note(m) : rule.note
    if (s && !out.includes(s)) out.push(s)
  }
  return out.join("")
}

const HEADER = ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"]
const quote = (s: string) => `"${s.replace(/"/g, '""')}"`

/**
 * 品目名と区分(と、規則で書いた自分の言葉の文)だけの、国の標準形式の CSV にする(列名の接頭辞なし)。
 * 共通アダプタ(core/standard-csv.ts)で読む。
 */
export function toNamesOnlyCsv(
  lgCode: string,
  rows: readonly NamesOnlyRow[],
  rules: readonly OwnWordsRule[]
): string {
  return toRowsCsv(lgCode, rows, (r) => ownWordsNote(rules, r.cityNote))
}

/**
 * 品目名・区分・注意点(noteOf で決める)の、国の標準形式の CSV にする(列名の接頭辞なし)。
 * 利用条件の表記が無い自治体は toNamesOnlyCsv(自分の言葉の文だけ)を使う。
 * CC BY などで注意書きをそのまま使ってよい自治体の PDF は、noteOf に r => r.cityNote を渡す。
 */
export function toRowsCsv(
  lgCode: string,
  rows: readonly NamesOnlyRow[],
  noteOf: (r: NamesOnlyRow) => string
): string {
  const lines = [HEADER.map(quote).join(",")]
  for (const r of rows) {
    lines.push([lgCode, "", r.name, r.label, noteOf(r)].map(quote).join(","))
  }
  return lines.join("\n") + "\n"
}

/** toNamesOnlyCsv で作った CSV から、注意点の列だけを取り出す(写していないことの検査用) */
export function notesOfCsv(csv: string): string[] {
  return parseCsv(csv)
    .slice(1)
    .map((r) => r[4] ?? "")
}

/**
 * 市の注意書きの言い回しが、こちらの文に入っていないかを調べる。
 * 市の注意書きを句読点・空白・かっこで区切り、minLength 文字以上の切れ目のどれかが
 * こちらの文のどれかにそのまま入っていれば、その切れ目を返す(空なら写していない)。
 * 電話番号や URL、品目名だけの切れ目は事実なので除く。
 */
export function findCopiedPhrases(
  cityNotes: readonly string[],
  ourNotes: readonly string[],
  minLength = 15,
  /** 区分名・施設名など、同じ言い方をするしかない語(写したとは数えない) */
  allow: readonly string[] = []
): string[] {
  const allowed = allow.map((a) => a.normalize("NFKC").replace(/\s+/g, ""))
  const ours = ourNotes.map((n) => n.normalize("NFKC").replace(/\s+/g, ""))
  const found = new Set<string>()
  for (const note of cityNotes) {
    const pieces = note
      .normalize("NFKC")
      .replace(/https?:\/\/\S+/g, " ")
      .split(/[。、,.!?\s「」『』()（）\[\]【】※・:：;／/]+/)
    for (const p of pieces) {
      if (p.length < minLength) continue
      if (/^[\d\-+()]+$/.test(p)) continue
      // 区分名などの決まった語を除いた残りが短ければ、写したとは数えない(「ブラシは燃やせるごみ」のような事実だけの文)
      const rest = allowed.reduce((acc, a) => acc.split(a).join(""), p)
      if (rest.length < minLength) continue
      if (ours.some((o) => o.includes(p))) found.add(p)
    }
  }
  return [...found]
}

/**
 * 原本(HTML・Excel)をそのまま置くキャッシュ。リポジトリには入れない(.gitignore)。
 * 利用条件の表記が無い自治体のページを丸ごと再配布しないため。リポジトリに入れるのは、
 * 品目名・区分・自分の言葉の文だけにした CSV(data/cache/<slug>.csv)だけ。
 */
export const RAW_CACHE_DIR = join(CACHE_DIR, "raw")

/**
 * 利用条件の表記が無い自治体の fetchSource。
 * - 手元に原本のキャッシュ(data/cache/raw/<slug>/)があるか、refresh のときは、原本から品目名・区分を読み、
 *   規則で自分の言葉の文を付けた CSV を作り直して data/cache/<slug>.csv に書く
 * - 原本が無いとき(CI・ほかの手元)は、コミット済みの data/cache/<slug>.csv をそのまま使う
 * loadRows は原本を取って(キャッシュ優先。取得は fetch-cache の約束どおり1回だけ)行にする。
 */
export function namesOnlyFetchSource(opts: {
  slug: string
  lgCode: string
  rules: readonly OwnWordsRule[]
  loadRows: (o: { refresh: boolean; rawDir: string }) => Promise<NamesOnlyRow[]>
}): MunicipalityAdapter["fetchSource"] {
  return rowsFetchSource({
    slug: opts.slug,
    lgCode: opts.lgCode,
    loadRows: opts.loadRows,
    note: (r) => ownWordsNote(opts.rules, r.cityNote),
  })
}

/**
 * 原本(HTML・Excel・PDF)から行を作り、標準形式の CSV(data/cache/<slug>.csv)にして使う fetchSource。
 * 原本のキャッシュ(data/cache/raw/<slug>/)が無いとき(CI・ほかの手元)は、コミット済みの CSV をそのまま使う。
 * 注意点は note で決める(表記が無い自治体は namesOnlyFetchSource の自分の言葉の規則、CC BY などは市の注意書き)。
 */
export function rowsFetchSource(opts: {
  slug: string
  lgCode: string
  loadRows: (o: { refresh: boolean; rawDir: string }) => Promise<NamesOnlyRow[]>
  note: (r: NamesOnlyRow) => string
  /** 原本から読めた行がこれより少なければ、CSV を書き出す前に止める(ページや列の欠けを通さない) */
  minRows?: number
}): MunicipalityAdapter["fetchSource"] {
  return async ({ refresh }) => {
    const csvPath = join(CACHE_DIR, `${opts.slug}.csv`)
    const rawDir = join(RAW_CACHE_DIR, opts.slug)
    if (!refresh && !existsSync(rawDir) && existsSync(csvPath)) {
      return {
        source: await readFile(csvPath, "utf-8"),
        fromCache: true,
        location: csvPath,
      }
    }
    const rows = await opts.loadRows({ refresh, rawDir })
    if (opts.minRows !== undefined && rows.length < opts.minRows) {
      throw new Error(
        `${opts.slug}: 原本から読めた品目が ${rows.length} 件で、${opts.minRows} 件より少ない(ページや列の欠けのおそれ。CSV は書き出していません)`
      )
    }
    const csv = toRowsCsv(opts.lgCode, rows, opts.note)
    await writeFile(csvPath, csv, "utf-8")
    return { source: csv, fromCache: !refresh, location: csvPath }
  }
}

/** 複数のページ(五十音の行ごとのページなど)を、キャッシュ優先で順に取る(1ページにつき1回だけ取得) */
export async function loadPages(
  pages: readonly { url: string; file: string }[],
  rawDir: string,
  refresh: boolean
): Promise<string[]> {
  const out: string[] = []
  for (const p of pages) {
    const { html } = await fetchWithCache(p.url, join(rawDir, p.file), refresh)
    out.push(html)
  }
  return out
}
