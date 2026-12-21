import { join } from "node:path"
import { fetchBinaryWithCache } from "../../core/fetch-cache"
import { type OwnWordsRule, namesOnlyFetchSource } from "../../core/own-words"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  NOT_COLLECTED_NOTE,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseTaishiXlsx } from "./parse"

/**
 * 大阪府太子町「品目別ごみ分別表」(Excel、約820品目。ごみの捨て方のページは 2026-04 更新)。
 * 利用条件の表記が無い(サイトポリシーに転載の禁止の記載なし。2026-12-20 確認)ので、品目名と区分だけを使い、
 * 町の「ごみの出し方」の文は写さない(2026-12-20 Kaz 判断。docs/data-model.md「利用条件の表記が無い自治体」)。
 * 出し方に関わる事実(大きさの上限・危険物の包み方・電池の出し先など)は、規則(RULES)で自分の言葉の文にする。
 * 電池は町の「小型充電式電池の回収」のページ(2021-10)と照合済み(2026-12-21): 乾電池は少量ならもえるごみ・多いときは粗大ごみ、
 * コイン型リチウム電池は絶縁して粗大ごみ、小型充電式電池(モバイルバッテリーを含む)は役場の環境農林課の窓口か協力店へ。
 * 分別表にモバイルバッテリーの行は無いので、区分「回収できません」の注意文言に書いておく。
 * 台帳: 表記なし・ポリシー確認済み(2026-12-20)。削除依頼が来たら license に戻して消す(docs/data-model.md §41)。
 */
const SITE = "https://www.town.taishi.osaka.jp/"
const GOMI = SITE + "kurashi/gomi_kankyo/gomi_shinyosyusyu/"
const XLSX_URL = SITE + "material/files/group/4/gomi_bunbetsu.xlsx"
const SUTEKATA = GOMI + "3375.html" // ごみの捨て方・年間収集日程表(分別表の配布ページ)
const MOERU = GOMI + "1361856776797.html"
const SODAI = GOMI + "1361856933924.html"
const SHIGEN = GOMI + "1361857209776.html" // 資源ごみ(ビン・カン、金属類、ペットボトル、プラスチック製容器包装)
const DEKINAI = GOMI + "1361857767833.html" // 収集できないごみ
const MADOGUCHI = "役場の環境農林課の窓口"
const DRY_CELL = "乾電池は、少しならもえるごみに出せます(多いときは粗大ごみ)。"
const RECHARGEABLE = `小型充電式電池(リチウムイオン電池など)・モバイルバッテリーは、端子にテープを貼って絶縁し、${MADOGUCHI}か家電量販店などの協力店の回収ボックスへ。`

