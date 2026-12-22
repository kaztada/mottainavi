import { describe, expect, it } from "vitest"
import { parseCsv } from "../../core/csv"
import { EXPECTED_HEADER, fixName, toStandardCsv } from "./convert"

const HEAD = EXPECTED_HEADER.join(",")
const row = (name: string, label: string, note = "", biko = "") =>
  ["353051", "", `"${name}"`, label, `"${note}"`, "", "", "", "", "", "", "", "", "", `"${biko}"`].join(",")
const csv = (...rows: string[]) => [HEAD, ...rows].join("\n") + "\n"

describe("周防大島町の変換", () => {
  it("品目名の全角空白の区別はかっこ書きに、改行は詰める", () => {
    expect(fixName("いす\u3000木製")).toBe("いす（木製）")
    expect(fixName("医療用品（在宅医療廃棄物）\u3000針・血液付着")).toBe("医療用品（在宅医療廃棄物）（針・血液付着）")
    expect(fixName("おもちゃ\u3000ゴム製\r\nプラスチック製")).toBe("おもちゃ（ゴム製・プラスチック製）")
    expect(fixName("ケース類\r\n（衣装ケース等）")).toBe("ケース類（衣装ケース等）")
  })
  it("「○○」参照だけの行は、参照先の区分と注意点を写し、参照先ごとにカードを分ける", () => {
    const out = parseCsv(
      toStandardCsv(
        csv(
          row("鉢\u3000プラスチック製", "その他プラスチック", "土を落とす"),
          row("鉢\u3000陶磁器製", "埋立ごみ", "土を落とす"),
          row("植木鉢", "", "「鉢」参照"),
          row("モニター", "家庭用パソコン", "テレビは別", "手引き<https://www.town.suo[sanitize]oshima.lg.jp/x.pdf>")
        )
      )
    )
    const pot = out.filter((r) => r[2] === "植木鉢")
    expect(pot.map((r) => r[3])).toEqual(["その他プラスチック", "埋立ごみ"])
    expect(pot[0][4]).toContain("※もったいナビ注")
    expect(pot[0][4]).toContain("土を落とす")
    // 備考の壊れたリンクは町のサイトのホスト名に直す
    expect(out.find((r) => r[2] === "モニター")?.[4]).toBe("テレビは別\n手引き<https://www.town.suo-oshima.lg.jp/x.pdf>")
  })
  it("参照先が無い・区分が空なら止める", () => {
    expect(() => toStandardCsv(csv(row("植木鉢", "", "「無い品目」参照")))).toThrow("参照先")
    expect(() => toStandardCsv(csv(row("鍋", "")))).toThrow("空です")
  })
})
