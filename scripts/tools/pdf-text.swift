// PDF から文字を取り出す(macOS の PDFKit)。PDF の冊子を品目に切り出すアダプタが読むテキストを作る。
//
//   swiftc -module-cache-path "$TMPDIR/swift-mc" scripts/tools/pdf-text.swift -o "$TMPDIR/pdf-text"
//   "$TMPDIR/pdf-text" <text|lines> 入力.pdf > 出力.txt
//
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
for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i) else { continue }
  print("=== page \(i + 1)")
  if args[1] == "text" {
    print(page.string ?? "")
    continue
  }
  let box = page.bounds(for: .mediaBox)
  guard let sel = page.selection(for: box) else { continue }
  for line in sel.selectionsByLine() {
    let r = line.bounds(for: page)
    let s = (line.string ?? "")
      .replacingOccurrences(of: "\n", with: " ")
      .replacingOccurrences(of: "\t", with: " ")
    if s.trimmingCharacters(in: .whitespaces).isEmpty { continue }
    print(String(format: "%.1f\t%.1f\t%.1f\t%.1f\t", box.height - r.maxY, r.minX, r.width, r.height) + s)
  }
}
