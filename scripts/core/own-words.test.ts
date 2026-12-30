import { describe, expect, it } from "vitest"
import { parseCsv } from "./csv"
import {
  type OwnWordsRule,
  findCopiedPhrases,
  notesOfCsv,
  ownWordsNote,
  toNamesOnlyCsv,
} from "./own-words"

const RULES: OwnWordsRule[] = [
  { test: /(\d+)cm/, note: (m) => `${m[1]}cmを超えるものは粗大ごみです。` },
  { test: /電池/, note: "電池は外して出します。" },
  { test: /乾電池/, note: "電池は外して出します。" },
  { test: /(\d+)m2/, note: (m) => `${m[1]}平方メートルまでです。` },
]

describe("ownWordsNote(市の注意書きに当たった規則の文だけを並べる)", () => {
  it("当たった規則の文を、規則の順に、重複なく並べる", () => {
    expect(ownWordsNote(RULES, "乾電池を抜いてから。長さ50cmまで")).toBe(
      "50cmを超えるものは粗大ごみです。電池は外して出します。"
    )
  })
  it("当たらなければ空文字(市の文はどこにも残らない)", () => {
    expect(ownWordsNote(RULES, "よく洗ってから出してください")).toBe("")
    expect(ownWordsNote(RULES, "")).toBe("")
  })
  it("全角の数字や㎡は NFKC でそろえてから当てる", () => {
    expect(ownWordsNote(RULES, "面積５㎡以内")).toBe("5平方メートルまでです。")
  })
})

describe("toNamesOnlyCsv(品目名・区分・自分の文だけの CSV)", () => {
  it("市の注意書きは出力に入らない", () => {
    const csv = toNamesOnlyCsv(
      "000000",
      [
        { name: "ゲーム機", label: "不燃", cityNote: "内蔵の乾電池は必ず抜いてください" },
        { name: "雑誌", label: "古紙", cityNote: "ひもで十文字にしばってください" },
      ],
      RULES
    )
    const rows = parseCsv(csv)
    expect(rows[0]).toEqual(["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"])
    expect(rows.slice(1)).toEqual([
      ["000000", "", "ゲーム機", "不燃", "電池は外して出します。"],
      ["000000", "", "雑誌", "古紙", ""],
    ])
    expect(csv).not.toContain("必ず抜いてください")
    expect(csv).not.toContain("十文字")
    expect(notesOfCsv(csv)).toEqual(["電池は外して出します。", ""])
  })
})

describe("findCopiedPhrases(市の言い回しを写していないか)", () => {
  it("決まった長さ以上の切れ目がそのまま入っていれば返す", () => {
    expect(
      findCopiedPhrases(
        ["スプレー缶は中身を使い切ってから穴をあけずに出してください。"],
        ["スプレー缶は中身を使い切ってから穴をあけずに出してください"],
        12
      )
    ).toEqual(["スプレー缶は中身を使い切ってから穴をあけずに出してください"])
  })
  it("言い換えた文は写したと数えない", () => {
    expect(
      findCopiedPhrases(
        ["スプレー缶は中身を使い切ってから穴をあけずに出してください。"],
        ["使い切ってから、穴を開けずに出します。"],
        12
      )
    ).toEqual([])
  })
  it("区分名などの決まった語を除いた残りが短ければ数えない", () => {
    expect(
      findCopiedPhrases(
        ["ブラシの部分はその他のプラスチック容器へ"],
        ["ブラシの部分はその他のプラスチック容器へ"],
        12,
        ["その他のプラスチック容器"]
      )
    ).toEqual([])
  })
})
