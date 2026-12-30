import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { RAW_CACHE_DIR } from "../../core/own-words"
import { HIRAO_LABELS, joinNoteLines, parseHiraoText } from "./parse"

// 位置付きの行(PDFKit selectionsByLine の書き出し)。無ければ実ファイルの試験は飛ばす
const LINES_PATH =
  process.env.HIRAO_LINES ??
  join(RAW_CACHE_DIR, "hirao-town", "gomibunnrui.lines.txt")

const row = (top: number, left: number, text: string, height = 13.4) =>
  `${top}\t${left}\t50.0\t${height}\t${text}`

const HEADER = [
  row(13.7, 432.3, "品目別分類一覧（あ～い）", 18.6),
  row(36.5, 102.6, "品 目 ", 14.3),
  row(33.9, 214.0, "掲 載", 11.3),
  row(42.9, 214.3, "ページ", 11.3),
  row(36.5, 267.7, "分 類 ", 14.3),
  row(36.5, 381.6, "分類する際の留意事項", 14.3),
]

describe("parseHiraoText(小さな例)", () => {
  it("品目・分類・留意事項を同じ行どうしで組み、掲載ページは使わない", () => {
    const text = [
      "=== page 1",
      ...HEADER,
      row(58.3, 39.6, "あ", 14.1),
      row(58.9, 60.9, "IHコンロ"),
      row(58.9, 222.5, "3"),
      row(58.9, 274.8, "金属"),
      row(59.8, 332.1, "指定袋に入らないものは不燃性粗大ごみ（熊南）", 12),
      row(80.8, 60.7, "アイスノン（保冷枕）"),
      row(80.8, 222.5, "1"),
      row(80.8, 261.6, "燃えるごみ"),
      // 列の順番が崩れていても位置で組む
      row(102.7, 274.8, "金属"),
      row(102.7, 60.7, "アイロン"),
      row(102.7, 222.5, "3"),
    ].join("\n")
    expect(parseHiraoText(text)).toEqual([
      {
        name: "IHコンロ",
        label: "金属",
        cityNote: "指定袋に入らないものは不燃性粗大ごみ（熊南）",
      },
      { name: "アイスノン（保冷枕）", label: "燃えるごみ", cityNote: "" },
      { name: "アイロン", label: "金属", cityNote: "" },
    ])
  })

  it("2行の留意事項は同じ品目に付け、全角の掲載ページも受け付ける", () => {
    const text = [
      "=== page 2",
      row(693.2, 60.9, "石"),
      row(693.2, 221.3, "９"),
      row(693.1, 254.0, "収集・搬入不可"),
      row(715.0, 60.9, "衣装ケース（金属製）"),
      row(715.0, 222.5, "3"),
      row(715.0, 274.8, "金属"),
      row(711.3, 332.1, "中身がない状態で出す", 12),
      row(720.3, 332.1, "指定袋に入らないものは不燃性粗大ごみ（熊南）", 12),
    ].join("\n")
    const rows = parseHiraoText(text)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({ name: "石", label: "収集・搬入不可", cityNote: "" })
    expect(rows[1].cityNote).toBe(
      "中身がない状態で出す 指定袋に入らないものは不燃性粗大ごみ（熊南）"
    )
  })

  it("知らない分類は投げる", () => {
    const text = [
      "=== page 1",
      row(58.9, 60.9, "なにか"),
      row(58.9, 222.5, "3"),
      row(58.9, 274.8, "資源ごみ"),
    ].join("\n")
    expect(() => parseHiraoText(text)).toThrow(/知らない分類/)
  })

  it("分類の無い品目・行の合わない分類・読めない行・列外の文字は投げる", () => {
    expect(() =>
      parseHiraoText(["=== page 1", row(58.9, 60.9, "なにか"), row(58.9, 222.5, "3")].join("\n"))
    ).toThrow(/分類か掲載ページが無い/)
    expect(() =>
      parseHiraoText(
        ["=== page 1", row(58.9, 60.9, "なにか"), row(58.9, 222.5, "3"), row(90, 274.8, "金属")].join("\n")
      )
    ).toThrow(/分類の行が合わない/)
    expect(() => parseHiraoText("=== page 1\nこわれた行")).toThrow(/読めない行/)
    expect(() =>
      parseHiraoText(["=== page 1", row(58.9, 20, "注記")].join("\n"))
    ).toThrow(/分類できない行/)
    expect(() =>
      parseHiraoText(["=== page 1", row(58.9, 60.9, "なにか"), row(58.9, 222.5, "3"), row(58.9, 274.8, "金属"), row(300, 332.1, "はぐれた注意", 12)].join("\n"))
    ).toThrow(/留意事項の行が決まらない/)
  })
})

describe("joinNoteLines", () => {
  it("文の途中の折り返しはそのまま、別の文は空白でつなぐ", () => {
    expect(joinNoteLines(["家電量販店などに設置されている回収ボックスを利用して", "ください"])).toBe(
      "家電量販店などに設置されている回収ボックスを利用してください"
    )
    expect(joinNoteLines(["指定袋に入らないもの、重すぎるものは不燃性粗大ごみ", "（熊南）"])).toBe(
      "指定袋に入らないもの、重すぎるものは不燃性粗大ごみ（熊南）"
    )
    expect(joinNoteLines(["乾電池は外して同じガレキ類へ、", "ボタン電池は電器店の回収ボックスへ"])).toBe(
      "乾電池は外して同じガレキ類へ、ボタン電池は電器店の回収ボックスへ"
    )
    expect(joinNoteLines(["中身を使い切ってから出す", "つぶして出してもよい"])).toBe(
      "中身を使い切ってから出す つぶして出してもよい"
    )
  })
})

