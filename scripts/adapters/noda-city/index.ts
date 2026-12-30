import { type OwnWordsRule, ownWordsNote } from "../../core/own-words"
import { pdfRowsFetchSource } from "../../core/pdf-rows"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseNodaText } from "./parse"

/**
 * 千葉県野田市「ごみ分別一覧(令和8年4月1日時点)」(PDF。市の冊子の p.42〜51「分かりにくい・間違いやすい品目」、464品目)。
 * 利用条件の表記が無い(サイトポリシーに転載の禁止の記載なし。2026-12-20 確認)ので、品目名と区分だけを使い、
 * 市の注意事項の文は写さない(2026-12-20 Kaz 判断。docs/data-model.md「利用条件の表記が無い自治体」)。
 * 出し方に関わる事実(粗大ごみの基準・電池の持ち込み先・刃物の包み方など)は、規則(NODA_RULES)で自分の言葉の文にする。
 * PDFKit の文字の並びが崩れる所(約25か所)は parse.ts で直す。2026-12-30 に全464行を PDF の表と照合(食い違い0)。
 * 台帳: 表記なし・ポリシー確認済み(2026-12-20)。削除依頼が来たら license に戻して消す(docs/data-model.md §41)。
 */
const CITY = "https://www.city.noda.chiba.jp/"
const PAGE = CITY + "kurashi/kankyo/gomi/1000606.html" // ごみ分別一覧(PDF の配布ページ)
const PDF_URL = CITY + "_res/projects/default_project/_page_/001/000/606/R08bunbetsu.pdf"
const MADOGUCHI = "市役所5階の清掃計画課・清掃工場・リサイクルセンター・各出張所・関宿支所の窓口"
const SODAI_RULE = "1辺が40cm以上か、縦・横・高さの合計が90cm以上なら"

/** 市の注意事項に当てる規則(当たった文だけを、自分の言葉で注意文言にする) */
export const NODA_RULES: OwnWordsRule[] = [
  { test: /^(?![\s\S]*小型家電)基準以上(のもの)?は不燃粗大ごみ/, note: `${SODAI_RULE}不燃粗大ごみです。` },
  { test: /基準以上(のもの)?は可燃粗大ごみ/, note: `${SODAI_RULE}可燃粗大ごみです。` },
  { test: /基準以上は粗大ごみ$/, note: `${SODAI_RULE}粗大ごみです。` },
  {
    test: /基準以上は不燃粗大ごみ(または、)?小型家電持込/,
    note: `${SODAI_RULE}不燃粗大ごみです。小型家電の持ち込み・宅配便の回収にも出せます。`,
  },
  { test: /^(?![\s\S]*基準以上)[\s\S]*小型家電持込/, note: "小型家電の持ち込み回収・宅配便の回収にも出せます。" },
  { test: /基準に関わらず粗大ごみと(は)?ならない/, note: "大きさにかかわらず、粗大ごみにはなりません。" },
  { test: /不燃ごみとしても出せ/, note: "不燃ごみに出してもかまいません。" },
  { test: /バッテリーを使い切れない製品/, note: `電池を使い切れない製品は、${MADOGUCHI}へ持っていきます。` },
  { test: /^市役所５階清掃計画課|^市役所5階清掃計画課/, note: `${MADOGUCHI}へ持っていきます。` },
  { test: /ごみ減量協力店/, note: "市のごみ減量協力店(販売店)でも回収しています。" },
  { test: /個人情報を削除/, note: "データは消してから出します。" },
  { test: /穴を空けないで/, note: "中身を使い切り、穴はあけずに資源回収へ。" },
  {
    test: /中身を使い切れなかったもの/,
    note: `中身を使い切ってから不燃ごみへ。使い切れないときは${MADOGUCHI}へ持っていきます。`,
  },
  { test: /^(?![\s\S]*(穴を空けないで|使い切れなかった))[\s\S]*(中身を)?使い切って/, note: "中身を使い切ってから出します。" },
  { test: /紐で十字に縛って/, note: "ひもで十字にしばって、資源回収に出します。" },
  { test: /紙袋か段ボール箱に入れて/, note: "紙袋か段ボール箱に入れ、口を閉じて資源回収に出します。" },
  { test: /紙などに包んで「(.+?)在中」/, note: (m) => `けがをしないよう紙などで包み、「${m[1]}在中」と書いて出します。` },
  { test: /新聞紙などに包んで「(.+?)在中」/, note: (m) => `割れたものは新聞紙などで包み、「${m[1]}在中」と書いて出します。` },
  { test: /「資源」と貼り紙/, note: "「資源」と書いた紙を貼って、資源回収に出します。" },
  { test: /缶詰の缶などに入れて/, note: "空き缶などに入れて、資源回収に出します。" },
  { test: /専門業者へお問い合わせ/, note: "専門の業者に問い合わせます。" },
  { test: /事前に清掃計画課/, note: "先に市の清掃計画課に連絡します。" },
  { test: /2mを超える|２mを超える/, note: "2メートルを超えるものは、先に市の清掃計画課に連絡します。" },
  { test: /清掃管理課に登録/, note: "市の清掃管理課への登録が必要です(決まった回収場所で回収)。" },
  { test: /清掃管理課（7138[-－]1001）/, note: "先に市の清掃管理課(04-7138-1001)に連絡します。" },
  { test: /固めるか、新聞紙などに染み込ませて|凝固剤を使用するか/, note: "固めるか、新聞紙や布にしみ込ませて出します。" },
  { test: /水に浸して/, note: "水にひたしてから出します。" },
  { test: /乾電池を抜き取って|乾電池などは外して/, note: "乾電池は抜いてから出します。" },
  { test: /石油は使い切って/, note: "灯油は使い切ってから出します。" },
  { test: /PCリサイクル/, note: "「PCリサイクル」マークの付いたパソコンは、メーカーが追加の料金なしで回収します。" },
  { test: /廃車手続/, note: "廃車の手続きをしてから、市の清掃計画課に連絡します。" },
  { test: /二輪リサイクル/, note: "二輪車リサイクルのしくみで処分します。" },
  { test: /インクカートリッジ里帰り/, note: "市内の回収箱(インクカートリッジ里帰りプロジェクト。対象のメーカーに限ります)へ。" },
  { test: /37頁/, note: "家電リサイクル法の対象です。買い替える店か買った店に引き取りを頼みます。" },
  { test: /自分で(交換|取替え)した/, note: "自分で取り替えたものに限ります。" },
  { test: /すすいで資源回収/, note: "すすいで資源回収に出します。" },
  { test: /すすがずに/, note: "すすがずに出してかまいません。" },
  { test: /ビニール加工/, note: "ビニール加工されたものは可燃ごみです(大きさによっては可燃粗大ごみ)。" },
  { test: /5枚までごとに1点/, note: "5枚までを1点と数えます。" },
]

