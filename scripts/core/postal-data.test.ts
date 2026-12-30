import { readFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { lookupPostal } from "../../src/lib/postal"
import { RegistryFileSchema } from "../../src/lib/schemas"
import { POSTAL_SOURCE_PATH, REGISTRY_PATH } from "./paths"
import { buildBySlug, buildPostalShards, type PostalSourceFile } from "./postal"
import { readKenAllRows } from "./postal-source"

/**
 * コミットしてある対応表(data/postal-codes.json)を、元の郵便番号データと突き合わせる。
 * 対応表が手で書き換わったり更新が漏れたりすると、別の市の分別へ案内してしまうため。
 */
const registry = RegistryFileSchema.parse(
  JSON.parse(readFileSync(REGISTRY_PATH, "utf-8"))
)
const committed = JSON.parse(
  readFileSync(POSTAL_SOURCE_PATH, "utf-8")
) as PostalSourceFile

describe("data/postal-codes.json", () => {
  let expected: Record<string, string>
  beforeAll(() => {
    expected = buildBySlug(readKenAllRows(), registry)
  }, 30_000)

  it("元の郵便番号データから作り直したものと一致する(違えば npm run postal)", () => {
    const slugs = new Set([
      ...Object.keys(expected),
      ...Object.keys(committed.by_slug),
    ])
    const different = [...slugs].filter(
      (s) => expected[s] !== committed.by_slug[s]
    )
    expect(different).toEqual([])
  })

  it("配信ファイルの全番号が、元の自治体に戻る", () => {
    const shards = buildPostalShards(committed.by_slug, registry)
    const want = new Map<string, string[]>()
    for (const [slug, codes] of Object.entries(expected))
      for (const code of codes.split(" "))
        want.set(code, [...(want.get(code) ?? []), slug])
    const wrong = [...want].filter(([code, slugs]) => {
      const shard = shards.get(code.slice(0, 3))
      const got = shard ? lookupPostal(shard, code).map((m) => m.slug) : []
      return got.sort().join() !== slugs.sort().join()
    })
    expect(wrong).toEqual([])
  })

  it.each([
    ["5300001", ["osaka-city"]],
    ["5770001", ["higashiosaka-city"]],
    ["1000001", ["chiyoda-ku"]],
    ["0350001", ["higashidori-village"]],
    ["0350000", ["higashidori-village", "mutsu-city"]],
    // 都道府県をまたぐ番号
    ["6180000", ["oyamazaki-town", "shimamoto-town"]],
  ])("実在の番号 %s は %j", (code, slugs) => {
    const shard = buildPostalShards(committed.by_slug, registry).get(
      code.slice(0, 3)
    )!
    expect(
      lookupPostal(shard, code)
        .map((m) => m.slug)
        .sort()
    ).toEqual(slugs)
  })
})
