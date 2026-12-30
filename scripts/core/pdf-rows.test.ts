import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { RAW_CACHE_DIR, rowsFetchSource, toRowsCsv } from "./own-words"
import { checkAllPages, pdfExtractCommand, pdfTextPath } from "./pdf-rows"

describe("pdfTextPath・pdfExtractCommand(PDF から取り出したテキストの置き場所と、取り出しの案内)", () => {
  it("共通の取り出しは、PDF の名前に .<mode>.txt を付けた場所", () => {
    const src = { slug: "x-city", pdfFile: "list.PDF", mode: "lines" as const }
    expect(pdfTextPath(src)).toBe(join(RAW_CACHE_DIR, "x-city", "list.lines.txt"))
    const cmd = pdfExtractCommand(src)
    expect(cmd).toContain("scripts/tools/pdf-text.swift")
    expect(cmd).toContain(`lines ${join(RAW_CACHE_DIR, "x-city", "list.PDF")} > ${pdfTextPath(src)}`)
  })
  it("自治体ごとの Swift は .custom.txt", () => {
    const src = { slug: "x-city", pdfFile: "a.pdf", mode: { custom: "scripts/adapters/x-city/cells.swift" } }
    expect(pdfTextPath(src)).toBe(join(RAW_CACHE_DIR, "x-city", "a.custom.txt"))
    expect(pdfExtractCommand(src)).toContain("scripts/adapters/x-city/cells.swift")
  })
})

describe("toRowsCsv(行を国の標準形式の CSV にする)", () => {
  it("注意点は note で決め、カンマや引用符はくくる", () => {
    const csv = toRowsCsv("123456", [{ name: "a,b", label: "可燃", cityNote: "市の文" }], (r) => `自分の"文"(${r.label})`)
    expect(csv).toBe('"全国地方公共団体コード","ID","品目","分別区分","注意点"\n"123456","","a,b","可燃","自分の""文""(可燃)"\n')
  })
})

describe("checkAllPages(ページの欠けを止める)", () => {
  it("1〜N ページがそろっていれば通す", () => {
    expect(() => checkAllPages("x", "=== pages 2\n=== page 1\na\n=== page 2\nb\n")).not.toThrow()
  })
  it("本文の無いページがあれば止める", () => {
    expect(() => checkAllPages("x", "=== pages 2\n=== page 1\na\n=== page 2\n\n")).toThrow(/2ページ目の本文/)
  })
  it("欠けていれば止める", () => {
    expect(() => checkAllPages("x", "=== pages 3\n=== page 1\na\n=== page 3\nb\n")).toThrow(/欠けて/)
  })
  it("ページ数の行が無ければ止める", () => {
    expect(() => checkAllPages("x", "=== page 1\na\n")).toThrow(/pages N/)
  })
})

describe("rowsFetchSource の minRows(行が少なければ CSV を書く前に止める)", () => {
  it("読めた行が下限より少なければ止める", async () => {
    const fetch = rowsFetchSource({
      slug: "zz-minrows-test",
      lgCode: "000000",
      minRows: 5,
      loadRows: async () => [{ name: "品目", label: "区分", cityNote: "" }],
      note: () => "",
    })
    await expect(fetch({ refresh: true })).rejects.toThrow(/1 件で、5 件より少ない/)
  })
})
