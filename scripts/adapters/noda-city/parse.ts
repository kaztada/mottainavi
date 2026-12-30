import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 野田市「ごみ分別一覧(令和8年4月1日時点)」(PDF、冊子の42〜51頁)のテキストの切り出し。
 *
 * 入力は PDFKit の page.string をページごとに「=== page N」の行で区切ったもの。
 * 表の列は 索引・品名・素材など・分別区分・注意事項。1ページ目の見出し
 * 「【分かりにくい・間違いやすい品目】」は表全体の見出しで、別の一覧は無い(10ページで1つの表)。
 *
 * PDFKit はおおむね表の行の順に文字列を出すので、ふつうの行は
 *   品名 [素材] 区分 [注意事項の書き出し]
 * の形で、区分の語(NODA_LABELS)の位置で切って読む。注意事項の続きは区分の無い次の行に来る。
 * 品名のセルが素材の違う複数の行にまたがる品目(GROUPS)は、品名だけの行が
 * セルの縦の中ほど(素材の行の間)に出るので、素材の並びを表で持って照らし合わせる。
 * 高さの違うセルが1行にまとめられて崩れた所(約30か所)は、崩れた行の並びと、ふつうの形に直した行の組(Rewrite)を
 * 渡して書き直してから読む(文字が1字でも変われば一致せず、崩れた行が残って例外になるので、版が変わったら気づける)。
 * 組は市の注意事項の文を含むので、リポジトリに入れず、原本のキャッシュ(data/cache/raw/noda-city/<PDF名>.rewrites.json)
 * に置く(表記の無い自治体の文を写さないため。data-model §42)。正しい行は PDF の文字の位置から組み立てた表と、
 * ページの画像で確かめた(2026-12-30)。
 *
 * 品名は「品名（素材）」の形にして、同じ品名の別の行と区別する。
 * cityNote は安全の規則を当てるのにだけ使う(公開しない)ので、文言は改行を詰めたもの。
 *
 * 読めない行(品名の無い区分だけの行、品名と素材の切れ目が分からない行、品目の前の
 * 区分の無い行、素材の並びが表と合わない行)は黙って捨てずに例外を投げる。
 */

/** 分別区分の表記(PDF のとおり。「メーカーによる自主回収」は2行に折り返したものを詰めた) */
export const NODA_LABELS = [
  "可燃",
  "不燃",
  "資源",
  "有害",
  "粗大（可燃）",
  "粗大（不燃）",
  "粗大（可燃・不燃）",
  "収集しません",
  "医療ごみ",
  "メーカーによる自主回収",
] as const

export type NodaLabel = (typeof NODA_LABELS)[number]

/** 行の中で区分の書き出しになる語(「メーカーによる」は次の行の「自主回収」と合わせて1つ) */
const LABEL_TOKENS = new Set<string>([
  ...NODA_LABELS.filter((l) => l !== "メーカーによる自主回収"),
  "メーカーによる",
])

/**
 * 品名のセルが複数の行(素材ごと)にまたがる品目と、その素材の並び(表の上から)。
 * 同じ品名が2つのセルに分かれている所(びん)は2つ書く。
 */
