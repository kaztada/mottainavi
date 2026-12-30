import type { NamesOnlyRow } from "../../core/own-words"
import { NISHIO_LABELS } from "./parse"

/**
 * cells.swift の書き出し(横罫線と文字の位置)から、品目名・区分・出し方の行を作る。
 * 1〜2ページ目は区分の説明なので飛ばす。罫線と罫線の間を1行とし、文字を左端の位置で
 * 品目名(70〜214pt)・区分(214〜284pt)・出し方(284pt〜)の列に分ける。
 * 区分の無い行(五十音の見出し「あ〜」と表の見出し「品目」)は飛ばす。
 * 知らない区分があれば止める(PDF の版が変わったら気づけるように)。
 */
interface Ch {
  x0: number
  y0: number
  x1: number
  y1: number
  ch: string
}

function colText(chars: Ch[]): string {
  const ls: { yc: number; cs: Ch[] }[] = []
  for (const c of [...chars].sort((a, b) => b.y0 + b.y1 - (a.y0 + a.y1) || a.x0 - b.x0)) {
    const yc = (c.y0 + c.y1) / 2
    const l = ls.find((l) => Math.abs(l.yc - yc) < 3)
    if (l) l.cs.push(c)
    else ls.push({ yc, cs: [c] })
  }
  return ls
    .sort((a, b) => b.yc - a.yc)
    .map((l) => l.cs.sort((a, b) => a.x0 - b.x0).map((c) => c.ch).join(""))
    .join("")
}

export function parseNishioCells(text: string): NamesOnlyRow[] {
  const pages: { page: number; rules: number[]; chars: Ch[] }[] = []
  for (const line of text.split("\n")) {
    if (!line.trim() || line.startsWith("=== pages")) continue
    const m = line.match(/^=== page (\d+) rules ?(.*)$/)
    if (m) {
      pages.push({ page: Number(m[1]), rules: m[2] ? m[2].split(",").map(Number) : [], chars: [] })
      continue
    }
    const [x0, y0, x1, y1, ...rest] = line.split(" ")
    if (!pages.length || rest.length === 0) throw new Error(`西尾市: 読めない行: ${line}`)
    pages[pages.length - 1].chars.push({ x0: +x0, y0: +y0, x1: +x1, y1: +y1, ch: rest.join(" ") })
  }
  const labels = new Set<string>(NISHIO_LABELS)
  const rows: NamesOnlyRow[] = []
  for (const p of pages) {
    if (p.page < 3) continue
    let n = 0
    for (let i = 0; i + 1 < p.rules.length; i++) {
      const top = p.rules[i]
      const bot = p.rules[i + 1]
      const inb = p.chars.filter((c) => {
        const yc = (c.y0 + c.y1) / 2
        return yc < top && yc > bot
      })
      const name = colText(inb.filter((c) => c.x0 >= 70 && c.x0 < 214))
      const label = colText(inb.filter((c) => c.x0 >= 214 && c.x0 < 284))
      const note = colText(inb.filter((c) => c.x0 >= 284))
      if (!label || name === "品目") continue // 見出しの行
      if (!name) throw new Error(`西尾市: ${p.page}ページ目に品目名の無い行があります(区分 ${label})`)
      if (!labels.has(label)) throw new Error(`西尾市: 知らない区分「${label}」(${name}、${p.page}ページ目)`)
      rows.push({ name, label, cityNote: note })
      n++
    }
    if (n === 0) throw new Error(`西尾市: ${p.page}ページ目から品目が読めません`)
  }
  return rows
}
