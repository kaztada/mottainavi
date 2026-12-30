import { join } from "node:path"
import { fetchWithCache } from "../../core/fetch-cache"
import { rowsFetchSource } from "../../core/own-words"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { NOT_COLLECTED, parseSanyoonodaHtml } from "./parse"

/**
 * 山口県山陽小野田市「ゴミの分別方法一覧」(やまぐちオープンデータカタログ、CC BY。カタログのリソースは市の
 * 「家庭ごみの出し方」のページ。そこから開く「50音順 ごみ分別早見表」626品目)。
 * 同じ表が市のページ(soshiki/14/gomibunbetu.html、2026-10-01 更新)にも HTML の表であるので、それを読む
 * (PDF は PDFKit で取り出すと「は」がすべて抜けるため)。HTML の表と PDF は全626行で一致(2026-12-30)。
 *
 * 鮮度の確認(2026-12-30): 市の「家庭ごみの出し方」(2026-10-01 更新)・スプレー缶(2023-09)・大型ごみ(2024-04)・
 * 家電(2026-06)のページと照合。食い違いは電池だけで、注意文言で知らせる:
 * - モバイルバッテリー・小型家電用バッテリー: 早見表は「電池回収ボックス」、市のページは「充電式電池等回収ボックス」→ 市のページに合わせる(LABEL_FIX)
 * - 乾電池・充電式電池: 早見表は回収ボックスだけだが、市のページでは燃やせないごみとしてステーションにも出せる → 区分の説明に書く
 */
const CITY = "https://www.city.sanyo-onoda.lg.jp/"
const TABLE_URL = CITY + "soshiki/14/gomibunbetu.html"
const DASHIKATA = CITY + "soshiki/14/howtotrash3104.html" // 家庭ごみの出し方
const OGATA = CITY + "soshiki/14/gomi-kobetsu2.html" // 大型ごみの戸別収集
const KADEN = CITY + "soshiki/14/kaden1.html"
const MOCHIKOMI = CITY + "soshiki/14/mochikomigomi1.html"

/** 早見表の区分が、市の「家庭ごみの出し方」のページと食い違う品目(2026-12-30 確認) */
const LABEL_FIX: Record<string, string> = {
  モバイルバッテリー: "充電式電池回収ボックス",
  "バッテリー（小型家電用）（電動自転車用）": "充電式電池回収ボックス",
}

/** 早見表の1行に2つの物が入っている品目を分ける(電動自転車のバッテリーは、早見表の「電動自転車」の行で市では収集不可) */
const SPLIT: Record<string, { name: string; label: string; cityNote?: string }[]> = {
  "バッテリー（小型家電用）（電動自転車用）": [
    { name: "バッテリー（小型家電用）", label: "充電式電池回収ボックス" },
    { name: "バッテリー（電動自転車用）", label: NOT_COLLECTED, cityNote: "" },
  ],
}

const GAS_NOTE =
  "※もったいナビ注: 中身は屋内(台所のシンクなど)で出すと、たまったガスに火が付くおそれがあります。風のある屋外の、火の気のない所で、音がしなくなるまで出し切ります(市の「スプレー缶、カセットボンベ、使い捨てライターの処分について」)。"

