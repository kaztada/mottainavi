import {
  type OwnWordsRule,
  loadPages,
  namesOnlyFetchSource,
} from "../../core/own-words"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseToyamaPage } from "./parse"

/**
 * 富山市「ごみ分別辞典」(市のサイトの HTML、五十音の行ごとの8ページ、約530品目)。
 * 利用条件の表記が無い(サイトポリシーは「著作権は富山市または原著作者に帰属」のみで、転載の禁止の記載なし。
 * 2026-12-20 確認)ので、品目名と区分だけを使い、市の留意事項の文は写さない(2026-12-20 Kaz 判断。
 * docs/data-model.md「利用条件の表記が無い自治体」)。出し方に関わる事実は、規則(RULES)で自分の言葉の文にする。
 * 区分「可燃・富山」(紙だが市の決まりで紙類の資源にならないもの)は「可燃」として読み、そのことを注記にする。
 * 取得元の URL は data/municipalities/toyama-city/source.json(辞典の入口のページ)。
 * 更新は入口のページの「ごみ分別辞典(50音順)」の PDF のリンク(ファイル名に日付が入る)で見張る。
 * 台帳: 表記なし・ポリシー確認済み(2026-12-20)。削除依頼が来たら license に戻して消す(docs/data-model.md §41)。
 */
const BASE = "https://www.city.toyama.lg.jp/kurashi/gomi/1010228/"
const DICT = BASE + "1010229/index.html" // ごみ分別辞典(入口)
const WAKEDASHI = BASE + "1010230/index.html" // 家庭ごみと資源物の分け方・出し方
/** 五十音の行ごとのページ(あ・か・さ・た・な・は・ま・や〜わ行) */
const PAGE_IDS = [
  "1005381",
  "1009682",
  "1005382",
  "1009683",
  "1009684",
  "1005380",
  "1009685",
  "1009686",
]
const STATION = "市の資源物ステーション(常設の回収場所)"
const INQUIRY = "迷ったら市の廃棄物対策課にご確認ください。"

/** 区分「可燃・富山」: 紙だが、市の決まりで紙類の資源にならないもの。「可燃」として読み、目印を付けて規則で注記にする */
const KANEN_TOYAMA = "可燃・富山"
const KANEN_TOYAMA_MARK = "[可燃・富山]"

