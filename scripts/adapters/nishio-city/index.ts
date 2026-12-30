import { pdfRowsFetchSource } from "../../core/pdf-rows"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseNishioText } from "./parse"

/**
 * 愛知県西尾市「50音順別 家庭ごみの分け方・出し方」(PDF、令和8年4月作成版、590品目。掲載ページは 2026-07-28 更新)。
 * 利用条件の表記が無い(サイトポリシーに転載の禁止の記載なし。2026-12-20 確認)ので、品目名と区分だけを使い、
 * 市の「出し方・ワンポイント」の文は写さない(2026-12-20 Kaz 判断。docs/data-model.md「利用条件の表記が無い自治体」)。
 * PDFKit のテキストでは「出し方・ワンポイント」がページの末尾にまとまって出て、どの品目のものか決められないので、
 * 品目ごとの規則は使わない。安全に関わる品目(電池・スプレー缶・ライター・蛍光管など)は、市の PDF の事実を
 * itemNotes に自分の言葉で書く。2026-12-30 に全590行の品目名と区分を、文字の位置から作った表と照合(食い違い0)。
 * 台帳: 表記なし・ポリシー確認済み(2026-12-20)。削除依頼が来たら license に戻して消す(docs/data-model.md §41)。
 */
const CITY = "https://www.city.nishio.aichi.jp/"
const PAGE = CITY + "kurashi/gomi/1001393/1001864.html" // 50音順別家庭ごみの分け方・出し方(PDF の配布ページ)
const PDF_URL = CITY + "_res/projects/default_project/_page_/001/001/864/bunbetuhyou.2026.07.pdf"
const JOSETSU = "常設資源ステーション(市役所・平坂・米津・吉良の4か所)"
const BATTERY = `${JOSETSU}か、店などの拠点回収の電池の回収箱へ。`
const LIB =
  "モバイルバッテリーは、電池の回収箱(家電量販店などのものを含む)へ。膨らんだり傷んだりしたものは、市の拠点(常設資源ステーションなど)にだけ出せます。"
const SPRAY = "中身を使い切り、穴はあけずに出します。プラスチックのキャップやノズルはプラスチック資源へ。"
const LIGHTER = "中身を使い切ってから出します。"

export const nishioCityConfig: StandardCsvConfig = {
  slug: "nishio-city",
  name: "西尾市",
  watch: { kind: "page-link", pageUrl: PAGE, linkText: /50音順別家庭ごみの分け方・出し方/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 560,
  labelToId: {
    がんばって分別したけど燃やすしかないごみ: "moyasu",
    "資源物「プラスチック資源」": "pla",
    "資源物「空き缶」": "kan",
    "資源物「空きびん」": "bin",
    "資源物「大部分が金属」": "kinzoku",
    "資源物「スプレー缶」": "spray",
    "資源物「小型家電」": "kogata",
    "資源物「紙類」": "kami",
    "資源物「布類」": "nuno",
    "資源物「拠点」": "kyoten",
    "燃えないごみ「その他不燃ごみ」": "funen",
    "燃えないごみ「埋立」": "umetate",
    粗大: "sodai",
    特定家電: "kaden",
    処理困難物: "konnan",
  },
  officialLink: {
    moyasu: PAGE,
    pla: PAGE,
    kan: PAGE,
    bin: PAGE,
    kinzoku: PAGE,
    spray: PAGE,
    kogata: PAGE,
    kami: PAGE,
    nuno: PAGE,
    kyoten: PAGE,
    funen: PAGE,
    umetate: PAGE,
    sodai: PAGE,
    kaden: PAGE,
    konnan: PAGE,
  },
  notCollectedIds: ["kaden", "konnan"],
  // 市の PDF(p.1〜2「ごみと資源物の出し方」)の事実を、自分の言葉で書いた
  categoryNotes: {
    moyasu: "週2回、赤の指定袋に入れて、収集日の日の出から朝8時30分までに町内のごみステーションへ。",
    pla: "週1回、緑の指定袋に入れて、収集日の日の出から朝8時30分までに町内のプラステーションへ。",
    kan: `月2回の収集日の朝8時30分までに、町内の資源ステーションのコンテナへ。${JOSETSU}にも出せます。`,
    bin: `月2回の収集日の朝8時30分までに、町内の資源ステーションのコンテナへ。${JOSETSU}にも出せます。`,
    kinzoku: `月2回の収集日の朝8時30分までに、町内の資源ステーションのコンテナへ。${JOSETSU}にも出せます。`,
    spray: `月2回の収集日の朝8時30分までに、町内の資源ステーションのコンテナへ。${JOSETSU}にも出せます。中身を使い切り、穴はあけません。`,
    kogata: `月2回の収集日の朝8時30分までに、町内の資源ステーションのコンテナへ。${JOSETSU}にも出せます。`,
    kami: `月2回、ひもで十字にしばって資源ステーションへ(雑がみは紙袋か透明の袋に入れます)。${JOSETSU}にも出せます。`,
    nuno: `西尾地区は${JOSETSU}だけ。一色・吉良・幡豆地区は月2回、しばって資源ステーションへ(常設資源ステーションにも出せます)。`,
    kyoten: `スーパー・家電量販店・公共施設などの拠点回収の箱か、${JOSETSU}へ。`,
    funen: "地区によって出し方が違います。西尾地区は月2回、青の指定袋で燃えないごみステーションへ。一色・吉良・幡豆地区は月2回、資源ステーションのコンテナへ。",
    umetate: "地区によって出し方が違います。西尾地区は月2回、青の指定袋で燃えないごみステーションへ。一色・吉良・幡豆地区は月2回、資源ステーションのコンテナへ。",
    sodai: "クリーンセンターへ自分で持ち込むか(軽トラックの貸し出しがあります)、有料の戸別収集を使います。袋やコンテナに入らないもの、一度に5袋以上になるときも、ステーションに出さずに直接持ち込みます。",
    kaden: "家電リサイクル法の対象で、市の収集には出せません。買い替える店か買った店に引き取りを頼みます。",
    konnan: "市では処理できません。販売店に相談します。",
  },
  itemNotes: {
    乾電池: BATTERY,
    電池: BATTERY,
    ボタン電池: BATTERY,
    充電式電池: BATTERY,
    モバイルバッテリー: LIB,
    リチウムイオンバッテリー: `外せる電池は電池の回収箱へ。外せない製品(ハンディファン・電子たばこなど)は、製品ごと小型家電に出します。`,
    スプレー缶: SPRAY,
    エアゾール缶: SPRAY,
    カセットボンベ: SPRAY,
    "塗料容器（スプレー缶）": SPRAY,
    "ライター（金属製）": LIGHTER,
    "ライター(使い捨て）": LIGHTER,
    "使い捨てライター（プラ製）": LIGHTER,
    蛍光管: "電球は燃えないごみ(埋立)、LED のものは小型家電です。",
    "温度計（水銀製）": "拠点回収の、使い終わった蛍光管の回収容器へ。",
    "体温計（水銀）": "拠点回収の、使い終わった蛍光管の回収容器へ。",
  },
}

const base = createStandardCsvAdapter(nishioCityConfig)

export const nishioCityAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: pdfRowsFetchSource({
    slug: "nishio-city",
    lgCode: "232131",
    pdfUrl: PDF_URL,
    pdfFile: "bunbetuhyou.2026.07.pdf",
    mode: "text",
    parse: parseNishioText,
    // 表記なし。品目ごとの注意書きは使わない(itemNotes と区分の説明だけ)
    note: () => "",
  }),
  parse: (source) => parseStandardCsv(nishioCityConfig, source),
}
