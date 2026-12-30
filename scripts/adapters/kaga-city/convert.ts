import { parseCsv } from "../../core/csv"
import { normalizeLabel } from "../../core/standard-csv"

/**
 * 加賀市「ごみ分別品目一覧」(石川県オープンデータカタログ、CSV、UTF-8 BOM つき)の列
 * 「市区町村コード, NO, 都道府県名, 市区町村名, 頭文字, 名称, 名称_カナ, 区分, 摘要」を、
 * 国の標準形式の先頭5列(全国地方公共団体コード, ID, 品目, 分別区分, 注意点)にする。
 */
export const EXPECTED_HEADER = ["市区町村コード", "NO", "都道府県名", "市区町村名", "頭文字", "名称", "名称_カナ", "区分", "摘要"]
const HEADER = ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"]

/**
 * 市の現行の案内(「ごみの分け方、出し方」2026-04-24 更新、令和8年度ごみカレンダー)と区分が食い違う品目。
 * データは令和5年3月現在のため。知らせる文は index.ts の itemNotes に書く
 */
export const LABEL_FIX: Record<string, string> = { "ガスボンべ（家庭用カセット式）": "有害ごみ" }
/** 摘要が市の現在の案内と食い違う品目(2026-12-30 確認)。古い出し方を、現在の指示と並べて出さないために外す */
export const NOTE_FIX: Record<string, string> = {
  // 「家電製品用の小さいものは「もえないごみ」」は古い。今は有害ごみ(index.ts の itemNotes で知らせる)
  バッテリー: "販売店に相談",
}

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`

export function toStandardCsv(text: string): string {
  const rows = parseCsv(text.replace(/^\uFEFF/, "")).filter((r) => r.some((c) => c.trim()))
  const header = rows[0]?.map((h) => normalizeLabel(h))
  if (!header || EXPECTED_HEADER.some((h, i) => header[i] !== h)) {
    throw new Error(`加賀市CSVの見出しが想定と違います: ${JSON.stringify(rows[0])}`)
  }
  const out = [HEADER.map(quote).join(",")]
  rows.slice(1).forEach((r, i) => {
    const name = (r[5] ?? "").trim()
    const label = LABEL_FIX[name] ?? (r[7] ?? "").trim()
    if (!name || !label) throw new Error(`加賀市CSVの${i + 2}行目の名称か区分が空です: ${JSON.stringify(r)}`)
    out.push([r[0] ?? "", r[1] ?? "", name, label, NOTE_FIX[name] ?? (r[8] ?? "").trim()].map(quote).join(","))
  })
  return out.join("\n") + "\n"
}