/** 市の留意事項に当てる規則(当たった文だけを、自分の言葉で注意文言にする) */
export const TOYAMA_RULES: OwnWordsRule[] = [
  {
    test: /\[可燃・富山\]/,
    note: "紙製ですが、紙としてリサイクルしにくいため、市の決まりで燃やせるごみに出します。",
  },
  { test: /小型廃家電/, note: `小型家電として、${STATION}にも出せます。` },
  {
    test: /^(?!.*小型廃家電)(?!.*センチメートル以内のものは、水銀使用製品).*資源物ステーション/,
    note: `${STATION}にも出せます。`,
  },
  {
    test: /(\d+)センチメートル以内のものは、水銀使用製品/,
    note: (m) =>
      `長さ${m[1]}cm以内なら、水銀を使った製品として${STATION}にも出せます。`,
  },
  {
    test: /リチウムイオン電池あり/,
    note: "燃やせないごみに出すときは、ほかのものと混ぜずに中身の見える透明な袋に入れ、電池の種類(リチウムイオン電池など)を書いた紙を袋に貼ります。",
  },
  { test: /回収協力店/, note: "電気店などの回収協力店にも出せます。" },
  {
    test: /中身あり/,
    note: "使い切ってから、ほかのものと混ぜずに透明な袋に入れて燃やせないごみへ。使い切れないときは、中身が残っていることを書いた紙を袋に貼ります。",
  },
  { test: /穴をあけない/, note: "穴はあけません。" },
  { test: /衣類としてリサイクルできない/, note: "衣類の資源には出せません。" },
  { test: /空きびんに混ぜない|空き缶、空きびんに混ぜない/, note: "空きびん・空き缶には混ぜません。" },
  { test: /二人で持てない/, note: "大人2人で運べないものは専門の業者に依頼します。" },
  {
    test: /1(メートル|m)(以内|を超え)/,
    note: "長いものは、1m以内になるよう切るか、折る・丸めてしばって出します。",
  },
  {
    test: /広げた状態で(最長辺が?)?(\d+)/,
    note: (m) => `広げたときに${m[2]}cm以内になるよう切って出します。`,
  },
  {
    test: /(?<!広げた状態で)(\d+)センチメートル以内に切/,
    note: (m) => `${m[1]}cm以内に切って出します。`,
  },
  { test: /切れない場合は.*可燃/, note: "切れないときは燃やせるごみへ。" },
  { test: /磁気テープは取/, note: "中の磁気テープは取り出します(取り出せないものは燃やせるごみへ)。" },
  {
    test: /汚れ[^。]{0,10}(可燃|燃やせるごみ)/,
    note: "汚れが落ちないものは燃やせるごみへ。",
  },
  {
    test: /汚れ[^。]{0,10}(不燃|燃やせないごみ)/,
    note: "汚れが落ちないものは燃やせないごみへ。",
  },
  { test: /(\d+)リットル[^。]*(不燃|燃やせないごみ)/, note: (m) => `${m[1]}リットル程度より大きい缶は燃やせないごみへ。` },
  { test: /切り離(せる|した)(蓋|ふた)/, note: "切り離したふたは燃やせないごみへ。" },
  { test: /キャップとラベル/, note: "キャップとラベルはプラスチック資源へ。" },
  { test: /乳白色/, note: "口の部分が乳白色のびんは燃やせないごみへ。" },
  { test: /(金具|金属|バックル)[^。]{0,12}(不燃|燃やせないごみ)/, note: "金属の部分は外して燃やせないごみへ。" },
  { test: /電池で動くもの/, note: "電池で動くものは燃やせないごみへ。" },
  { test: /電池[^。]{0,10}(抜|外|取)/, note: "電池は外してから出します。" },
  { test: /(灯油|燃料)[^。]{0,4}抜/, note: "灯油・燃料は抜いてから出します。" },
  { test: /(\+|プラス)極/, note: "電池の＋と－の端子にテープを貼って絶縁します。" },
  { test: /電気製品/, note: "燃やせるごみと間違えられないよう、電気製品であることを書いた紙を貼ります。" },
  { test: /刃物/, note: "刃物は紙で包み、刃物であることを書いて出します。" },
  { test: /割れ/, note: "割れたものは紙で包み、危ないことが分かるように書いて出します。" },
  { test: /(泥|土)を?落と/, note: "土や泥は落とします。" },
  { test: /汚物/, note: "汚物は取り除きます。" },
  { test: /ペット用砂/, note: "袋にペット用の砂であることを書きます。" },
  { test: /地区センター|行政サービスセンター/, note: "食用油(植物性)は、地区センター・行政サービスセンターの回収箱にも出せます。" },
  { test: /染み込ませ/, note: "少量なら紙や布にしみ込ませて燃やせるごみへ。" },
  { test: /牛乳パック|回収しているスーパー/, note: "牛乳パックはスーパーなどの店頭回収にも出せます。" },
  { test: /紙として再生/, note: "紙の資源には出せません。" },
  { test: /中身(は|を)?空|使い切/, note: "中身は使い切って(空にして)から出します。" },
  { test: /PCリサイクル/, note: "パソコンリサイクルの対象です。メーカーなどに回収を申し込みます。" },
  { test: /専門業者|専門の業者/, note: "専門の処理業者に相談します。" },
  { test: /販売店に返/, note: "できるだけ販売店に返します。" },
  { test: /(販売店|購入店|購入先)(?!に返)/, note: "販売店に相談します。" },
  { test: /メーカー等へ相談|メーカー等に問い合わせてください/, note: "メーカーに相談します。" },
  { test: /JA/, note: "JA(農協)にも相談できます。" },
  { test: /主治医|医療機関/, note: "かかりつけの医療機関に相談します。" },
  { test: /戸別有料収集/, note: "少量なら有料の戸別収集に相談できます。" },
  { test: /回収を断られた/, note: "断られたときは市の廃棄物対策課に相談します。" },
  { test: /日を分けて/, note: "量が多いときは日を分けて出します。" },
  { test: /太さは10cm/, note: "太さは10cm程度までです。" },
  { test: /束ずつ/, note: "1回に2〜3束までにします。" },
  { test: /とげ/, note: "とげのあるものは、そのことを書いた紙を貼ります。" },
  { test: /ごみ・不要/, note: "ごみであることが分かるように紙を貼ります。" },
  { test: /PET1/, note: "PET1の表示のあるものが対象です。" },
  { test: /水きり/, note: "水をよく切ります。" },
  { test: /湿らせ/, note: "使っていない花火は水で湿らせ、乾かしてから出します。" },
  { test: /空気を抜/, note: "空気を抜きます。" },
  { test: /新聞に折り込/, note: "新聞の折り込みチラシは新聞と一緒に出せます。" },
  { test: /圧着はがき/, note: "圧着はがきは燃やせるごみへ。" },
  { test: /墨汁/, note: "墨のついたものは燃やせるごみへ。" },
  { test: /ナイロン加工/, note: "ナイロン加工の表紙は外します。" },
  { test: /(ナイロンや)?ビニール部分/, note: "ビニールの部分は外します(燃やせるごみへ)。" },
  { test: /電子ピアノは不燃/, note: "電子ピアノは燃やせないごみに出せます。" },
  { test: /マグネットシート/, note: "マグネットシートは燃やせるごみへ。" },
  { test: /オーバーラップ/, note: "外側のフィルムはプラスチック資源へ、中の銀紙は燃やせるごみへ。" },
  { test: /紙製の(ケースの)?場合は、?雑誌/, note: "紙製のものは雑誌・雑がみへ。" },
  { test: /金属製のガイド/, note: "金属のガイドが外せないものは燃やせないごみへ。" },
  { test: /芯をとる/, note: "芯は取り除きます。" },
  { test: /分解/, note: "できる範囲で分解して出します。" },
  { test: /折り曲げる|縮めて/, note: "折り曲げるか縮めて出します。" },
  { test: /シール/, note: "シールや台紙はできるだけ外します。" },
  { test: /付録/, note: "付録やサンプルの品物は取り除きます。" },
  { test: /ビー玉/, note: "中のビー玉はそのままで出せます。" },
  { test: /持てる大きさ/, note: "持てる大きさにしばって、2〜3束ずつ出します。" },
  { test: /しばって|縛って|縛り/, note: "しばって出します。" },
]

