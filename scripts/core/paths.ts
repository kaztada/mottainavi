import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..")
export const DATA_DIR = join(ROOT, "data")
export const CACHE_DIR = join(DATA_DIR, "cache")
export const REGISTRY_PATH = join(DATA_DIR, "municipalities.json")
/** 仕分けの台帳(未対応の市区町村ごとの状態・理由。src/lib/coverage.ts) */
export const COVERAGE_PATH = join(DATA_DIR, "coverage.json")
export const REUSE_OPTIONS_PATH = join(DATA_DIR, "reuse-options.json")
export const COMMON_ALIASES_PATH = join(DATA_DIR, "aliases.common.json")
export const COMMON_ITEMS_EN_PATH = join(DATA_DIR, "i18n/items.en.json")
/** 市区町村の境界データ(国土数値情報を軽くした TopoJSON。政令指定都市の区はまとめてある) */
export const MAP_SOURCE_PATH = join(CACHE_DIR, "map/municipalities.topo.json")
export const PUBLIC_DATA_DIR = join(ROOT, "public/data")

/** 対応自治体のデータディレクトリ(data/municipalities/<slug>/) */
export function municipalityDir(slug: string): string {
  return join(DATA_DIR, "municipalities", slug)
}

export function municipalityFile(
  slug: string,
  name:
    | "municipality.json"
    | "categories.json"
    | "items.json"
    | "id-map.json"
    | "aliases.json"
    | "reuse-overrides.json"
    | "items.en.json"
    | "source.json"
): string {
  return join(municipalityDir(slug), name)
}

/** 郵便番号 → 自治体の対応表の原本(scripts/tools/postal.ts が作る。日本郵便の郵便番号データから) */
export const POSTAL_SOURCE_PATH = join(DATA_DIR, "postal-codes.json")
