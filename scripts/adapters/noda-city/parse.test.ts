import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { RAW_CACHE_DIR } from "../../core/own-words"
import { NODA_LABELS, type Rewrite, parseNodaText } from "./parse"

const TEXT_PATH = join(RAW_CACHE_DIR, "noda-city", "R08bunbetsu.text.txt")
const REWRITES_PATH = join(RAW_CACHE_DIR, "noda-city", "R08bunbetsu.rewrites.json")

describe("parseNodaText(小さな例)", () => {
  it("品名・素材・区分・注意事項の行と、注意事項の続きの行を読む", () => {
    const text = [
      "=== page 1",
      "ごみ分別一覧",
      "【分かりにくい・間違いやすい品目】 ※お問い合わせの多い物を掲載しています。",
      "索引 品名 素材など 分別区分 注意事項",
      "アイロン 不燃 ここは注意事項の一行目で、",
      "二行目に続きます。",
      "圧力鍋 金属製 資源",
      "あ",
      "アダプター 資源",
      "注意事項だけの行。",
      "ご み 分 別",
      "一 覧",
      "●粗大ごみの例の脚注",
      "42",
    ].join("\n")
    expect(parseNodaText(text)).toEqual([
      {
        name: "アイロン",
        label: "不燃",
        cityNote:
          "ここは注意事項の一行目で、二行目に続きます。",
      },
      { name: "圧力鍋（金属製）", label: "資源", cityNote: "" },
      {
        name: "アダプター",
        label: "資源",
        cityNote: "注意事項だけの行。",
      },
    ])
  })

  it("品名のセルが複数の素材の行にまたがる品目(品名の行が素材の行の間に出る)", () => {
    const text = [
      "=== page 2",
      "金属製 資源 注意その一。",
      "園芸用の支柱",
      "プラスチック製 不燃 注意その二。",
      "木製 可燃 注意その三",
      "温度計 電子式 不燃 注意その四。",
      "水銀式 有害 注意その五。",
    ].join("\n")
    expect(parseNodaText(text).map((r) => [r.name, r.label])).toEqual([
      ["園芸用の支柱（金属製）", "資源"],
      ["園芸用の支柱（プラスチック製）", "不燃"],
      ["園芸用の支柱（木製）", "可燃"],
      ["温度計（電子式）", "不燃"],
      ["温度計（水銀式）", "有害"],
    ])
  })

  it("索引のかなを外し、2行の品名と2行の区分をつなぐ", () => {
    const text = [
      "そ 掃除機 不燃",
      "竹刀 可燃 し",
      "ガスコンロ・カセットコンロ・",
      "ガスストーブ 資源 注意その六。",
      "パソコン メーカーによる",
      "自主回収",
      "注意その七。",
    ].join("\n")
    expect(parseNodaText(text)).toEqual([
      { name: "掃除機", label: "不燃", cityNote: "" },
      { name: "竹刀", label: "可燃", cityNote: "" },
      {
        name: "ガスコンロ・カセットコンロ・ガスストーブ",
        label: "資源",
        cityNote: "注意その六。",
      },
      {
        name: "パソコン",
        label: "メーカーによる自主回収",
        cityNote: "注意その七。",
      },
    ])
  })

  it("崩れた行の並びを書き直して読む", () => {
    const text = [
      "カップめんの容器 紙製 プラスチック製 可燃",
      "不燃",
      "蚊取り線香 可燃",
    ].join("\n")
    const rewrites = [
      {
        from: ["カップめんの容器 紙製 プラスチック製 可燃", "不燃"],
        to: ["カップめんの容器 紙製 可燃", "カップめんの容器 プラスチック製 不燃"],
      },
    ]
    expect(() => parseNodaText(text)).toThrow()
    // 書き直しの組が1か所も当たらなければ止める(版が変わったとき)
    expect(() => parseNodaText("蚊取り線香 可燃", rewrites)).toThrow(/0か所/)
    expect(parseNodaText(text, rewrites).map((r) => [r.name, r.label])).toEqual([
      ["カップめんの容器（紙製）", "可燃"],
      ["カップめんの容器（プラスチック製）", "不燃"],
      ["蚊取り線香", "可燃"],
    ])
  })

  it("読めない行は捨てずに例外を投げる", () => {
    // 品名の無い区分だけの行
    expect(() =>
      parseNodaText("アイロン 不燃\n可燃 注意")
    ).toThrow(/品名の無い区分の行/)
    // 品名・素材が3つ以上並ぶ行(セルが1行にまとめられて崩れたもの)
    expect(() => parseNodaText("机 木製 金属製 可燃 資源")).toThrow(
      /切れ目が分からない/
    )
    // 品目より前の区分の無い行
    expect(() => parseNodaText("何かの文\nアイロン 不燃")).toThrow(/品目が無い/)
    // 品名の出ない素材の行
    expect(() => parseNodaText("金属製 資源\nアイロン 不燃")).toThrow(
      /品名の無い素材の行/
    )
    // 素材の並びが表と合わない
    expect(() => parseNodaText("木製 可燃\n園芸用の支柱")).toThrow(
      /素材が表と合わない/
    )
    // 「メーカーによる」の次が「自主回収」でない
    expect(() => parseNodaText("パソコン メーカーによる\n回収")).toThrow(
      /自主回収/
    )
  })
})

