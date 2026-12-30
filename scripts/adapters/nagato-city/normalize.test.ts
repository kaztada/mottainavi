import { describe, expect, it } from "vitest"
import { normalizeNagatoRows } from "."

describe("normalizeNagatoRows(区分の※と電池)", () => {
  it("※は外して、拠点回収にも出せることを注意文言にする", () => {
    const [r] = normalizeNagatoRows([{ name: "新聞", label: "古紙※", cityNote: "しばる。" }])
    expect(r.label).toBe("古紙")
    expect(r.cityNote).toMatch(/^しばる。支所などの拠点回収/)
  })
  it("「資源※」はビン缶ペットにする", () => {
    expect(normalizeNagatoRows([{ name: "空き缶", label: "資源※", cityNote: "" }])[0].label).toBe("ビン缶ペット")
  })
  it("電池だけの品目は電池類にし、拠点回収の文は付けない", () => {
    const [r] = normalizeNagatoRows([{ name: "モバイルバッテリー", label: "資源※", cityNote: "" }])
    expect(r).toEqual({ name: "モバイルバッテリー", label: "電池類", cityNote: "" })
  })
})
