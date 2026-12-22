import { describe, expect, it } from "vitest"
import { parseGomiSearchTable } from "./gomi-search-table"

const row = (id: number, cells: string[]) =>
  `<tr id="table-${id}">${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`
const page = (...rows: string[]) =>
  `<html><body><table><tr><th>名称</th><th>区分</th><th>小分類</th><th>注意</th></tr>${rows.join("")}</table></body></html>`

describe("分別検索の表(宝塚市・ひたちなか市と同じ形の CMS)", () => {
  it("4つの欄を読み、注意の欄の関連リンク(ul)は読まない", () => {
    const rows = parseGomiSearchTable(
      page(
        row(1, ["アイロン", "小型不燃ごみ", "", "コードは束ねる<ul><li><a href='/x'>関連ページ</a></li></ul>"]),
        row(2, [" 空き缶 ", "資源物", "空き缶", ""])
      ),
      "テスト市"
    )
    expect(rows).toEqual([
      { name: "アイロン", label: "小型不燃ごみ", sub: "", note: "コードは束ねる" },
      { name: "空き缶", label: "資源物", sub: "空き缶", note: "" },
    ])
  })
  it("列の数が違う・名称か区分が空・表が無いときは止める", () => {
    expect(() => parseGomiSearchTable(page(`<tr id="table-1"><td>a</td><td>b</td></tr>`), "テスト市")).toThrow("列の数")
    expect(() => parseGomiSearchTable(page(row(1, ["", "燃やすごみ", "", ""])), "テスト市")).toThrow("空の行")
    expect(() => parseGomiSearchTable("<html></html>", "テスト市")).toThrow("見つかりません")
  })
})
