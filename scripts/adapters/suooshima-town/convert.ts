import { parseCsv } from "../../core/csv"
import { normalizeLabel } from "../../core/standard-csv"

/**
 * 周防大島町「【周防大島町】ゴミの分別方法一覧」(やまぐちオープンデータカタログ、国の推奨データセットの15列、UTF-8、618行)を、
 * 共通アダプタの5列(全国地方公共団体コード, ID, 品目, 分別区分, 注意点)に直す。
 * - 品目名の「いす　木製」のような全角空白の後ろの区別は、かっこ書きにする(「いす（木製）」)
 * - 品目名のセルの中の改行(紙面の折り返し)は詰める。前の行が「・」で終わるか、次の行が「（」で始まるときはそのままつなぎ、
 *   それ以外(「おもちゃ　ゴム製⏎プラスチック製」のような並び)は「・」でつなぐ
 * - 分別区分が空で注意点が「「○○」参照」だけの行(52行)は、参照先の品目(○○、または「○○　…」「○○（…」)の
 *   区分と注意点を写す。参照先が複数(素材ごとなど)あれば、カードを参照先ごとに分ける。参照先が無ければ止める
 * - 注意点と備考(6行。分別の手引きへのリンク)を注意点にまとめる。料金・連絡先の列は空なので使わない
 * - 備考のリンクは、町のデータの中で「town.suo[sanitize]oshima.lg.jp」と壊れている(2025-11 版)ので、
 *   町のサイトの本当のホスト名(town.suo-oshima.lg.jp)に直す
 */
export const EXPECTED_HEADER = [
  "全国地方公共団体コード", "ID", "品目", "分別区分", "注意点", "料金種別", "料金", "料金備考",
  "連絡先名称", "連絡先電話番号", "連絡先内線番号", "連絡先メールアドレス", "連絡先FormURL", "連絡先備考", "備考",
]
const HEADER = ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"]
const LG_CODE = "353051"
/** 参照先の書き方が、参照先の品目名と少し違うもの */
const REF_FIX: Record<string, string> = { 椅子: "いす", 剪定枝: "剪定枝・剪定木" }
const REFERENCE = /^「(.+)」参照$/
const BROKEN_HOST = "town.suo[sanitize]oshima.lg.jp"

/** 改行を詰める(「・」で終わる行・「（」で始まる行はそのまま、それ以外は「・」でつなぐ) */
function joinLines(raw: string): string {
  const lines = raw.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean)
  return lines.reduce((acc, l) => (acc === "" ? l : /・$/.test(acc) || /^[（(]/.test(l) ? acc + l : `${acc}・${l}`), "")
}

/** 「いす　木製」→「いす（木製）」。区別の中のかっこは「・」に開く(かっこを入れ子にしない) */
export function fixName(raw: string): string {
  const [head, ...rest] = joinLines(raw).split(/\u3000+/)
  if (rest.length === 0) return head
  const q = rest
    .join("・")
    .replace(/[（(]/g, "・")
    .replace(/[）)]/g, "")
    .replace(/^・|・$/g, "")
    .replace(/・{2,}/g, "・")
  return `${head}（${q}）`
}

/** 参照先の品目か(名前が同じ、または全角空白・かっこで区別が続く) */
function isTarget(rawName: string, ref: string): boolean {
  const n = joinLines(rawName)
  return n === ref || n.startsWith(ref + "\u3000") || n.startsWith(ref + "（")
}

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`

interface Row { rawName: string; name: string; label: string; note: string }

export function toStandardCsv(text: string): string {
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim()))
  const header = rows[0]?.map((h) => normalizeLabel(h))
  if (!header || EXPECTED_HEADER.some((h, i) => header[i] !== h)) {
    throw new Error(`周防大島町CSVの見出しが想定と違います: ${JSON.stringify(rows[0])}`)
  }
  const items: Row[] = []
  const refs: { line: number; rawName: string; ref: string }[] = []
  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const rawName = r[2] ?? ""
    const label = normalizeLabel(r[3] ?? "")
    const note = [r[4], r[14]]
      .map((c) => (c ?? "").replace(/\r/g, "").split(BROKEN_HOST).join("town.suo-oshima.lg.jp").trim())
      .filter(Boolean)
      .join("\n")
    const ref = note.match(REFERENCE)?.[1]
    if (!label && ref) {
      refs.push({ line, rawName, ref: REF_FIX[ref] ?? ref })
      return
    }
    if (!rawName.trim() || !label) {
      throw new Error(`周防大島町CSVの${line}行目の品目か分別区分が空です: ${JSON.stringify(r.slice(0, 5))}`)
    }
    items.push({ rawName, name: fixName(rawName), label, note })
  })
  const out: Row[] = [...items]
  for (const { line, rawName, ref } of refs) {
    const targets = items.filter((it) => isTarget(it.rawName, ref))
    if (targets.length === 0) {
      throw new Error(`周防大島町CSVの${line}行目: 参照先の品目「${ref}」が見つかりません`)
    }
    for (const t of targets) {
      const lead = `※もったいナビ注: 町の分別一覧では、この品目は品目「${ref}」の案内を見るよう書かれています。このカードは「${t.name}」の案内です。`
      out.push({ rawName, name: fixName(rawName), label: t.label, note: [lead, t.note].filter(Boolean).join("\n") })
    }
  }
  const lines = [HEADER.map(quote).join(",")]
  for (const r of out) lines.push([LG_CODE, "", r.name, r.label, r.note].map(quote).join(","))
  return lines.join("\n") + "\n"
}
