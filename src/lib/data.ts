// サーバ側(SSG)専用のデータ読み込みユーティリティ。
// 自治体データは data/municipalities/<slug>/ からビルド時に読み、zod検証してキャッシュする。
// 品目データはバンドルにもページにも含めない(public/data から fetch する。tech-stack.md §10)。
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  CategoriesFileSchema,
  MunicipalityMetaSchema,
  RegistryFileSchema,
  ReuseCategorySchema,
  type Category,
  type Municipality,
  type RegistryEntry,
  type ReuseCategory,
} from "./schemas"
import { z } from "zod"
import {
  CoverageFileSchema,
  assertCoverageMatchesRegistry,
  countCoverage,
  toPublicCoverage,
  type CoverageCounts,
  type CoverageFile,
  type PublicCoverage,
} from "./coverage"
import {
  GuideReviewsFileSchema,
  GuideServicesFileSchema,
  MunicipalHostsFileSchema,
  OfficialGuidesFileSchema,
  assertOfficialGuides,
  toPublicGuides,
  type GuideFiles,
  type PublicGuides,
} from "./official-guides"
import {
  TownFeaturesFileSchema,
  TownStoriesFileSchema,
  assertTownStories,
  pickTownCard,
  type PublicTownStory,
  type TownCardData,
  type TownFeature,
} from "./town-stories"

const DATA_DIR = join(process.cwd(), "data")

function readJson(...segments: string[]): unknown {
  return JSON.parse(readFileSync(join(DATA_DIR, ...segments), "utf-8"))
}

let registryCache: RegistryEntry[] | null = null
let reuseCache: ReuseCategory[] | null = null
let coverageCache: CoverageFile | null = null
let guideFilesCache: GuideFiles | null = null
let townCache: {
  stories: PublicTownStory[]
  features: Record<string, TownFeature>
} | null = null
const municipalityCache = new Map<string, Municipality>()
const categoriesCache = new Map<string, Category[]>()

/** 全国レジストリ(1,741件) */
export function getRegistry(): RegistryEntry[] {
  registryCache ??= RegistryFileSchema.parse(readJson("municipalities.json"))
  return registryCache
}

export function getRegistryEntry(slug: string): RegistryEntry | undefined {
  return getRegistry().find((e) => e.slug === slug)
}

/** 対応済み自治体のレジストリ(選択UIのチップ・About用) */
export function getSupportedEntries(): RegistryEntry[] {
  return getRegistry().filter((e) => e.status === "supported")
}

/** 都道府県名の一覧(レジストリの出現順=団体コード順) */
export function getPrefectures(): string[] {
  return [...new Set(getRegistry().map((e) => e.pref))]
}

/** 対応自治体の情報(レジストリ+municipality.json)。未対応・未知の slug はエラー */
export function getMunicipality(slug: string): Municipality {
  const cached = municipalityCache.get(slug)
  if (cached) return cached
  const entry = getRegistryEntry(slug)
  if (!entry || entry.status !== "supported" || !entry.official_url) {
    throw new Error(`対応自治体ではありません: ${slug}`)
  }
  const meta = MunicipalityMetaSchema.parse(
    readJson("municipalities", slug, "municipality.json")
  )
  if (meta.slug !== slug)
    throw new Error(`municipality.json の slug 不一致: ${slug}`)
  const { status: _status, ...rest } = entry
  void _status
  const m: Municipality = { ...rest, ...meta, official_url: entry.official_url }
  municipalityCache.set(slug, m)
  return m
}

/**
 * 仕分けの台帳(data/coverage.json。未対応の市区町村ごとの状態・理由)。
 * レジストリと食い違っていたら止める(開発サーバーでも、ビルドでも)
 */
export function getCoverage(): CoverageFile {
  if (!coverageCache) {
    const coverage = CoverageFileSchema.parse(readJson("coverage.json"))
    assertCoverageMatchesRegistry(coverage, getRegistry())
    coverageCache = coverage
  }
  return coverageCache
}

/** 未対応ページに出す項目だけ(根拠・内部のメモはページに入れない) */
export function getPublicCoverage(slug: string): PublicCoverage {
  const entry = getCoverage()[slug]
  if (!entry) throw new Error(`仕分けの台帳にありません: ${slug}`)
  return toPublicCoverage(entry)
}

/** 状態ごとの数(About 用) */
export function getCoverageCounts(): CoverageCounts {
  return countCoverage(getCoverage(), getRegistry())
}

/**
 * 公式への導線の4つのファイル(data-model.md の導線の節)。
 * レジストリと食い違っていたら止める(開発サーバーでも、ビルドでも)
 */
export function getGuideFiles(): GuideFiles {
  if (!guideFilesCache) {
    const files: GuideFiles = {
      guides: OfficialGuidesFileSchema.parse(readJson("official-guides.json")),
      hosts: MunicipalHostsFileSchema.parse(readJson("municipal-hosts.json")),
      services: GuideServicesFileSchema.parse(readJson("official-guide-hosts.json")),
      reviews: GuideReviewsFileSchema.parse(readJson("guide-reviews.json")),
    }
    assertOfficialGuides(files, getRegistry())
    guideFilesCache = files
  }
  return guideFilesCache
}

