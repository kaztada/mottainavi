"use client"

import Link from "next/link"
import { useLang, useT } from "@/lib/i18n"
import type { TownCardData } from "@/lib/town-stories"

const linkClass =
  "inline-block py-2 text-sm text-accent-strong underline underline-offset-2"

/**
 * 検索トップの「まちの分別の特徴」と、つながるほかの街の事例1つ(screens.md §14)。
 * 区分の数は出さない(「収集しません」なども区分に入っていて、市が言う分別の数とずれるため)
 */
export function TownCard({
  card,
  municipalityName,
}: {
  card: TownCardData
  municipalityName: string
}) {
  const { lang } = useLang()
  const t = useT()
  return (
    <section className="mt-8 rounded-2xl border border-border bg-accent-soft p-5 text-sm leading-relaxed">
      {card.feature && (
        <div className="mb-4 border-b border-border pb-4">
          <h2 className="text-base font-bold">
            {t("town.heading", { municipality: municipalityName })}
          </h2>
          <p className="mt-1.5">{card.feature[lang]}</p>
          <p className="mt-1.5 text-xs text-muted">{t("town.featureNote")}</p>
        </div>
      )}
      <h2 className="text-base font-bold">{t("town.otherHeading")}</h2>
      <p className="mt-1.5">{card.story[lang]}</p>
      <Link
        href={`/stories#${card.story.id}`}
        className={`mt-1 ${linkClass}`}
      >
        {t("town.readMore")}
      </Link>
    </section>
  )
}

/** 未対応の自治体のページに置く、事例のページへのリンクだけ */
export function StoriesLink() {
  const t = useT()
  return (
    <p>
      <Link href="/stories" className={linkClass}>
        {t("town.readMore")}
      </Link>
    </p>
  )
}
