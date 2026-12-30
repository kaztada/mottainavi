import ExcelJS from "exceljs"
import type { NamesOnlyRow } from "../../core/own-words"
import { cellText } from "../fukuoka-city/convert"

/**
 * 太子町「品目別ごみ分別表」(Excel、五十音の行ごとのシート)から、品目名・区分・町の出し方の注意を読む。
 * 各シートの形: 1行目が表題「ごみの分別表」、2行目が見出し「品目 / 分別区分 / ごみの出し方」、3行目から品目。
 * 列: A=五十音の頭文字(行の最初だけ)、B=品目、C=分別区分、D=ごみの出し方。
 * 注意は規則を当てるのに使うだけで、出力には入れない。
 */
const clean = (s: string) => s.replace(/\s+/g, " ").trim()

export async function parseTaishiXlsx(buf: Buffer | ArrayBuffer): Promise<NamesOnlyRow[]> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf as ArrayBuffer)
  const rows: NamesOnlyRow[] = []
  for (const ws of wb.worksheets) {
    ws.eachRow((row) => {
      const cell = (c: number) => clean(cellText(row.getCell(c).value))
      const name = cell(2)
      const label = cell(3)
      if (!name && !label) return // 空行
      if (name === "ごみの分別表") return // 表題の行(B〜C列が結合されている)
      if (name === "品目" && label === "分別区分") return // 見出しの行
      if (!name || !label) {
        throw new Error(`太子町: 品目か分別区分が空の行があります(シート「${ws.name}」${row.number}行目)`)
      }
      rows.push({ name, label: label.replace(/。$/, ""), cityNote: cell(4) })
    })
  }
  if (rows.length === 0) throw new Error("太子町: 品目が1件も読めません(Excel の形が変わった?)")
  return rows
}