export const sanyoonodaCityConfig: StandardCsvConfig = {
  slug: "sanyoonoda-city",
  name: "山陽小野田市",
  // 早見表の HTML のページにある PDF のリンク(更新で添付の番号が変わる)で更新を知る
  watch: { kind: "page-link", pageUrl: TABLE_URL, linkText: /50音順 ごみ分別早見表 \[PDF/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 615,
  labelToId: {
    燃やせるごみ: "moyaseru",
    燃やせないごみ: "moyasenai",
    大型ごみ: "ogata",
    古紙類: "koshi",
    "古着・布類": "furugi",
    空かん: "kan",
    空びん: "bin",
    ペットボトル: "pet",
    発泡スチロール: "happou",
    使用済小型家電リサイクルボックス: "kogata",
    電池回収ボックス: "denchi",
    充電式電池回収ボックス: "juden",
    リサイクル家電: "kaden",
    パソコン: "pc",
    環境衛生センターへ持込のみ: "mochikomi",
    [NOT_COLLECTED]: "fuka",
  },
  officialLink: {
    moyaseru: DASHIKATA,
    moyasenai: DASHIKATA,
    ogata: OGATA,
    koshi: DASHIKATA,
    furugi: DASHIKATA,
    kan: DASHIKATA,
    bin: DASHIKATA,
    pet: DASHIKATA,
    happou: DASHIKATA,
    kogata: DASHIKATA,
    denchi: DASHIKATA,
    juden: DASHIKATA,
    kaden: KADEN,
    pc: DASHIKATA,
    mochikomi: MOCHIKOMI,
    fuka: DASHIKATA,
  },
  notCollectedIds: ["kaden", "pc", "mochikomi", "fuka"],
  // 市の「家庭ごみの出し方」ほかのページ(2023-09〜2026-10)の事実を、自分の言葉で書いた
  categoryNotes: {
    moyaseru: "市の指定袋に入れて、ごみステーションへ(小野田地区は朝8時30分まで、山陽地区は朝8時まで)。",
    moyasenai: "ごみステーションへ(小野田地区は朝8時30分まで、山陽地区は朝8時まで)。割れたガラスは透明な袋に入れて「ガラス危険」、刃物は「刃物危険」と書きます。",
    ogata:
      "ごみステーションには出せません。環境衛生センター(0836-83-3651)に電話で申し込むと戸別に収集します(1点500円+消費税、1回5点まで)。自分で環境衛生センターに持ち込むこともできます。",
    koshi: "新聞・段ボール・雑誌と雑がみ・紙パックに分けて、ひもでしばって出します。",
    furugi: "ひもでしばるか透明な袋に入れ、ぬれないようにして出します。",
    kan: "4リットル以下の缶を透明な袋に入れて出します。スプレー缶・カセットボンベは、ほかの缶とは別の透明な袋に入れます。",
    bin: "中を空にしてすすぎ、袋に入れずに色ごと(無色・茶色・その他)のコンテナへ。",
    pet: "キャップを外してすすぎ、つぶさずに、袋から出して回収のかごへ。",
    happou: "すすいでテープを外し、透明な袋に入れて出します(白色トレイも)。",
    kogata:
      "市役所・山陽総合事務所・図書館・公民館などの小型家電回収ボックス(よこ40cm・たて20cmの投入口に入るもの、無料)へ。燃やせないごみとしてステーションにも出せます。個人情報は消し、電池は外します。",
    denchi:
      "小型家電回収ボックスと同じ場所の「電池類回収ボックス」(乾電池・ボタン電池・コイン電池・電子たばこ)へ。乾電池などは、燃やせないごみとしてステーションにも出せます(市の「家庭ごみの出し方」)。",
    juden:
      "小型家電回収ボックスと同じ場所の「充電式電池等回収ボックス」(リチウムイオン電池・ニカド電池・ニッケル水素電池・モバイルバッテリー)へ。燃やせないごみとしてステーションにも出せます。こわれたり膨らんだりしたモバイルバッテリーは発火のおそれがあるので、環境衛生センターへ直接持ち込みます。",
    kaden: "家電リサイクル法の対象で、市は収集も受け入れもしません。販売店に引き取りを頼むか、郵便局でリサイクル券を買って指定引取場所へ運びます(市の案内にある協力店・許可業者に頼むこともできます)。",
    pc: "ごみステーションには出せません。メーカーの回収(PCリサイクルマークがあれば無料)、小型家電回収ボックス(投入口に入る大きさ)、環境衛生センターへの持ち込みのどれかで。個人情報は必ず消します。",
    mochikomi: "ごみステーションには出せません。環境衛生センターへ持ち込みます(平日9時〜12時・13時〜16時、第3日曜日9時〜11時30分)。",
    fuka: "販売店や専門の業者に相談します。",
  },
  itemNotes: {
    モバイルバッテリー:
      "※もったいナビ注: 市の早見表では「電池回収ボックス」ですが、市の「家庭ごみの出し方」(2026年10月更新)に合わせて充電式電池等回収ボックスにしています。",
    "バッテリー（小型家電用）":
      "※もったいナビ注: 市の早見表では「電池回収ボックス」ですが、市の「家庭ごみの出し方」(2026年10月更新)に合わせて充電式電池等回収ボックスにしています。端子にはテープを貼ります。",
    "バッテリー（電動自転車用）":
      "※もったいナビ注: 市の早見表の「電動自転車」の行のとおり、バッテリーは市では収集しません。買った店やメーカーの回収に相談します。",
    スプレー缶: GAS_NOTE,
    塗料スプレー缶: GAS_NOTE,
    カセット式ガスボンベ: GAS_NOTE,
    ライター:
      "※もったいナビ注: ほかのごみとは別の透明な袋に入れて「危険ごみ」と書き、燃やせないごみに出します(市の「スプレー缶、カセットボンベ、使い捨てライターの処分について」)。",
  },
}

const base = createStandardCsvAdapter(sanyoonodaCityConfig)

export const sanyoonodaCityAdapter: StandardCsvAdapter = {
  ...base,
  manualUpdateReason:
    "早見表の HTML(gomibunbetu.html)を読み直し、PDF の早見表と食い違いがないか、市の「家庭ごみの出し方」と電池の区分が合っているかを確かめてください",
  fetchSource: rowsFetchSource({
    slug: "sanyoonoda-city",
    minRows: sanyoonodaCityConfig.expectedMinItems,
    lgCode: "352161",
    async loadRows({ refresh, rawDir }) {
      const { html } = await fetchWithCache(TABLE_URL, join(rawDir, "gomibunbetu.html"), refresh)
      return parseSanyoonodaHtml(html).flatMap((r) => {
        const split = SPLIT[r.name]
        const fixed = fixRow(r)
        if (!split) return [fixed]
        return split.map((s) => ({ name: s.name, label: s.label, cityNote: s.cityNote ?? fixed.cityNote }))
      })
      function fixRow(r: { name: string; label: string; cityNote: string }) {
        if (!(r.name in LABEL_FIX)) return r
        // 「モバイルバッテリーのみ」は電池回収ボックスについての文なので、区分を直した品目では外す(注意は itemNotes で書く)
        const cityNote = r.name === "モバイルバッテリー" ? r.cityNote : r.cityNote.replace(/^モバイルバッテリーのみ。/, "")
        return { ...r, label: LABEL_FIX[r.name], cityNote }
      }
    },
    // CC BY。市の注意事項をそのまま使う(収集しない品目の「市では収集不可」は区分の文と重なるので除く)
    // 外した電池の行き先は、市のページ(2026-10)では乾電池と充電式で回収ボックスが別なので書き足す(CC BY の加工)
    note: (r) =>
      (r.label === NOT_COLLECTED ? r.cityNote.replace(/^市では収集不可\s*/, "") : r.cityNote).replace(
        /電池回収ボックスへ/,
        "電池回収ボックスへ(充電式の電池は充電式電池等回収ボックスへ)"
      ),
  }),
  parse: (source) => parseStandardCsv(sanyoonodaCityConfig, source),
}