/** 町の「ごみの出し方」に当てる規則(当たった文だけを、自分の言葉で注意文言にする) */
export const TAISHI_RULES: OwnWordsRule[] = [
  { test: /町会等が実施している資源回収/, note: "できるだけ、町会などの資源回収に出します。" },
  { test: /最大辺が150cm以下/, note: "いちばん長い辺が150cmまでのものに限ります。" },
  {
    test: /長さは150cm以内、直径25cm以内/,
    note: "袋に入らないときは、長さ150cm・直径25cmまでにまとめて粗大ごみへ。",
  },
  { test: /^(?!.*長さは150cm).*推奨袋に入らない/, note: "袋に入らない大きさなら粗大ごみへ。" },
  { test: /推奨袋に入る小さな/, note: "袋に入る小さなものは、もえるごみにも出せます。" },
  { test: /長さ50cm以内にし、必ず枝を落と/, note: "長さ50cm以内に切り、枝は落として出します。" },
  { test: /金属製(の場合|のもの)は金属ごみ/, note: "金属製なら金属ごみへ。" },
  { test: /新聞紙や紙などに包んで/, note: "けがをしないよう、新聞紙などで包んで出します。" },
  { test: /紙や布などに吸わせて/, note: "紙や布にしみ込ませてから袋に入れます。" },
  { test: /家電小売店/, note: "販売店に頼めないときは、町の案内を確かめます。" },
  {
    test: /穴を空けて/,
    note: "火事や爆発を防ぐため、中身を使い切り、風通しのよい屋外で、まわりに火の気がないことを確かめてから穴を開けて出します。",
  },
  { test: /^(?!.*穴を空けて).*中身を使い切/, note: "中身を使い切ってから出します。" },
  { test: /中身の入っているもの/, note: "中身が入ったものは回収されません。" },
  { test: /電動式ベッド、スプリングマットレス/, note: "電動ベッドとスプリング入りのマットレスは回収されません。" },
  { test: /^スプリングマットレス/, note: "スプリング入りのマットレスは回収されません。" },
  { test: /環境農林課へお問い合わせ/, note: "役場の環境農林課に問い合わせます。" },
  {
    test: /火災や爆発事故に繋がる/,
    note: "電池が火事や爆発の原因になるので回収されません。販売店に引き取りを頼みます。",
  },
  {
    test: /取り外した電池は役場窓口/,
    note: `電池は必ず外し、${MADOGUCHI}へ。電池が外せない機種は回収されないので、販売店に相談します。`,
  },
  {
    test: /リサイクルマーク(の|表示の)?(表示が)?ある(もの|充電式電池|場合)/,
    note: `リサイクルマークの付いた充電式電池は、${MADOGUCHI}で回収しています。`,
  },
  { test: /付属の充電式電池は販売店/, note: "付いている充電式電池は、販売店に引き取ってもらうこともできます。" },
  { test: /充電式電池を取り外して/, note: "電動自転車は充電式電池を外してから出します。" },
  { test: /家電量販店や役場の回収BOX|家電量販店や役場の回収ＢＯＸ/, note: "家電量販店や役場の回収ボックスへ。" },
  { test: /インクカートリッジは役場窓口/, note: "インクカートリッジは役場の窓口で回収しています。" },
  { test: /電池、灯油を抜いて/, note: "電池と灯油は抜いてから出します。" },
  { test: /^電池(は|を)抜いて/, note: "電池は抜いてから出します。" },
  {
    test: /(水銀温度計|水銀血圧計|水銀体温計)の場合は有害物質/,
    note: (m) => `${m[1]}は有害物質を含むので回収されません。`,
  },
  { test: /水に濡らして/, note: "水でぬらしてから出します。" },
  { test: /廃車手続き/, note: "廃車の手続きをして、ガソリン・オイルを抜いてから出します。50cc以上のバイクは回収されません。" },
  { test: /ごみと分かるように|「ごみ」と書かれた紙/, note: "「ごみ」と書いた紙を貼るなど、ごみだと分かるようにします。" },
  { test: /消火器リサイクル推進センター/, note: "消火器リサイクル推進センターに問い合わせます。" },
  { test: /パソコン3R推進協会|リネットジャパン/, note: "販売店などに頼むか、宅配便の回収(リネットジャパン)、メーカー・パソコン3R推進協会の回収を使います。" },
  { test: /付属のキーボード|付属のマウス/, note: "パソコン本体と一緒に処分を頼むときは、付属品も同じ箱に入れます。" },
  { test: /産業廃棄物処理業者等へ/, note: "産業廃棄物の処理業者などに頼みます。" },
  { test: /建材店等へ/, note: "建材店などに頼みます。" },
  { test: /リフォーム、?(業者|・解体|など業者)/, note: "リフォームなどで業者が外したものは産業廃棄物です。業者に引き取りを頼みます。" },
  { test: /^取扱店等へ処分を依頼/, note: "販売店などに処分を頼みます。" },
  { test: /酒販店/, note: "できるだけ酒店に返します。" },
  { test: /販売店に返却/, note: "できるだけ販売店に返します。" },
  { test: /医療機関等/, note: "医療機関に相談します。" },
  { test: /家電量販店や役場の回収/, note: "家電量販店や役場の回収ボックスへ。" },
  { test: /土は回収できません/, note: "土は回収されません。" },
  { test: /乳白色・茶色のビン/, note: "乳白色・茶色の化粧品のびんは粗大ごみへ。" },
  { test: /プラマーク/, note: "プラマークの付いたものはプラスチック製容器包装へ。" },
  { test: /少量ずつ/, note: "少しずつ出します。" },
  { test: /事前にご相談/, note: "大きさなどによっては処理できないので、先に役場に相談します。" },
]

