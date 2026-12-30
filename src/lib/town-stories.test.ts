import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { getCategories, getRegistry, getTownCard, getTownStories } from "./data"
import {
  TownFeaturesFileSchema,
  TownStoriesFileSchema,
  assertTownStories,
  pickTownCard,
} from "./town-stories"

const read = (name: string) =>
  JSON.parse(readFileSync(`data/${name}`, "utf-8")) as unknown
const stories = TownStoriesFileSchema.parse(read("town-stories.json"))
const features = TownFeaturesFileSchema.parse(read("town-features.json"))
const check = (s = stories, f = features) =>
  assertTownStories(s, f, getRegistry(), getCategories)

describe("まちの特徴と事例のデータ", () => {
  it("いまのデータは、レジストリ・区分と食い違わない", () => {
    expect(() => check()).not.toThrow()
  })

  it("根拠の区分がなくなったら止まる", () => {
    const f = { ...features["osaka-city"], category_ids: ["nakunatta"] }
    expect(() => check(stories, { "osaka-city": f })).toThrow("nakunatta")
  })

  it("未対応の自治体の特徴・知らない事例・知らない街を拒否する", () => {
    const f = features["osaka-city"]
    expect(() => check(stories, { "kyoto-city": f })).toThrow("kyoto-city")
    expect(() =>
      check(stories, { "osaka-city": { ...f, story: "nai" } })
    ).toThrow("nai")
    expect(() => check([{ ...stories[0], slug: "nai-city" }], {})).toThrow(
      "nai-city"
    )
  })
})

describe("カードに出す事例", () => {
  it("特徴につなげた事例を出す", () => {
    const card = getTownCard("osaka-city")
    expect(card?.feature?.ja).toBe(features["osaka-city"].ja)
    expect(card?.story.id).toBe(features["osaka-city"].story)
  })

  it("特徴を書いていない自治体は、事例だけを出す", () => {
    const card = pickTownCard("osaka-city", getTownStories(), {})
    expect(card?.feature).toBeNull()
    expect(card?.story.id).toBe(stories[0].id)
  })

  it("自分の街の事例は出さない", () => {
    const card = pickTownCard(stories[0].slug, getTownStories(), {})
    expect(card?.story.id).toBe(stories[1].id)
  })
})
