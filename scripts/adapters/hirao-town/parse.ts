import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 平生町「品目別分類表（50音順）」PDF の読み取り。
 *
 * 入力は PDFKit で行ごとに位置付きで取り出したテキスト(列の順番が崩れるため、
 * page.string ではなく位置を使う)。書式:
 *
 *   === page N
 *   <top>\t<left>\t<width>\t<height>\t<text>
 *
 * top は用紙の上端から、left は左端からの距離(pt)。1 行 = PDFKit の
 * selectionsByLine() の 1 本。表の列は left で決まる:
 *   品目 ≈ 60 / 掲載ページ ≈ 214–235 / 分類 ≈ 245–320 / 留意事項 ≈ 330
 * 掲載ページの列は使わない。留意事項は同じ行(top が最も近い品目)に付ける。
 */

export const HIRAO_LABELS = [
  "燃えるごみ",
  "ガレキ類",
  "金属",
  "缶",
  "びん",
  "ペットボトル",
  "古紙",
  "古着",
  "可燃性粗大ごみ",
  "不燃性粗大ごみ",
  "収集・搬入不可",
  "家電リサイクル",
  "パソコンリサイクル",
] as const

const LABEL_SET = new Set<string>(HIRAO_LABELS)

interface Cell {
  page: number
  top: number
  left: number
  height: number
  text: string
}

const COL_NAME_MIN = 55
const COL_PAGE_MIN = 210
const COL_LABEL_MIN = 240
const COL_NOTE_MIN = 325

/** 見出し・索引の文字など、表の中身ではない行 */
function isChrome(c: Cell): boolean {
  if (/^品目別分類一覧/.test(c.text)) return true
  if (/^(品 ?目|掲 ?載|ページ|分 ?類|分類する際の留意事項)$/.test(c.text))
    return true
  // 左端の50音の索引(あ・い…)
  if (c.left < COL_NAME_MIN && /^[ぁ-ん]$/.test(c.text)) return true
  return false
}

function parseCells(text: string): Cell[] {
  const cells: Cell[] = []
  let page = 0
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.replace(/\s+$/, "")
    if (line === "") continue
    const pm = /^=== page (\d+)$/.exec(line)
    if (pm) {
      page = Number(pm[1])
      continue
    }
    const parts = line.split("\t")
    if (parts.length < 5 || page === 0)
      throw new Error(`hirao: 読めない行 ${i + 1}: ${line}`)
    const [top, left, , height] = parts.slice(0, 4).map(Number)
    const cellText = parts.slice(4).join(" ").trim()
    if ([top, left, height].some((n) => !Number.isFinite(n)))
      throw new Error(`hirao: 位置が数字でない行 ${i + 1}: ${line}`)
    cells.push({ page, top, left, height, text: cellText })
  }
  return cells
}

const center = (c: Cell) => c.top + c.height / 2

/**
 * 留意事項の複数行をつなぐ。文の途中での折り返し(行末が「、」や助詞、
 * 次の行が「（」で始まる)はそのままつなぎ、別の文は空白で区切る。
 */
export function joinNoteLines(lines: readonly string[]): string {
  let out = ""
  for (const line of lines) {
    if (!line) continue
    if (out === "") out = line
    else if (/[、のをはてらに]$/.test(out) || /^[（(]/.test(line))
      out += line
    else out += " " + line
  }
  return out
}

export function parseHiraoText(text: string): NamesOnlyRow[] {
  const cells = parseCells(text)
  const pages = [...new Set(cells.map((c) => c.page))].sort((a, b) => a - b)
  const out: NamesOnlyRow[] = []

  for (const page of pages) {
    const names: Cell[] = []
    const pageNos: Cell[] = []
    const labels: Cell[] = []
    const notes: Cell[] = []
    for (const c of cells.filter((x) => x.page === page)) {
      if (isChrome(c)) continue
      if (c.left >= COL_NOTE_MIN) notes.push(c)
      else if (c.left >= COL_LABEL_MIN) labels.push(c)
      else if (c.left >= COL_PAGE_MIN) pageNos.push(c)
      else if (c.left >= COL_NAME_MIN) names.push(c)
      else
        throw new Error(
          `hirao: p${page} 分類できない行 (left=${c.left}): ${c.text}`
        )
    }

    names.sort((a, b) => a.top - b.top)
    const rows = names.map((n) => ({
      name: n,
      label: null as Cell | null,
      page: null as Cell | null,
      notes: [] as Cell[],
    }))

    const sameRow = (a: Cell, b: Cell) => Math.abs(a.top - b.top) < 3
    for (const p of pageNos) {
      if (!/^[0-9０-９]+$/.test(p.text))
        throw new Error(`hirao: p${page} 掲載ページが数字でない: ${p.text}`)
      const r = rows.find((r) => sameRow(r.name, p))
      if (!r || r.page)
        throw new Error(`hirao: p${page} 掲載ページの行が合わない: ${p.text}`)
      r.page = p
    }
    for (const l of labels) {
      const r = rows.find((r) => sameRow(r.name, l))
      if (!r || r.label)
        throw new Error(`hirao: p${page} 分類の行が合わない: ${l.text}`)
      r.label = l
    }
    for (const n of notes) {
      let best: (typeof rows)[number] | null = null
      let dist = Infinity
      for (const r of rows) {
        const d = Math.abs(center(r.name) - center(n))
        if (d < dist) {
          dist = d
          best = r
        }
      }
      if (!best || dist > 10)
        throw new Error(`hirao: p${page} 留意事項の行が決まらない: ${n.text}`)
      best.notes.push(n)
    }

    for (const r of rows) {
      if (!r.label || !r.page)
        throw new Error(
          `hirao: p${page} 分類か掲載ページが無い品目: ${r.name.text}`
        )
      const label = r.label.text.replace(/\s+/g, "")
      if (!LABEL_SET.has(label))
        throw new Error(`hirao: p${page} 知らない分類「${label}」: ${r.name.text}`)
      const name = r.name.text.trim()
      if (!name) throw new Error(`hirao: p${page} 品目が空`)
      const cityNote = joinNoteLines(
        r.notes.sort((a, b) => a.top - b.top).map((n) => n.text.trim())
      )
      out.push({ name, label, cityNote })
    }
  }
  return out
}
