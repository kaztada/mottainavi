import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  NOT_COLLECTED_NOTE,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { toStandardCsv } from "./convert"

/**
 * 山口県周防大島町「【周防大島町】ゴミの分別方法一覧」(やまぐちオープンデータカタログ。データセットにはライセンスの表示が無く、
 * カタログの利用規約(公共データ利用規約 PDL1.0 と同じ形。出典の表示で自由に利用可)に従う。UTF-8 の CSV、618行。
 * カタログの更新 2025-11-20)。国の推奨データセットの15列だが、品目名の書き方と参照だけの行があるので、
 * convert.ts で直してから共通アダプタで読む。
 * 町の「ごみ分別の手引き」(PDF)と照合した(2026-12-21。区分の食い違いなし)。
 * データにモバイルバッテリーの行は無い。手引きでは、有害ごみの対象に「充電式電池(モバイルバッテリーや電動工具のバッテリー)」と
 * 「電池が取り外せない小型家電」が入っているので、有害ごみの注意文言に書き、aliases.json で「電池」に別名を付ける。
 */
const TOWN = "https://www.town.suo-oshima.lg.jp/"
const TEBIKI = TOWN + "uploaded/attachment/2724.pdf" // ごみ分別の手引き
const GOMI = TOWN + "soshiki/16/1282.html" // ごみの出し方(手引きの配布ページ)

export const suooshimaTownConfig: StandardCsvConfig = {
  slug: "suooshima-town",
  name: "周防大島町",
  watch: {
    kind: "ckan",
    api: "https://yamaguchi-opendata.jp/ckan/api/3/action/package_show?id=gomibunbetsu",
    format: "CSV",
  },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 550,
  labelToId: {
    燃やせるごみ: "moyaseru",
    埋立ごみ: "umetate",
    金属類: "kinzoku",
    容器包装プラスチック: "youki-pla",
    その他プラスチック: "sonota-pla",
    空ビン: "bin",
    空カン: "kan",
    ペットボトル: "pet",
    有害ごみ: "yugai",
    粗大ごみ: "sodai",
    特定家庭用機器: "kaden",
    家庭用パソコン: "pc",
    収集できない: "fuka",
    収集も処理もできない: "fuka-shori",
  },
  officialLink: {
    moyaseru: TEBIKI,
    umetate: TEBIKI,
    kinzoku: TEBIKI,
    "youki-pla": TEBIKI,
    "sonota-pla": TEBIKI,
    bin: TEBIKI,
    kan: TEBIKI,
    pet: TEBIKI,
    yugai: TEBIKI,
    sodai: TEBIKI,
    kaden: TEBIKI,
    pc: TEBIKI,
    fuka: GOMI,
    "fuka-shori": GOMI,
  },
  notCollectedIds: ["kaden", "pc", "fuka", "fuka-shori"],
  // 町の「ごみ分別の手引き」の事実を、自分の言葉で書いた
  categoryNotes: {
    kinzoku: "電池の入った製品は電池を外して有害ごみへ。電池が外せない小型家電(電動シェーバーくらいの大きさまで)は、製品ごと有害ごみです。",
    yugai:
      "乾電池・ボタン電池・コイン電池・充電式電池(モバイルバッテリーや電動工具のバッテリーを含む)と、電池が外せない小型家電(電動シェーバーくらいの大きさまで)は有害ごみです。膨らんだり傷んだり変形したりしたリチウムイオン電池は、使うのをやめ、コンテナに出さずに生活衛生課か各総合支所(大島・橘・東和)の回収ボックスへ持っていきます。それ以外の電池は使い切り、端子にセロハンテープなどを貼って絶縁し、ごみ収集ステーションのコンテナボックスに出します(外しにくい電池は無理に外しません)。スプレー缶・カセットボンベは使い切り、空カンと同じ種類の町指定の青いネット袋に、空カンとは混ぜずにスプレー缶・カセットボンベだけを入れて出します。穴は開けなくてよいので、完全に使い切り、火の気のない風通しのよい屋外でガス抜きキャップを使ってガスを抜きます。",
    sodai:
      "役場などで有料ステッカーを買って貼り、ごみ収集ステーションに出します。町の環境センター(0820-77-0333)に電話して、日時を決めて自分で持ち込むこともできます(有料)。",
    kaden: "家電リサイクル法の対象で、ごみ収集ステーションには出せません。販売店や許可業者に引き取りを頼むか、郵便局でリサイクル券を買って自分で指定引取場所へ運びます。リサイクル券を総合支所・出張所に持っていき、収集運搬の手数料を払って、町が委託した業者に運んでもらうこともできます。",
    pc: "ごみ収集ステーションには出せません。パソコンはメーカーの回収(パソコンリサイクル)に出すか、家電販売店の回収を使います。家庭用のパソコン・モニターは、本人確認書類を持って役場の生活衛生課か各総合支所(出張所は除く)の窓口にも出せます(条件は町の案内で確かめます)。データは必ず消し、付属品や周辺機器は金属類へ。",
    fuka: "ごみの収集には出せません。品目ごとの案内に従って、環境センターへの持ち込み(有料)や業者への依頼をします。",
    "fuka-shori": "町では収集も処理もしません。販売店や専門の処理業者、医療機関などに相談します。",
  },
}

/** 町が運搬の手配や窓口での回収をする区分(家電・パソコン) */
const KADEN_LABELS = new Set(["特定家庭用機器", "家庭用パソコン"])

/** 収集しない区分の品目の「市では収集しません。」を「町では収集しません。」にする(津幡町と同じ) */
const toTown = (items: ReturnType<typeof parseStandardCsv>) =>
  items.map((item) => ({
    ...item,
    rows: item.rows.map((row) => ({
      ...row,
      // 家電・パソコンは町が運搬の手配や窓口での回収をするので、「町では収集しません」ではなく出せない場所を書く
      note:
        (KADEN_LABELS.has(row.category_label)
          ? row.note?.replace(NOT_COLLECTED_NOTE + "\n", "")
          : row.note?.replace(NOT_COLLECTED_NOTE, "町では収集しません。")) ?? null,
    })),
  }))

const base = createStandardCsvAdapter(suooshimaTownConfig)

export const suooshimaTownAdapter: StandardCsvAdapter = {
  ...base,
  parse: (source) => toTown(parseStandardCsv(suooshimaTownConfig, toStandardCsv(source))),
}
