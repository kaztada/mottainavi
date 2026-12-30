/**
 * 手元に置いた日本郵便の郵便番号データ(data/cache/postal/utf_ken_all.zip)を読む。ネットには出ない。
 * 対応表を作る npm run postal と、対応表が元データと合っているかのテストの両方で使う。
 * zip の展開は OS の unzip を使う(パッケージを増やさない。macOS・Linux に標準で入っている)。
 */
import { execFileSync } from "node:child_process"
import { join } from "node:path"
import { CACHE_DIR } from "./paths"
import { parseKenAllLine, type KenAllRow } from "./postal"

const ZIP_PATH = join(CACHE_DIR, "postal/utf_ken_all.zip")

export function readKenAllRows(): KenAllRow[] {
  const csv = execFileSync("unzip", ["-p", ZIP_PATH, "utf_ken_all.csv"], {
    maxBuffer: 64 * 1024 * 1024,
  }).toString("utf-8")
  const rows: KenAllRow[] = []
  for (const line of csv.split(/\r?\n/)) {
    const row = parseKenAllLine(line)
    if (row) rows.push(row)
  }
  return rows
}
