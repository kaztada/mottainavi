import ExcelJS from "exceljs"
import { cellText } from "../fukuoka-city/convert"

/**
 * 座間市「ごみ分別リスト(令和6年10月21日更新)」(座間市オープンデータ、Excel)を標準形式の CSV にする。
 * 原本の形:
 * - 見えるシートは「分別リスト」の1枚だけ(ほかの3枚「表紙」「懸案品目」「懸案品目 (2)」は非表示の古い作業用で、読まない)
 * - 見出しは「索引, ごみ品目一覧: 品目, カテゴリー, ごみの出し方, 類義語」の5列
 * - 「ごみの出し方」の一部に、市が案内している民間の許可事業者の名前と電話番号が入っている
 *
 * 変換: 品目 → 品目、カテゴリー → 分別区分、ごみの出し方 → 注意点 にする(ID は連番)。
 * 出し方の文字は変えない(改行コードをそろえるだけ)。事業者の名前が入った出し方には、Kaz の判断(2026-10-20)で、
 * 事業者と電話番号は 2024年10月時点のものであること・最新は市の一覧表で確かめることを、末尾に注記として足す。
 */
export const SHEET = "分別リスト"
export const EXPECTED_HEADER = [
  "索引",
  "ごみ品目一覧: 品目",
  "カテゴリー",
  "ごみの出し方",
  "類義語",
]
/** 座間市の全国地方公共団体コード */
const CITY_CODE = "142166"
const HEADER = ["全国地方公共団体コード", "ID", "品目", "分別区分", "注意点"]

/** 出し方に入っている民間の事業者・団体の名前(2024-10 版で確かめたもの) */
export const BUSINESS =
  /日環|善山商店|清水商事|上原商事|清川商店|池田商店|総合トランステック|リサイクル[協共]同組合|ティ・エム・メンテナンス|ワンエイド/

/** 事業者の名前が入った出し方の末尾に足す注記(Kaz の判断 2026-10-20) */
export const BUSINESS_NOTE =
  "※もったいナビ注: 上の事業者の名前と電話番号は、2024年10月時点の市のデータのものです。最新は、市のページ「市では収集できないごみの出し方」にある『座間市排出禁止品収集可能事業者一覧表』でご確認ください(費用や収集日は各事業者へ)。"

/**
 * 排出禁止(市では収集しない)の行のうち、出し方に「小さければ・条件に合えば、ふだんのごみや粗大ごみで出せる」とある品目。
 * 排出禁止のカードだけだと、出せるものまで「市では収集しません」と案内してしまうので、条件に合うときの区分の行を先に足す。
 * 条件は、市のデータの出し方と、ごみ・資源物分別ガイド【令和8年3月現在】の品目リスト(2026-12-30 確認、同じ内容)。
 * 文は自分の言葉で書いた(市のサイト本体は無断転載・改変の禁止のため)。
 */
