import { readFileSync } from "node:fs"
import { join } from "node:path"
import ExcelJS from "exceljs"
import { describe, expect, it } from "vitest"
import { parseCsv } from "../core/csv"
import { type OwnWordsRule, findCopiedPhrases, ownWordsNote } from "../core/own-words"
import { CACHE_DIR } from "../core/paths"
import type { StandardCsvAdapter } from "../core/standard-csv"
import { AKITA_RULES, akitaCityAdapter } from "./akita-city"
import { parseAkitaPage } from "./akita-city/parse"
import { HITACHINAKA_RULES, hitachinakaCityAdapter } from "./hitachinaka-city"
import { hitachinakaLabel } from "./hitachinaka-city/parse"
import { TAISHI_RULES, osakaTaishiTownAdapter } from "./osaka-taishi-town"
import { parseTaishiXlsx } from "./osaka-taishi-town/parse"
import { TAKARAZUKA_RULES, takarazukaCityAdapter } from "./takarazuka-city"
import { normalizeTakarazukaName } from "./takarazuka-city/parse"
import { NISHIO_RULES, nishioCityAdapter, nishioCityConfig } from "./nishio-city"
import { NODA_RULES, nodaCityAdapter } from "./noda-city"
import { TOYAMA_RULES, toyamaCityAdapter } from "./toyama-city"
import { parseToyamaPage } from "./toyama-city/parse"

/**
 * 利用条件の表記が無い7市町(docs/data-model.md「利用条件の表記が無い自治体」)。
 * 市の注意書きの文は写さず、品目名・区分と自分の言葉の文だけをコミットしている。
 * 原本(data/cache/raw/)はリポジトリに無いので、ここでは読み取りの形と、コミットした CSV の形を確かめる。
 */
const NAMES_ONLY: [StandardCsvAdapter, string, readonly OwnWordsRule[]][] = [
  [toyamaCityAdapter, "162019", TOYAMA_RULES],
  [akitaCityAdapter, "052019", AKITA_RULES],
  [takarazukaCityAdapter, "282146", TAKARAZUKA_RULES],
  [hitachinakaCityAdapter, "082210", HITACHINAKA_RULES],
  [osakaTaishiTownAdapter, "273813", TAISHI_RULES],
  [nodaCityAdapter, "122084", NODA_RULES],
  [nishioCityAdapter, "232131", NISHIO_RULES],
]

describe("コミットした品目名・区分だけの CSV", () => {
  it.each(NAMES_ONLY.map(([a, code]) => [a.slug, a, code] as const))("%s", (slug, adapter, code) => {
    const csv = readFileSync(join(CACHE_DIR, `${slug}.csv`), "utf-8")
    const rows = parseCsv(csv)
    expect(rows[0]).toEqual(["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"])
    for (const r of rows.slice(1)) {
      expect(r).toHaveLength(5)
      expect(r[0]).toBe(code)
      expect(r[2]).not.toBe("")
      // すべての区分が設定の区分 ID に当たる
      expect(adapter.resolveCategoryId(r[3])).not.toBeNull()
    }
    expect(rows.length - 1).toBeGreaterThanOrEqual(adapter.expectedMinItems)
  })
})

describe("規則の文は市の言い回しを写さない", () => {
  // 市の注意書きに似せて作った文(実在の文ではない)。規則が当たり、出力に長い切れ目が残らないことを見る
  const SAMPLES: Record<string, string[]> = {
    "toyama-city": ["電池は必ず抜いてから燃やせないごみへお出しください", "プラス極とマイナス極にテープを貼り絶縁してください"],
    "akita-city": ["電池は外して金属類へ出してください", "SR、PR、LRのボタン電池は回収協力店へお持ちください"],
    "takarazuka-city": ["電池を抜いてから小型不燃ごみに出してください", "ボタン電池回収ボックスへお願いします"],
    "hitachinaka-city": ["電池は外して資源物【使用済み乾電池】に出してください", "電極をテープで絶縁してから出してください"],
    "osaka-taishi-town": ["電池は抜いてから粗大ごみに出してください", "取り外した電池は役場窓口へお持ちください"],
    "noda-city": ["中身を使い切って、穴を空けないで資源回収で出してください", "紙などに包んで「包丁在中」と書いて出してください"],
    "nishio-city": ["刃の部分は危ないので紙などに包むこと", "中身は使い切ること、穴は開けなくてよいです"],
  }
  const WITH_RULES = NAMES_ONLY.filter(([, , rules]) => rules.length > 0)
  it.each(WITH_RULES.map(([a, , rules]) => [a.slug, rules] as const))("%s", (slug, rules) => {
    const city = SAMPLES[slug]
    const ours = city.map((n) => ownWordsNote(rules, n))
    for (const o of ours) expect(o).not.toBe("")
    expect(findCopiedPhrases(city, ours, 12)).toEqual([])
  })
})

