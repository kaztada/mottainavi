import * as cheerio from "cheerio"
import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 富山市「ごみ分別辞典」(五十音の行ごとの8ページ)の HTML から、品目名・区分・市の注意書きを読む。
 * ページの形: 品目ごとに <h3>品目名</h3> と、その直後の <dl>(<dt>分別区分</dt><dd>…</dd><dt>留意事項</dt><dd>…</dd>)。
 * 区分の欄が空の品目は無い(あれば止める)。注意書きは規則を当てるのに使うだけで、出力には入れない。
 */
const clean = (s: string) => s.replace(/\s+/g, " ").trim()

export function parseToyamaPage(html: string): NamesOnlyRow[] {
  const $ = cheerio.load(html)
  const rows: NamesOnlyRow[] = []
  $("h3").each((_, h3) => {
    const dl = $(h3).next("dl")
    if (dl.length === 0) return
    const name = clean($(h3).text())
    const fields = new Map<string, string>()
    dl.find("dt").each((_, dt) => {
      const dd = $(dt).next("dd")
      // dd の中の段落・改行は空白で区切る
      dd.find("br").replaceWith(" ")
      dd.find("p").each((_, p) => {
        $(p).append(" ")
      })
      fields.set(clean($(dt).text()), clean(dd.text()))
    })
    const label = fields.get("分別区分") ?? ""
    // 「分別区分」の説明の見出し(h3「分別区分」+ dl)は品目ではない
    if (name === "分別区分") return
    if (!label) {
      throw new Error(`富山市: 品目「${name}」の分別区分が空です`)
    }
    rows.push({ name, label, cityNote: fields.get("留意事項") ?? "" })
  })
  return rows
}
