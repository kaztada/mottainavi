import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { RAW_CACHE_DIR } from "../../core/own-words"
import { NISHIO_LABELS, parseNishioText } from "./parse"

const TEXT_PATH =
  join(RAW_CACHE_DIR, "nishio-city", "bunbetuhyou.2026.07.text.txt")

const GANBATTE = "がんばって分別したけど燃やすしかないごみ"

describe("parseNishioText(小さな例)", () => {
  it("列ごとに並ぶページ(品目 → 区分 → 出し方)を読む", () => {
    const text = [
      "=== page 1",
      "分別区分 出し方について",
      "粗大",
      "=== page 4",
      "い",
      "アンテナ（テレビ用）",
      "い～",
      "品目",
      "椅子(金属製） 椅子(木製・プラ製）",
      "衣類乾燥機",
      "資源物",
      "「小型家電」",
      "分別区分",
      "粗大",
      "粗大",
      "特定家電",
      "出し方・ワンポイント",
      "注意の文その一",
    ].join("\n")
    expect(parseNishioText(text)).toEqual([
      {
        name: "アンテナ（テレビ用）",
        label: "資源物「小型家電」",
        cityNote: "",
      },
      { name: "椅子(金属製）", label: "粗大", cityNote: "" },
      { name: "椅子(木製・プラ製）", label: "粗大", cityNote: "" },
      { name: "衣類乾燥機", label: "特定家電", cityNote: "" },
    ])
  })

  it("品目と区分が交互に並ぶページと、折り返した品目名を読む", () => {
    const text = [
      "=== page 3",
      "あ",
      "ごみと資源物 分け方",
      "あ～",
      "品目",
      "分別区分 アイスピック",
      "燃えないごみ",
      "「その他不燃ごみ」",
      "アクセサリー",
      "(指輪・ネックレスなど）",
      "資源物",
      "「大部分が金属」",
      "足元マット",
      "がんばって",
      "分別したけど",
      "燃やすしかないごみ",
      "出し方・ワンポイント",
      "注意の文その二",
    ].join("\n")
    expect(parseNishioText(text).map((r) => [r.name, r.label])).toEqual([
      ["アイスピック", "燃えないごみ「その他不燃ごみ」"],
      ["アクセサリー(指輪・ネックレスなど）", "資源物「大部分が金属」"],
      ["足元マット", GANBATTE],
    ])
  })

  it("品目名と区分が1行にまとまっていても分ける", () => {
    const text = [
      "=== page 5",
      "エンジンオイル 処理困難物",
      "オイル オイルヒーター",
      "粗大",
      "資源物",
      "「小型家電」",
    ].join("\n")
    expect(parseNishioText(text).map((r) => [r.name, r.label])).toEqual([
      ["エンジンオイル", "処理困難物"],
      ["オイル", "粗大"],
      ["オイルヒーター", "資源物「小型家電」"],
    ])
  })

  it("知らない区分は例外にする", () => {
    const text = [
      "=== page 5",
      "なにか",
      "資源物",
      "「新しい区分」",
      "べつの品目",
      "粗大",
    ].join("\n")
    expect(() => parseNishioText(text)).toThrow(/区分として読めません/)
  })

  it("品目と区分の数が合わなければ例外にする", () => {
    const text = ["=== page 5", "品目A", "品目B", "粗大"].join("\n")
    expect(() => parseNishioText(text)).toThrow(/数が合いません/)
  })

  it("区分の語の並びが崩れていたら例外にする", () => {
    const text = [
      "=== page 5",
      "品目A",
      "粗大",
      "品目B",
      "がんばって",
      "分別したけど",
      "粗大",
    ].join("\n")
    expect(() => parseNishioText(text)).toThrow()
  })

  it("出し方の欄に区分の語が残っていたら例外にする", () => {
    const text = [
      "=== page 5",
      "品目A",
      "粗大",
      "出し方・ワンポイント",
      "資源物",
      "なにかの文",
    ].join("\n")
    expect(() => parseNishioText(text)).toThrow(/出し方の欄/)
  })
})

