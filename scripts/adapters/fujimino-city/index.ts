import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { toStandardCsv } from "./convert"

/**
 * ふじみ野市「ごみ分別辞典」(市のオープンデータ、ふじみ野市オープンデータ利用規約(出典と加工の表示で自由に利用可)、
 * CP932 の CSV、648行。市のページの更新 2025-06-16)。独自の3列なので convert.ts で標準形式に直してから共通アダプタで読む。
 * 市の注意事項は利用規約にしたがって載せる(出典と、もったいナビが加工したことを表示する)。
 *
 * 市の冊子「令和8年度 ごみの分け方・出し方」(2026-04。リチウムイオン電池の扱いが変わった)と照合した(2026-12-21)。
 * CSV は冊子より古く、区分が違う品目が8つあった。区分は冊子に合わせて直し(convert.ts の BOOKLET_LABEL)、直したことを品目ごとの注記で知らせる(ITEM_NOTES)。
 * リチウムイオン電池まわり(有害ごみの袋・回収ボックス・電池入りの家電)も、区分の注意文言に冊子の事実を自分の言葉で書いた。
 */
const SITE = "https://www.city.fujimino.saitama.jp/"
const OPENDATA = SITE + "soshikiichiran/joho_tokeika/digital/opendata/10554.html"
const WAKEKATA = SITE + "kurashinojoho/gomi_recycle/1/01/10743.html" // ごみの分け方・出し方(冊子の配布ページ)
const BOOK = "市の冊子「令和8年度 ごみの分け方・出し方」"

const SHINSATSU = (what: string) => `※もったいナビ注: ${BOOK}では、${what}(このデータは2025年6月の版で、冊子より古い)。`

/** CSV と冊子で区分が違う品目(2026-12-21 照合)。市のデータは書き換えず、冊子の案内を添える */
/** 区分を冊子に合わせて直した品目の注記 */
const NAOSHI = (old: string, what: string) =>
  `※もったいナビ注: 市のオープンデータ(2025年6月の版)では「${old}」ですが、新しい${BOOK}に合わせて区分を直しています。${what}`

const ITEM_NOTES: Record<string, string> = {
  携帯電話: NAOSHI(
    "もやさないごみ",
    "バッテリーが外せるなら外して、本体はもやさないごみ、バッテリーは有害ごみへ。データは消してから出します。"
  ),
  スマートフォン: NAOSHI(
    "もやさないごみ",
    "バッテリーが外せるなら外して、本体はもやさないごみ、バッテリーは有害ごみへ。データは消してから出します。"
  ),
  "キーボード（楽器）": NAOSHI("粗大ごみ", "50cm以上のものは粗大ごみです。"),
  "波板（プラスチック製）": NAOSHI(
    "容器包装以外のプラスチック類",
    "1日2枚まで。FRP製は出せないので、購入店か市の許可業者に相談します。"
  ),
  歯ブラシ: NAOSHI("容器包装以外のプラスチック類", ""),
  半紙: NAOSHI("もやすごみ", ""),
  ヘルメット: NAOSHI("容器包装以外のプラスチック類", "事業で使ったものは出せません。"),
  ボウリングのボール: NAOSHI("もやさないごみ", "市の許可業者に相談します。"),
  扇風機: SHINSATSU(
    "充電式の扇風機は、ほかのごみと袋を分けて「電池入り」と書き、有害ごみに出します"
  ),
  イヤホン: SHINSATSU(
    "ワイヤレスイヤホンは、ほかのごみと袋を分けて「電池入り」と書き、有害ごみに出します"
  ),
}

export const fujiminoCityConfig: StandardCsvConfig = {
  slug: "fujimino-city",
  name: "ふじみ野市",
  watch: { kind: "page-link", pageUrl: OPENDATA, linkText: /ごみ分別辞典.*CSV/ },
  encoding: "shift_jis",
  headerPrefix: "",
  expectedMinItems: 600,
  labelToId: {
    もやすごみ: "moyasu",
    もやさないごみ: "moyasanai",
    容器包装プラスチック類: "youki-pla",
    容器包装以外のプラスチック類: "sonota-pla",
    "資源物1(びん・新聞紙・ダンボール・紙パック・布類)": "shigen1",
    "資源物2(飲み物のかん・ペットボトル・雑誌・雑がみ)": "shigen2",
    有害ごみ: "yugai",
    粗大ごみ: "sodai",
    "粗大ごみ(有料品目)": "sodai-yuryo",
    家電リサイクル: "kaden",
    家庭用パソコンリサイクル: "pc",
    家庭用パソコン: "pc",
    市では収集できないもの: "fuka",
  },
  officialLink: {
    moyasu: WAKEKATA,
    moyasanai: WAKEKATA,
    "youki-pla": WAKEKATA,
    "sonota-pla": WAKEKATA,
    shigen1: WAKEKATA,
    shigen2: WAKEKATA,
    yugai: WAKEKATA,
    sodai: WAKEKATA,
    "sodai-yuryo": WAKEKATA,
    kaden: WAKEKATA,
    pc: WAKEKATA,
    fuka: WAKEKATA,
  },
  notCollectedIds: ["kaden", "pc", "fuka"],
  // 市の冊子「令和8年度 ごみの分け方・出し方」(2026-04)の事実を、自分の言葉で書いた
  categoryNotes: {
    yugai:
      "リチウムイオン電池・モバイルバッテリーは有害ごみです(発火を防ぐため、もやすごみ・もやさないごみに混ぜない)。使い切って端子にテープを貼り、市の「使用済み乾電池・リチウムイオン電池袋」(オレンジ色)か、「リチウムイオン電池」と書いた透明・半透明の袋に入れます。電池が外せない家電は、ほかのごみと袋を分けて「電池入り」と書きます。膨らんだ電池は、できるだけ環境センターへ持ち込みます(無理なときは「膨張したリチウムイオン電池」と書いて袋に)。市の施設のリチウムイオン電池回収ボックス(電池単体・モバイルバッテリー。膨らんだものは不可)も使えます。スプレー缶・カセットボンベは中身を使い切り(穴は開けなくてよい。中身が残ったものは出せません)、ほかの缶とは袋を分けて出します。使い捨てライターは使い切って、屋外でガスを抜き、中身の見える袋に入れて「危険」と書きます。",
    moyasanai:
      "電池は外してから出します。リチウムイオン電池が外せない製品は、もやさないごみではなく、袋を分けて「電池入り」と書いて有害ごみへ(市の冊子 2026-04)。",
    "sodai-yuryo":
      "有料の品目です。市の粗大ごみ処理手数料納付券(シール券)を前もって買って貼り、粗大ごみの日の朝8時までにいつもの集積所へ出します(申し込みは不要。金額は品目ごとの案内のとおり)。環境センターへ自分で持ち込むと半額です。",
    kaden: "家電リサイクル法の対象です。買った店か買い替える店に引き取りを頼みます。",
    pc: "パソコンはメーカーの回収(パソコンリサイクル)に出します。",
    fuka: "品目ごとの案内に従って、購入店や市の許可業者などに相談します。",
  },
  itemNotes: ITEM_NOTES,
}

const base = createStandardCsvAdapter(fujiminoCityConfig)

export const fujiminoCityAdapter: StandardCsvAdapter = {
  ...base,
  parse: (source) => parseStandardCsv(fujiminoCityConfig, toStandardCsv(source)),
}
