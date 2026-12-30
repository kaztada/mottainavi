/**
 * 自治体の PDF の冊子(50音順の品目一覧など)を品目に切り出すアダプタの fetchSource。
 *
 * - PDF からの文字の取り出しは macOS の PDFKit(scripts/tools/pdf-text.swift)で、手で1回だけ行う
 *   (Node の pdfjs-dist では表の行の並びが崩れる PDF があるため。河内長野市と同じ考え方)
 * - PDF と取り出したテキストは原本のキャッシュ(data/cache/raw/<slug>/。リポジトリに入れない)に置く
 * - 切り出した品目名・区分・注意点を、国の標準形式の CSV(data/cache/<slug>.csv)にしてコミットする。
 *   原本が無いとき(CI・ほかの手元)は、その CSV をそのまま使う
 * - 注意点は note で決める。利用条件の表記が無い自治体は自分の言葉の規則(ownWordsNote)、
 *   CC BY などで使ってよい自治体は市の注意書きそのもの
 */
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { fetchBinaryWithCache } from "./fetch-cache"
import { type NamesOnlyRow, RAW_CACHE_DIR, rowsFetchSource } from "./own-words"
import type { MunicipalityAdapter } from "./types"

/** 共通の取り出し(scripts/tools/pdf-text.swift)の書き出し方。表の形が特殊な PDF は自治体ごとの Swift を使う(custom) */
export type PdfTextMode = "text" | "lines" | { custom: string }

export interface PdfRowsSource {
  slug: string
  lgCode: string
  pdfUrl: string
  /** 原本のキャッシュの中の PDF のファイル名 */
  pdfFile: string
  /** pdf-text.swift の書き出し方(text: ページの文字列、lines: 行ごとの位置つき)、または自治体ごとの Swift のパス(custom) */
  mode: PdfTextMode
  parse: (text: string) => NamesOnlyRow[]
  note: (row: NamesOnlyRow) => string
}

/** 取り出したテキストの置き場所(PDF のファイル名の拡張子を .<mode>.txt にしたもの) */
export function pdfTextPath(src: Pick<PdfRowsSource, "slug" | "pdfFile" | "mode">): string {
  const kind = typeof src.mode === "string" ? src.mode : "custom"
  return join(RAW_CACHE_DIR, src.slug, src.pdfFile.replace(/\.pdf$/i, "") + `.${kind}.txt`)
}

/** 文字の取り出しのコマンド(エラーの案内に出す) */
export function pdfExtractCommand(src: Pick<PdfRowsSource, "slug" | "pdfFile" | "mode">): string {
  const pdfPath = join(RAW_CACHE_DIR, src.slug, src.pdfFile)
  const out = pdfTextPath(src)
  if (typeof src.mode === "string") {
    return (
      `swiftc -module-cache-path "$TMPDIR/swift-mc" scripts/tools/pdf-text.swift -o "$TMPDIR/pdf-text"\n` +
      `"$TMPDIR/pdf-text" ${src.mode} ${pdfPath} > ${out}`
    )
  }
  return (
    `swiftc -module-cache-path "$TMPDIR/swift-mc" ${src.mode.custom} -o "$TMPDIR/pdf-custom"\n` +
    `"$TMPDIR/pdf-custom" ${pdfPath} > ${out}`
  )
}

export function pdfRowsFetchSource(src: PdfRowsSource): MunicipalityAdapter["fetchSource"] {
  return rowsFetchSource({
    slug: src.slug,
    lgCode: src.lgCode,
    note: src.note,
    async loadRows({ refresh, rawDir }) {
      const pdfPath = join(rawDir, src.pdfFile)
      const { fromCache } = await fetchBinaryWithCache(src.pdfUrl, pdfPath, refresh)
      const txtPath = pdfTextPath(src)
      if (!fromCache || !existsSync(txtPath)) {
        throw new Error(
          `${src.slug}: PDF を取得しました。文字を取り出してから、もう一度実行してください(macOS):\n` +
            pdfExtractCommand(src) +
            `\n切り出しの結果は、PDF のページの画像と照合してください。`
        )
      }
      return src.parse(await readFile(txtPath, "utf-8"))
    },
  })
}
