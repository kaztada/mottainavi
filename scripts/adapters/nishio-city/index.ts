import { existsSync, statSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { fetchBinaryWithCache } from "../../core/fetch-cache"
import { type OwnWordsRule, ownWordsNote, rowsFetchSource } from "../../core/own-words"
import { PDF_MANUAL_UPDATE, checkAllPages, pdfExtractCommand, pdfTextPath } from "../../core/pdf-rows"
import { readSource } from "../../core/source"
import {
  type StandardCsvAdapter,
  type StandardCsvConfig,
  createStandardCsvAdapter,
  parseStandardCsv,
} from "../../core/standard-csv"
import { parseNishioCells } from "./cells"
import { parseNishioText } from "./parse"

/**
 * 愛知県西尾市「50音順別 家庭ごみの分け方・出し方」(PDF、令和8年4月作成版、590品目。掲載ページは 2026-07-28 更新)。
 * 利用条件の表記が無い(サイトポリシーに転載の禁止の記載なし。2026-12-20 確認)ので、品目名と区分だけを使い、
 * 市の「出し方・ワンポイント」の文は写さない(2026-12-20 Kaz 判断。docs/data-model.md「利用条件の表記が無い自治体」)。
 * PDFKit のページの文字列(text)では「出し方・ワンポイント」がページの末尾にまとまって出るので、品目ごとの出し方は
 * 表の罫線と文字の位置(cells.swift → cells.ts)から読む。品目名・区分は両方の読み方で一致することを毎回確かめる
 * (2026-12-30 に全590行で一致)。出し方の文は写さず、規則(NISHIO_RULES)で自分の言葉にする。
 * 電池・水銀の品目は、市の PDF の事実を itemNotes に自分の言葉で書く。
 * 台帳: 表記なし・ポリシー確認済み(2026-12-20)。削除依頼が来たら license に戻して消す(docs/data-model.md §41)。
 */
const CITY = "https://www.city.nishio.aichi.jp/"
const PAGE = CITY + "kurashi/gomi/1001393/1001864.html" // 50音順別家庭ごみの分け方・出し方(PDF の配布ページ)
const PDF_FILE = "bunbetuhyou.2026.07.pdf"
const JOSETSU = "常設資源ステーション(市役所・平坂・米津・吉良の4か所)"
const BATTERY = `${JOSETSU}か、店などの拠点回収の電池の回収箱へ。`
const LIB =
  "モバイルバッテリーは、電池の回収箱(家電量販店などのものを含む)へ。膨らんだり傷んだりしたものは、市の拠点(常設資源ステーションなど)にだけ出せます。"
const CC = "クリーンセンター"

/** 市の「出し方・ワンポイント」に当てる規則(当たった文だけを、自分の言葉で注意文言にする) */
export const NISHIO_RULES: OwnWordsRule[] = [
  { test: /穴は開けなくてよい/, note: "中身を使い切り、穴はあけずに出します。プラスチックのキャップやノズルはプラスチック資源へ。" },
  { test: /燃料は使い切る/, note: "燃料は使い切ってから出します。" },
  { test: /^(?![\s\S]*(穴は開けなくてよい|燃料))[\s\S]*中身は使い切/, note: "中身を使い切ってから出します。" },
  { test: /水で湿らせ/, note: "水で湿らせて、ビニール袋などに包んで出します。" },
  { test: /替え?刃(の部分)?は/, note: "替え刃は紙で包んで、燃えないごみ(その他不燃ごみ)へ。" },
  { test: /^(?![\s\S]*替え?刃(の部分)?は)[\s\S]*紙などに包む/, note: "けがをしないよう、刃などは紙で包んで出します。" },
  { test: /電池は取り外し/, note: "電池は外して、電池の回収箱へ。" },
  { test: /蛍光管、電球/, note: "蛍光管や電球は外してから出します。" },
  { test: /スプリング/, note: `スプリング入りのものは、布の部分とスプリングを分けてから出します(${CC}へ持ち込むときも、戸別収集のときも)。` },
  { test: /凝固剤/, note: `ステーションには出せません。市販の凝固剤で固めたものは、${CC}へ持ち込めます。` },
  { test: /中身が飛散/, note: `中身が飛び散るのでステーションには出せません。${CC}へ直接持ち込みます。` },
  { test: /病院/, note: "病院などに相談します。" },
  { test: /販売店で引き取っていない/, note: `販売店が引き取らないときは、${CC}に問い合わせます。` },
  { test: /販売店にお問い合わせ/, note: "製品によって処分のしかたが違うので、販売店に問い合わせます。" },
  { test: /保冷式/, note: `保冷式のものは、${CC}に問い合わせます。` },
  { test: /８枚まで|8枚まで/, note: `${CC}へ持ち込みます(1回に8枚まで)。` },
  { test: /市役所以外の常設資源ステーション/, note: "市役所を除く常設資源ステーションへ(食用の植物油に限ります)。一色地区は月2回の資源の日にも出せます。" },
  { test: /^一般廃棄物最終処分場へ(直接)?持ち込む/, note: "ステーションには出さず、一般廃棄物最終処分場へ持ち込みます。" },
  { test: /多量の場合は(直接)?一般廃棄物最終処分場/, note: "量が多いときは、一般廃棄物最終処分場へ直接持ち込みます。" },
  { test: /入らないものは直接一般廃棄物最終処分場/, note: "袋にもコンテナにも入らない大きさなら、一般廃棄物最終処分場へ直接持ち込みます。" },
  { test: /入らないものは直接クリーンセンター/, note: `袋にもコンテナにも入らない大きさなら、${CC}へ直接持ち込みます。` },
  { test: /多量の場合は直接クリーンセンター/, note: `量が多いときは、${CC}へ直接持ち込みます。` },
  // 切れる場合だけ分ける品目・燃やす場合だけ切る品目は、条件を付けて書く
  { test: /50cm以下に切断できる場合は電気操作部分/, note: "1辺50cmまでに切れるなら、電気の操作部分は小型家電に、布の部分は燃やすごみに分けられます。" },
  { test: /の場合は一片を50cm以下に切る/, note: "汚れたものやペットに使ったものは燃やすごみにし、そのときは1辺50cmまでに切ります。" },
  { test: /^(?![\s\S]*(できる場合|の場合は一片))[\s\S]*50cm以下に切(る|断|って)/, note: "1辺50cmまでに切って出します。" },
  { test: /切れないものは直接クリーンセンター/, note: `切れないものは、${CC}へ直接持ち込みます。` },
  { test: /紙封筒などに入れる/, note: "けがをしないよう、紙の封筒などに入れて出します。" },
  { test: /串先をつぶす/, note: "けがをしないよう、とがった先をつぶして出します。" },
  { test: /データ(は|を)削除/, note: "データは消してから出します。" },
  { test: /ごみ減量課へお問/, note: "市のごみ減量課(0563-65-3883)に問い合わせます。" },
  { test: /指定袋に入れる場合、太さ10cm、長さ30cm/, note: `指定袋に入れるなら太さ10cm・長さ30cmまで、${CC}へ持ち込むなら太さ10cm・長さ2mまでにします。` },
  { test: /^(?![\s\S]*長さ30cm)[\s\S]*太さ10cm/, note: `太さ10cmまでにします(${CC}へ持ち込むときは長さ2mまで)。` },
  // 同じ品目でも種類で区分が変わるもの
  { test: /(LED式|電動)は「小型家電」/, note: (m) => `${m[1] === "電動" ? "電動のもの" : "LED電球"}は、資源物の小型家電へ。` },
  { test: /(取り切れない|取れない)もの[\s\S]*「燃えないごみ\(埋立\)」/, note: "中身や汚れが落とせないものは、燃えないごみ(埋立)へ。" },
  { test: /入るものは「燃えないごみ\(その他不燃ごみ\)」/, note: "指定袋やコンテナに入る大きさなら、燃えないごみ(その他不燃ごみ)へ。" },
  { test: /FRP製品の場合は処理困難物/, note: "FRP(繊維強化プラスチック)のものは市では処理しないので、売った店などに相談します。" },
  { test: /竿受けが付いたもの/, note: `竿受けの付いたものは、2個(1組)まで${CC}で受け入れます。` },
  { test: /ガイドブックP23/, note: "出し方は、市の「ごみと資源物 分け方・出し方ガイドブック」(p.23)で確かめます。" },
]

export const nishioCityConfig: StandardCsvConfig = {
  slug: "nishio-city",
  name: "西尾市",
  watch: { kind: "page-link", pageUrl: PAGE, linkText: /50音順別家庭ごみの分け方・出し方/ },
  encoding: "utf-8",
  headerPrefix: "",
  expectedMinItems: 585,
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
    kyoten: `スーパー・家電量販店・公共施設などの拠点回収の箱か、${JOSETSU}へ(品目によって出せる場所が違います)。`,
    funen: "地区によって出し方が違います。西尾地区は月2回、青の指定袋で燃えないごみステーションへ。一色・吉良・幡豆地区は月2回、資源ステーションのコンテナへ。",
    umetate: "地区によって出し方が違います。西尾地区は月2回、青の指定袋で燃えないごみステーションへ。一色・吉良・幡豆地区は月2回、資源ステーションのコンテナへ。品目の注意に持ち込み先があるもの(コンクリートブロックなど)は、そちらに従います。",
    sodai: "クリーンセンターへ自分で持ち込むか(軽トラックの貸し出しがあります)、有料の戸別収集を使います。袋やコンテナに入らないもの、一度に5袋以上になるときも、ステーションに出さずに直接持ち込みます。品目の注意に別の持ち込み先があるものは、そちらに従います。",
    kaden: "家電リサイクル法の対象で、市の収集には出せません。買い替える店か買った店に引き取りを頼みます。",
    konnan: "収集の日には出しません。売った店や専門の業者に相談します。品目の注意に持ち込み先があるものは、そちらへ(わからないときは市のごみ減量課 0563-65-3883)。",
  },
  itemNotes: {
    乾電池: BATTERY,
    電池: BATTERY,
    ボタン電池: BATTERY,
    充電式電池: BATTERY,
    モバイルバッテリー: LIB,
    リチウムイオンバッテリー: `外せる電池は電池の回収箱へ。外せない製品(ハンディファン・電子たばこなど)は、製品ごと小型家電に出します。`,
    蛍光管: "常設資源ステーションか、市内の拠点回収の場所へ。電球は燃えないごみ(埋立)、LED のものは小型家電です。",
    "温度計（水銀製）": "拠点回収の、使い終わった蛍光管の回収容器へ。",
    "体温計（水銀）": "拠点回収の、使い終わった蛍光管の回収容器へ。",
  },
}