const HAS_RAW = existsSync(TEXT_PATH) && existsSync(REWRITES_PATH)
describe.skipIf(!HAS_RAW)(
  "parseNodaText(野田市の PDF のテキスト。原本のキャッシュがあるときだけ)",
  () => {
    const rows = HAS_RAW
      ? parseNodaText(
          readFileSync(TEXT_PATH, "utf8").replace(/^=== pages \d+\n/, ""),
          JSON.parse(readFileSync(REWRITES_PATH, "utf8")) as Rewrite[]
        )
      : []
    const byName = new Map(rows.map((r) => [r.name, r]))
    const get = (name: string) => {
      const r = byName.get(name)
      if (!r) throw new Error(`品目が無い: ${name}`)
      return r
    }

    it("表の行の数・区分・品名", () => {
      expect(rows).toHaveLength(464)
      expect(new Set(rows.map((r) => r.name)).size).toBe(rows.length)
      for (const r of rows) {
        expect(r.name.trim()).not.toBe("")
        expect(NODA_LABELS).toContain(r.label)
      }
      const counts: Record<string, number> = {}
      for (const r of rows) counts[r.label] = (counts[r.label] ?? 0) + 1
      expect(counts).toEqual({
        不燃: 163,
        資源: 154,
        可燃: 71,
        "粗大（不燃）": 23,
        収集しません: 21,
        "粗大（可燃・不燃）": 14,
        有害: 10,
        "粗大（可燃）": 5,
        医療ごみ: 2,
        メーカーによる自主回収: 1,
      })
    })

    it.each([
      // 電池・バッテリー
      ["乾電池", "有害", /34頁/],
      ["充電式電池", "有害", /窓口まで/],
      ["リチウムイオン電池（充電式電池）", "有害", /窓口まで/],
      ["モバイルバッテリー", "有害", /窓口まで/],
      ["ボタン電池", "有害", /窓口まで/],
      ["コイン電池", "有害", /窓口まで/],
      ["バッテリー（自動車用）", "収集しません", /39頁/],
      ["電子たばこ", "不燃", /使い切れない製品/],
      ["ワイヤレスイヤホン", "不燃", /使い切れない製品/],
      // スプレー缶・カセットボンベ・ライター
      ["スプレー缶", "資源", /穴を空けないで/],
      ["ガスボンベ（卓上コンロ用）", "資源", /穴を空けないで/],
      ["プロパンガスボンベ", "収集しません", /専門業者/],
      ["ライター（使い捨て）", "不燃", /中身を使い切って/],
      ["ライター（金属製）", "資源", /中身を使い切って/],
      // 蛍光管・水銀
      ["蛍光管", "有害", /34頁/],
      ["温度計（水銀式）", "有害", /34頁/],
      ["体温計（水銀式）", "有害", /34頁/],
      ["血圧計（水銀式）", "有害", /34頁/],
      ["体温計（電子式）", "不燃", /小型家電持込/],
      // 家電リサイクル法の品目
      ["エアコン", "収集しません", /37頁/],
      ["テレビ", "収集しません", /37頁/],
      ["冷蔵庫・冷凍庫", "収集しません", /37頁/],
      ["洗濯機", "収集しません", /37頁/],
      ["衣類乾燥機", "収集しません", /37頁/],
      ["ワインセラー", "収集しません", /37頁/],
      // パソコン・消火器
      ["パソコン", "メーカーによる自主回収", /PCリサイクル/],
      ["消火器", "収集しません", /39頁/],
      // ふつうの品目
      ["アルバム", "可燃", /セロハン/],
      ["アルバム（ビニール製）", "不燃", /^$/],
      ["スキーブーツ", "不燃", /^$/],
      ["スコップ（金属製）", "資源", /柄の取り外し/],
      ["びん（ガラスびん）（汚れのひどいびん）", "不燃", /7138/],
      ["注射器・注射針（使用済み）", "医療ごみ", /登録が必要/],
      ["ねじ", "資源", /缶詰の缶/],
      ["ブルーレイプレーヤー・レコーダー", "不燃", /小型家電持込/],
      [
        "マット（トイレマット・バスマット・玄関マットなど）（天然素材）",
        "可燃",
        /可燃粗大ごみ/,
      ],
    ] as const)("%s → %s", (name, label, note) => {
      const r = get(name)
      expect(r.label).toBe(label)
      expect(r.cityNote).toMatch(note)
    })
  }
)