describe.skipIf(!existsSync(LINES_PATH))("平生町 品目別分類表(実ファイル)", () => {
  const rows = existsSync(LINES_PATH)
    ? parseHiraoText(readFileSync(LINES_PATH, "utf8").replace(/^=== pages \d+\n/, ""))
    : []
  const byName = new Map(rows.map((r) => [r.name, r]))
  const labelOf = (name: string) => byName.get(name)?.label

  it("714品目(21ページ×34行)、空の品目名なし、品目名の重複なし", () => {
    expect(rows).toHaveLength(714)
    expect(rows.every((r) => r.name.trim() !== "")).toBe(true)
    expect(byName.size).toBe(rows.length)
  })

  it("分類はすべて決まった表記で、件数が合う", () => {
    const allowed = new Set<string>(HIRAO_LABELS)
    expect(rows.every((r) => allowed.has(r.label))).toBe(true)
    const count: Record<string, number> = {}
    for (const r of rows) count[r.label] = (count[r.label] ?? 0) + 1
    expect(count).toEqual({
      燃えるごみ: 189,
      ガレキ類: 232,
      金属: 152,
      缶: 9,
      びん: 6,
      ペットボトル: 1,
      古紙: 18,
      古着: 4,
      可燃性粗大ごみ: 15,
      不燃性粗大ごみ: 38,
      "収集・搬入不可": 38,
      家電リサイクル: 10,
      パソコンリサイクル: 2,
    })
  })

  it("電池・バッテリー", () => {
    expect(labelOf("乾電池")).toBe("ガレキ類")
    expect(labelOf("電池（乾電池）")).toBe("ガレキ類")
    expect(labelOf("充電式電池")).toBe("収集・搬入不可")
    expect(labelOf("電池（ボタン電池・充電式電池）")).toBe("収集・搬入不可")
    expect(labelOf("ボタン電池")).toBe("収集・搬入不可")
    expect(labelOf("リチウム電池")).toBe("収集・搬入不可")
    expect(labelOf("バッテリー")).toBe("収集・搬入不可")
    expect(byName.get("充電式電池")?.cityNote).toBe(
      "家電量販店などに設置されている回収ボックスを利用してください"
    )
    expect(byName.get("乾電池")?.cityNote).toMatch(/充電式電池やボタン型電池は収集・搬入できません/)
    // モバイルバッテリーは表に無い
    expect(rows.some((r) => r.name.includes("モバイルバッテリー"))).toBe(false)
  })

  it("ガス・スプレー・ライター", () => {
    expect(labelOf("スプレー缶（金属製）")).toBe("缶")
    expect(labelOf("殺虫剤の空き缶")).toBe("缶")
    expect(labelOf("カセットガスボンベ")).toBe("缶")
    expect(labelOf("ガスボンベ")).toBe("収集・搬入不可")
    expect(labelOf("ライター")).toBe("ガレキ類")
    expect(labelOf("使い捨てライター")).toBe("ガレキ類")
    expect(labelOf("チャッカマン（ライター）")).toBe("ガレキ類")
    expect(byName.get("ライター")?.cityNote).toBe("ガスを使い切って出してください")
    expect(byName.get("スプレー缶（金属製）")?.cityNote).toBe(
      "中身を使い切ってから出す プラスチック製のキャップなどは燃えるごみへ"
    )
  })

  it("蛍光管・水銀・消火器", () => {
    expect(labelOf("蛍光管")).toBe("ガレキ類")
    expect(labelOf("体温計（水銀使用）")).toBe("収集・搬入不可")
    expect(labelOf("消火器")).toBe("収集・搬入不可")
    expect(byName.get("蛍光管")?.cityNote).toBe(
      "指定袋に入らないものは不燃性粗大ごみ（熊南） できるだけ家電量販店などの回収ボックスを利用してください"
    )
  })

  it("家電リサイクル・パソコン", () => {
    for (const name of [
      "エアコン",
      "クーラー",
      "テレビ",
      "冷蔵庫",
      "冷凍庫",
      "洗濯器",
      "洗濯乾燥機",
      "衣類乾燥機",
      "保冷庫・保温庫",
      "ワインセラー",
    ])
      expect(labelOf(name), name).toBe("家電リサイクル")
    expect(labelOf("パソコン")).toBe("パソコンリサイクル")
    expect(labelOf("ノートパソコン")).toBe("パソコンリサイクル")
    expect(labelOf("キーボード（パソコン用）")).toBe("ガレキ類")
  })

  it("そのほかの抜き取り(表どおり)", () => {
    expect(labelOf("IHコンロ")).toBe("金属")
    expect(labelOf("石")).toBe("収集・搬入不可")
    expect(labelOf("ペットボトル（リサイクルマークがついているもの）")).toBe("ペットボトル")
    expect(labelOf("スーツケース（ビニール製、布製、プラスチック製）")).toBe("可燃性粗大ごみ")
    expect(labelOf("電機炊飯器")).toBe("金属")
    expect(labelOf("古着")).toBe("古着")
    expect(labelOf("ワックスの金属缶")).toBe("金属")
    expect(byName.get("衣装ケース（金属製）")?.cityNote).toBe(
      "中身がない状態で出す 指定袋に入らないものは不燃性粗大ごみ（熊南）"
    )
    expect(byName.get("アイロン")?.cityNote).toBe("")
  })
})