const GROUPS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["色紙", ["金銀加工されていないもの", "金銀加工されているもの"]],
  ["園芸用の支柱", ["金属製", "プラスチック製", "木製"]],
  ["温度計", ["電子式", "水銀式"]],
  ["カミソリ", ["プラスチック製", "金属製"]],
  ["空気入れ", ["金属製", "プラスチック製"]],
  ["空気清浄機", ["フロン使用", "フロン未使用"]],
  ["血圧計", ["電子式", "水銀式"]],
  ["コップ", ["金属製", "ガラス製・陶磁器製・プラスチック製"]],
  [
    "ゴルフ用品",
    [
      "ゴルフバッグ",
      "ゴルフクラブ（シャフトが金属製のみ）",
      "ゴルフクラブ",
      "ゴルフボール",
    ],
  ],
  ["皿・食器", ["木製", "プラスチック製・ガラス製・陶器製", "金属製"]],
  ["芝刈機", ["金属製", "電気式"]],
  ["炊飯器", ["本体", "内釜（金属製）"]],
  ["スコップ", ["金属製", "プラスチック製（おもちゃなど）", "雪かき用"]],
  ["ストーブ", ["石油・灯油を使用するもの", "電気製"]],
  ["体重計", ["金属製", "プラスチック製"]],
  ["棚", ["金属製", "プラスチック製", "木製"]],
  ["タバコ", ["紙箱", "銀紙・吸い殻", "外フィルム"]],
  ["つえ・つっぱり棒", ["木製", "プラスチック製", "金属製"]],
  ["トタン板", ["金属製", "ビニール製"]],
  ["バイク", ["原付", "原付以外のバイク"]],
  ["はしご・脚立", ["金属製", "木製"]],
  ["バット", ["金属製", "木製"]],
  ["ハンガー", ["針金・金属製", "プラスチック製", "木製"]],
  [
    "びん（ガラスびん）",
    [
      "一升びん・ビールびん・無色や茶色、その他の色のびん",
      "梅や果実を漬けてるびん",
      "油の入っていたびん",
      "しょう油や酒、料理酒、かぜ薬、海苔、飲み薬、栄養ドリンクなどのびん",
      "化粧品のびん",
    ],
  ],
  [
    "びん（ガラスびん）",
    [
      "農薬や消毒液の入っていたびん",
      "マニキュアのびん",
      "花びん・耐熱ガラス製品・哺乳びん",
      "汚れのひどいびん",
    ],
  ],
  [
    "ファンヒーター（電気・セラミック）",
    ["本体が金属製", "本体がプラスチック製"],
  ],
  ["ブラインド", ["金属製", "プラスチック製", "木製"]],
  ["ベビーゲート", ["金属製", "木製", "プラスチック製"]],
  ["ほうき", ["木製", "プラスチック製"]],
  ["モップ", ["木製", "プラスチック製"]],
  ["物干し竿", ["金属製", "金属製以外"]],
  ["洋服掛け", ["金属製", "プラスチック製", "木製"]],
  ["ライター", ["使い捨て", "金属製"]],
  ["ラケット", ["木製", "プラスチック製"]],
  ["ランドセル", ["本革製", "合成被革"]],
]

/** 品名の1行目(次の行に続く) */
const NAME_HEADS = new Set<string>([
  "ガスコンロ・カセットコンロ・",
  "紙箱（ビニールや金、銀加工、ワッ",
  "シーツ（中に綿が入っていないもの・キ",
  "シーツ（キルティング加工がされ",
  "電子オルガン・電子ピアノなどの",
  "ペット用トイレシートや使用済み",
])

/**
 * 崩れた行の並び(from)を、ふつうの行の形(to)に書き直す。
 * from は見出し・ページ番号・索引のかなだけの行を除いたあとの、連続した行そのまま。
 * ちょうど1回現れなければ例外にする(見つからないまま進むと、崩れた行が隣の品目に混ざって
 * 読めてしまうことがある)。
 */
export interface Rewrite {
  from: readonly string[]
  to: readonly string[]
}

type Item = { name: string; mat: string; label: string; note: string }

function isSkipped(line: string): boolean {
  return (
    line === "" ||
    /^=== page \d+$/.test(line) ||
    line === "ごみ分別一覧" ||
    line.startsWith("【分かりにくい・間違いやすい品目】") ||
    line === "索引 品名 素材など 分別区分 注意事項" ||
    /^(\d+ )?●粗大ごみの/.test(line) ||
    /^\d+$/.test(line) ||
    line === "ご み 分 別" ||
    line === "一 覧" ||
    /^[ぁ-ん]$/.test(line)
  )
}

/** 索引のかな(行の頭か終わりに混ざる1文字)を外す */
function stripIndexKana(line: string): string {
  return line.replace(/^[ぁ-ん] (?=\S)/, "").replace(/ [ぁ-ん]$/, "")
}

function applyRewrites(lines: string[], rewrites: readonly Rewrite[]): string[] {
  const out = [...lines]
  for (const rw of rewrites) {
    const at: number[] = []
    for (let i = 0; i + rw.from.length <= out.length; i++) {
      if (rw.from.every((l, k) => out[i + k] === l)) at.push(i)
    }
    // ちょうど1か所でなければ止める(0か所のまま進むと、崩れた行が別の品目に混ざって読めてしまう)
    if (at.length !== 1) {
      throw new Error(
        `野田市の一覧: 書き直す行の並びが${at.length}か所(1か所のはず。PDF の版が変わった?): 「${rw.from[0]}」`
      )
    }
    out.splice(at[0], rw.from.length, ...rw.to)
  }
  return out
}

