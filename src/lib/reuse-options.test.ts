import { describe, expect, it } from "vitest"
import {
  getNationalReuseCategories,
  getReuseCategories,
  getSupportedEntries,
} from "./data"

const slugs = getSupportedEntries().map((e) => e.slug)

describe("手放し導線(data-model.md §13)", () => {
  it("ほかの自治体だけの選択肢を出さない", () => {
    for (const slug of slugs)
      for (const c of getReuseCategories(slug))
        for (const o of c.options)
          expect([undefined, slug], `${slug}: ${o.title_ja}`).toContain(
            o.municipality_id
          )
  })

  it("未対応のページには全国共通だけを出し、最初に開く「家具」がある", () => {
    const national = getNationalReuseCategories()
    expect(national.flatMap((c) => c.options).every((o) => !o.municipality_id)).toBe(true)
    expect(national.map((c) => c.id)).toContain("furniture")
  })

  // 市のホームでは品目を選ばずにカードを読むので、電池の扱いは本文に要る
  it("小型家電の自治体の回収は、日英とも本文に電池の扱いがある", () => {
    for (const slug of slugs) {
      const c = getReuseCategories(slug).find((c) => c.id === "small-appliance")
      for (const o of c?.options.filter((o) => o.municipality_id) ?? []) {
        expect(o.desc_ja, `${slug}: ${o.title_ja}`).toMatch(/電池|バッテリー/)
        expect(o.desc_en, `${slug}: ${o.title_en}`).toMatch(/batter/i)
      }
    }
  })

  it("宅配回収を無条件に無料と書かない", () => {
    for (const slug of slugs)
      for (const o of getReuseCategories(slug).flatMap((c) => c.options))
        if (/宅配/.test(o.title_ja) && o.municipality_id)
          expect(o.money, `${slug}: ${o.title_ja}`).toBe("varies")
  })
})
