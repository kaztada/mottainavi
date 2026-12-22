"use client"

import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import type { Municipality } from "@/lib/schemas"
import {
  COVERAGE_DISPLAY_ORDER,
  type CoverageStatus,
} from "@/lib/coverage-display"
import { useLang, useT } from "@/lib/i18n"
import { LangToggle } from "./LangToggle"
import { MapCredit } from "./MapCredit"
import { PostalCredit } from "./PostalCredit"
import { MunicipalitySwitch } from "./MunicipalitySwitch"
import { SourceNote } from "./SourceNote"

const GITHUB_ISSUES_URL = "https://github.com/kaztada/mottainavi/issues"
const AUTHOR_URL = "https://kaztada.eco"

function Section({
  heading,
  children,
}: {
  heading: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-bold">{heading}</h2>
      <div className="mt-2 text-sm leading-relaxed text-foreground/85">
        {children}
      </div>
    </section>
  )
}

/** S4: このサイトについて */
export function AboutShell({
  municipality,
  supported,
  coverageCounts,
}: {
  municipality: Municipality
  /** 対応済み自治体の名前(ja/en) */
  supported: { name_ja: string; name_en: string }[]
  /** 全国の市区町村の状態ごとの数(仕分けの台帳とレジストリから。ページを作るときに数える) */
  coverageCounts: { supported: number; total: number } & Record<
    CoverageStatus,
    number
  >
}) {
  const { lang } = useLang()
  const t = useT()
  const name = lang === "en" ? municipality.name_en : municipality.name_ja
  const attribution =
    lang === "en"
      ? municipality.source_attribution_en
      : municipality.source_attribution
  const list = supported
    .map((m) => (lang === "en" ? m.name_en : m.name_ja))
    .join(lang === "en" ? ", " : "・")
  return (
    <div className="mx-auto flex min-h-screen max-w-[640px] flex-col px-5 py-6">
      <nav className="mb-4 flex flex-wrap items-center justify-between gap-y-2">
        <Link
          href={`/${municipality.slug}`}
          className="inline-flex items-center gap-0.5 py-2 pr-3 text-sm text-accent-strong"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {t("item.back")}
        </Link>
        <div className="ml-auto flex max-w-full min-w-0 gap-2">
          <MunicipalitySwitch
            nameJa={municipality.name_ja}
            nameEn={municipality.name_en}
          />
          <LangToggle />
        </div>
      </nav>

      <main className="flex-1">
        <h1 className="mb-5 text-xl font-bold">{t("about.title")}</h1>
        <div className="flex flex-col gap-4">
          <Section heading={t("about.purposeHeading")}>
            <p>{t("about.purposeBody", { municipality: name })}</p>
          </Section>

          <Section heading={t("about.unofficialHeading")}>
            <p>{t("about.unofficialBody", { municipality: name })}</p>
            <a
              href={municipality.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-accent-strong underline underline-offset-2"
            >
              {t("footer.officialPage")}
            </a>
          </Section>

          <Section heading={t("about.sourceHeading")}>
            <p>{t("about.sourceBody")}</p>
            {/* 出典表記は書式が自治体ごとに決まっているので、文中に埋め込まずそのまま出す */}
            <p className="mt-2 rounded-xl bg-accent-soft px-3 py-2 wrap-anywhere">
              {attribution}
            </p>
            <p className="mt-2 text-muted">
              {t("about.sourceFetched", {
                date: municipality.data_fetched_at,
              })}
            </p>
            <a
              href={municipality.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-accent-strong underline underline-offset-2"
            >
              {t("about.sourceLink")}
            </a>
            <MapCredit className="mt-3 text-muted" />
            <PostalCredit className="mt-2 text-muted" />
          </Section>

          <Section heading={t("about.coverageHeading")}>
            <p>{t("about.coverageBody", { list })}</p>
            <p className="mt-3 text-muted">
              {t("about.coverageCountsLead", {
                total: coverageCounts.total.toLocaleString("en-US"),
              })}
            </p>
            <ul className="mt-1 text-muted">
              <li>
                {t("about.coverageStatus.supported")}:{" "}
                {coverageCounts.supported.toLocaleString("en-US")}
              </li>
              {COVERAGE_DISPLAY_ORDER.map((s) => (
                <li key={s}>
                  {t(`about.coverageStatus.${s}`)}:{" "}
                  {coverageCounts[s].toLocaleString("en-US")}
                </li>
              ))}
            </ul>
          </Section>

          <Section heading={t("about.authorHeading")}>
            <p>{t("about.authorBody")}</p>
            <a
              href={AUTHOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-accent-strong underline underline-offset-2"
            >
              {t("about.authorLink")}
            </a>
          </Section>

          <Section heading={t("about.contactHeading")}>
            <p>{t("about.contactBody")}</p>
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-accent-strong underline underline-offset-2"
            >
              {t("about.contactLink")}
            </a>
            <p className="mt-3">{t("about.contactMunicipality")}</p>
          </Section>
        </div>
      </main>

      <footer className="mt-10 border-t border-border pt-4">
        <SourceNote municipality={municipality} />
      </footer>
    </div>
  )
}
