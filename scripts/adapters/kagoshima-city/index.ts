import {
  type StandardCsvConfig,
  createStandardCsvAdapter,
} from "../../core/standard-csv"

/**
 * 鹿児島市「ごみの分別一覧」(BODIK オープンデータ、鹿児島市オープンデータ利用規約で CC BY 4.0)。
 * 国の標準形式なので共通アダプタ(scripts/core/standard-csv.ts)の設定だけを書く。原本は CP932。
 * 「備考」「料金備考」の列にも出し方の注意(粗大ごみの申込先、持ち込み時の事前連絡など)があるので注意文言に足す。
 * 取得元の URL は data/municipalities/kagoshima-city/source.json。更新は BODIK の API で見張る(scripts/update-data.ts)。
 */
const BASE =
  "https://www.city.kagoshima.lg.jp/shigenseisaku/gomi/kate/dashikata/wakekata/"
const DENKYU = BASE + "denkyu.html" // 電球・蛍光灯/乾電池/小型充電式電池等/スプレー缶類
const NOT_COLLECTED =
  "https://www.city.kagoshima.lg.jp/kurashi/gomi/kate/dashikata/dekinaimono/index.html"

/** 市のデータは「小型家電」だが、回収ボックスのページの対象14品目に名前が無い品目(2026-12-30 確認) */
const NOT_IN_BOX_LIST =
  "※もったいナビ注: 市の回収ボックスのページにある対象14品目には、この品目の名前がありません。ボックスに入れる前に、市の資源政策課(099-216-1290)にご確認ください。"