describe.skipIf(!existsSync(TEXT_PATH))(
  "parseNishioText(令和8年4月作成版のテキスト)",
  () => {
    const rows = existsSync(TEXT_PATH)
      ? parseNishioText(readFileSync(TEXT_PATH, "utf8").replace(/^=== pages \d+\n/, ""))
      : []
    const byName = new Map(rows.map((r) => [r.name, r]))
    const labelOf = (name: string) => {
      const r = byName.get(name)
      if (!r) throw new Error(`品目がありません: ${name}`)
      return r.label
    }

    it("品目の数", () => {
      expect(rows).toHaveLength(590)
      expect(byName.size).toBe(590)
    })

    it("区分はすべて決まった表記", () => {
      const allowed = new Set<string>(NISHIO_LABELS)
      for (const r of rows) expect(allowed.has(r.label), r.label).toBe(true)
    })

    it("品目名が空でなく、区分や見出しの語が混ざっていない", () => {
      for (const r of rows) {
        expect(r.name.trim(), JSON.stringify(r)).not.toBe("")
        expect(r.name).not.toMatch(
          /資源物|燃えないごみ|がんばって|分別したけど|燃やすしかないごみ|^粗大$|処理困難物|特定家電|品目|分別区分|ワンポイント|～|^[ぁ-ん]$|\s/
        )
      }
    })

    it("区分ごとの数", () => {
      const counts: Record<string, number> = {}
      for (const r of rows) counts[r.label] = (counts[r.label] ?? 0) + 1
      expect(counts).toEqual({
        [GANBATTE]: 131,
        "資源物「プラスチック資源」": 72,
        "資源物「空き缶」": 12,
        "資源物「空きびん」": 12,
        "資源物「大部分が金属」": 31,
        "資源物「スプレー缶」": 4,
        "資源物「小型家電」": 74,
        "資源物「紙類」": 26,
        "資源物「拠点」": 14,
        "資源物「布類」": 13,
        "燃えないごみ「その他不燃ごみ」": 51,
        "燃えないごみ「埋立」": 34,
        粗大: 82,
        処理困難物: 26,
        特定家電: 8,
      })
    })

    it("最初と最後の品目", () => {
      expect(rows[0]).toMatchObject({
        name: "アイスピック",
        label: "燃えないごみ「その他不燃ごみ」",
      })
      expect(rows[rows.length - 1]).toMatchObject({
        name: "割りばし",
        label: GANBATTE,
      })
    })

    // PDF のページ画像と照らし合わせた品目
    it.each([
      // 電池・バッテリー
      ["乾電池", "資源物「拠点」"],
      ["電池", "資源物「拠点」"],
      ["充電式電池", "資源物「拠点」"],
      ["ボタン電池", "資源物「拠点」"],
      ["モバイルバッテリー", "資源物「拠点」"],
      ["リチウムイオンバッテリー", "資源物「拠点」"],
      ["バッテリー（自動車・二輪車等）", "処理困難物"],
      // スプレー缶・カセットボンベ
      ["スプレー缶", "資源物「スプレー缶」"],
      ["エアゾール缶", "資源物「スプレー缶」"],
      ["カセットボンベ", "資源物「スプレー缶」"],
      ["塗料容器（スプレー缶）", "資源物「スプレー缶」"],
      ["殺虫剤", "処理困難物"],
      // ライター
      ["ライター（金属製）", "資源物「大部分が金属」"],
      ["ライター(使い捨て）", GANBATTE],
      ["使い捨てライター（プラ製）", GANBATTE],
      // 蛍光管・水銀
      ["蛍光管", "資源物「拠点」"],
      ["電球", "燃えないごみ「埋立」"],
      ["グローランプ（点灯管）", "燃えないごみ「埋立」"],
      ["温度計（水銀製）", "資源物「拠点」"],
      ["体温計（水銀）", "資源物「拠点」"],
      ["体温計（電子）", "資源物「小型家電」"],
      // 家電リサイクル法の家電
      ["エアコン", "特定家電"],
      ["テレビ", "特定家電"],
      ["液晶テレビ", "特定家電"],
      ["冷蔵庫", "特定家電"],
      ["冷凍庫", "特定家電"],
      ["洗濯機", "特定家電"],
      ["衣類乾燥機", "特定家電"],
      ["乾燥機（衣類）", "特定家電"],
      ["乾燥機（食器）", "資源物「小型家電」"],
      ["アンテナ（テレビ用）", "資源物「小型家電」"],
      // パソコン・携帯
      ["パソコン", "資源物「小型家電」"],
      ["ノート型パソコン", "資源物「小型家電」"],
      ["キーボード（パソコン）", "資源物「小型家電」"],
      ["スマートフォン", "資源物「小型家電」"],
      ["携帯電話", "資源物「小型家電」"],
      // 消火器・燃料など
      ["消火器", "処理困難物"],
      ["ガソリン", "処理困難物"],
      ["灯油", "処理困難物"],
      ["エンジンオイル", "処理困難物"],
      ["オイル", "処理困難物"],
      ["オイルヒーター", "資源物「小型家電」"],
      // そのほか(1行に2品目がまとまっていた行・折り返し)
      ["アクセサリー(指輪・ネックレスなど）", "資源物「大部分が金属」"],
      ["椅子(金属製）", "粗大"],
      ["ウォーターサーバーのボトル", "資源物「プラスチック資源」"],
      ["浮き輪", "資源物「プラスチック資源」"],
      ["スプリングマットレス", "粗大"],
      ["花火", GANBATTE],
    ])("%s は %s", (name, label) => {
      expect(labelOf(name)).toBe(label)
    })
  }
)