export function parseNodaText(text: string, rewrites: readonly Rewrite[] = []): NamesOnlyRow[] {
  const lines = applyRewrites(
    text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => !isSkipped(l)),
    rewrites
  )

  const items: Item[] = []
  /** 注意事項の続きを付ける先 */
  let current: Item | null = null
  /** 品名がまだ出ていない素材の行 */
  let pending: Item[] = []
  /** 品名が出たあと、残りの素材を待っている品目 */
  let open: { name: string; rest: string[] } | null = null
  const usedGroups = new Set<number>()
  let nameHead = ""

  const fail = (msg: string, line: string): never => {
    throw new Error(`野田市の一覧: ${msg}: 「${line}」`)
  }

  const findGroup = (name: string, mats: string[]): number => {
    for (let g = 0; g < GROUPS.length; g++) {
      if (usedGroups.has(g) || GROUPS[g][0] !== name) continue
      const want = GROUPS[g][1]
      if (mats.every((m, k) => want[k] === m)) return g
    }
    return -1
  }
  const isGroupMat = (tok: string) => GROUPS.some(([, ms]) => ms.includes(tok))

  const closeCheck = (line: string) => {
    if (pending.length > 0) fail("品名の無い素材の行が残っている", line)
    if (open && open.rest.length > 0)
      fail(`「${open.name}」の素材が足りない`, line)
    open = null
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const line = stripIndexKana(raw)
    const toks = line.split(" ")
    const li = toks.findIndex((t) => LABEL_TOKENS.has(t))

    if (li === -1) {
      if (NAME_HEADS.has(line)) {
        nameHead += line
        continue
      }
      const gi = findGroup(
        line,
        pending.map((p) => p.mat)
      )
      if (gi >= 0 && !(open && open.rest.length > 0)) {
        usedGroups.add(gi)
        for (const p of pending) p.name = line
        open = { name: line, rest: GROUPS[gi][1].slice(pending.length) }
        pending = []
        continue
      }
      if (GROUPS.some(([g]) => g === line))
        fail("品名の行の前後の素材が表と合わない", raw)
      if (!current) fail("区分の無い行の前に品目が無い", raw)
      current!.note += line
      continue
    }

    const pre = toks.slice(0, li)
    let label = toks[li]
    const note = toks.slice(li + 1).join("")
    if (label === "メーカーによる") {
      if (lines[i + 1] !== "自主回収")
        fail("「メーカーによる」の次が「自主回収」でない", raw)
      label = "メーカーによる自主回収"
      i++
    }
    if (nameHead) {
      if (pre.length === 0) fail("品名の続きが無い", raw)
      pre[0] = nameHead + pre[0]
      nameHead = ""
    }

    let item: Item
    if (
      pre.length === 1 &&
      isGroupMat(pre[0]) &&
      (open?.rest[0] === pre[0] || !open || open.rest.length === 0)
    ) {
      const mat = pre[0]
      if (open && open.rest.length > 0) {
        open.rest.shift()
        item = { name: open.name, mat, label, note }
      } else {
        open = null
        item = { name: "", mat, label, note }
        pending.push(item)
      }
    } else if (pre.length === 1) {
      closeCheck(raw)
      item = { name: pre[0], mat: "", label, note }
    } else if (pre.length === 2) {
      closeCheck(raw)
      const gi = findGroup(pre[0], [pre[1]])
      if (gi >= 0) {
        usedGroups.add(gi)
        open = { name: pre[0], rest: GROUPS[gi][1].slice(1) }
      }
      item = { name: pre[0], mat: pre[1], label, note }
    } else {
      fail(
        pre.length === 0
          ? "品名の無い区分の行"
          : "品名と素材の切れ目が分からない行",
        raw
      )
    }
    items.push(item!)
    current = item!
  }
  closeCheck("(終わり)")
  if (nameHead) fail("品名の1行目のあとに行が無い", nameHead)

  return items.map((it) => {
    if (!it.name) throw new Error(`野田市の一覧: 品名の無い行: ${it.mat}`)
    if (!(NODA_LABELS as readonly string[]).includes(it.label)) {
      throw new Error(`野田市の一覧: 知らない区分: ${it.label}`)
    }
    return {
      name: it.mat ? `${it.name}（${it.mat}）` : it.name,
      label: it.label,
      cityNote: it.note,
    }
  })
}
