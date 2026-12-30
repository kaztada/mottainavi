import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { RAW_CACHE_DIR } from "../../core/own-words"
import { joinNameLines, NAGATO_LABELS, parseNagatoText } from "./parse"

/** cells.swift で冊子 PDF(令和7年度改定版)から取り出した列ごとの行 */
const CELLS =
  process.env.NAGATO_CELLS ??
  join(RAW_CACHE_DIR, "nagato-city", "nagato-sasshi.custom.txt")

describe("joinNameLines", () => {
  it("文の途中の折り返しはそのままつなぐ", () => {
    expect(joinNameLines(["キッチンワゴン", "（プラスチック・木製）"])).toBe(
      "キッチンワゴン（プラスチック・木製）"
    )
    expect(joinNameLines(["クリーニング後の", "衣類保護ビニール"])).toBe(
      "クリーニング後の衣類保護ビニール"
    )
  })
  it("「）」の後に別の呼び名が続くときは空白で区切る", () => {
    expect(joinNameLines(["アルミ箔（はく）", "アルミホイル"])).toBe(
      "アルミ箔（はく） アルミホイル"
    )
  })
})

describe("parseNagatoText (inline)", () => {
  const fixture = [
    "p24\tR\tN\t660.5\t温度計",
    "p24\tR\tC\t660.5\t燃えない",
    "p24\tR\tN\t643.5\t温度計（水銀）",
    "p24\tR\tC\t647.5\t生活環境課まで",
    "p24\tR\tC\t638.3\tお持ち下さい（拠点）",
    "p24\tR\tN\t620.0\t温風ヒーター",
    "p24\tR\tC\t620.0\t粗大",
    "p24\tL\tN\t761.1\t衣類",
    "p24\tL\tN\t747.0\t（肌着、ストッキング類以外）",
    "p24\tL\tC\t754.0\t資源",
    "p24\tL\tN\t728.5\t衣類乾燥機",
    "p24\tL\tC\t728.5\t家電",
  ].join("\n")

  it("左の表 → 右の表の順に、折り返した品目名と分別区分をつなぐ", () => {
    expect(parseNagatoText(fixture)).toEqual([
      { name: "衣類（肌着、ストッキング類以外）", label: "資源", cityNote: "" },
      { name: "衣類乾燥機", label: "家電", cityNote: "" },
      { name: "温度計", label: "燃えない", cityNote: "" },
      {
        name: "温度計（水銀）",
        label: "生活環境課までお持ち下さい（拠点）",
        cityNote: "",
      },
      { name: "温風ヒーター", label: "粗大", cityNote: "" },
    ])
  })

  it("知らない分別区分は止める", () => {
    expect(() =>
      parseNagatoText("p30\tL\tN\t700\tテレビ\np30\tL\tC\t700\t家電製品")
    ).toThrow(/知らない分別区分/)
  })
  it("書式の違う行は止める", () => {
    expect(() => parseNagatoText("p30 L N 700 テレビ")).toThrow(/読めない行/)
  })
  it("品目の無い分別区分は止める", () => {
    expect(() =>
      parseNagatoText(
        "p30\tL\tN\t700\tテレビ\np30\tL\tC\t700\t家電\np30\tL\tC\t683\t粗大"
      )
    ).toThrow(/品目の無い分別区分/)
  })
  it("どの分別区分にも近くない品目の行は止める", () => {
    expect(() =>
      parseNagatoText("p30\tL\tN\t650\tテレビ\np30\tL\tC\t700\t家電")
    ).toThrow(/合う分別区分が無い/)
  })
})

