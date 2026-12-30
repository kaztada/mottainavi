/**
 * 自治体の PDF の冊子(50音順の品目一覧など)を品目に切り出すアダプタの fetchSource。
 *
 * - PDF からの文字の取り出しは macOS の PDFKit(scripts/tools/pdf-text.swift)で、手で1回だけ行う
 *   (Node の pdfjs-dist では表の行の並びが崩れる PDF があるため。河内長野市と同じ考え方)
 * - PDF と取り出したテキストは原本のキャッシュ(data/cache/raw/<slug>/。リポジトリに入れない)に置く
 * - 切り出した品目名・区分・注意点を、国の標準形式の CSV(data/cache/<slug>.csv)にしてコミットする。
 *   原本が無いとき(CI・ほかの手元)は、その CSV をそのまま使う
 * - PDF の取り直しには文字の取り出しと照合が要るので、これを使うアダプタは manualUpdateReason を付ける
 *   (更新の検知は自動で作り直さず、知らせるだけにする。PDF_MANUAL_UPDATE)
 * - 注意点は note で決める。利用条件の表記が無い自治体は自分の言葉の規則(ownWordsNote)、
 *   CC BY などで使ってよい自治体は市の注意書きそのもの
 */
import { existsSync, statSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { fetchBinaryWithCache } from "./fetch-cache"
import { type NamesOnlyRow, RAW_CACHE_DIR, rowsFetchSource } from "./own-words"
import { readSource } from "./source"
import type { MunicipalityAdapter } from "./types"

/** 共通の取り出し(scripts/tools/pdf-text.swift)の書き出し方。表の形が特殊な PDF は自治体ごとの Swift を使う(custom) */
/** PDF から切り出すアダプタの manualUpdateReason */
export const PDF_MANUAL_UPDATE =
  "PDF からの文字の取り出し(scripts/tools/pdf-text.swift など)と、切り出し結果のページの画像との照合が必要です"

export type PdfTextMode = "text" | "lines" | { custom: string }

export interface PdfRowsSource {
  slug: string
  lgCode: string
  /** 読めた行がこれより少なければ止める(rowsFetchSource の minRows。各市の expectedMinItems と同じ数) */
  minRows: number
  /** 省略すると source.json の file_url(更新の検知が書き換える取得元)を使う */
  pdfUrl?: string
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

/**
 * pdf-text.swift の書き出しで、先頭の "=== pages N" のとおり 1〜N ページがそろっているかを確かめる
 * (ページが欠けたテキストから、品目が少ない CSV を作らないため)
 */
export function checkAllPages(slug: string, text: string): void {
  const head = text.match(/^=== pages (\d+)\n/)
  if (!head) throw new Error(`${slug}: テキストの先頭に "=== pages N" がありません(pdf-text.swift で取り出し直してください)`)
  const n = Number(head[1])
  const seen = [...text.matchAll(/^=== page (\d+)$/gm)].map((m) => Number(m[1]))
  const want = Array.from({ length: n }, (_, i) => i + 1)
  if (seen.join(",") !== want.join(",")) {
    throw new Error(`${slug}: テキストのページが欠けています(${n}ページのうち ${seen.length}ページ)`)
  }
  // 見出しの行だけで本文の無いページも欠けとみなす
  const bodies = text.split(/^=== page \d+.*$/m).slice(1)
  bodies.forEach((b, i) => {
    if (b.trim() === "") throw new Error(`${slug}: ${i + 1}ページ目の本文がありません`)
  })
}

export function pdfRowsFetchSource(src: PdfRowsSource): MunicipalityAdapter["fetchSource"] {
  return rowsFetchSource({
    slug: src.slug,
    lgCode: src.lgCode,
    note: src.note,
    minRows: src.minRows,
    async loadRows({ refresh, rawDir }) {
      const pdfPath = join(rawDir, src.pdfFile)
      const { fromCache } = await fetchBinaryWithCache(src.pdfUrl ?? readSource(src.slug).file_url, pdfPath, refresh)
      const txtPath = pdfTextPath(src)
      // PDF を取り直したのに古いテキストが残っているとき(テキストが PDF より古い)も、取り出し直すまで止める
      if (!fromCache || !existsSync(txtPath) || statSync(txtPath).mtimeMs < statSync(pdfPath).mtimeMs) {
        throw new Error(
          `${src.slug}: PDF を取得しました。文字を取り出してから、もう一度実行してください(macOS):\n` +
            pdfExtractCommand(src) +
            `\n切り出しの結果は、PDF のページの画像と照合してください。`
        )
      }
      const text = await readFile(txtPath, "utf-8")
      if (typeof src.mode === "string") checkAllPages(src.slug, text)
      return src.parse(text.replace(/^=== pages \d+\n/, ""))
    },
  })
}
