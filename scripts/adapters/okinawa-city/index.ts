import {
  type StandardCsvConfig,
  createStandardCsvAdapter,
} from "../../core/standard-csv"

/**
 * 沖縄市「ごみの分別方法一覧」(BODIK オープンデータ、沖縄市オープンデータ利用規約で CC BY 4.0、UTF-8 CSV)。
 * 国の標準形式なので共通アダプタ(scripts/core/standard-csv.ts)の設定だけを書く。
 * 市は版ごとに新しいファイルをデータセットに足す(例: ごみの分別方法一覧_2026-02-26)。
 * 取得元の URL は data/municipalities/okinawa-city/source.json。更新は BODIK の API で見張る(scripts/update-data.ts)。
 */
const BASE = "https://www.city.okinawa.okinawa.jp/kurashi/gomi/gomikensaku/"
const KANKYOKA = "迷ったら市の環境課(098-939-1212)にご確認ください。"
// 市のページ「ごみの適切な分別にご協力をお願いします」(もやせないごみの出し方、2026-12-30 確認)
const LEFTOVER_GAS =
  "※もったいナビ注: 中身を使い切ってから出します。どうしても使い切れないときは、袋を分けて「残量あり」と袋に書いて、同じ「資源ごみ(かん)」に出してください。穴をあける必要はありません(市のページの案内)。"
const mismatch = (siteLabel: string) =>
  `※もったいナビ注: 市のサイトの検索ページでは「${siteLabel}」と案内されています。市のデータ(この表示の区分)と食い違うため、${KANKYOKA}`

export const okinawaCityConfig: StandardCsvConfig = {
  slug: "okinawa-city",
  name: "沖縄市",
  watch: {
    kind: "ckan",
    api: "https://data.bodik.jp/api/3/action/package_show?id=472115_separate_garbage_20241201",
  },
  encoding: "utf-8",
  headerPrefix: "ゴミの分別方法_",
  expectedMinItems: 700,
  labelToId: {
    もやせる: "moyaseru",
    もやせるごみ: "moyaseru",
    もやせない: "moyasenai",
    もやせないごみ: "moyasenai",
    "資源ごみ(紙)": "kami",
    "資源ごみ(びん)": "bin",
    "資源ごみ(かん)": "kan",
    "資源ごみ(ペットボトル)": "pet",
    "資源ごみ(草木)": "kusaki",
    有害ごみ: "yugai",
    粗大ごみ: "sodai",
    収集しません: "fuka",
  },
  officialLink: {
    moyaseru: BASE + "moyaseru.html",
    moyasenai: BASE + "moyasenai.html",
    kami: BASE + "kami.html",
    bin: BASE + "bin.html",
    kan: BASE + "kan.html",
    pet: BASE + "petbottle.html",
    kusaki: BASE + "kusaki.html",
    yugai: BASE + "yuugaigomi.html",
    sodai: BASE + "sodaigomi.html",
    fuka: BASE + "shuushuushinai.html",
  },
  notCollectedIds: ["fuka"],
  // 市のページ(有害ごみ、充電式電池等の適切な排出、粗大ごみ、草木類)の説明
  categoryNotes: {
    // もやせないごみには電化製品が多いのに、市のデータでは電池の注意が無い品目(掃除機など)や、
    // 「電池は外す」だけで外せないときの出し方が無い品目があるため(2026-12-30 確認)
    moyasenai:
      "割れものや先のとがったもの、刃物は危ないので、新聞紙などに包んで出します。電池を使う製品は、電池を外してから出してください。外した電池は、電極にテープを貼って絶縁し「有害ごみ」へ(充電式電池は、できるだけ充電を使い切ってから)。充電式電池やボタン電池を簡単に取り外せない電化製品は、もやせないごみではなく、本体ごと「有害ごみ」に出します(充電式で、45リットルの袋に入らないものや10kgを超えるものは「粗大ごみ」)。下に「電池は外す」「バッテリーは外す」とあるのは、簡単に取り外せる場合の案内です。バッテリーを外すのに鍵が要るものは、バッテリーを外して有害ごみに出すか、鍵も一緒に出します。充電式電池がもやせないごみに混ざると、ごみ収集車の発火事故につながります。",
    yugai:
      "種類別に透明袋に入れ、口をしばって出します。電池は電極にテープを貼って絶縁し、充電式電池と使い捨て電池は袋を分けてください。充電式電池は、できるだけ充電を使い切ってから出します。充電式電池やボタン電池を簡単に取り外せない機器は、本体ごと出します。充電式電池や、充電式電池を内蔵した機器で、45リットルの袋に入らないものや10kgを超えるものは「粗大ごみ」です。",
    sodai:
      "事前申込制です(オンラインまたは電話)。粗大ごみ処理券(1枚300円)が必要です。1回の受付で8点まで。",
    kusaki:
      "袋または束あわせて6点まで回収します(7点以上は電話での申込みが必要です)。",
  },
  // 市のサイトの「ごみ分別50音一覧」とデータが食い違う品目(2026-10-02 照合。サイト側のページは2022〜2024年のもの)
  // ライター・スプレー缶・電動キックボードは、火災を防ぐ条件が市のデータに無いので補う
  itemNotes: {
    ライター:
      "※もったいナビ注: ガスを使い切ってから出します。どうしても使い切れないときは、袋を分けて「残量あり」と袋に書いて「有害ごみ」に出してください(市のページの案内)。",
    スプレー缶: LEFTOVER_GAS,
    エアゾール缶: LEFTOVER_GAS,
    "殺虫剤（スプレー缶）": LEFTOVER_GAS,
    ヘアスプレー: LEFTOVER_GAS,
    "カセットボンベ（カセットコンロ用）": LEFTOVER_GAS,
    電動キックボード:
      "※もったいナビ注: 外したバッテリーは「有害ごみ」へ。バッテリーロックで鍵が必要な場合は、バッテリーを外して有害ごみに出すか、外さずに鍵も一緒に出してください(市のページの案内。下の「バッテリーは外す」は、外せる場合の案内です)。",
    加熱式タバコ: `※もったいナビ注: 市のサイトの検索ページ(2022年)では「収集しません」と案内されています。市は2025年4月から、充電式電池と、電池を取り外せない機器を「有害ごみ」で収集しています。${KANKYOKA}`,
    粘着カーペットクリーナー: mismatch("もやせない"),
    便座: mismatch("もやせる"),
    "ホイールキャップ（カバー）": mismatch("収集しません"),
  },
}

export const okinawaCityAdapter = createStandardCsvAdapter(okinawaCityConfig)
