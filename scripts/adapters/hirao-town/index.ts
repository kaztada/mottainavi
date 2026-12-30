import { pdfRowsFetchSource } from "../../core/pdf-rows"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  NOT_COLLECTED_NOTE,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseHiraoText } from "./parse"

/**
 * 山口県平生町「品目別分類表(50音順)」(PDF 714品目。やまぐちオープンデータカタログ「【平生町】ゴミの分別方法一覧」、
 * ライセンスの登録は CC BY。掲載ページは 2025-02-07 更新)。田布施町と共通の表(熊南総合事務組合)。
 * 留意事項の列が行から離れて取り出されるので、PDFKit の行ごとの位置(pdf-text.swift の lines)から切り出す。
 * 2026-12-30 に全21ページを画像と照合(食い違い0)。
 *
 * 鮮度の確認(2026-12-30): 町の「ごみの出し方」の区分ごとのページ(2025-02)・収集・搬入できないごみ(2025-04)・
 * 家電(2024-03)・パソコン(2025-03)と照合し、食い違いなし。表にモバイルバッテリーの行は無いので、
 * 充電式電池(収集・搬入不可、販売店の回収ボックスへ)の別名にする(aliases.json)。
 */
const TOWN = "https://www.town.hirao.lg.jp/soshiki/kankyo/gomi/"
const PDF_URL = "https://www.town.hirao.lg.jp/material/files/group/40/gomibunnrui.pdf"
const DASHIKATA = TOWN + "seikatsu/teiki_shushu/dasikata/"
const SODAI = DASHIKATA + "sodaigomi.html"
const KADEN = "https://www.town.hirao.lg.jp/kurashi/gomi_kankyo/gomi/1679.html"
const PC = "https://www.town.hirao.lg.jp/kurashi/gomi_kankyo/gomi/1677.html"
const FUKA = TOWN + "2862.html"

export const hiraoTownConfig: StandardCsvConfig = {
  slug: "hirao-town",
  name: "平生町",
  watch: { kind: "page-link", pageUrl: TOWN + "seikatsu/teiki_shushu/2891.html", linkText: /品目別分類表/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 680,
  labelToId: {
    燃えるごみ: "moeru",
    ガレキ類: "gareki",
    金属: "kinzoku",
    缶: "kan",
    びん: "bin",
    ペットボトル: "pet",
    古紙: "koshi",
    古着: "furugi",
    可燃性粗大ごみ: "sodai-kanen",
    不燃性粗大ごみ: "sodai-funen",
    家電リサイクル: "kaden",
    パソコンリサイクル: "pc",
    "収集・搬入不可": "fuka",
  },
  officialLink: {
    moeru: DASHIKATA + "kanen.html",
    gareki: DASHIKATA + "gareki.html",
    kinzoku: DASHIKATA + "can.html",
    kan: DASHIKATA + "can.html",
    bin: DASHIKATA + "bottle.html",
    pet: DASHIKATA + "plasticbottle.html",
    koshi: DASHIKATA + "kosihurugi.html",
    furugi: DASHIKATA + "kosihurugi.html",
    "sodai-kanen": SODAI,
    "sodai-funen": SODAI,
    kaden: KADEN,
    pc: PC,
    fuka: FUKA,
  },
  notCollectedIds: ["kaden", "pc", "fuka"], // 可燃性粗大ごみ(持ち込み)は bulky のまま。収集しないことは区分の説明の先頭に書いた
  // 町の「ごみの出し方」ほかのページ(2024-03〜2025-04)の事実を、自分の言葉で書いた
  categoryNotes: {
    moeru: "緑色の指定袋に入れて、ごみステーションへ(ふつう週2回)。袋に入らない大きさなら可燃性粗大ごみです。",
    gareki:
      "燃えるごみでも資源物でもない、燃えないものです。透明の指定袋(不燃物)に入れて、ごみステーションへ(ふつう月1回。1袋15キロくらいまで)。刃物は包み、割れたガラスは箱に入れて中身を書きます。乾電池は製品から外して、同じガレキ類の袋へ。蛍光管は、できるだけ電器店などの回収ボックスへ。",
    kinzoku: "透明の指定袋(不燃物)に、缶とは別の袋にして、ごみステーションへ(ふつう月1回)。石油ストーブは灯油を抜きます。",
    kan: "すすいで、つぶさずに透明の指定袋(不燃物)に入れ、ごみステーションへ(ふつう月1回)。スプレー缶・カセットボンベは中身を完全に使い切ります。プラスチックのキャップは燃えるごみへ。",
    bin: "すすいでふたを取り、透明の指定袋(不燃物)に入れて、ごみステーションへ(ふつう月1回)。",
    pet: "キャップとラベルを取ってすすぎ、つぶさずに透明の指定袋(不燃物)に入れて出します(ふつう月1回)。キャップは役場や公民館の回収箱へ。",
    koshi: "種類ごとにひもで十字にしばって出します(ふつう月1回。ガムテープでまとめたものは収集されません)。雨の日は出しません。",
    furugi: "洗ったものを、ひもでしばって出します(ふつう月1回)。雨の日は出しません。",
    "sodai-kanen":
      "町では収集しません。周東環境衛生組合清掃センター(柳井市、0820-22-2270)に自分で持ち込むか(有料)、許可業者に頼みます。",
    "sodai-funen":
      "熊南総合事務組合 資源活用センター(平生町曽根、0820-57-0530。火曜日と第2日曜日の午前)に持ち込めます(家庭のごみは無料。田布施町・平生町の住民に限ります)。自分で運べないときは、町の環境政策室(0820-56-7126)で収集券を買って、玄関先に出す方法もあります(有料)。",
    kaden: "家電リサイクル法の対象で、ごみステーションにもセンターにも出せません。買い替える店か買った店に引き取りを頼むか、郵便局でリサイクル券を買って指定引取場所へ運びます(許可業者に頼むこともできます)。",
    pc: "ごみステーションには出せません。宅配便の回収(リネットジャパン)、町の環境政策室の窓口(平日、データを消して回収依頼書を添える)、メーカーの回収のどれかで。",
    fuka: "町では収集も受け入れもしません。販売店や専門の業者に相談します(充電式電池・ボタン電池は電器店などの回収ボックスへ)。",
  },
}

/** 収集しない区分の品目の「市では収集しません。」を「町では収集しません。」にする(津幡町と同じ) */
const toTown = (items: ReturnType<typeof parseStandardCsv>) =>
  items.map((item) => ({
    ...item,
    rows: item.rows.map((row) => ({
      ...row,
      note: row.note?.replace(NOT_COLLECTED_NOTE, "町では収集しません。") ?? null,
    })),
  }))

const base = createStandardCsvAdapter(hiraoTownConfig)

export const hiraoTownAdapter: StandardCsvAdapter = {
  ...base,
  fetchSource: pdfRowsFetchSource({
    slug: "hirao-town",
    lgCode: "353442",
    pdfUrl: PDF_URL,
    pdfFile: "gomibunnrui.pdf",
    mode: "lines",
    parse: parseHiraoText,
    // CC BY。町の「分類する際の留意事項」をそのまま使う
    note: (r) => r.cityNote,
  }),
  parse: (source) => toTown(parseStandardCsv(hiraoTownConfig, source)),
}