export const nodaCityConfig: StandardCsvConfig = {
  slug: "noda-city",
  name: "野田市",
  watch: { kind: "page-link", pageUrl: PAGE, linkText: /ごみ分別一覧/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 440,
  labelToId: {
    可燃: "kanen",
    不燃: "funen",
    資源: "shigen",
    "粗大(可燃)": "sodai-kanen",
    "粗大(不燃)": "sodai-funen",
    "粗大(可燃・不燃)": "sodai",
    有害: "yugai",
    医療ごみ: "iryo",
    メーカーによる自主回収: "pc",
    収集しません: "fuka",
  },
  officialLink: {
    kanen: PAGE,
    funen: PAGE,
    shigen: PAGE,
    "sodai-kanen": PAGE,
    "sodai-funen": PAGE,
    sodai: PAGE,
    yugai: PAGE,
    iryo: PAGE,
    pc: PAGE,
    fuka: PAGE,
  },
  notCollectedIds: ["pc", "fuka"],
  // 市の「ごみ分別一覧」の事実を、自分の言葉で書いた
  categoryNotes: {
    "sodai-kanen": `${SODAI_RULE}可燃粗大ごみです。`,
    "sodai-funen": `${SODAI_RULE}不燃粗大ごみです。`,
    sodai: `${SODAI_RULE}粗大ごみです(材質によって可燃か不燃かが変わります)。`,
    yugai: `乾電池・蛍光管などは有害ごみです。充電式電池・モバイルバッテリー・ボタン電池・コイン電池は、${MADOGUCHI}へ持っていきます(販売店の回収も使えます)。`,
    iryo: "在宅医療で使ったものです。市の清掃管理課に登録して、決まった回収場所に出します。",
    pc: "メーカーの回収に出します(小型家電の持ち込み・宅配便の回収も使えます)。",
    fuka: "市では収集しません。販売店や専門の業者に相談します。",
  },
}

const base = createStandardCsvAdapter(nodaCityConfig)

export const nodaCityAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: pdfRowsFetchSource({
    slug: "noda-city",
    lgCode: "122084",
    pdfUrl: PDF_URL,
    pdfFile: "R08bunbetsu.pdf",
    mode: "text",
    parse: parseNodaText,
    // 表記なし。市の注意事項は写さず、規則で自分の言葉の文にする
    note: (r) => ownWordsNote(NODA_RULES, r.cityNote),
  }),
  parse: (source) => parseStandardCsv(nodaCityConfig, source),
}
