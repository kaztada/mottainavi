import * as cheerio from "cheerio"
import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 秋田市「ごみの分け方・出し方」(五十音の行ごとの9ページ)の HTML から、品目名・区分・市の注意点を読む。
 * ページの形: 見出し行が「品名 / 分別 / 注意点」の <table>(行ごとに1つ以上)。データ行は <td> が3つ。
 * 注意点は規則を当てるのに使うだけで、出力には入れない。
 */
const clean = (s: string) => s.replace(/\s+/g, " ").trim()

export function parseAkitaPage(html: string): NamesOnlyRow[] {
  const $ = cheerio.load(html)
  const rows: NamesOnlyRow[] = []
  $("table").each((_, table) => {
    const head = clean($(table).find("th").text())
    if (!head.includes("品名") || !head.includes("分別")) return
    $(table)
      .find("tbody tr")
      .each((_, tr) => {
        const tds = $(tr).find("td")
        if (tds.length === 0) return
        if (tds.length !== 3) {
          throw new Error(`秋田市: 列の数が想定(3)と違う行があります: ${clean($(tr).text())}`)
        }
        $(tr).find("br").replaceWith(" ")
        const name = clean($(tds[0]).text())
        const label = clean($(tds[1]).text())
        if (!name || !label) {
          throw new Error(`秋田市: 品名か分別が空の行があります: ${clean($(tr).text())}`)
        }
        rows.push({ name, label, cityNote: clean($(tds[2]).text()) })
      })
  })
  return rows
}
