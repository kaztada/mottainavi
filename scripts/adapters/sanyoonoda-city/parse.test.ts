import { describe, expect, it } from "vitest"
import { NOT_COLLECTED, parseSanyoonodaHtml } from "./parse"

const head = `<tr><td>音順</td><td>品目（山陽小野田市）</td><td>分別</td><td>注意事項</td></tr>`
const row = (n: string, l: string, note: string) => `<tr><td>　</td><td>${n}</td><td>${l}</td><td>${note}</td></tr>`
const page = (rows: string[]) => `<table>${head}${rows.join("")}</table>`
const many = (extra: string[]) => page([...extra, ...Array.from({ length: 560 }, (_, i) => row(`品目${i}`, "燃やせるごみ", "　"))])

describe("parseSanyoonodaHtml", () => {
  it("品目・分別・注意事項を読み、改行は空白でつなぐ", () => {
    const r = parseSanyoonodaHtml(many([row("ライター", "燃やせないごみ", "ガスを抜いて<br>\n「危険ごみ」と表示")]))
    expect(r[0]).toEqual({ name: "ライター", label: "燃やせないごみ", cityNote: "ガスを抜いて 「危険ごみ」と表示" })
    expect(r).toHaveLength(561)
  })
  it("分別が空で収集しない品目は「市では収集不可」にする", () => {
    const r = parseSanyoonodaHtml(many([row("消火器", "　", "市では収集不可<br>販売店・専門業者へご相談を")]))
    expect(r[0].label).toBe(NOT_COLLECTED)
  })
  it("分別が空で、収集しない品目でもなければ止める", () => {
    expect(() => parseSanyoonodaHtml(many([row("なぞ", "　", "　")]))).toThrow(/分別が空/)
  })
  it("表が読めなければ止める", () => {
    expect(() => parseSanyoonodaHtml(page([row("a", "燃やせるごみ", "")]))).toThrow(/表が読めません/)
  })
})
