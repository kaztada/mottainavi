import type { NamesOnlyRow } from "../../core/own-words"
import { pdfRowsFetchSource } from "../../core/pdf-rows"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseNagatoText } from "./parse"

/**
 * 山口県長門市「ごみの分け方・出し方」(冊子版 PDF。やまぐちオープンデータカタログ「【長門市】ゴミの分別方法一覧」、
 * ライセンスの登録は CC BY。カタログの更新 2026-08-17。冊子の表紙は「令和7年度改定版」)。
 * 冊子 p.22〜33 の「ごみ分別早見表(50音順)」(891品目。品目と分別区分の2列だけで、品目ごとの注意書きは無い)を切り出す。
 * この PDF は PDFKit の文字の並びも位置もずれるので、列の矩形で行を取る専用の Swift(cells.swift)で取り出す。
 * 2026-12-30 に全12ページを画像と照合(食い違い0)。
 *
 * - 区分の「※」は拠点回収(支所などの回収場所)にも出せる印。区分から外し、注意文言で知らせる
 * - 電池は冊子の区分一覧で「電池類」(燃えないごみの日に、指定袋に入れずに専用コンテナへ)。早見表では乾電池が
 *   「燃えない」、ボタン電池・モバイルバッテリーが「資源※」になっているので、電池だけの品目は「電池類」にまとめる
 */
const CATALOG = "https://yamaguchi-opendata.jp/ckan/dataset/seikatsu1"
const PDF_URL =
  "https://yamaguchi-opendata.jp/ckan/dataset/6e4df533-2c1a-4a1d-8724-9d64176f5fea/resource/886aeea5-ce76-49de-a791-fae8d80f9162/download/8.pdf"
const KYOTEN_NOTE = "支所などの拠点回収の場所にも出せます(回収する品目は場所ごとに違います)。"

/** 電池だけの品目(区分を「電池類」にする) */
const BATTERY_ITEMS = new Set(["乾電池", "電池", "充電式電池", "ボタン電池", "モバイルバッテリー"])
const DENCHI = "電池類"

