import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { toStandardCsv } from "./convert"

/**
 * 石川県加賀市「ごみ分別品目一覧(令和5年3月現在)」(石川県オープンデータカタログ、CC BY、CSV 1,607品目。
 * カタログの更新 2025-09-26)。列が国の標準形式と違うので convert.ts で直してから共通アダプタで読む。
 *
 * 鮮度の確認(2026-12-30): 市の「ごみの分け方、出し方」(2026-04-24 更新)・令和8年度ごみカレンダー・
 * スプレー缶(2023-10)・リチウムイオン電池(2020-10)のページと照合。区分の名前や収集の仕組みは変わっていない。
 * 食い違いは次の4点で、データは書き換えずに注意文言で知らせる(区分の食い違い1件だけは区分も直す: convert.ts の LABEL_FIX)
 * - 家庭用カセット式のガスボンベが粗大ごみ → 市の案内では有害ごみ(カセットガスボンベ)
 * - 「バッテリー」の注意点の「家電製品用の小さいものはもえないごみ」→ 現行の案内では、電池は外して有害ごみ。
 *   外せない製品も有害ごみ(令和8年度カレンダー)
 * - モバイルバッテリーの行が無い → リチウムイオン電池と同じ有害ごみ(市のリチウムイオン電池のページ)。aliases.json で別名にする
 * - 「スプレー缶」の行に注意点が無い → 中身を使い切り、屋外で穴をあける(市のスプレー缶のページ)
 */
const CITY = "https://www.city.kaga.ishikawa.jp/"
const WAKEKATA = CITY + "kurashi/gomi_recycle/katei_gomi/4040.html" // ごみの分け方、出し方
const SPRAY_NOTE = "中身を使い切り、屋外など風通しがよく火の気のない場所で穴をあけてから、有害ごみの日に出します。"
const DEVICE_NOTE =
  "※もったいナビ注: 外した電池は有害ごみへ。電池が外せない製品は、製品ごと有害ごみに出します(令和8年度のごみカレンダー)。"
const LIB_NOTE =
  "リチウムイオン電池・モバイルバッテリーは有害ごみです。製品から外せる電池は外して有害ごみへ(本体はもえないごみ)。電池が外せない製品は、製品ごと有害ごみに出します(令和8年度のごみカレンダー)。家電量販店などの回収ボックスにも出せます。"

export const kagaCityConfig: StandardCsvConfig = {
  slug: "kaga-city",
  name: "加賀市",
  watch: {
    kind: "ckan",
    api: "https://ckan.opendata.pref.ishikawa.lg.jp/api/3/action/package_show?id=172065_gomibunbetu",
    format: "CSV",
  },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 1500,
  labelToId: {
    もえるごみ: "moeru",
    もえないごみ: "moenai",
    プラスチック製容器包装: "pla",
    紙製容器包装: "kami",
    古紙: "koshi",
    資源ごみ: "shigen",
    有害ごみ: "yugai",
    埋立ごみ: "umetate",
    粗大ごみ: "sodai",
    市で処理できないもの: "fuka",
  },
  officialLink: {
    moeru: WAKEKATA,
    moenai: WAKEKATA,
    pla: WAKEKATA,
    kami: WAKEKATA,
    koshi: WAKEKATA,
    shigen: WAKEKATA,
    yugai: WAKEKATA,
    umetate: WAKEKATA,
    sodai: WAKEKATA,
    fuka: WAKEKATA,
  },
  notCollectedIds: ["sodai", "fuka"],
  // 市の「ごみの分け方、出し方」(2026-04-24 更新)の事実を、自分の言葉で書いた
  categoryNotes: {
    moeru: "加賀市の指定ごみ袋に入れて出します。袋に入っても粗大ごみになるもの(じゅうたん・布団・ホースなど)があります。",
    moenai:
      "加賀地区は透明か半透明の中身の見える袋で、山中地区は指定のコンテナ(かご)に出します。割れたガラスや刃物は新聞紙などで包みます。縦・横・高さの合計が1メートルを超えるか、30キロを超えるものは粗大ごみです。",
    pla: "プラマークの付いたものを、すすいで水気を切り、透明か半透明の袋に入れて出します。汚れが落ちないものはもえるごみへ。",
    kami: "紙箱・紙袋・包装紙などを、透明か半透明の袋に入れて出します。大きなものは雑誌・チラシと一緒に出すこともできます。",
    koshi: "新聞・雑誌とチラシ・段ボールに分けて、それぞれ紙ひもでしばって出します。",
    shigen:
      "空き缶・空きびん・ペットボトルは、中を空にしてすすぎ、指定のコンテナ(かご)へ(びんは透明・茶色・その他の色に分けます。ペットボトルはキャップとラベルを外します)。紙パックは洗って乾かし、開いて束ねます。",
    yugai:
      "スプレー缶・カセットガスボンベ・ライター・乾電池・蛍光灯・体温計などです。スプレー缶は中身を使い切って穴をあけます。ガス抜きや穴あけは、屋外など風通しがよく火の気のない場所で行います。電池が外せない家電も有害ごみです(令和8年度のごみカレンダー)。",
    umetate: "コンクリートがら・アスファルトがらです。市の「ごみの分け方、出し方」には出し方が載っていないので、市の環境課に確かめます。",
    sodai:
      "縦・横・高さの合計が1メートルを超えるか、30キロを超えるものです。自分で市のごみ処理施設(環境美化センター 0761-73-5600)へ運ぶか、市の許可業者に頼みます(有料。50キロまで500円、それを超えると10キロごとに100円。スプリングの入ったマットレス・ソファーは500円を加算)。",
    fuka: "市の施設でも処理できません。販売店や専門の業者に相談します(家電リサイクル法の対象の家電は販売店か許可業者、パソコンはメーカーか回収の業者へ)。",
  },
  itemNotes: {
    "ガスボンべ（家庭用カセット式）":
      "※もったいナビ注: 市のデータ(令和5年3月現在)では粗大ごみですが、市の「ごみの分け方、出し方」(2026年4月更新)に合わせて有害ごみにしています。",
    バッテリー:
      "※もったいナビ注: 市の現行の案内では、家電製品の小さな電池は外して有害ごみです(電池が外せない製品は製品ごと有害ごみ)。",
    "シェーバー（電気式）": DEVICE_NOTE,
    電気シェーバー: DEVICE_NOTE,
    電動歯ブラシ: DEVICE_NOTE,
    "ひげそり（電気式）": DEVICE_NOTE,
    スプレー缶: SPRAY_NOTE,
    リチウムイオン電池: LIB_NOTE,
    充電式電池: LIB_NOTE,
  },
}

const base = createStandardCsvAdapter(kagaCityConfig)

export const kagaCityAdapter: StandardCsvAdapter = {
  ...base,
  parse: (source) => parseStandardCsv(kagaCityConfig, toStandardCsv(source)),
}
