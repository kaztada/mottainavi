import { fetchBinaryWithCache } from "../../core/fetch-cache"
import { rowsFetchSource } from "../../core/own-words"
import { readSource } from "../../core/source"
import { join } from "node:path"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseManiwaXlsx } from "./parse"

/**
 * 岡山県真庭市「ごみ収集関連データ」の「ごみの分別一覧」(市のオープンデータ、CC BY、Excel 822品目。2025-02-25 更新)。
 * 県のカタログの同じデータセットは古い URL のまま(2018年)なので、市のページの Excel を使う。
 * Excel を parse.ts で行にし、標準形式の CSV(data/cache/maniwa-city.csv)にしてから共通アダプタで読む。
 *
 * 鮮度の確認(2026-12-30): 市の「家庭ごみ分別表」(令和7年4月)と「ごみの分別一覧(50音順)」PDF(掲載ページは 2026-04-01 更新)
 * と照合。区分の名前と危険物の区分は一致。スプレー缶は、データと50音順の PDF は「使い切って穴をあける」、分別表の絵は
 * 「ガスをぬいてください」(穴あけには触れない)で、カセット式ボンベは「穴あけ不要」。市の文のまま載せる。
 * データにモバイルバッテリーの行は無い。充電式電池(市では取り扱わない・販売店へ)の別名にする(aliases.json)。
 */
const CITY = "https://www.city.maniwa.lg.jp/"
const BUNBETSU = CITY + "soshiki/171/98300.html" // 令和8年度のごみ収集日程及び家庭ごみ分別表
const RECHARGEABLE_NOTE =
  "※もったいナビ注: ごみの収集には出せませんが、家電量販店などの回収ボックス(リサイクル協力店)に持っていけます。クリーンセンターや中継施設に直接持ち込むこともでき、こわれていて協力店に断られたものも、そこで受け付けます(市の「令和8年度のごみ収集日程及び家庭ごみ分別表」のページ)。発火のおそれがあるので、ほかのごみには混ぜません。"

