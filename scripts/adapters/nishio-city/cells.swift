// 西尾市「50音順別 家庭ごみの分け方・出し方」(PDF)から、表の罫線と文字の位置を書き出す(macOS の PDFKit)。
// 「出し方・ワンポイント」の列は page.string ではページの末尾にまとまって出て、どの品目のものか決められないので、
// 品目名の列の横罫線(画像に描いて黒い横線を探す)で行を区切り、文字を位置で列に分ける(cells.ts の parseNishioCells)。
//
//   swiftc -module-cache-path "$TMPDIR/swift-mc" scripts/adapters/nishio-city/cells.swift -o "$TMPDIR/pdf-custom"
//   "$TMPDIR/pdf-custom" data/cache/raw/nishio-city/bunbetuhyou.2026.07.pdf > data/cache/raw/nishio-city/bunbetuhyou.2026.07.custom.txt
//
// 書き出し: 先頭に "=== pages N"。ページごとに "=== page N rules y1,y2,…"(横罫線の高さ。PDF の座標、上から順)と、
// 文字ごとに "x0 y0 x1 y1 文字"(PDF の座標。空白・改行は除く)。文字の無いページがあれば止める。
import AppKit
import PDFKit

func fail(_ msg: String) -> Never {
  FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
  exit(1)
}
guard CommandLine.arguments.count == 2,
  let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))
else { fail("使い方: cells 入力.pdf") }
let S: CGFloat = 3
print("=== pages \(doc.pageCount)")
for pi in 0..<doc.pageCount {
  guard let p = doc.page(at: pi) else { fail("\(pi + 1)ページ目が読めません") }
  let b = p.bounds(for: .mediaBox)
  let W = Int(b.width * S), H = Int(b.height * S)
  let ctx = CGContext(
    data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
  ctx.scaleBy(x: S, y: S)
  p.draw(with: .mediaBox, to: ctx)
  let data = ctx.data!.assumingMemoryBound(to: UInt8.self)
  // 品目名の列(x 76〜210pt)を横切る黒い線を横罫線とみなす(メモリの0行目が画像の上端)
  var rules: [Double] = []
  let x0 = Int(76 * S), x1 = Int(210 * S)
  for r in 0..<H {
    var dark = 0
    for x in stride(from: x0, to: x1, by: 2) {
      let o = r * W * 4 + x * 4
      if Int(data[o]) + Int(data[o + 1]) + Int(data[o + 2]) < 300 { dark += 1 }
    }
    if Double(dark) > Double((x1 - x0) / 2) * 0.9 { rules.append(Double(b.height) - Double(r) / Double(S)) }
  }
  rules.sort(by: >)
  var merged: [Double] = []
  for y in rules {
    if let l = merged.last, abs(l - y) < 2 { continue }
    merged.append(y)
  }
  print("=== page \(pi + 1) rules " + merged.map { String(format: "%.1f", $0) }.joined(separator: ","))
  let s = (p.string ?? "") as NSString
  var n = 0
  for i in 0..<s.length {
    guard let sel = p.selection(for: NSRange(location: i, length: 1)) else { continue }
    let r = sel.bounds(for: p)
    let ch = s.substring(with: NSRange(location: i, length: 1))
    if ch == "\n" || ch == " " || ch == "\r" || ch == "\u{3000}" { continue }
    print(String(format: "%.1f %.1f %.1f %.1f ", r.minX, r.minY, r.maxX, r.maxY) + ch)
    n += 1
  }
  if n == 0 { fail("\(pi + 1)ページ目に文字がありません") }
}