describe("西尾市: 電池・スプレー缶・ライターに注意文言がある", () => {
  it.each(["乾電池", "モバイルバッテリー", "スプレー缶", "カセットボンベ", "ライター(使い捨て）", "花火", "包丁等の刃物"])("%s", (n) => {
    const row = parseCsv(readFileSync(join(CACHE_DIR, "nishio-city.csv"), "utf-8")).find((r) => r[2] === n)
    expect(row).toBeDefined()
    expect(row?.[4] || nishioCityConfig.itemNotes?.[n]).toBeTruthy()
  })
})

describe("読み取り", () => {
  it("富山市: h3 の品目名と、直後の dl の分別区分・留意事項", () => {
    const html = `<h3>分別区分</h3><dl><dt>分別区分</dt><dd>説明</dd></dl>
      <h3>アイロン</h3><dl><dt>分別区分</dt><dd>不燃</dd><dt>留意事項</dt><dd><p>コードは</p><p>束ねる</p></dd></dl>
      <h3>見出しだけ</h3>`
    expect(parseToyamaPage(html)).toEqual([{ name: "アイロン", label: "不燃", cityNote: "コードは 束ねる" }])
    expect(() => parseToyamaPage("<h3>空</h3><dl><dt>分別区分</dt><dd></dd></dl>")).toThrow("分別区分が空")
  })
  it("秋田市: 見出しが「品名・分別」の表の3列", () => {
    const html = `<table><thead><tr><th>品名</th><th>分別</th><th>注意点</th></tr></thead>
      <tbody><tr><td>アイロン</td><td>金属類</td><td>コードは<br>束ねる</td></tr></tbody></table>
      <table><tr><th>別の表</th></tr><tbody><tr><td>x</td></tr></tbody></table>`
    expect(parseAkitaPage(html)).toEqual([{ name: "アイロン", label: "金属類", cityNote: "コードは 束ねる" }])
  })
  it("宝塚市: 半角かっこと空白を全角かっこにそろえる", () => {
    expect(normalizeTakarazukaName("植木の幹( 2m以内 )")).toBe("植木の幹（2m以内）")
  })
  it("ひたちなか市: 資源物は小分類と合わせ、但し書きを外す", () => {
    expect(hitachinakaLabel("資源物", "空き缶")).toBe("資源物【空き缶】")
    expect(hitachinakaLabel("資源物", "古布(注釈)雨の日は出せません")).toBe("資源物【古布】")
    expect(hitachinakaLabel("粗大ごみ（不燃）", "")).toBe("粗大ごみ(不燃)")
    expect(() => hitachinakaLabel("資源物", "")).toThrow("小分類が空")
  })
  it("太子町: 表題と見出しの行を飛ばし、区分の末尾の「。」を外す", async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet("あ")
    ws.getCell("B1").value = "ごみの分別表"
    ws.mergeCells("B1:C1")
    ws.addRow(["", "品目", "分別区分", "ごみの出し方"])
    ws.addRow(["あ", "アイロン", "粗大ごみ。", "コードは束ねる"])
    ws.addRow([])
    const buf = await wb.xlsx.writeBuffer()
    expect(await parseTaishiXlsx(buf as ArrayBuffer)).toEqual([
      { name: "アイロン", label: "粗大ごみ", cityNote: "コードは束ねる" },
    ])
  })
})
