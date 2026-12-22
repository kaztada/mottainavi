import type { NamesOnlyRow } from "../../core/own-words"
import { parseGomiSearchTable } from "../../core/gomi-search-table"

/**
 * ひたちなか市「ごみの分別検索」(1ページの HTML)から、品目名・区分・市の注意を読む。
 * 区分が「資源物」の行は、小分類と合わせて「資源物【金属類】」の形の区分名にする(市の案内での呼び方と同じ)。
 * 小分類に「(注釈)資源回収には出せません」のような但し書きが付く行は、但し書きを外して小分類名だけにする
 * (但し書きの事実は区分の注意文言に自分の言葉で書く)。
 * 区分が粗大ごみ(可燃)で小分類の欄に注意が書かれた行(1行)は、その文を注意として扱う。
 * 全角かっこの「粗大ごみ（不燃）」は半角の「粗大ごみ(不燃)」にそろえる。
 */
export function hitachinakaLabel(label: string, sub: string): string {
  const l = label.replace(/（/g, "(").replace(/）/g, ")")
  if (l !== "資源物") return l
  const s = sub
    .replace(/\(注釈\).*$/, "")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .trim()
  if (!s) throw new Error("ひたちなか市: 資源物なのに小分類が空の行があります")
  return `資源物【${s}】`
}

export function parseHitachinakaPage(html: string): NamesOnlyRow[] {
  return parseGomiSearchTable(html, "ひたちなか市").map((r) => {
    const isResource = r.label === "資源物"
    return {
      name: r.name,
      label: hitachinakaLabel(r.label, r.sub),
      cityNote: [!isResource && r.sub ? r.sub : "", r.note].filter(Boolean).join(" "),
    }
  })
}