const SMALL = "※もったいナビ注: "
export const SMALL_ENOUGH: Record<string, readonly { label: string; note: string }[]> = {
  壁紙: [{ label: "燃やすごみ", note: `${SMALL}業者に頼まず自分ではがしたもので、50cm以下に切ったものに限ります。` }],
  金庫: [{ label: "燃えないごみ", note: `${SMALL}長辺50cm以下の手さげ金庫(耐火金庫でないもの)に限ります。` }],
  ゴムマット: [
    { label: "燃やすごみ", note: `${SMALL}家庭用で、厚さ3cm未満・長辺50cm以下のものに限ります。` },
    { label: "粗大ごみ", note: `${SMALL}家庭用で、厚さ3cm未満・長辺50cmを超えるものに限ります。` },
  ],
  "米びつ（保冷）": [
    { label: "燃えないごみ", note: `${SMALL}フロンを使っていないタイプで、長辺50cm以下のものに限ります。` },
    { label: "粗大ごみ", note: `${SMALL}フロンを使っていないタイプで、長辺50cmを超えるものに限ります。` },
  ],
  "コンプレッサー（発電機・原動機付含む）": [
    { label: "燃えないごみ", note: `${SMALL}家庭用のエアーコンプレッサー(油圧式でないもの)で、長辺50cm以下のものに限ります。` },
    { label: "粗大ごみ", note: `${SMALL}家庭用のエアーコンプレッサー(油圧式でないもの)で、長辺50cmを超えるものに限ります。` },
  ],
  "ステッパー（運動器具）": [
    { label: "燃えないごみ", note: `${SMALL}油圧式でないもの(または油を抜いたもの)で、長辺50cm以下のものに限ります。` },
    { label: "粗大ごみ", note: `${SMALL}油圧式でないもの(または油を抜いたもの)で、長辺50cmを超えるものに限ります。` },
  ],
  スプリングマットレス: [
    { label: "粗大ごみ", note: `${SMALL}分解して金属の骨組みだけにし、長辺1m以下に切ったものに限ります。` },
  ],
  "ソーラーパネル（システム）、太陽光パネル": [
    { label: "燃えないごみ", note: `${SMALL}身に着けたり持ち歩いたりできる小さなもの(長辺50cm以下)に限ります。` },
  ],
  "タイヤ（自転車用）": [
    { label: "燃やすごみ", note: `${SMALL}ワイヤーの入っていないゴムだけのもの(ワイヤーを自分で外したゴムも)を、50cm以下に切ったものに限ります。` },
    { label: "燃えないごみ", note: `${SMALL}自分で外したワイヤーで、50cm以下のものに限ります。` },
    { label: "粗大ごみ", note: `${SMALL}スポークなどの金属が付いたままのものに限ります(1対で1点)。` },
  ],
  防音シート: [{ label: "燃やすごみ", note: `${SMALL}家庭用で、50cm以下に切ったものに限ります。` }],
  マネキン: [
    { label: "燃やすごみ", note: `${SMALL}仕事で使っていない家庭用(洋裁用・美容の練習用など)で、長辺50cm以下のものに限ります(頭だけなら古紙などで包みます)。` },
    { label: "粗大ごみ", note: `${SMALL}仕事で使っていない家庭用(洋裁用・美容の練習用など)で、長辺50cmを超えるものに限ります。` },
  ],
}

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`

/** 出し方: 改行コードをそろえ、事業者の名前があれば末尾に注記を足す(市の文字は変えない) */
export function buildNote(raw: string): string {
  const note = raw.replace(/\r\n?/g, "\n").trim()
  return BUSINESS.test(note) ? `${note}\n${BUSINESS_NOTE}` : note
}

/** Excel のバイト列 → 標準形式の CSV テキスト */
export async function xlsxToStandardCsv(data: Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(data as unknown as ArrayBuffer)
  const ws = wb.getWorksheet(SHEET)
  if (!ws) throw new Error(`座間市Excelにシート「${SHEET}」がありません`)
  const header = EXPECTED_HEADER.map((_, i) =>
    cellText(ws.getRow(1).getCell(i + 1).value).trim()
  )
  if (EXPECTED_HEADER.some((h, i) => header[i] !== h)) {
    throw new Error(
      `座間市Excelの見出しが想定と違います: ${JSON.stringify(header)}`
    )
  }
  const lines = [HEADER.map(quote).join(",")]
  let id = 0
  const used = new Set<string>()
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r)
    const cell = (c: number) => cellText(row.getCell(c).value).trim()
    const name = cell(2)
    const label = cell(3)
    if (!name && !label && !cell(4)) continue // 空行
    if (!name || !label) {
      throw new Error(
        `座間市Excelの${r}行目: 品目か区分が空です: ${JSON.stringify([name, label])}`
      )
    }
    id += 1
    // 条件に合えば出せる区分の行を先に置く(同じ品目名・同じ ID)
    if (label === "排出禁止") {
      if (SMALL_ENOUGH[name]) used.add(name)
      for (const extra of SMALL_ENOUGH[name] ?? []) {
        lines.push([CITY_CODE, String(id), name, extra.label, extra.note].map(quote).join(","))
      }
    }
    lines.push(
      [CITY_CODE, String(id), name, label, buildNote(cell(4))]
        .map(quote)
        .join(",")
    )
  }
  // データの版が変わって品目名や区分が変わったら、条件の行を黙って落とさずに止める
  const missing = Object.keys(SMALL_ENOUGH).filter((n) => !used.has(n))
  if (missing.length) {
    throw new Error(`座間市Excel: 排出禁止の行が見つからない品目(SMALL_ENOUGH を見直す): ${missing.join("、")}`)
  }
  return lines.join("\n") + "\n"
}
