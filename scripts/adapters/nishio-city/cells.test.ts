import { describe, expect, it } from "vitest"
import { parseNishioCells } from "./cells"

/** 文字の位置の行を作る(x は列の左端、y は行の高さの中ほど) */
const chars = (x: number, y: number, s: string) =>
  [...s].map((ch, i) => `${x + i * 10} ${y - 5} ${x + i * 10 + 9} ${y + 5} ${ch}`)

describe("parseNishioCells(罫線と文字の位置から行を作る)", () => {
  const page = (n: number, body: string[]) => [`=== page ${n} rules 700.0,680.0,660.0,640.0`, ...body]
  const build = (label: string) => [
    "=== pages 3",
    "=== page 1 rules ",
    ...chars(100, 500, "説明"),
    "=== page 2 rules ",
    ...chars(100, 500, "説明"),
    ...page(3, [
      ...chars(100, 690, "品目"),
      ...chars(220, 690, "分別区分"),
      ...chars(100, 670, "花火"),
      ...chars(220, 670, label),
      ...chars(300, 673, "一行目"),
      ...chars(300, 665, "二行目"),
      ...chars(100, 650, "あ～"),
    ]),
  ].join("\n")
  const text = build("粗大")
  it("品目名・区分・出し方の列に分け、見出しの行は飛ばす", () => {
    expect(parseNishioCells(text)).toEqual([{ name: "花火", label: "粗大", cityNote: "一行目二行目" }])
  })
  it("知らない区分は止める", () => {
    expect(() => parseNishioCells(build("粗小"))).toThrow(/知らない区分/)
  })
})