export const nagatoCityConfig: StandardCsvConfig = {
  slug: "nagato-city",
  name: "長門市",
  watch: {
    kind: "ckan",
    api: "https://yamaguchi-opendata.jp/ckan/api/3/action/package_show?id=seikatsu1",
    format: "PDF",
  },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 850,
  labelToId: {
    燃える: "moeru",
    燃えない: "moenai",
    電池類: "denchi",
    粗大: "sodai",
    資源: "koshi",
    古紙: "koshi",
    古紙類: "koshi",
    衣類: "koshi",
    紙: "kami",
    プラ: "pla",
    ビン缶ペット: "shigen",
    家電: "kaden",
    メーカー引渡: "pc",
    拠点回収: "kyoten",
    "生活環境課までお持ち下さい(拠点)": "suigin",
    処理困難: "konnan",
  },
  officialLink: {
    moeru: CATALOG,
    moenai: CATALOG,
    denchi: CATALOG,
    sodai: CATALOG,
    koshi: CATALOG,
    kami: CATALOG,
    pla: CATALOG,
    shigen: CATALOG,
    kaden: CATALOG,
    pc: CATALOG,
    kyoten: CATALOG,
    suigin: CATALOG,
    konnan: CATALOG,
  },
  notCollectedIds: ["kaden", "pc", "konnan"],
  // 市の冊子(p.3〜21)の事実を、自分の言葉で書いた
  categoryNotes: {
    moeru: "週2回、市の指定袋に入れて、燃えるごみのステーションへ。収集の時間は決まっていないので、決められた時間までに出します。",
    moenai: "月1回、市の指定袋に入れて、燃えないごみのステーションへ。指定袋に入らない大きさなら粗大ごみです。",
    denchi:
      "電池類は、月1回の燃えないごみの日に、燃えないごみのステーションへ。指定袋には入れず、専用のコンテナがあれば袋から出してコンテナに、無ければレジ袋などに入れて出します。支所などの拠点回収の場所にも出せます。",
    sodai:
      "燃えるごみ・燃えないごみの指定袋に入らないものです。3か月に1回(一部の地区を除く)、そのまま粗大ごみのステーションへ。タンスなどは中を空に、石油ストーブ・ファンヒーターは灯油を抜きます。自分で運ぶなら、燃えるものは萩・長門清掃工場「はなもゆ」、燃えないものは長門市清掃工場へ。",
    koshi: "週2回の燃えるごみの日(一部の地区を除く)に、種類ごとにひもでしばって燃えるごみのステーションへ。雨の日はなるべく避けます。",
    kami: "週2回の燃えるごみの日(一部の地区を除く)に、ひもで十字にしばるか紙袋にまとめて、燃えるごみのステーションへ(ガムテープでとめない)。",
    pla: "週2回の燃えるごみの日に、無色透明の袋にばらばらのまま入れて燃えるごみのステーションへ(レジ袋にまとめたものを入れると収集されません)。",
    shigen:
      "月2回、ふたを取ってゆすぎ、資源ごみのステーションの種類ごとのコンテナへ(ビン・缶・ペットボトル)。市の冊子では、カセットボンベ類は穴をあけて缶のコンテナに出すことになっています。",
    kaden:
      "家電リサイクル法の対象で、ごみのステーションには出せません。買った店か買い替える店に引き取りを頼むか、郵便局でリサイクル券を買って指定引取場所(中国名鉄運送 萩営業所)へ運びます。市の冊子に載っている収集運搬の業者に頼むこともできます。",
    pc: "ごみのステーションには出せません。メーカーの回収に出します。",
    kyoten: "支所などの拠点回収の場所へ持っていきます(回収する品目は場所ごとに違います)。",
    suigin: "割れないようにして、市の生活環境課(拠点回収)へ持っていきます。",
    konnan: "市では処理できません。販売店や専門の業者に相談します。",
  },
  itemNotes: {
    モバイルバッテリー:
      "※もったいナビ注: 市の早見表では「資源※」ですが、市の冊子の区分一覧に合わせて電池類にしています。発火を防ぐため、端子にテープを貼って絶縁すると安全です。",
    ボタン電池: "※もったいナビ注: 市の早見表では「資源※」ですが、市の冊子の区分一覧に合わせて電池類にしています。",
    充電式電池: "※もったいナビ注: 発火を防ぐため、端子にテープを貼って絶縁すると安全です。",
    "カセットボンベ（卓上）": "中身を使い切り、市の冊子のとおり穴をあけて、缶のコンテナへ。",
    "スプレー缶（液体以外）": "中身を使い切ってから出します。",
  },
}

/** 区分の「※」(拠点回収にも出せる)を外して注意文言にし、電池だけの品目を「電池類」にする */
export function normalizeNagatoRows(rows: readonly NamesOnlyRow[]): NamesOnlyRow[] {
  return rows.map((r) => {
    const kyoten = r.label.endsWith("※")
    let label = r.label.replace(/※$/, "")
    if (BATTERY_ITEMS.has(r.name)) label = DENCHI
    else if (label === "資源" && kyoten) label = "ビン缶ペット"
    const notes = [r.cityNote, kyoten && label !== DENCHI ? KYOTEN_NOTE : ""].filter(Boolean)
    return { name: r.name, label, cityNote: notes.join("") }
  })
}

const base = createStandardCsvAdapter(nagatoCityConfig)

export const nagatoCityAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: pdfRowsFetchSource({
    slug: "nagato-city",
    lgCode: "352110",
    pdfUrl: PDF_URL,
    pdfFile: "nagato-sasshi.pdf",
    mode: { custom: "scripts/adapters/nagato-city/cells.swift" },
    parse: (text) => normalizeNagatoRows(parseNagatoText(text)),
    // CC BY。早見表に品目ごとの注意書きは無いので、注意点は※の知らせだけ
    note: (r) => r.cityNote,
  }),
  parse: (source) => parseStandardCsv(nagatoCityConfig, source),
}
