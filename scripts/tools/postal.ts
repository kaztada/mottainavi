/**
 * 郵便番号 → 自治体の対応表(data/postal-codes.json)を、手元に置いた日本郵便の郵便番号データから作り直す。
 *
 * 実行: npm run postal
 *
 * - 元データ: data/cache/postal/utf_ken_all.zip(日本郵便「住所の郵便番号(1レコード1行、UTF-8形式)」)と、
 *   取得の記録 data/cache/postal/source.json(最終更新日・取得日)。どちらもコミットする
 * - このスクリプトはネットに出ない。新しい版に替えるときは、zip を1回だけ取り直して置き換え、
 *   source.json の last_modified・fetched_at を書き換えてから実行する(手順は docs/tech-stack.md §10)
 * - zip の展開は OS の unzip を使う(パッケージを増やさない。macOS・Linux に標準で入っている)
 * - レジストリにつなげない団体コード(合併・改称)があれば止まる。レジストリの更新が先
 */
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { RegistryFileSchema } from "../../src/lib/schemas"
import {
  buildBySlug,
  parseKenAllLine,
  slugsWithoutPostal,
  type KenAllRow,
  type PostalSourceFile,
} from "../core/postal"
import { CACHE_DIR, POSTAL_SOURCE_PATH, REGISTRY_PATH } from "../core/paths"

const ZIP_PATH = join(CACHE_DIR, "postal/utf_ken_all.zip")
const META_PATH = join(CACHE_DIR, "postal/source.json")

function main() {
  const registry = RegistryFileSchema.parse(
    JSON.parse(readFileSync(REGISTRY_PATH, "utf-8"))
  )
  const meta = JSON.parse(
    readFileSync(META_PATH, "utf-8")
  ) as PostalSourceFile["source"]

  const csv = execFileSync("unzip", ["-p", ZIP_PATH, "utf_ken_all.csv"], {
    maxBuffer: 64 * 1024 * 1024,
  }).toString("utf-8")
  const rows: KenAllRow[] = []
  for (const line of csv.split(/\r?\n/)) {
    const row = parseKenAllLine(line)
    if (row) rows.push(row)
  }

  const bySlug = buildBySlug(rows, registry)
  const missing = slugsWithoutPostal(bySlug, registry)
  if (missing.length > 0) {
    throw new Error(
      `郵便番号が1つも無い自治体があります(レジストリか郵便番号データの版を確かめる): ${missing.join(", ")}`
    )
  }

  const out: PostalSourceFile = { source: meta, by_slug: bySlug }
  writeFileSync(POSTAL_SOURCE_PATH, JSON.stringify(out, null, 1) + "\n")
  const codes = new Set(Object.values(bySlug).flatMap((s) => s.split(" "))).size
  console.log(
    `✓ data/postal-codes.json: ${rows.length} 行 → 郵便番号 ${codes} 件 / ${Object.keys(bySlug).length} 自治体`
  )
}

main()
