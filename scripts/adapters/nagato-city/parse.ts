import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 長門市「ごみの分け方・出し方」冊子の「ごみ分別早見表（50音順）」(冊子 p22–33、
 * PDF の p23–34)の読み取り。
 *
 * この PDF は page.string の順番も characterBounds の位置も崩れているため、
 * 表の列ごとの矩形で PDFSelection を取り、selectionsByLine() の 1 本を 1 行にした
 * テキストを入力にする(nagatocells.swift の出力)。書式:
 *
 *   p<ページ>\t<L|R>\t<N|C>\t<y>\t<文字列>
 *
 * L/R は 1 ページに 2 つ並ぶ表の左右、N は品目の列、C は分別区分の列。
 * y は行の中心(pt、用紙の下端から。上の行ほど大きい)。
 *
 * 表は「品目」「分別区分」の 2 列だけで、品目ごとの注意書きの列は無い。
 * 品目名も分別区分も 1 マスの中で 2〜3 行に折り返すことがあるので、
 * 分別区分の行は近いもの同士(12pt 未満)をつないで 1 マスにし、
 * 品目の行はいちばん近い分別区分のマスに付ける。
 */

/** 分別区分の列に印刷されている文字(※ は拠点回収もしている印) */
export const NAGATO_LABELS = [
  "燃える",
  "燃えない",
  "燃えない※",
  "粗大",
  "資源",
  "資源※",
  "プラ",
  "プラ※",
  "紙",
  "古紙",
  "古紙類",
  "衣類",
  "家電",
  "処理困難",
  "拠点回収",
  "拠点回収※",
  "メーカー引渡※",
  "生活環境課までお持ち下さい（拠点）",
] as const

const LABEL_SET = new Set<string>(NAGATO_LABELS)

interface Line {
  page: number
  side: "L" | "R"
  col: "N" | "C"
  y: number
  text: string
}

/** 分別区分の 1 マスの中の折り返しとみなす行の間隔(pt)。表の 1 行は 17pt */
const LABEL_WRAP_GAP = 12
/** 品目の行と分別区分のマスの中心が、これより離れていたら読み違いとして止める */
const MAX_NAME_DIST = 16
/** いちばん近いマスと 2 番目に近いマスの差がこれ未満なら、どちらか決められない */
const MIN_MARGIN = 3

function parseLines(text: string): Line[] {
  const out: Line[] = []
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.replace(/\s+$/, "")
    if (line === "") continue
    const m = /^p(\d+)\t([LR])\t([NC])\t(-?[\d.]+)\t(.+)$/.exec(line)
    if (!m) throw new Error(`nagato: 読めない行 ${i + 1}: ${line}`)
    const t = m[5].trim()
    if (!t) throw new Error(`nagato: 文字の無い行 ${i + 1}: ${line}`)
    out.push({
      page: Number(m[1]),
      side: m[2] as "L" | "R",
      col: m[3] as "N" | "C",
      y: Number(m[4]),
      text: t,
    })
  }
  return out
}

/**
 * 品目名の折り返しをつなぐ。ふつうは文の途中の折り返しなのでそのままつなぐが、
 * 「アルミ箔（はく）」「アルミホイル」のように、前の行が「）」で終わり次の行が
 * 「（」で始まらないときは別の呼び名を 2 つ並べたものなので空白で区切る。
 */
export function joinNameLines(lines: readonly string[]): string {
  let out = ""
  for (const line of lines) {
    if (!line) continue
    if (out === "") out = line
    else if (/[）)]$/.test(out) && !/^[（(]/.test(line)) out += " " + line
    else out += line
  }
  return out.replace(/\s+/g, " ").trim()
}

export function parseNagatoText(text: string): NamesOnlyRow[] {
  const lines = parseLines(text)
  const keys: string[] = []
  for (const l of lines) {
    const k = `${l.page}\t${l.side}`
    if (!keys.includes(k)) keys.push(k)
  }
  // ページ順、同じページは左の表 → 右の表
  keys.sort((a, b) => {
    const [pa, sa] = a.split("\t")
    const [pb, sb] = b.split("\t")
    return Number(pa) - Number(pb) || sa.localeCompare(sb)
  })

  const out: NamesOnlyRow[] = []
  for (const key of keys) {
    const [pageStr, side] = key.split("\t")
    const page = Number(pageStr)
    const inTable = lines.filter((l) => l.page === page && l.side === side)
    const names = inTable.filter((l) => l.col === "N").sort((a, b) => b.y - a.y)
    const labelLines = inTable
      .filter((l) => l.col === "C")
      .sort((a, b) => b.y - a.y)

    // 分別区分のマス(折り返した行はつなぐ)
    const cells: { lines: Line[]; names: Line[] }[] = []
    for (const l of labelLines) {
      const last = cells[cells.length - 1]
      const prev = last?.lines[last.lines.length - 1]
      if (prev && prev.y - l.y < LABEL_WRAP_GAP) last.lines.push(l)
      else cells.push({ lines: [l], names: [] })
    }
    if (cells.length === 0)
      throw new Error(`nagato: p${page}${side} 分別区分が無い`)
    const center = (c: (typeof cells)[number]) =>
      c.lines.reduce((s, l) => s + l.y, 0) / c.lines.length

    for (const n of names) {
      const ds = cells
        .map((c, i) => ({ i, d: Math.abs(center(c) - n.y) }))
        .sort((a, b) => a.d - b.d)
      const [best, second] = ds
      if (best.d > MAX_NAME_DIST)
        throw new Error(
          `nagato: p${page}${side} 品目の行に合う分別区分が無い: ${n.text}`
        )
      if (second && second.d - best.d < MIN_MARGIN)
        throw new Error(
          `nagato: p${page}${side} 品目の行の分別区分が決まらない: ${n.text}`
        )
      cells[best.i].names.push(n)
    }

    for (const c of cells) {
      const label = c.lines.map((l) => l.text.replace(/\s+/g, "")).join("")
      if (c.names.length === 0)
        throw new Error(`nagato: p${page}${side} 品目の無い分別区分: ${label}`)
      if (!LABEL_SET.has(label))
        throw new Error(
          `nagato: p${page}${side} 知らない分別区分「${label}」: ${c.names[0].text}`
        )
      const name = joinNameLines(
        c.names.sort((a, b) => b.y - a.y).map((l) => l.text.trim())
      )
      if (!name) throw new Error(`nagato: p${page}${side} 品目が空`)
      out.push({ name, label, cityNote: "" })
    }
  }
  return out
}
