// 長門市「ごみ分別早見表（50音順）」(冊子 p23-34) の表を、列ごとの行に取り出す。
// PDFKit の characterBounds はこの PDF ではずれるため、列の矩形で PDFSelection を取り、selectionsByLine で行にする。
// 使い方: swiftc -module-cache-path "$TMPDIR/swift-mc" scripts/adapters/nagato-city/cells.swift -o "$TMPDIR/nagato-cells" && "$TMPDIR/nagato-cells" <pdf>
// 出力: 1行 = "p<ページ>\t<L|R 左右の表>\t<N 品目列|C 分別区分列>\t<y 行中心(pt, 下から)>\t<文字列>"
import PDFKit
let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
// 列の x 範囲(pt)。左右の表それぞれ [品目, 分別区分]。左端のかな列は除く。
let cols: [(String, String, Double, Double)] = [
  ("L", "N", 66, 229), ("L", "C", 231, 292),
  ("R", "N", 327, 489), ("R", "C", 491, 552),
]
for pi in 22..<34 {
  guard let p = doc.page(at: pi) else { continue }
  let h = p.bounds(for: .mediaBox).height
  var headerY = h
  for (_, _, x0, x1) in cols {
    guard let s = p.selection(for: CGRect(x: x0, y: 0, width: x1 - x0, height: h)) else { continue }
    for l in s.selectionsByLine() {
      let t = (l.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
      if t == "品目" || t == "分別区分" { headerY = min(headerY, Double(l.bounds(for: p).midY)) }
    }
  }
  for (side, col, x0, x1) in cols {
    guard let s = p.selection(for: CGRect(x: x0, y: 56, width: x1 - x0, height: headerY - 5 - 56)) else { continue }
    for l in s.selectionsByLine() {
      let t = (l.string ?? "").replacingOccurrences(of: "\n", with: "").trimmingCharacters(in: .whitespaces)
      if t.isEmpty { continue }
      print("p\(pi + 1)\t\(side)\t\(col)\t" + String(format: "%.1f", l.bounds(for: p).midY) + "\t" + t)
    }
  }
}
