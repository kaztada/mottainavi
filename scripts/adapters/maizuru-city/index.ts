import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  buildNote,
  createStandardCsvAdapter,
  parseStandardCsv,
  resolveCategoryId,
} from "../../core/standard-csv"
import type { RawItem } from "../../core/types"
import { toStandardCsv } from "./convert"

/**
 * 舞鶴市「ゴミの分別方法一覧」(BODIK オープンデータ、CC BY 4.0、UTF-8 CSV、2026-03-30 版、115品目)。
 * 国の標準形式とほぼ同じだが見出しが少し違うので、標準形式の見出しに直してから(convert.ts)共通アダプタで読む。
 * 集積所に出せる区分の品目だけが入っていて、粗大ごみ・市が引き取らないごみの品目は無い。
 * 市の「令和8年度版舞鶴市ごみ分別ルールブック」の分別例一覧と照合済み(2026-10-08)。
 * 取得元の URL は data/municipalities/maizuru-city/source.json。更新は BODIK の API で見張る(scripts/update-data.ts)。
 */
const BASE = "https://www.city.maizuru.kyoto.jp/kurashi/"
const RULEBOOK = BASE + "0000014738.html" // 令和8年度版舞鶴市ごみ分別ルールブック
const FUNEN = BASE + "0000012922.html" // 不燃ごみの分別【7種9分別】について解説します
const LITHIUM = BASE + "0000014246.html" // 「リチウムイオン電池」内蔵の製品を、正しい方法で捨てましょう！

const RULEBOOK_NAME = "市の「ごみ分別ルールブック」(令和8年度版)"
const ASK = "迷ったら市のリサイクル事務所(0773-64-7222)にご確認ください。"

