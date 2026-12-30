import * as cheerio from "cheerio"

/**
 * 市のサイトの「ごみの分別検索」ページ(宝塚市・ひたちなか市などが使う同じ形の CMS)の表を読む。
 * 形: 五十音の見出しごとに <table>。データ行は <tr id="table-N"> で <td> が4つ
 * (名称 / 区分 / 小分類 / 注意)。注意の欄の <ul> は関連ページへのリンクなので読まない。
 */
export type GomiSearchRow = { name: string; label: string; sub: string; note: string }

const clean = (s: string) => s.replace(/\s+/g, " ").trim()

export function parseGomiSearchTable(html: string, who: string): GomiSearchRow[] {
  const $ = cheerio.load(html)
  const rows: GomiSearchRow[] = []
  $('tr[id^="table-"]').each((_, tr) => {
    const tds = $(tr).children("td")
    if (tds.length !== 4) {
      throw new Error(`${who}: 列の数が想定(4)と違う行があります: ${clean($(tr).text())}`)
    }
    const note = $(tds[3]).clone()
    note.find("ul").remove()
    const row = {
      name: clean($(tds[0]).text()),
      label: clean($(tds[1]).text()),
      sub: clean($(tds[2]).text()),
      note: clean(note.text()),
    }
    if (!row.name || !row.label) {
      throw new Error(`${who}: 名称か区分が空の行があります: ${clean($(tr).text())}`)
    }
    rows.push(row)
  })
  if (rows.length === 0) throw new Error(`${who}: 分別検索の表が見つかりません(ページの形が変わった?)`)
  return rows
}