/** 未対応ページに出す導線と電話(中の資料の URL・紹介元などはページに入れない)。無ければ null */
export function getPublicGuides(slug: string): PublicGuides | null {
  const files = getGuideFiles()
  const entry = files.guides[slug]
  return entry ? toPublicGuides(entry, files.services) : null
}

/**
 * 「公式サイトを見る」の行き先。市のホストの表で確かめた市のトップ(top_url)だけを使う
 * (レジストリの official_url は市のトップでないことがある。堺市は委託先の分別辞典)
 */
export function getTopUrl(slug: string): string | null {
  return getGuideFiles().hosts[slug]?.top_url ?? null
}

/** 自治体の収集区分 */
export function getCategories(slug: string): Category[] {
  const cached = categoriesCache.get(slug)
  if (cached) return cached
  const cats = CategoriesFileSchema.parse(
    readJson("municipalities", slug, "categories.json")
  )
  categoriesCache.set(slug, cats)
  return cats
}

/**
 * その自治体で出してよい手放し導線。
 * municipality_id 付きの選択肢(自治体の公式回収など)は該当自治体でのみ残す。
 * 選択肢が1つも残らないカテゴリは除く。
 */
export function getReuseCategories(slug: string): ReuseCategory[] {
  return filterReuse((o) => !o.municipality_id || o.municipality_id === slug)
}

/** 全国共通の手放し導線だけ(未対応の市のページ用。その市だけの選択肢は出さない) */
export function getNationalReuseCategories(): ReuseCategory[] {
  return filterReuse((o) => !o.municipality_id)
}

function filterReuse(
  keep: (o: ReuseCategory["options"][number]) => boolean
): ReuseCategory[] {
  reuseCache ??= z
    .array(ReuseCategorySchema)
    .parse(readJson("reuse-options.json"))
  return reuseCache
    .map((rc) => ({ ...rc, options: rc.options.filter(keep) }))
    .filter((rc) => rc.options.length > 0)
}

/**
 * ほかの街の事例と、対応自治体の分別の特徴(data-model.md §41)。
 * レジストリ・区分と食い違っていたら止める(開発サーバーでも、ビルドでも)
 */
function getTownData() {
  if (!townCache) {
    const stories = TownStoriesFileSchema.parse(readJson("town-stories.json"))
    const features = TownFeaturesFileSchema.parse(
      readJson("town-features.json")
    )
    assertTownStories(stories, features, getRegistry(), getCategories)
    townCache = {
      features,
      stories: stories.map((s) => {
        const { pref, name_ja, name_en } = getRegistryEntry(s.slug)!
        return { ...s, pref, name_ja, name_en }
      }),
    }
  }
  return townCache
}

/** 事例のページ(/stories)に出す全件 */
export function getTownStories(): PublicTownStory[] {
  return getTownData().stories
}

/** 検索トップの「まちの特徴」のカード */
export function getTownCard(slug: string): TownCardData | null {
  const { stories, features } = getTownData()
  return pickTownCard(slug, stories, features)
}

/** 配信用レジストリのキャッシュバスター(内容のハッシュ。status を変えれば値も変わる) */
export function getRegistryVersion(): string {
  const raw = readFileSync(join(DATA_DIR, "municipalities.json"))
  return createHash("sha1").update(raw).digest("hex").slice(0, 10)
}

/**
 * 市区町村の地図のキャッシュバスター。配信する地図(public/data/map/、prebuild が作る)の内容ハッシュ。
 * 地図は境界データだけでなく、変換の処理・表示範囲・レジストリの slug でも変わるので、
 * 元データではなく、できあがった地図から作る(/data/ は長くキャッシュされる)。
 */
export function getMapVersion(): string {
  const dir = join(process.cwd(), "public/data/map")
  // 本番のビルドは prebuild が必ず先に作る。作られていないのは開発中だけ
  if (!existsSync(dir)) return "dev"
  const hash = createHash("sha1")
  for (const name of readdirSync(dir).sort())
    hash.update(name).update(readFileSync(join(dir, name)))
  return hash.digest("hex").slice(0, 10)
}

/**
 * 郵便番号の配信ファイルのキャッシュバスター。配信ファイルには自治体の名前と対応済みかどうかも入るので、
 * 原本(data/postal-codes.json)ではなく、できあがったファイルから作る(地図と同じ)。
 */
export function getPostalVersion(): string {
  const dir = join(process.cwd(), "public/data/postal")
  if (!existsSync(dir)) return "dev"
  const hash = createHash("sha1")
  for (const name of readdirSync(dir).sort())
    hash.update(name).update(readFileSync(join(dir, name)))
  return hash.digest("hex").slice(0, 10)
}
