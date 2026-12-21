import { parseCsv } from "../../core/csv"
import { normalizeLabel } from "../../core/standard-csv"

/**
 * ふじみ野市「ごみ分別辞典」(オープンデータ、CP932 の CSV。共通アダプタが UTF-8 に直したもの)は、
 * 独自の3列(品目, 分別区分, 注意事項)。標準形式(全国地方公共団体コード, ID, 品目, 分別区分, 注意点)に直す。
 * - 注意事項のセルの中の改行(\r)と行末の空白は詰める(中身の文字は直さない)
 * - 区分「市では収集できない物」は「市では収集できないもの」に、「雑誌・雑がみ」(2行)は
 *   「資源物2（飲み物のかん・ペットボトル・雑誌・雑がみ）」にそろえる(市の冊子での区分名)
 */
export const EXPECTED_HEADER = ["品目", "分別区分", "注意事項"]
const HEADER = ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"]
/** 全国地方公共団体コード(ふじみ野市) */
const LG_CODE = "112453"

const LABEL_FIX: Record<string, string> = {
  市では収集できない物: "市では収集できないもの",
  "雑誌・雑がみ": "資源物2(飲み物のかん・ペットボトル・雑誌・雑がみ)",
}

/**
 * CSV(2025-06)が市の冊子「令和8年度 ごみの分け方・出し方」(2026-04)より古く、区分が違う品目(2026-12-21 照合)。
 * 電池入りの携帯電話などで古い区分のまま出すと危ないので、冊子の区分に直す(利用規約の「加工」。注記で知らせる: index.ts の ITEM_NOTES)
 */
export const BOOKLET_LABEL: Record<string, string> = {
  携帯電話: "有害ごみ",
  スマートフォン: "有害ごみ",
  "キーボード（楽器）": "もやさないごみ",
  "波板（プラスチック製）": "粗大ごみ",
  歯ブラシ: "もやすごみ",
  半紙: "資源物2(飲み物のかん・ペットボトル・雑誌・雑がみ)",
  ヘルメット: "もやさないごみ",
  ボウリングのボール: "市では収集できないもの",
}

export function fixNote(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n")
}

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`

export function toStandardCsv(text: string): string {
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim()))
  const header = rows[0]?.map((h) => normalizeLabel(h))
  if (!header || EXPECTED_HEADER.some((h, i) => header[i] !== h)) {
    throw new Error(`ふじみ野市CSVの見出しが想定と違います: ${JSON.stringify(rows[0])}`)
  }
  const lines = [HEADER.map(quote).join(",")]
  rows.slice(1).forEach((r, i) => {
    const [rawName = "", rawLabel = "", rawNote = ""] = r
    const name = rawName.replace(/\s+/g, " ").trim()
    const l = normalizeLabel(rawLabel)
    const label = BOOKLET_LABEL[name] ?? LABEL_FIX[l] ?? l
    if (!name || !label) {
      throw new Error(`ふじみ野市CSVの${i + 2}行目の品目か分別区分が空です: ${JSON.stringify(r)}`)
    }
    lines.push([LG_CODE, "", name, label, fixNote(rawNote)].map(quote).join(","))
  })
  return lines.join("\n") + "\n"
}
