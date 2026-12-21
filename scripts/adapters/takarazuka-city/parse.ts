import type { NamesOnlyRow } from "../../core/own-words"
import { parseGomiSearchTable } from "../../core/gomi-search-table"

/**
 * 宝塚市「ごみの分別検索」(1ページの HTML)から、品目名・区分・市の注意を読む。
 * 小分類の欄は空。注意は規則を当てるのに使うだけで、出力には入れない。
 */

/** 「植木の幹( 2m以内 )」のような半角かっこ+空白を、全角かっこにそろえる */
export function normalizeTakarazukaName(name: string): string {
  return name
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*\(\s*/g, "（")
    .replace(/\s*\)\s*/g, "）")
}

export function parseTakarazukaPage(html: string): NamesOnlyRow[] {
  return parseGomiSearchTable(html, "宝塚市").map((r) => ({
    name: normalizeTakarazukaName(r.name),
    label: r.label,
    cityNote: r.note,
  }))
}