export const maizuruCityConfig: StandardCsvConfig = {
  slug: "maizuru-city",
  name: "舞鶴市",
  watch: {
    kind: "ckan",
    api: "https://data.bodik.jp/api/3/action/package_show?id=262021_garbage_separation",
  },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 105,
  // 「紙類（資源ごみ）」は正規化(NFKC)でかっこが半角になる。可燃ごみは、市のデータでは「可燃」
  labelToId: {
    可燃: "kanen",
    プラスチック容器包装類: "pla",
    ペットボトル: "pet",
    飲料用空缶類: "kan",
    食用びん類: "bin",
    金属類: "kinzoku",
    "紙類(資源ごみ)": "kami",
    埋立ごみ: "umetate",
    有害ごみ: "yugai",
  },
  officialLink: {
    kanen: RULEBOOK,
    pla: FUNEN,
    pet: FUNEN,
    kan: FUNEN,
    bin: FUNEN,
    kinzoku: FUNEN,
    kami: RULEBOOK,
    umetate: FUNEN,
    yugai: LITHIUM,
  },
  // 市のルールブック(月1回収集の不燃ごみ)と市のページ(使用済小型家電、リチウムイオン電池、7種9分別)の説明
  categoryNotes: {
    // 埋立ごみに電気製品が多い(掃除機・電気毛布など)のに、市のデータでは電池の注意が無い品目があるため
    umetate:
      "埋立ごみの指定ごみ袋に入れて出します。袋に入りきらないものは集積所に出せません(下に品目ごとの案内があれば、それに従います)。充電池や電池が本体から取り外せない小型家電(電気カミソリ、電子タバコ、モバイルバッテリーなど)は、埋立ごみではなく「有害ごみ」に出します。取り外せるものは、電池を外して本体を埋立ごみへ、外した電池は有害ごみへ。リチウムイオン電池を含む製品・ライター・スプレー缶が埋立ごみに混ざると、ごみ収集車やリサイクルプラザで発火するおそれがあります。",
    // 市のルールブック(月2回収集の不燃ごみ、月1回収集の不燃ごみ)の出し方
    pla: "プラスチック容器包装類の指定ごみ袋に、二重袋にせずバラで入れて出します(ペットボトルとは別の袋)。汚れているものは洗って水をきります。洗っても汚れが落ちない「容器」は埋立ごみ、「包装・袋」は可燃ごみです。",
    pet: "キャップとラベルを取り、中をすすぎ洗いして水をきり、ペットボトルだけを指定ごみ袋に入れて出します(プラスチック容器包装類とは別の袋)。すすいでも汚れの落ちないものは埋立ごみです。",
    kan: "集積所の専用コンテナに出します。ふたは取ってすすぎ洗いします(スチール缶とアルミ缶は分けなくてよく、取ったふたも飲料用空缶類)。",
    bin: "集積所の専用コンテナに、白色(透明)・茶色・その他のびんの3つに分けて出します。ふたは取ってすすぎ洗いします。",
    // 大きさの条件は品目ごとに違う(電気ストーブは1辺50cm以上で粗大ごみ)ので、品目の案内を優先する書き方にする
    kinzoku:
      "集積所の専用コンテナに出します。専用コンテナに入らない大きさのものは集積所に出せません(下に品目ごとの案内があれば、それに従います)。携帯用コンロやトースターなど、電池が付いているものは電池を取り外してから出します。",
    yugai:
      "集積所の「有害ごみ」の専用コンテナに出します。充電池・乾電池・ボタン電池は、袋に入れず裸のまま出します。電池を取り外せる小型家電は、必ず電池を外してから、本体を埋立ごみ(または使用済み小型家電の回収ボックス)へ、外した電池を有害ごみへ出します。",
  },
  // 市のデータと、市のルールブックの分別例一覧が食い違う品目、電池の注意が足りない品目(2026-10-08 照合)。市のデータは書き換えない
  itemNotes: {
    "ござ（燃える素材）": `※もったいナビ注: ${RULEBOOK_NAME}では「粗大ごみ(切って45リットルの可燃ごみ指定ごみ袋に入れれば、可燃ごみとして出せる)」と案内されています。最新は公式サイトでご確認ください。`,
    プリンター: `※もったいナビ注: ${RULEBOOK_NAME}では「用紙A3以下対応の家庭用インクジェットプリンターに限る」と案内されています。${ASK}`,
    // 石油ファンヒーターのとき。市のルールブック(粗大ごみの出し方)の注意。金属類には区分の説明が無い
    ファンヒーター: `※もったいナビ注: ${RULEBOOK_NAME}では、ストーブなどは「灯油や電池を必ず抜いてください」と案内されています。石油ファンヒーターは、灯油を抜き、乾電池を外してから出してください。`,
    // 以下の4品目は、ルールブックの分別例一覧にだけ材質などの条件がある
    包丁: `※もったいナビ注: ${RULEBOOK_NAME}では「セラミック製は埋立ごみ」と案内されています。`,
    "カイロ（使い捨てカイロ含む）": `※もったいナビ注: ${RULEBOOK_NAME}では「金属製のものは金属類へ」と案内されています。`,
    植木鉢: `※もったいナビ注: ${RULEBOOK_NAME}では「素材により分別。金属製・木製以外は埋立ごみ」と案内されています。${ASK}`,
    ガラス: `※もったいナビ注: ${RULEBOOK_NAME}では「割れたものに限る」と案内されています。`,
    珪藻土製品: `※もったいナビ注: ${RULEBOOK_NAME}では、法令の基準を超える石綿(アスベスト)を含む製品は市では引き取らず、「販売者の自主回収が行われるため、販売者に問い合わせ後、回収までビニール袋に入れ、テープなどで封をし保管」と案内されています。`,
    "畳（スタイロ以外）": `※もったいナビ注: ${RULEBOOK_NAME}では、清掃事務所に直接搬入できるのは「構成素材が全て自然素材のもの」と案内されています。集積所には出せません。`,
    // 市のデータの注意点は「電池など動力付きは埋立てごみ」だけ。区分が可燃なので、埋立ごみの区分の説明(電池の注意)が付かない
    ぬいぐるみ: `※もったいナビ注: 電池で動くぬいぐるみは、電池を外して本体を埋立ごみへ、外した電池は有害ごみへ出します。充電池や電池を本体から取り外せないものは、埋立ごみではなく「有害ごみ」です(市の小型家電の出し方の案内)。${ASK}`,
    "ハードディスク付属品（電池が取り外せないもの）": `※もったいナビ注: 市のデータには、この品目名で「埋立ごみ」と「有害ごみ」の2つの行がありますが、市の案内では、充電池や電池が本体から取り外せない小型家電は「有害ごみ」なので、「有害ごみ」だけを表示しています。電池を取り外せないものは、公共施設の使用済み小型家電の回収ボックスにも入れられません。電池を取り外せるものは、電池を外して本体を埋立ごみか回収ボックスへ、外した電池は有害ごみへ。${ASK}`,
  },
}