export const maniwaCityConfig: StandardCsvConfig = {
  slug: "maniwa-city",
  name: "真庭市",
  watch: { kind: "page-link", pageUrl: CITY + "soshiki/14/1801.html", linkText: /ごみの分別一覧/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 780,
  labelToId: {
    燃えるごみ類: "moeru",
    "アルミ缶・スチール缶": "kan",
    "スチール・アルミ缶": "kan",
    "ビン類(色毎に分類)": "bin",
    ペットボトル: "pet",
    プラスチック容器包装類: "youki-pla",
    プラスチック製品: "seihin-pla",
    小型家電: "kogata",
    乾電池: "denchi",
    古紙類: "koshi",
    "古紙類(雑がみ)": "koshi",
    "ガラス・陶磁器類": "garasu",
    蛍光管類: "keikou",
    "金属類(小)": "kinzoku",
    "カン・金物類": "kinzoku",
    "金属類(大)": "sodai",
    粗大ごみ類: "sodai",
    廃食油: "haishoku",
    持ち込みごみ: "mochikomi",
    収集できません: "kaden",
    取り扱いできません: "fuka",
    かかりつけの医療機関にご相談ください: "iryo",
  },
  officialLink: {
    moeru: BUNBETSU,
    kan: BUNBETSU,
    bin: BUNBETSU,
    pet: BUNBETSU,
    "youki-pla": BUNBETSU,
    "seihin-pla": BUNBETSU,
    kogata: BUNBETSU,
    denchi: BUNBETSU,
    koshi: BUNBETSU,
    garasu: BUNBETSU,
    keikou: BUNBETSU,
    kinzoku: BUNBETSU,
    sodai: BUNBETSU,
    haishoku: BUNBETSU,
    mochikomi: BUNBETSU,
    kaden: BUNBETSU,
    fuka: BUNBETSU,
    iryo: BUNBETSU,
  },
  notCollectedIds: ["mochikomi", "kaden", "fuka", "iryo"],
  // 市の「家庭ごみ分別表」(令和7年4月)の事実を、自分の言葉で書いた
  // 名前の記入: 市の「令和8年度のごみ収集」のページ(廃食油・古紙類は不要。2026-12-30 確認)
  categoryNotes: {
    moeru: "燃えるごみ用の袋に入れ、名前を書いて、収集日の朝8時30分までに出します(10キロまで)。",
    kan: "市販の破れにくい無色透明か無色半透明の袋に入れて出します(70リットルまで)。中を軽くすすぎます。袋に名前を書きます(書いていないと回収されません)。",
    bin: "無色透明・茶色・その他の色に分けて、無色透明か無色半透明の袋に入れて出します。ふたとラベルは外します。袋に名前を書きます(書いていないと回収されません)。",
    pet: "ふたとラベルを外して軽くすすぎ、無色透明か無色半透明の袋に入れて出します。袋に名前を書きます(書いていないと回収されません)。",
    "youki-pla": "汚れをすすいで、無色透明か無色半透明の袋に入れて出します。汚れが落ちないものは燃えるごみへ。袋に名前を書きます(書いていないと回収されません)。",
    "seihin-pla": "プラマークの無いプラスチック製品です。無色透明か無色半透明の袋に入れて出します。金属が付いたものは燃えないごみ(金属類(小))へ。袋に名前を書きます(書いていないと回収されません)。",
    kogata:
      "無色透明か無色半透明の袋に入れ、名前を書いて出します。個人情報は消しておきます。携帯電話・デジタルカメラなどの小さなものは、市役所の本庁舎・振興局にも持ち込めます。",
    denchi: "破れにくい無色透明か無色半透明の袋に入れて出します(コイン電池は一緒でよい。ボタン電池は不可)。袋に名前を書きます(書いていないと回収されません)。",
    koshi: "新聞・雑誌・段ボール・牛乳パック・雑がみを、紙ひもなどでくくって出します。",
    garasu: "燃えないごみ用の袋に入れて出します。割れたものは紙などで包みます。袋に名前を書きます(書いていないと回収されません)。",
    keikou: "燃えないごみ用の袋に入れて出します。蛍光管・電球・水銀体温計は、割れないようにケースなどに入れます。袋に名前を書きます(書いていないと回収されません)。",
    kinzoku: "燃えないごみ用の袋に入れて出します。スプレー缶などはガスを抜きます。袋に名前を書きます(書いていないと回収されません)。",
    sodai: "袋に入らないもの(大人の自転車・ねこ車くらいの大きさ、10キロまで)は、粗大用の札に名前を書いて貼って出します(書いていないと回収されません)。",
    haishoku: "揚げかすをこして、ペットボトルなどの容器に入れ、ふたを固く閉めて出します。",
    mochikomi:
      "クリーンセンターまにわ(0867-42-7453)などの施設に自分で持ち込みます(月〜金曜日と毎月第1・第3日曜日、9時〜12時・13時〜16時30分)。",
    kaden: "家電リサイクル法の対象です。家電販売店に引き取ってもらうか、郵便局でリサイクル券を買ってクリーンセンターに持ち込みます(運搬費がかかります)。",
    fuka: "まずは販売店や取扱店に相談します。",
    iryo: "かかりつけの医療機関に相談します。",
  },
  itemNotes: {
    充電式電池: RECHARGEABLE_NOTE,
  },
}

const base = createStandardCsvAdapter(maniwaCityConfig)

export const maniwaCityAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: rowsFetchSource({
    slug: "maniwa-city",
    minRows: maniwaCityConfig.expectedMinItems,
    lgCode: "332143",
    async loadRows({ refresh, rawDir }) {
      const { data } = await fetchBinaryWithCache(readSource("maniwa-city").file_url, join(rawDir, "gomi-bunbetsu.xlsx"), refresh)
      return parseManiwaXlsx(data)
    },
    // CC BY。市の出し方のワンポイントをそのまま使う
    note: (r) => r.cityNote,
  }),
  parse: (source) => parseStandardCsv(maniwaCityConfig, source),
}