export const kagoshimaCityConfig: StandardCsvConfig = {
  slug: "kagoshima-city",
  name: "鹿児島市",
  watch: { kind: "ckan", api: "https://data.bodik.jp/api/3/action/package_show?id=462012_gomibunbetsu" },
  encoding: "shift_jis",
  headerPrefix: "ゴミの分別方法_",
  expectedMinItems: 1100,
  labelToId: {
    もやせるごみ: "moyaseru",
    もやせないごみ: "moyasenai",
    金属類: "kinzoku",
    "缶・びん": "kan-bin",
    ペットボトル: "pet",
    "電球・蛍光灯": "denkyu",
    プラ容器類: "pla",
    "古紙(雑紙)": "koshi",
    "古紙(紙パック)": "koshi",
    "古紙(新聞)": "koshi",
    "古紙(段ボール)": "koshi",
    衣類: "irui",
    乾電池: "kandenchi",
    小型充電式電池等: "juden",
    スプレー缶類: "spray",
    粗大ごみ: "sodai",
    小型家電: "kogata",
    剪定枝: "sentei",
    "※資源政策課等へ持ち込みを": "mochikomi",
    リサイクル家電: "kaden",
    "収集・受入しない": "fuka",
    収集しない: "fuka",
  },
  officialLink: {
    moyaseru: BASE + "moyaseru.html",
    moyasenai: BASE + "moyasenai.html",
    kinzoku: BASE + "kinzokurui.html",
    "kan-bin": BASE + "kan.html",
    pet: BASE + "kan.html",
    denkyu: DENKYU,
    pla: BASE + "plastic.html",
    koshi: BASE + "koshi.html",
    irui: BASE + "koshi.html",
    kandenchi: DENKYU,
    juden: DENKYU,
    spray: DENKYU,
    sodai: BASE + "sodaigomi.html",
    kogata: BASE + "kogatakaden.html",
    sentei: "https://www.city.kagoshima.lg.jp/recycle/senteishikokuchi.html",
    mochikomi: BASE + "sakuin.html",
    kaden: NOT_COLLECTED,
    fuka: NOT_COLLECTED,
  },
  notCollectedIds: ["kaden", "fuka"],
  // 市のページ(粗大ごみ、電球・蛍光灯/乾電池/小型充電式電池等/スプレー缶類、リチウムイオン電池の分別)の説明。
  // 電池とスプレー缶は、市のデータでは注意書きが空の品目が多いので、火災を防ぐ条件を区分の説明で補う(2026-12-30 確認)
  categoryNotes: {
    // 電池を外せる製品も、電気で動く製品の多くも「金属類」にあるが、市のデータには電池の注意が無い
    // (市のページ「金属類」と「リチウムイオン電池の内蔵された電子機器などの適切な分別」、2026-12-30 確認)
    kinzoku:
      "45リットルまでの透明袋に入れて出します。電池を使う製品は、必ず電池を外してから出してください。外した充電式電池は、端子部分にテープを貼って絶縁し「小型充電式電池等」へ、乾電池は「乾電池」へ。ボタン電池は電器店などの回収協力店へ(型式記号がCR・BRのものは、テープなどで絶縁して「もやせないごみ」)。充電式電池を取り外せない製品は「金属類」には出せません(長さ25cm以内なら「小型充電式電池等」。25cmを超えるものは、45リットルの透明袋に入れて口が結べれば「もやせないごみ」、結べなければ「粗大ごみ」)。刃物は厚紙などで包み、「キケン」と書いて出します。",
    kogata:
      "市の回収ボックスの対象は、携帯電話(スマートフォン・PHSを含む)・携帯ラジオ・携帯テレビ・デジタルカメラ・ビデオカメラ・ポータブルDVDプレーヤー・ポータブル音楽プレーヤー・外付けハードディスク・電子辞書・電卓・小型ゲーム機(携帯型)・ノートパソコン・火災報知器・電子機器の付属品(ACアダプター、リモコン、充電器、コード・ケーブル類)の14品目で、投入口(25cm×10cm)に入るものだけです。この中に無いものは、入れる前に市の資源政策課(099-216-1290)にご確認ください。取り外せる電池をすべて外してください。充電式電池が外れない製品は、付けたまま入れられます。",
    kandenchi:
      "端子部分にテープを貼って絶縁し、透明ごみ袋(45リットルまで)に入れて出します。電球・蛍光灯、小型充電式電池等、スプレー缶類とは別の袋にしてください。ほかのごみに混ぜると火災の原因になります。",
    juden:
      "電池は端子部分にテープを貼って絶縁し、透明ごみ袋(45リットルまで)に入れて出します。膨張・変形したものは、ほかのものと袋を分けてください(膨張・変形したものに限り、北部清掃工場へ「もやせないごみ」として持ち込むこともできます)。電球・蛍光灯、乾電池、スプレー缶類とも別の袋です。ほかのごみや資源物に混ぜると火災の原因になります。電池を取り外せる電化製品は、電池を外して、本体は「金属類」に出します(45リットルの透明袋に入れて口が結べなければ「粗大ごみ」)。電池を取り外せない電化製品は、長さ25cm以内のものが対象です。25cmを超えるものは、45リットルの透明袋に入れて口が結べれば「もやせないごみ」、結べなければ「粗大ごみ」です。",
    spray:
      "中身のガスはできるだけ使い切ってから、透明ごみ袋(45リットルまで)に入れて出します。使い切れないときも「スプレー缶類」の日に出せます。危険なので、穴は開けないでください。電球・蛍光灯、乾電池、小型充電式電池等とは別の袋にしてください。ほかのごみや金属類に混ぜると、ごみ収集車の火災や発火・爆発の原因になります。",
    sodai:
      "事前申込制です(有料。品目により350円または700円)。申込みは1世帯1回5点まで。",
  },
  // 古紙の種類(雑紙・紙パック・新聞・段ボール)だけ「出し方: …。」として残す
  sameAsCategory: new Set([
    "もやせるごみ",
    "もやせないごみ",
    "金属類",
    "缶・びん",
    "ペットボトル",
    "電球・蛍光灯",
    "プラ容器類",
    "衣類",
    "乾電池",
    "小型充電式電池等",
    "スプレー缶類",
    "粗大ごみ",
    "小型家電",
    "剪定枝",
    "※資源政策課等へ持ち込みを",
    "リサイクル家電",
    "収集・受入しない",
    "収集しない",
  ]),
  // 「金属類/小型家電」「小型充電式電池等/小型家電」などを2枚のカードに分ける
  labelSeparator: "/",
  fullWidthKana: true,
  extraNoteColumns: ["料金備考", "備考"],
  // 市の冊子「ごみ分別辞典」・市のページ(プラスチック容器類)とデータが食い違う品目(2026-10-02 照合)
  itemNotes: {
    // 市のデータの注意点は「電池が外せないものは「もやせないごみ」」だけ。充電式は市の電池のページに合わせる(2026-12-30 確認)
    腕時計:
      "※もったいナビ注: 電池を外せない腕時計のうち、スマートウォッチなどの充電式で長さ25cm以内のものは「小型充電式電池等」に出します(市のリチウムイオン電池の分別のページ)。下の「電池が外せないものは「もやせないごみ」」は、充電式でないものの案内としてお読みください。",
    "タブレット等の携帯端末<バッテリー内臓>": NOT_IN_BOX_LIST,
    ブルーレイプレーヤー: NOT_IN_BOX_LIST,
    "化粧品の容器<プラ製>":
      "※もったいナビ注: 市のページと分別辞典(冊子)では「プラスチック容器類」と案内されています。市のデータ(この表示の区分)と食い違うため、最新は公式サイトでご確認ください。",
  },
}

export const kagoshimaCityAdapter = createStandardCsvAdapter(kagoshimaCityConfig)
