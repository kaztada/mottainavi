import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 西尾市「50音順別ごみと資源物 分け方・出し方」(PDF、令和8年4月作成版)のテキストの切り出し。
 *
 * 入力は PDFKit の page.string をページごとに「=== page N」の行で区切ったもの。
 * 1〜2ページ目(「出し方について」の見出しの表)は区分の説明なので飛ばし、残りのページを品目の表として読む。
 *
 * PDFKit の文字列は表の列ごと(品目 → 分別区分 → 出し方・ワンポイント)に並ぶページと、
 * 行ごと(品目と区分が交互)に並ぶページ(3ページ目)が混ざる。どちらでも
 * - 区分(分別区分)は決まった語の並びなので、文法どおりに読む
 * - そのページの最後の区分より前にある、見出し以外の断片が品目名(区分と同じ順)
 * - 最後の区分より後ろは「出し方・ワンポイント」の文
 * となる。PDFKit は高さの近い別々のセルを1行にまとめることがある(「オイル オイルヒーター」
 * 「エンジンオイル 燃えないごみ」など)ので、行は空白で断片に分けてから読む。
 *
 * 出し方・ワンポイントの文は、どの品目の行に属するかがこのテキストには残らない
 * (列ごとにまとめて出力され、文の無い行もあるため)。誤った品目に付けると安全の規則が
 * 別の品目に当たってしまうので、cityNote は空文字にする。
 *
 * 読めない断片(知らない区分の語、区分の語の並びの崩れ、品目と区分の数の食い違い)は
 * 黙って捨てずに例外を投げる(PDF の版が変わったら気づけるように)。
 */

/** 区分の表記(改行を詰めたもの) */
export const NISHIO_LABELS = [
  "がんばって分別したけど燃やすしかないごみ",
  "資源物「プラスチック資源」",
  "資源物「空き缶」",
  "資源物「空きびん」",
  "資源物「大部分が金属」",
  "資源物「スプレー缶」",
  "資源物「小型家電」",
  "資源物「紙類」",
  "資源物「拠点」",
  "資源物「布類」",
  "燃えないごみ「その他不燃ごみ」",
  "燃えないごみ「埋立」",
  "粗大",
  "処理困難物",
  "特定家電",
] as const

export type NishioLabel = (typeof NISHIO_LABELS)[number]

const SHIGEN = new Set([
  "プラスチック資源",
  "空き缶",
  "空きびん",
  "大部分が金属",
  "スプレー缶",
  "小型家電",
  "紙類",
  "拠点",
  "布類",
])
const MOENAI = new Set(["その他不燃ごみ", "埋立"])
const SINGLE = new Set(["粗大", "処理困難物", "特定家電"])
const GANBATTE = ["がんばって", "分別したけど", "燃やすしかないごみ"]

/** 表の見出し・五十音の見出し(品目ではない断片) */
function isHeader(piece: string): boolean {
  return (
    piece === "品目" ||
    piece === "分別区分" ||
    piece === "出し方・ワンポイント" ||
    piece === "ごみと資源物" ||
    piece === "分け方" ||
    /^[ぁ-ん]$/.test(piece) || // 左端の五十音の帯
    /^[ぁ-ん]～$/.test(piece) // 「あ～」など
  )
}

/** 区分の一部に使われる語(品目名にこれが単独で来たら読み違い) */
const LABEL_WORDS =
  /^(資源物|燃えないごみ|がんばって|分別したけど|燃やすしかないごみ|粗大|処理困難物|特定家電|「[^」]*」)$/

interface LabelHit {
  label: string
  /** 区分の最初の断片の位置 */
  start: number
  /** 区分の最後の断片の位置 */
  end: number
}

