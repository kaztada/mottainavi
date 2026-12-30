// PDF から文字を取り出す(macOS の PDFKit)。PDF の冊子を品目に切り出すアダプタが読むテキストを作る。
//
//   swiftc -module-cache-path "$TMPDIR/swift-mc" scripts/tools/pdf-text.swift -o "$TMPDIR/pdf-text"
//   "$TMPDIR/pdf-text" <text|lines> 入力.pdf > 出力.txt
//
// - 先頭に "=== pages <ページ数>" の行(読む側で、ページが欠けていないかを確かめる)
// - 文字の無いページ・読めないページがあれば、途中で止める(終了コード 1)。表の一部が欠けたまま品目にしないため
// - text:  ページごとに "=== page N" の行と、PDFKit のページの文字列(page.string)
// - lines: ページごとに "=== page N" の行と、PDFKit の行(selectionsByLine)ごとに
//          "上端<TAB>左端<TAB>幅<TAB>高さ<TAB>文字列"(単位はポイント。上端はページの上からの距離)
//          表の列を左端の位置で分けたいとき(注意書きが行から離れて出る PDF)に使う
//
// Node の pdfjs-dist では表の行の並びが崩れる PDF があるため、PDFKit を使う(docs/data-model.md)。
import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count == 3, ["text", "lines"].contains(args[1]),
  let doc = PDFDocument(url: URL(fileURLWithPath: args[2]))
else {
  FileHandle.standardError.write("使い方: pdf-text <text|lines> 入力.pdf\n".data(using: .utf8)!)
  exit(2)
}
func fail(_ msg: String) -> Never {
  FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
  exit(1)
}
print("=== pages \(doc.pageCount)")
for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i) else { fail("\(i + 1)ページ目が読めません") }
  print("=== page \(i + 1)")
  if args[1] == "text" {
    let s = page.string ?? ""
    if s.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { fail("\(i + 1)ページ目に文字がありません") }
    print(s)
    continue
  }
  let box = page.bounds(for: .mediaBox)
  guard let sel = page.selection(for: box) else { fail("\(i + 1)ページ目の文字を選べません") }
  let lines = sel.selectionsByLine()
  if lines.isEmpty { fail("\(i + 1)ページ目に文字がありません") }
  for line in lines {
    let r = line.bounds(for: page)
    let s = (line.string ?? "")
      .replacingOccurrences(of: "\n", with: " ")
      .replacingOccurrences(of: "\t", with: " ")
    if s.trimmingCharacters(in: .whitespaces).isEmpty { continue }
    print(String(format: "%.1f\t%.1f\t%.1f\t%.1f\t", box.height - r.maxY, r.minX, r.width, r.height) + s)
  }
}
