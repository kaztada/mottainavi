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

/**
 * 粗大ごみの行の摘要にある「小さければふだんのごみ」の条件(例: 縦・横・高さの合計が1メートル以内のものは「もえないごみ」)。
 * 粗大ごみは市では収集しない(not-collected)ので、そのままだと小さいものまで「市では収集しません」と案内してしまう。
 * 条件に合うものを、同じ品目名の別の行(その区分)として足す(市の「ごみの分け方、出し方」2026-04 の粗大ごみの大きさの基準とも合う)
 */
const SMALL_ENOUGH =
  /((?:縦・横・高さの合計が|縦横高さの合計が|長さ)?[0-9.]+(?:センチ)?メートル(?:×[0-9.]+(?:センチ)?メートル)?以内(?:のもの)?|(?:木製・プラスチック製で)?指定ごみ袋に入るもの)は「(もえないごみ|もえるごみ)」/
/** 粗大ごみだけの条件(1日に出せる数など)。ふだんのごみの行には持ち越さない */
const SODAI_ONLY = /1日(?:あたり|当たり)[^。、]*?まで(?:。)?|スプリング解体費別途500円\/1台/g

/** 粗大ごみの行から、小さいものをふだんのごみとして出す行を作る(条件が無ければ null) */
export function smallEnoughRow(label: string, note: string): { label: string; note: string } | null {
  if (label !== "粗大ごみ") return null
  const m = note.match(SMALL_ENOUGH)
  if (!m) return null
  const cond = m[1].endsWith("もの") ? m[1] : `${m[1]}のもの`
  const rest = note.replace(m[0], "").replace(SODAI_ONLY, "").trim()
  return { label: m[2], note: [`${cond}に限ります。`, rest && !rest.endsWith("。") ? `${rest}。` : rest].filter(Boolean).join("") }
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
    const note = NOTE_FIX[name] ?? (r[8] ?? "").trim()
    // 小さければふだんのごみになるものは、その行を先に置く(多くの家庭のものはこちらに当たるため)
    const small = smallEnoughRow(label, note)
    if (small) out.push([r[0] ?? "", r[1] ?? "", name, small.label, small.note].map(quote).join(","))
    out.push([r[0] ?? "", r[1] ?? "", name, label, note].map(quote).join(","))
  })
  return out.join("\n") + "\n"
}
