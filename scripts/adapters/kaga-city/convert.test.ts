import { describe, expect, it } from "vitest"
import { parseCsv } from "../../core/csv"
import { EXPECTED_HEADER, smallEnoughRow, toStandardCsv } from "./convert"

const head = "\uFEFF" + EXPECTED_HEADER.join(",")

describe("加賀市の CSV を国の標準形式にする", () => {
  it("名称・区分・摘要を標準の5列にし、BOM と空行を除く", () => {
    const rows = parseCsv(toStandardCsv(`${head}\n172065,1,石川県,加賀市,あ,アイロン,アイロン,もえないごみ,コードは束ねる\n,,,,,,,,\n`))
    expect(rows).toEqual([
      ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"],
      ["172065", "1", "アイロン", "もえないごみ", "コードは束ねる"],
    ])
  })
  it("カセットボンベは市の現在の案内どおり有害ごみにする", () => {
    const rows = parseCsv(toStandardCsv(`${head}\n172065,2,石川県,加賀市,か,ガスボンべ（家庭用カセット式）,ガスボンベ,資源ごみ,\n`))
    expect(rows[1][3]).toBe("有害ごみ")
  })
  it("見出しが違えば止める", () => {
    expect(() => toStandardCsv("a,b,c\n1,2,3\n")).toThrow(/見出し/)
  })
})

describe("加賀市の古い摘要", () => {
  it("バッテリーの「小さいものはもえないごみ」は外す", () => {
    const rows = parseCsv(toStandardCsv(`${head}\n172065,3,石川県,加賀市,は,バッテリー,バッテリー,市で処理できないもの,販売店に相談家電製品用の小さいものは「もえないごみ」\n`))
    expect(rows[1][4]).toBe("販売店に相談")
  })

  it("粗大ごみで小さければふだんのごみになる品目は、その区分の行を足す", () => {
    expect(smallEnoughRow("粗大ごみ", "電池を外して出す縦・横・高さの合計が1メートル以内のものは「もえないごみ」")).toEqual({
      label: "もえないごみ",
      note: "縦・横・高さの合計が1メートル以内のものに限ります。電池を外して出す。",
    })
    expect(smallEnoughRow("粗大ごみ", "1日あたり10脚まで木製・プラスチック製で指定ごみ袋に入るものは「もえるごみ」")).toEqual({
      label: "もえるごみ",
      note: "木製・プラスチック製で指定ごみ袋に入るものに限ります。",
    })
    expect(smallEnoughRow("粗大ごみ", "1日あたり5枚まで")).toBeNull()
    expect(smallEnoughRow("もえないごみ", "長さ1メートル以内は「もえるごみ」")).toBeNull()
  })
})
