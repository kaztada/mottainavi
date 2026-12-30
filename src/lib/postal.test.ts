import { describe, expect, it } from "vitest"
import {
  isPostalShard,
  lookupPostal,
  normalizePostalCode,
  postalShardUrl,
} from "./postal"

describe("normalizePostalCode", () => {
  it("7桁の半角数字はそのまま", () => {
    expect(normalizePostalCode("5300001")).toBe("5300001")
  })
  it("ハイフン・〒・空白を外す", () => {
    expect(normalizePostalCode("530-0001")).toBe("5300001")
    expect(normalizePostalCode("〒530-0001")).toBe("5300001")
    expect(normalizePostalCode(" 530 0001 ")).toBe("5300001")
  })
  it("全角の数字とハイフン(日本語入力の長音記号も)を受け付ける", () => {
    expect(normalizePostalCode("５３０－０００１")).toBe("5300001")
    expect(normalizePostalCode("５３０ー０００１")).toBe("5300001")
    expect(normalizePostalCode("530‐0001")).toBe("5300001")
  })
  it("7桁にならなければ null", () => {
    expect(normalizePostalCode("")).toBeNull()
    expect(normalizePostalCode("530")).toBeNull()
    expect(normalizePostalCode("53000012")).toBeNull()
    expect(normalizePostalCode("530-000a")).toBeNull()
    expect(normalizePostalCode("大阪市")).toBeNull()
    expect(normalizePostalCode(" ".repeat(13) + "53000012")).toBeNull()
  })
  it("丸数字・上付きの数字は数字とみなさない", () => {
    expect(normalizePostalCode("530-000¹")).toBeNull()
    expect(normalizePostalCode("⑩0-0001")).toBeNull()
  })
})

describe("lookupPostal", () => {
  const shard = {
    m: [
      ["mutsu-city", "青森県", "むつ市", "Mutsu City", 0],
      ["higashidori-village", "青森県", "東通村", "Higashidori Village", 0],
      ["osaka-city", "大阪府", "大阪市", "Osaka City", 1],
    ] as [string, string, string, string, 0 | 1][],
    z: { "0000": [0, 1], "0001": [2] },
  }
  it("下4桁で引く。2つ以上の自治体にまたがる番号は全部返す", () => {
    expect(lookupPostal(shard, "0350000").map((m) => m.slug)).toEqual([
      "mutsu-city",
      "higashidori-village",
    ])
    expect(lookupPostal(shard, "0350001")).toEqual([
      {
        slug: "osaka-city",
        pref: "大阪府",
        name_ja: "大阪市",
        name_en: "Osaka City",
        supported: true,
      },
    ])
  })
  it("無ければ空", () => {
    expect(lookupPostal(shard, "0359999")).toEqual([])
  })
})

describe("isPostalShard", () => {
  const m = [["osaka-city", "大阪府", "大阪市", "Osaka City", 1]]
  it.each([
    [{ m, z: { "0001": [0] } }, true],
    [{ m: [], z: {} }, true],
    [{}, false],
    [null, false],
    [{ z: [] }, false],
    [{ m, z: [] }, false],
    [{ m: [["osaka-city"]], z: {} }, false],
    [{ m, z: { "0001": [1] } }, false],
    [{ m, z: { "0001": [] } }, false],
    [{ m, z: { "1": [0] } }, false],
  ])("%j → %s", (data, ok) => {
    expect(isPostalShard(data)).toBe(ok)
  })
})

describe("postalShardUrl", () => {
  it("上3桁のファイル", () => {
    expect(postalShardUrl("530", "abc")).toBe("/data/postal/530.json?v=abc")
  })
})
