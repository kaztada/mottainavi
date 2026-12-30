/**
 * 郵便番号で自治体を選ぶ(screens.md §9)。入力の正規化と、配信ファイルの場所・形式。
 * 配信ファイルは郵便番号の上3桁ごと(public/data/postal/NNN.json)。
 * ビルドスクリプト(scripts/build-public-data.ts)とアプリの両方がここを参照する。
 */
import { DATA_BASE_URL } from "./public-data"

/**
 * 上3桁ごとの配信ファイルの形式。
 *   m: その上3桁に出てくる自治体 [slug, 都道府県, 名前(日), 名前(英), 対応済みなら 1 / 未対応なら 0]
 *   z: 下4桁 → m の添字の並び(1つの郵便番号が2つ以上の自治体にまたがることがある)
 */
export interface PostalShard {
  m: [
    slug: string,
    pref: string,
    nameJa: string,
    nameEn: string,
    supported: 0 | 1,
  ][]
  z: Record<string, number[]>
}

export interface PostalMatch {
  slug: string
  pref: string
  name_ja: string
  name_en: string
  supported: boolean
}

/**
 * 入力 → 7桁の半角数字。7桁にならなければ null。
 * 全角数字・ハイフン(各種)・〒・空白は受け付ける。
 * 丸数字や上付きの数字は受け付けない(NFKC で数字に変えると、打ったつもりのない番号になるため)。
 */
export function normalizePostalCode(input: string): string | null {
  const half = input
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[〒〶\s\-‐‑‒–—―−ー－ｰ﹣]/g, "")
  return /^\d{7}$/.test(half) ? half : null
}

/** 上3桁の配信ファイルの URL。version はキャッシュバスター(郵便番号データのハッシュ) */
export function postalShardUrl(prefix: string, version: string): string {
  return `${DATA_BASE_URL}/postal/${prefix}.json?v=${encodeURIComponent(version)}`
}

/** 読み込んだものが配信ファイルの形をしているか(壊れた応答を「見つからない」と取り違えないため) */
export function isPostalShard(data: unknown): data is PostalShard {
  if (typeof data !== "object" || data === null) return false
  const { m, z } = data as Record<string, unknown>
  if (!Array.isArray(m)) return false
  if (typeof z !== "object" || z === null || Array.isArray(z)) return false
  return (
    m.every(
      (e) =>
        Array.isArray(e) &&
        e.length === 5 &&
        e.slice(0, 4).every((v) => typeof v === "string" && v !== "") &&
        (e[4] === 0 || e[4] === 1)
    ) &&
    Object.entries(z).every(
      ([suffix, list]) =>
        /^\d{4}$/.test(suffix) &&
        Array.isArray(list) &&
        list.length > 0 &&
        list.every((i) => Number.isInteger(i) && i >= 0 && i < m.length)
    )
  )
}

/** 配信ファイルから、7桁の郵便番号に当たる自治体を引く(無ければ空) */
export function lookupPostal(shard: PostalShard, code: string): PostalMatch[] {
  const indexes = shard.z[code.slice(3)] ?? []
  return indexes.map((i) => {
    const [slug, pref, name_ja, name_en, supported] = shard.m[i]
    return { slug, pref, name_ja, name_en, supported: supported === 1 }
  })
}