export const osakaTaishiTownConfig: StandardCsvConfig = {
  slug: "osaka-taishi-town",
  name: "太子町",
  watch: { kind: "page-link", pageUrl: SUTEKATA, linkText: /品目別ごみ分別表/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 750,
  labelToId: {
    もえるごみ: "moeru",
    粗大ごみ: "sodai",
    金属ごみ: "kinzoku",
    ビンカン: "binkan",
    ペットボトル: "pet",
    プラスチック製容器包装: "pla",
    定期収集はできません: "kaden",
    回収できません: "fuka",
    要相談: "soudan",
  },
  officialLink: {
    moeru: MOERU,
    sodai: SODAI,
    kinzoku: SHIGEN,
    binkan: SHIGEN,
    pet: SHIGEN,
    pla: SHIGEN,
    kaden: SHIGEN,
    fuka: DEKINAI,
    soudan: SUTEKATA,
  },
  notCollectedIds: ["kaden", "fuka"],
  // 町の各区分のページ(2018-06〜2026-09)の事実を、自分の言葉で書いた
  categoryNotes: {
    moeru: "週2回(火・金曜日)、当日の朝7時までにごみステーションへ。",
    sodai: "月2回(第2・第4水曜日)、当日の朝7時までにごみステーションへ。電池の入った製品は、外せる電池を外してから出します。",
    kinzoku: "月2回(第1・第3水曜日)、金属類のごみステーションへ(もえるごみ・粗大ごみとは出す場所が違います)。電池の入った製品は、外せる電池を外してから出します。",
    binkan: "月2回(第2・第4月曜日)。せともの・スプレー缶・カセットボンベ・プラスチック容器などは入れません(スプレー缶・カセットボンベは金属ごみへ)。",
    pet: "月2回(第2・第4木曜日)、キャップとラベルを取り、水洗いして朝7時までに。",
    pla: "月2回(第1・第3木曜日)、プラマークの付いたものだけを朝7時までに。",
    kaden: "家電リサイクル法の対象です。買った店か、買い替える店に引き取りを頼みます。",
    fuka: "品目ごとの案内の相談先(販売店・専門の業者など)へ。",
    soudan: "大きさなどによっては処理できないので、先に役場の環境農林課に相談します。",
  },
  // 町のページの事実を、品目に添える(区分の説明にすると全品目に付いてしまうため)
  itemNotes: {
    乾電池: DRY_CELL,
    電池: DRY_CELL,
    充電式電池: RECHARGEABLE,
    "バッテリー（小型充電式電池のリチウムイオン電池、ニッケル水素電池、ニカド電池）": RECHARGEABLE,
    リチウム電池: `${RECHARGEABLE}コイン型のリチウム電池(CR・BRの表示)は別で、テープで絶縁して粗大ごみに出します(町の電池の案内)。`,
    殺虫剤スプレー缶:
      "※もったいナビ注: 町の品目別の分別表ではビンカンになっていますが、町のスプレー缶のページ(殺虫剤を例に挙げています)と資源ごみのページに合わせて、金属ごみにしています(第1・第3水曜日、金属ごみの集積所へ)。",
  },
}

/** 町の分別表の区分が、町のほかのページと食い違う品目(2026-12-22 確認) */
const LABEL_FIX: Record<string, string> = { 殺虫剤スプレー缶: "金属ごみ" }

/** 収集しない区分の品目の「市では収集しません。」を「町では収集しません。」にする(津幡町と同じ) */
const toTown = (items: ReturnType<typeof parseStandardCsv>) =>
  items.map((item) => ({
    ...item,
    rows: item.rows.map((row) => ({
      ...row,
      note:
        row.note?.replace(
          NOT_COLLECTED_NOTE,
          item.name_ja === "リチウム電池" ? "充電式のリチウム電池は、町では収集しません。" : "町では収集しません。"
        ) ?? null,
    })),
  }))

const base = createStandardCsvAdapter(osakaTaishiTownConfig)

export const osakaTaishiTownAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: namesOnlyFetchSource({
    slug: "osaka-taishi-town",
    lgCode: "273813",
    rules: TAISHI_RULES,
    async loadRows({ refresh, rawDir }) {
      const { data } = await fetchBinaryWithCache(XLSX_URL, join(rawDir, "gomi_bunbetsu.xlsx"), refresh)
      // 分別表の中で、町のほかのページ(スプレー缶・資源ごみ)と食い違う区分を直す(注記で知らせる: itemNotes)
      return (await parseTaishiXlsx(data)).map((r) => (r.name in LABEL_FIX ? { ...r, label: LABEL_FIX[r.name] } : r))
    },
  }),
  parse: (source) => toTown(parseStandardCsv(osakaTaishiTownConfig, source)),
}