describe.skipIf(!existsSync(CELLS))("parseNagatoText (冊子の早見表)", () => {
  const rows = existsSync(CELLS)
    ? parseNagatoText(readFileSync(CELLS, "utf8"))
    : []
  const byName = new Map(rows.map((r) => [r.name, r]))
  const labelOf = (name: string) => byName.get(name)?.label

  it("891 品目、分別区分は決まった文字だけ、品目名は空でない", () => {
    expect(rows).toHaveLength(891)
    const set = new Set<string>(NAGATO_LABELS)
    for (const r of rows) {
      expect(set.has(r.label), r.label).toBe(true)
      expect(r.name.trim()).not.toBe("")
      expect(r.cityNote).toBe("")
    }
    expect(byName.size).toBe(891)
  })

  it("分別区分ごとの数", () => {
    const counts: Record<string, number> = {}
    for (const r of rows) counts[r.label] = (counts[r.label] ?? 0) + 1
    expect(counts).toEqual({
      燃える: 310,
      燃えない: 209,
      粗大: 109,
      "燃えない※": 107,
      プラ: 45,
      "資源※": 30,
      処理困難: 29,
      紙: 15,
      古紙類: 13,
      家電: 7,
      衣類: 6,
      資源: 3,
      "プラ※": 2,
      "生活環境課までお持ち下さい（拠点）": 2,
      古紙: 1,
      拠点回収: 1,
      "拠点回収※": 1,
      "メーカー引渡※": 1,
    })
  })

  it("最初と最後の品目", () => {
    expect(rows[0]).toEqual({
      name: "アイスクリーム容器（プラスチック製）",
      label: "プラ",
      cityNote: "",
    })
    expect(rows[rows.length - 1].name).toBe("ワープロ（家庭用）")
  })

  it.each([
    // 電池・バッテリー
    ["乾電池", "燃えない"],
    ["電池", "燃えない※"],
    ["充電式電池", "燃えない※"],
    ["携帯電話（充電池）", "燃えない※"],
    ["ボタン電池", "資源※"],
    ["モバイルバッテリー", "資源※"],
    ["バッテリー", "処理困難"],
    // スプレー缶・ボンベ
    ["スプレー缶（液体）", "燃えない"],
    ["スプレー缶（液体以外）", "資源※"],
    ["殺虫剤スプレー缶", "燃えない"],
    ["塗装スプレー缶（事業活動に係らないもの）", "燃えない"],
    ["カセットボンベ（卓上）", "資源※"],
    ["ガスボンベ（カセットボンベ以外）", "処理困難"],
    // ライター
    ["ガスライター", "燃える"],
    ["使い捨てライター", "燃える"],
    ["ライター（使い捨て）", "燃える"],
    ["チャッカマン", "燃えない"],
    // 蛍光管・水銀
    ["蛍光管（蛍光灯）", "拠点回収※"],
    ["電球（蛍光管ではない）", "燃えない"],
    ["温度計（水銀）", "生活環境課までお持ち下さい（拠点）"],
    ["体温計（水銀）", "生活環境課までお持ち下さい（拠点）"],
    // 家電リサイクル法
    ["テレビ", "家電"],
    ["液晶テレビ", "家電"],
    ["エアコン", "家電"],
    ["洗濯機", "家電"],
    ["衣類乾燥機", "家電"],
    ["冷蔵庫（家庭用）", "家電"],
    ["冷凍庫（家庭用）", "家電"],
    // パソコン
    ["パソコン", "メーカー引渡※"],
    ["パソコンのモニター", "拠点回収"],
    ["パソコンのキーボード", "燃えない※"],
    // 消火器
    ["消火器", "処理困難"],
    // そのほか(折り返し・まぎらわしいもの)
    ["アルミ箔（はく） アルミホイル", "燃える"],
    ["発泡スチロール（電気製品のクッション材など）の容器", "プラ"],
    ["缶（菓子、茶、海苔、粉ミルクなど）", "資源※"],
    ["着物", "資源"],
    ["教科書", "古紙"],
    ["スーツ（背広）", "衣類"],
    ["キャップ（プラスチック製）", "プラ※"],
    ["AC アダプタ（小型家電の附属品）", "燃えない※"],
  ])("%s → %s", (name, label) => {
    expect(labelOf(name)).toBe(label)
  })
})