export const toyamaCityConfig: StandardCsvConfig = {
  slug: "toyama-city",
  name: "富山市",
  watch: {
    kind: "page-link",
    pageUrl: DICT,
    linkText: /ごみ分別辞典（50音順）/,
  },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 500,
  labelToId: {
    可燃: "kanen",
    不燃: "funen",
    缶: "kan",
    びん: "bin",
    プラ: "pla",
    PET: "pet",
    新聞: "shinbun",
    段ボール: "danboru",
    雑誌: "zasshi",
    発危: "hakki",
    PC: "pc",
    家電: "kaden",
    排禁: "haikin",
    排出禁止: "haikin",
  },
  officialLink: {
    kanen: WAKEDASHI,
    funen: WAKEDASHI,
    kan: WAKEDASHI,
    bin: WAKEDASHI,
    pla: WAKEDASHI,
    pet: WAKEDASHI,
    shinbun: WAKEDASHI,
    danboru: WAKEDASHI,
    zasshi: WAKEDASHI,
    hakki: WAKEDASHI,
    pc: DICT,
    kaden: DICT,
    haikin: DICT,
  },
  notCollectedIds: ["kaden", "haikin"],
  // 市の辞典の「分別区分」の説明と、家庭ごみと資源物の分け方・出し方のページの事実を自分の言葉で書いた
  categoryNotes: {
    kanen: "長いものは1m以内にして出します。",
    funen: "大型のものは、大人2人で運べる大きさまでなら出せます。電池の入った製品は電池を外して出します(充電式電池が外せない製品は発火性危険物へ)。",
    pla: "すべてプラスチックでできたものが対象です。長さ50cmを超えるものは燃やせるごみ(1mまで)、大きな金属やガラスが付いているものは燃やせないごみへ。",
    hakki: `発火のおそれがあるもの(スプレー缶・カセットボンベ・ライター・充電式電池とそれが入った製品など)です。ほかのごみと混ぜずに、中身の見える透明な袋に入れて燃やせないごみの日に出します(品目によっては資源物ステーションや回収協力店にも出せます)。${INQUIRY}`,
    kaden: "家電リサイクル法の対象です。販売店などに引き取りを依頼します。",
    haikin: "ごみステーションには出せません(排出禁止物)。品目ごとの案内の相談先へ。",
  },
}

const base = createStandardCsvAdapter(toyamaCityConfig)

export const toyamaCityAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: namesOnlyFetchSource({
    slug: "toyama-city",
    lgCode: "162019",
    rules: TOYAMA_RULES,
    async loadRows({ refresh, rawDir }) {
      const pages = await loadPages(
        PAGE_IDS.map((id) => ({ url: `${BASE}1010229/${id}.html`, file: `${id}.html` })),
        rawDir,
        refresh
      )
      return pages.flatMap(parseToyamaPage).map((r) =>
        r.label === KANEN_TOYAMA
          ? { name: r.name, label: "可燃", cityNote: `${KANEN_TOYAMA_MARK} ${r.cityNote}` }
          : r
      )
    },
  }),
  parse: (source) => parseStandardCsv(toyamaCityConfig, source),
}