/**
 * 出し先として見せない行(品目名 → 除く区分・その注意点・残す区分)。市のデータの行のうち、品目名そのものと市の案内に反するもの。
 * 「ハードディスク付属品（電池が取り外せないもの）」には埋立ごみの行もあり、注記を添えても
 * 「埋立ごみ」のカードが選択肢に残る。埋立ごみに混ざると収集車で発火するおそれがあるので、カードを出さない。
 */
export const HIDDEN_ROWS: Record<
  string,
  { label: string; note: string; keep: { label: string; note: string } }
> = {
  "ハードディスク付属品（電池が取り外せないもの）": {
    label: "埋立ごみ",
    // 市の注意点の原文。変わったら、見せない判断を見直す
    note: "電池が取り外せないものは有害ごみ。※埋立ごみとしても出せますが、使用済小型家電として公共施設に回収ボックスを設置しています。リサイクルにご協力ください。",
    keep: {
      label: "有害ごみ",
      note: "電池が取り外せるものは埋立ごみ、または使用済み小型家電回収ボックスへ。",
    },
  },
}

/** 市の区分と注意点の原文 → 品目データに入る注意文言(品目の注記・区分の説明つき) */
export function noteFromCity(
  name: string,
  label: string,
  note: string
): string | null {
  return buildNote(
    maizuruCityConfig,
    label,
    resolveCategoryId(maizuruCityConfig, label),
    note,
    null,
    { itemNote: maizuruCityConfig.itemNotes?.[name] ?? null }
  )
}

/**
 * HIDDEN_ROWS の行を除く。除く行・残す行の区分と注意文言(市の注意点の全文から作ったもの)が確かめたときと違えば、
 * 市がデータを直した可能性があるので止める
 */
export function dropHiddenRows(items: RawItem[]): RawItem[] {
  const rest = new Map(Object.entries(HIDDEN_ROWS))
  const matches = (
    name: string,
    rows: RawItem["rows"],
    want: { label: string; note: string }
  ) =>
    rows.length === 1 &&
    rows[0].category_label === want.label &&
    rows[0].note === noteFromCity(name, want.label, want.note)
  const result = items.map((item) => {
    const hidden = rest.get(item.name_ja)
    if (!hidden) return item
    const dropped = item.rows.filter((r) => r.category_label === hidden.label)
    const rows = item.rows.filter((r) => r.category_label !== hidden.label)
    const asExpected =
      matches(item.name_ja, dropped, hidden) &&
      matches(item.name_ja, rows, hidden.keep)
    if (!asExpected) return item
    rest.delete(item.name_ja)
    return { ...item, rows }
  })
  if (rest.size > 0) {
    throw new Error(
      `舞鶴市: 見せない行(HIDDEN_ROWS)が想定どおりにありません(市がデータを直した可能性): ${[...rest.keys()].join(", ")}`
    )
  }
  return result
}

const base = createStandardCsvAdapter(maizuruCityConfig)

export const maizuruCityAdapter: StandardCsvAdapter = {
  ...base,
  parse: (source) =>
    dropHiddenRows(parseStandardCsv(maizuruCityConfig, toStandardCsv(source))),
}
