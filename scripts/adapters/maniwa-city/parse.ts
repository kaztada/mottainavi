import ExcelJS from "exceljs"
import type { NamesOnlyRow } from "../../core/own-words"
import { cellText } from "../fukuoka-city/convert"

/**
 * 真庭市「ごみの分別一覧(50音順)」(Excel。シート「50音順」)から、品目名・区分・出し方のワンポイントを読む。
 * 1行目が表題、3行目が見出し「インデックス / 品目 / 分別区分 / 分類 / 出し方・ワンポイント」、4行目から品目。
 * 区分は「分類」(燃えるごみ類・金属類(小) など、市の分別表の16の分け方)を使い、分類の無い品目(持ち込みごみ・
 * 取り扱いできません など)は「分別区分」を使う。持ち込みごみは分類(農業用ビニール類など)があっても「持ち込みごみ」にまとめる。
 */
const clean = (s: string) => s.replace(/[ \t\u3000]+/g, " ").trim()
/** セルの中の改行は文の区切りにする */
const joinNote = (s: string) =>
  s
    .split(/\r?\n/)
    .map(clean)
    .filter(Boolean)
    .map((l) => (/[。.]$/.test(l) ? l : l + "。"))
    .join("")

export async function parseManiwaXlsx(buf: Buffer | ArrayBuffer): Promise<NamesOnlyRow[]> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf as ArrayBuffer)
  const ws = wb.getWorksheet("50音順")
  if (!ws) throw new Error("真庭市: シート「50音順」がありません(Excel の形が変わった?)")
  const header = [1, 2, 3, 4, 5].map((c) => clean(cellText(ws.getRow(3).getCell(c).value)).replace(/\s/g, ""))
  if (header.join("|") !== "インデックス|品目|分別区分|分類|出し方・ワンポイント") {
    throw new Error(`真庭市: 見出しの行が想定と違います: ${header.join(" / ")}`)
  }
  const rows: NamesOnlyRow[] = []
  ws.eachRow((row) => {
    if (row.number <= 3) return
    const cell = (c: number) => cellText(row.getCell(c).value)
    const name = clean(cell(2).replace(/\r?\n/g, ""))
    const kubun = clean(cell(3))
    const bunrui = clean(cell(4))
    const note = joinNote(cell(5))
    if (!name && !kubun && !bunrui && !note) return // 空行
    if (!name || !kubun) throw new Error(`真庭市: 品目か分別区分が空の行があります(${row.number}行目)`)
    const label = kubun === "持ち込みごみ" || !bunrui ? kubun : bunrui
    rows.push({ name, label, cityNote: note })
  })
  if (rows.length < 700) throw new Error(`真庭市: 品目が少なすぎます(${rows.length}件)`)
  return rows
}
