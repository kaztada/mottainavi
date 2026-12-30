import ExcelJS from "exceljs"
import { describe, expect, it } from "vitest"
import { parseManiwaXlsx } from "./parse"

async function book(rows: (string | null)[][], header = ["インデックス", "品目", "分別区分", "分類", "出し方・ワンポイント"]) {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet("50音順")
  ws.addRow(["ごみの分別一覧"])
  ws.addRow([])
  ws.addRow(header)
  for (const r of rows) ws.addRow(r)
  for (let i = 0; i < 700; i++) ws.addRow(["", `品目${i}`, "燃えるごみ", "燃えるごみ類", ""])
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}

describe("parseManiwaXlsx", () => {
  it("区分は「分類」を使い、セルの中の改行は文の区切りにする", async () => {
    const r = await parseManiwaXlsx(await book([["あ", "アイロン", "資源ごみ", "金属類(小)", "コードは\n束ねる"]]))
    expect(r[0]).toEqual({ name: "アイロン", label: "金属類(小)", cityNote: "コードは。束ねる。" })
  })
  it("分類が無いときと持ち込みごみは「分別区分」を使う", async () => {
    const r = await parseManiwaXlsx(
      await book([
        ["", "消火器", "取り扱いできません", "", ""],
        ["", "農業用ビニール", "持ち込みごみ", "農業用ビニール類", ""],
      ])
    )
    expect(r.slice(0, 2).map((x) => x.label)).toEqual(["取り扱いできません", "持ち込みごみ"])
  })
  it("見出しが違えば止める", async () => {
    await expect(parseManiwaXlsx(await book([], ["a", "b", "c", "d", "e"]))).rejects.toThrow(/見出し/)
  })
})
