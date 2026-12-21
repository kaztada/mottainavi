import { describe, expect, it } from "vitest"
import { parseCsv } from "../../core/csv"
import { fixNote, toStandardCsv } from "./convert"

const csv = (...rows: string[]) => ["品目,分別区分,注意事項", ...rows].join("\r\n") + "\r\n"

describe("ふじみ野市の変換", () => {
  it("標準形式の5列にし、区分の書き方のゆれをそろえる", () => {
    const out = parseCsv(
      toStandardCsv(
        csv(
          `アイロン,もやさないごみ,"コードは\r\n束ねる"`,
          "石,市では収集できない物,",
          "雑誌,雑誌・雑がみ,"
        )
      )
    )
    expect(out[0]).toEqual(["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"])
    expect(out.slice(1).map((r) => r.slice(2))).toEqual([
      ["アイロン", "もやさないごみ", "コードは\n束ねる"],
      ["石", "市では収集できないもの", ""],
      ["雑誌", "資源物2(飲み物のかん・ペットボトル・雑誌・雑がみ)", ""],
    ])
  })
  it("注意事項の空行と前後の空白を詰める", () => {
    expect(fixNote(" a \r\n\r\n b ")).toBe("a\nb")
  })
  it("見出しが違えば止める", () => {
    expect(() => toStandardCsv("名前,区分\r\nx,y\r\n")).toThrow("見出し")
  })
})

describe("冊子に合わせた区分の直し(BOOKLET_LABEL)", () => {
  it("電池入りの携帯電話は、古いデータの区分ではなく有害ごみになる", () => {
    const out = toStandardCsv(csv("携帯電話,もやさないごみ,", "コップ,もやさないごみ,"))
    expect(out).toContain('"携帯電話","有害ごみ"')
    expect(out).toContain('"コップ","もやさないごみ"')
  })
})