/** pieces[i] から始まる区分を読む(区分でなければ null) */
function readLabel(pieces: string[], i: number): LabelHit | null {
  const p = pieces[i]
  if (SINGLE.has(p)) return { label: p, start: i, end: i }
  if (p === "資源物" || p === "燃えないごみ") {
    const next = pieces[i + 1]
    const m = next?.match(/^「(.+)」$/)
    const set = p === "資源物" ? SHIGEN : MOENAI
    if (!m || !set.has(m[1])) return null
    return { label: `${p}「${m[1]}」`, start: i, end: i + 1 }
  }
  if (p === GANBATTE[0]) {
    if (pieces[i + 1] !== GANBATTE[1] || pieces[i + 2] !== GANBATTE[2])
      return null
    return { label: GANBATTE.join(""), start: i, end: i + 2 }
  }
  return null
}

function parsePage(pageNo: number, body: string): NamesOnlyRow[] {
  const pieces = body
    .split("\n")
    .flatMap((line) => line.split(/[ \u3000]+/))
    .map((s) => s.trim())
    .filter(Boolean)

  // 区分を前から順に読む。読めた位置を覚えておく
  const labels: LabelHit[] = []
  const used = new Set<number>()
  for (let i = 0; i < pieces.length; i++) {
    const hit = readLabel(pieces, i)
    if (!hit) continue
    labels.push(hit)
    for (let k = hit.start; k <= hit.end; k++) used.add(k)
    i = hit.end
  }
  if (labels.length === 0) {
    throw new Error(`西尾市: ${pageNo}ページ目に区分が一つもありません`)
  }
  const lastLabelEnd = labels[labels.length - 1].end

  // 最後の区分より前の、区分でも見出しでもない断片が品目名
  const names: string[] = []
  for (let i = 0; i < lastLabelEnd; i++) {
    if (used.has(i)) continue
    const p = pieces[i]
    if (isHeader(p)) continue
    if (LABEL_WORDS.test(p)) {
      throw new Error(
        `西尾市: ${pageNo}ページ目の「${p}」を区分として読めません(前後: ${pieces
          .slice(Math.max(0, i - 2), i + 3)
          .join(" / ")})`
      )
    }
    // 括弧で始まる断片は前の品目名の折り返し(例: アクセサリー / (指輪・ネックレスなど）)
    if (/^[(（]/.test(p) && names.length > 0) {
      names[names.length - 1] += p
      continue
    }
    names.push(p)
  }

  // 最後の区分より後ろに区分の語が残っていたら、並びが崩れている
  for (let i = lastLabelEnd + 1; i < pieces.length; i++) {
    const p = pieces[i]
    if (
      /^(資源物|燃えないごみ|がんばって|分別したけど|燃やすしかないごみ|粗大|処理困難物|特定家電)$/.test(
        p
      )
    ) {
      throw new Error(
        `西尾市: ${pageNo}ページ目の出し方の欄に区分の語「${p}」があります`
      )
    }
  }

  if (names.length !== labels.length) {
    throw new Error(
      `西尾市: ${pageNo}ページ目の品目(${names.length})と区分(${labels.length})の数が合いません: ${names.join("、")}`
    )
  }
  return names.map((name, k) => ({
    name,
    label: labels[k].label,
    cityNote: "",
  }))
}

/** PDFKit のテキスト(「=== page N」区切り)から品目・区分を読む */
export function parseNishioText(text: string): NamesOnlyRow[] {
  const parts = text.split(/^=== page (\d+)[^\n]*$/m)
  const rows: NamesOnlyRow[] = []
  // parts: [前置き, "1", 本文, "2", 本文, ...]
  for (let k = 1; k < parts.length; k += 2) {
    const pageNo = Number(parts[k])
    const body = parts[k + 1] ?? ""
    // 1〜2ページ目の区分の説明(「出し方について」の見出しの表)は飛ばす
    if (body.includes("出し方について")) continue
    if (!body.trim()) continue
    rows.push(...parsePage(pageNo, body))
  }
  if (rows.length === 0) throw new Error("西尾市: 品目の表が見つかりません")
  return rows
}
