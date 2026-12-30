import * as cheerio from "cheerio"
import type { NamesOnlyRow } from "../../core/own-words"

/**
 * 山陽小野田市「50音順 ごみ分別早見表」のページ(soshiki/14/gomibunbetu.html)の表から、品目・分別・注意事項を読む。
 * 表は五十音の行ごとに分かれ、各表の1行目が見出し「音順 / 品目(山陽小野田市) / 分別 / 注意事項」。
 * 分別の欄が空(PDF では取り消し線)の品目は、注意事項が「市では収集不可」で始まる。区分を NOT_COLLECTED にする。
 * (同じ表の PDF は、PDFKit で取り出すと「は」がすべて抜けるので、HTML を使う)
 */
export const NOT_COLLECTED = "市では収集不可"
const clean = (s: string) => s.replace(/[\s\u3000]+/g, " ").trim()

export function parseSanyoonodaHtml(html: string): NamesOnlyRow[] {
  const $ = cheerio.load(html)
  const rows: NamesOnlyRow[] = []
  let headers = 0
  $("table tr").each((_, tr) => {
    const cells = $(tr)
      .find("td,th")
      .toArray()
      .map((td) => {
        $(td).find("br").replaceWith("\n")
        return $(td).text()
      })
    if (cells.length !== 4) {
      throw new Error(`山陽小野田市: 列の数が4でない行があります: ${JSON.stringify(cells)}`)
    }
    const [, rawName, rawLabel, rawNote] = cells
    const name = clean(rawName.replace(/\n/g, ""))
    const label = clean(rawLabel)
    const note = rawNote
      .split("\n")
      .map(clean)
      .filter(Boolean)
      .join(" ")
    if (name.startsWith("品目") && label === "分別") {
      headers++
      return
    }
    if (!name) throw new Error(`山陽小野田市: 品目が空の行があります: ${JSON.stringify(cells)}`)
    if (!label) {
      if (!/収集不可|販売店|専門業者|相談/.test(note)) {
        throw new Error(`山陽小野田市: 分別が空で、収集しない品目でもない行があります: ${name} / ${note}`)
      }
      rows.push({ name, label: NOT_COLLECTED, cityNote: note })
      return
    }
    rows.push({ name, label, cityNote: note })
  })
  if (headers === 0 || rows.length < 550) {
    throw new Error(`山陽小野田市: 表が読めません(見出し ${headers}、品目 ${rows.length})。ページの形が変わった?`)
  }
  return rows
}
