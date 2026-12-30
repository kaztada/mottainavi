// まちの分別の特徴と、ほかの街の事例(data-model.md §42、screens.md §14)。
// 特徴は対応自治体ごとに手で書いた短い文。事例は一次資料で確かめた取り組みの紹介で、分別の答えではない。
import { z } from "zod"
import { todayJst } from "./coverage"
import { CategoryIdSchema, HttpUrlSchema, SlugSchema } from "./schemas"
import type { Category, RegistryEntry } from "./schemas"

export const TownStoryIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

/** 英語の文。日本語のままの入れ忘れを止める */
const EnglishSchema = z
  .string()
  .min(1)
  .refine((s) => !/[\u3040-\u30ff\u3400-\u9fff]/.test(s), {
    message: "英語の欄に日本語が入っています",
  })

const storyText = (text: z.ZodType<string>) => z.strictObject({
  /** 検索トップのカードに出す短い紹介 */
  teaser: text,
  title: text,
  body: z.array(text).min(1),
  /** 数字のひとこと。年度と、だれの調査かを文に入れる */
  figure: text,
})

export const TownStorySchema = z.strictObject({
  id: TownStoryIdSchema,
  /** 全国レジストリの slug(街の名前と、その街のページへのリンクに使う) */
  slug: SlugSchema,
  ja: storyText(z.string().min(1)),
  en: storyText(EnglishSchema),
  sources: z
    .array(
      z.strictObject({
        label_ja: z.string().min(1),
        label_en: EnglishSchema,
        url: HttpUrlSchema,
      })
    )
    .min(1),
  /** 出典を開いて確かめた日。年に1回見直す */
  checked_at: z.iso
    .date()
    .refine((d) => d <= todayJst(), { message: "確かめた日が未来です" }),
})
export type TownStory = z.infer<typeof TownStorySchema>

export const TownStoriesFileSchema = z.array(TownStorySchema).min(1)

export const TownFeatureSchema = z.strictObject({
  /** 文の根拠にした区分(id → 確かめたときの名前)。無くなる・名前が変わると検査で止まり、文の見直しに気づける */
  categories: z
    .record(CategoryIdSchema, z.string().min(1))
    .refine((c) => Object.keys(c).length > 0, { message: "根拠の区分がありません" }),
  /** つなげる事例の id */
  story: TownStoryIdSchema,
  ja: z.string().min(1),
  en: EnglishSchema,
})
export type TownFeature = z.infer<typeof TownFeatureSchema>

/** 対応自治体の slug → 特徴。書いていない自治体は、事例だけを出す */
export const TownFeaturesFileSchema = z.record(SlugSchema, TownFeatureSchema)

/** 検索トップのカードに渡す分だけ */
export type TownCardData = {
  feature: { ja: string; en: string } | null
  story: {
    id: string
    name_ja: string
    name_en: string
    ja: string
    en: string
  }
}

/** 事例のページに渡す形(街の名前つき) */
export type PublicTownStory = TownStory & {
  pref: string
  name_ja: string
  name_en: string
}

/** 事例と特徴が、レジストリ・区分と食い違っていないこと */
export function assertTownStories(
  stories: TownStory[],
  features: Record<string, TownFeature>,
  registry: RegistryEntry[],
  categoriesOf: (slug: string) => Category[]
): void {
  const entries = new Map(registry.map((e) => [e.slug, e]))
  const ids = new Set<string>()
  for (const s of stories) {
    if (ids.has(s.id)) throw new Error(`事例の id が重複: ${s.id}`)
    ids.add(s.id)
    if (!entries.has(s.slug))
      throw new Error(`事例の街がレジストリにありません: ${s.slug}`)
  }
  for (const [slug, f] of Object.entries(features)) {
    if (entries.get(slug)?.status !== "supported")
      throw new Error(`特徴を書いた自治体が対応済みではありません: ${slug}`)
    if (!ids.has(f.story))
      throw new Error(`${slug}: つなげる事例がありません: ${f.story}`)
    const known = new Map(categoriesOf(slug).map((c) => [c.id, c.name_ja]))
    for (const [id, name] of Object.entries(f.categories)) {
      if (known.get(id) !== name)
        throw new Error(
          `${slug}: 特徴の根拠の区分がなくなったか、名前が変わりました: ${id}「${name}」(data/town-features.json の文を見直してください)`
        )
    }
  }
}

/** その自治体のカード。自分の街の事例は「ほかの街」として出さない */
export function pickTownCard(
  slug: string,
  stories: PublicTownStory[],
  features: Record<string, TownFeature>
): TownCardData | null {
  const feature = features[slug]
  const others = stories.filter((s) => s.slug !== slug)
  const story = others.find((s) => s.id === feature?.story) ?? others[0]
  if (!story) return null
  return {
    feature: feature ? { ja: feature.ja, en: feature.en } : null,
    story: {
      id: story.id,
      name_ja: story.name_ja,
      name_en: story.name_en,
      ja: story.ja.teaser,
      en: story.en.teaser,
    },
  }
}
