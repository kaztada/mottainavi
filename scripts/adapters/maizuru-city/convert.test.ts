import { describe, expect, it } from "vitest"
import { parseCsv } from "../../core/csv"
import { toStandardCsv } from "./convert"
import { HIDDEN_ROWS, dropHiddenRows, noteFromCity } from "./index"

const HEAD =
  "レコード番号,ID,ごみの品目,分別区分,注意点,料金種別,料金,料金備考,備考\r\n"

describe("toStandardCsv(舞鶴市の CSV → 標準形式の見出し)", () => {
  it("見出しを標準形式に直し、品目・区分・注意点をそのまま残す", () => {
    const rows = parseCsv(
      toStandardCsv(
        HEAD +
          "83,B000000083,乾電池,有害ごみ,,,,,\r\n" +
          "97,B000000097,ライター,有害ごみ,中身を使い切って出す。,,,,\r\n"
      )
    )
    expect(rows[0]).toEqual([
      "全国地方公共団体コード",
      "ID",
      "品目",
      "分別区分",
      "注意点",
    ])
    expect(rows[1]).toEqual(["262021", "B000000083", "乾電池", "有害ごみ", ""])
    expect(rows[2]).toEqual([
      "262021",
      "B000000097",
      "ライター",
      "有害ごみ",
      "中身を使い切って出す。",
    ])
  })

  it("市のデータの文字化け(50cm の cm)を直す", () => {
    const rows = parseCsv(
      toStandardCsv(
        HEAD +
          "108,B000000108,ござ（燃える素材）,可燃,(い草など)切って可燃ごみとして出す。1辺の長さが50\uFFFDp以上ある場合は粗大ごみ,,,,\r\n"
      )
    )
    expect(rows[1][4]).toBe(
      "(い草など)切って可燃ごみとして出す。1辺の長さが50cm以上ある場合は粗大ごみ"
    )
  })

  it("ほかの場所に文字化けがあればエラーにする", () => {
    expect(() =>
      toStandardCsv(HEAD + "1,B000000001,なべ,金属類,10\uFFFDp以下,,,,\r\n")
    ).toThrow(/2行目に文字化け/)
    expect(() =>
      toStandardCsv(HEAD + "1,B000000001,な\uFFFDべ,金属類,,,,,\r\n")
    ).toThrow(/文字化け/)
  })

  it("見出しが違えばエラーにする(市が列を変えたときに気づけるように)", () => {
    expect(() =>
      toStandardCsv(
        "レコード番号,ID,品目,分別区分,注意点,料金種別,料金,料金備考,備考\n"
      )
    ).toThrow(/見出しが想定と違います/)
    expect(() => toStandardCsv(HEAD.trim() + ",追加の列\n")).toThrow(
      /見出しが想定と違います/
    )
    expect(() => toStandardCsv("")).toThrow(/見出しが想定と違います/)
  })

  it("列数が違う行、料金・備考の列に値がある行はエラーにする", () => {
    expect(() => toStandardCsv(HEAD + "1,B000000001,なべ,金属類\r\n")).toThrow(
      /2行目の列数/
    )
    expect(() =>
      toStandardCsv(HEAD + "1,B000000001,なべ,金属類,,,,,集積所へ\r\n")
    ).toThrow(/料金・備考の列に値があります/)
  })
})

describe("dropHiddenRows(市の案内に反する出し先を見せない)", () => {
  const NAME = "ハードディスク付属品（電池が取り外せないもの）"
  const { note: NOTE, keep: KEEP } = HIDDEN_ROWS[NAME]
  const umetate = (note = NOTE) =>
    row("埋立ごみ", noteFromCity(NAME, "埋立ごみ", note))
  const yugai = (note = KEEP.note) =>
    row("有害ごみ", noteFromCity(NAME, "有害ごみ", note))
  const row = (category_label: string, note: string | null = null) => ({
    category_label,
    note,
    official_link: null,
  })

  it("電池を外せないハードディスク付属品は、埋立ごみを除いて有害ごみだけにする", () => {
    const [target, other] = dropHiddenRows([
      {
        name_ja: NAME,
        rows: [umetate(), yugai()],
      },
      { name_ja: "掃除機", rows: [row("埋立ごみ")] },
    ])
    expect(target.rows.map((r) => r.category_label)).toEqual(["有害ごみ"])
    expect(other.rows.map((r) => r.category_label)).toEqual(["埋立ごみ"])
  })

  it.each([
    ["埋立ごみの行が無くなった", [yugai()]],
    ["有害ごみの行が無くなった", [umetate()]],
    ["埋立ごみの注意点の後に足された", [umetate(`${NOTE}火気に注意。`), yugai()]],
    ["埋立ごみの注意点の前に行が足された", [umetate(`追加の注意\n${NOTE}`), yugai()]],
    ["有害ごみの注意点が変わった", [umetate(), yugai(`${KEEP.note}火気に注意。`)]],
    ["残る区分が変わった", [umetate(), row("金属類")]],
  ])("市がデータを直したら止める: %s", (_, rows) => {
    expect(() => dropHiddenRows([{ name_ja: NAME, rows }])).toThrow(
      /想定どおりにありません/
    )
  })
})