/** 出し方の文が読めるはずの品目の数の下限 */
const NOTE_MIN = 250

const base = createStandardCsvAdapter(nishioCityConfig)

export const nishioCityAdapter: StandardCsvAdapter = {
  ...base,
  manualUpdateReason: PDF_MANUAL_UPDATE,
  fetchSource: rowsFetchSource({
    slug: "nishio-city",
    minRows: nishioCityConfig.expectedMinItems,
    lgCode: "232131",
    async loadRows({ refresh, rawDir }) {
      const pdfPath = join(rawDir, PDF_FILE)
      const { fromCache } = await fetchBinaryWithCache(readSource("nishio-city").file_url, pdfPath, refresh)
      const text = { slug: "nishio-city", pdfFile: PDF_FILE, mode: "text" as const }
      const cells = { slug: "nishio-city", pdfFile: PDF_FILE, mode: { custom: "scripts/adapters/nishio-city/cells.swift" } }
      for (const src of [text, cells]) {
        const path = pdfTextPath(src)
        if (!fromCache || !existsSync(path) || statSync(path).mtimeMs < statSync(pdfPath).mtimeMs) {
          throw new Error(`nishio-city: PDF から文字を取り出してから、もう一度実行してください(macOS):\n${pdfExtractCommand(src)}`)
        }
      }
      const pageText = await readFile(pdfTextPath(text), "utf-8")
      const cellText = await readFile(pdfTextPath(cells), "utf-8")
      checkAllPages("nishio-city", pageText)
      checkAllPages("nishio-city", cellText.replace(/^(=== page \d+) rules.*$/gm, "$1"))
      // 品目名と区分は、2つの読み方で一致することを確かめる(出し方の文は位置から読んだものだけを使う)
      const byText = parseNishioText(pageText.replace(/^=== pages \d+\n/, ""))
      const byCells = parseNishioCells(cellText)
      const key = (r: { name: string; label: string }) => `${r.name}\t${r.label}`
      if (byText.map(key).join("\n") !== byCells.map(key).join("\n")) {
        throw new Error("nishio-city: ページの文字列と表の位置から読んだ品目名・区分が食い違います(PDF の版が変わった?)")
      }
      // 出し方の列だけ読めなくなったときも止める(2026-07 版は 259 品目に出し方の文がある)
      const withNote = byCells.filter((r) => r.cityNote !== "").length
      if (withNote < NOTE_MIN) {
        throw new Error(`nishio-city: 出し方の文が読めた品目が ${withNote} 件で、${NOTE_MIN} 件より少ない(列の位置が変わった?)`)
      }
      return byCells
    },
    // 表記なし。市の出し方の文は写さず、規則で自分の言葉の文にする
    note: (r) => ownWordsNote(NISHIO_RULES, r.cityNote),
  }),
  parse: (source) => parseStandardCsv(nishioCityConfig, source),
}
