"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { formatCheckedAt } from "@/lib/coverage-display"
import { useLang, useT } from "@/lib/i18n"
import { prefNameEn } from "@/lib/japan-tiles"
import { readMunicipality } from "@/lib/municipality-storage"
import type { PublicTownStory } from "@/lib/town-stories"
import { LangToggle } from "./LangToggle"

/** ほかの街の事例(screens.md §14)。取り組みの紹介で、分別の答えではないことを最初に伝える */
export function StoriesShell({
  stories,
  supportedSlugs,
}: {
  stories: PublicTownStory[]
  /** 検索のある(対応済みの)自治体。戻り先の言葉を選ぶのに使う */
  supportedSlugs: string[]
}) {
  const { lang } = useLang()
  const t = useT()
  // 選んだ自治体があれば、そのページへ戻る(無ければ自治体の選択へ)。保存値は端末にしか無いので表示後に読む
  const [slug, setSlug] = useState<string | null>(null)
  useEffect(() => setSlug(readMunicipality()), [])
  const backKey = !slug
    ? "stories.backSelect"
    : supportedSlugs.includes(slug)
      ? "stories.back"
      : "stories.backTown"
  return (
    <div className="mx-auto flex min-h-screen max-w-[640px] flex-col px-5 py-6">
      <nav className="mb-4 flex items-center justify-between">
        <Link
          href={slug ? `/${slug}` : "/"}
          className="inline-flex items-center gap-0.5 py-2 pr-3 text-sm text-accent-strong"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {t(backKey)}
        </Link>
        <LangToggle />
      </nav>

      <main className="flex-1">
        <h1 className="text-xl font-bold">{t("stories.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed">{t("stories.intro")}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {t("stories.note")}
        </p>
        <div className="mt-5 flex flex-col gap-4">
          {stories.map((s) => (
            <article
              key={s.id}
              id={s.id}
              className="scroll-mt-4 rounded-2xl border border-border bg-card p-5 text-sm leading-relaxed"
            >
              <p className="text-muted">
                {lang === "en"
                  ? `${s.name_en}, ${prefNameEn(s.pref)}`
                  : `${s.pref} ${s.name_ja}`}
              </p>
              <h2 className="mt-0.5 text-base font-bold">{s[lang].title}</h2>
              {s[lang].body.map((p) => (
                <p key={p} className="mt-2">
                  {p}
                </p>
              ))}
              <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2">
                {s[lang].figure}
              </p>
              <h3 className="mt-3 text-xs text-muted">
                {t("stories.sources")}
              </h3>
              <ul>
                {s.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block py-1.5 text-accent-strong underline underline-offset-2"
                    >
                      {lang === "en" ? src.label_en : src.label_ja} ↗
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-muted">
                {t("stories.checked", {
                  date: formatCheckedAt(s.checked_at, lang),
                })}{" "}
                {t("stories.itemNote")}
              </p>
            </article>
          ))}
        </div>
      </main>

      <footer className="mt-10 border-t border-border pt-4 text-xs leading-relaxed text-muted">
        <p>{t("footer.unofficial")}</p>
      </footer>
    </div>
  )
}
