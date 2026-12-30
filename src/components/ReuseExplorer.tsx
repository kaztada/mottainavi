"use client"

import { useId, useState } from "react"
import type { ReuseCategory } from "@/lib/schemas"
import { useLang, useT } from "@/lib/i18n"
import { ReuseOptionCard } from "./ReuseOptionCard"

// 種類ごとの控えめな絵文字。並びはボタンを出す順(狭い画面で行数が少なくなる並び)。
// 表に無い種類が増えたら、名前だけで後ろに出す
const CATEGORY_EMOJI: Record<string, string> = {
  clothing: "👕",
  furniture: "🪑",
  instruments: "🎸",
  "books-media": "📚",
  "small-appliance": "🔌",
  "toys-baby": "🧸",
  returnable: "🍾",
}

const ORDER = Object.keys(CATEGORY_EMOJI)
const orderOf = (id: string) =>
  ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length

/**
 * 「種類から見る手放し方」の入口(screens.md §3・§10)。
 * 品目を検索する前でも、手放す選択肢があることに気づけるようにする。
 * 種類を押すとその場で選択肢が開き、もう一度押すと閉じる。
 * 中身は全部 HTML に入れておき、閉じている種類は CSS の hidden クラスで隠す
 * (hidden 属性は Tailwind の !important が勝ち、下の noscript で開けない)。JavaScript が動かないときは、
 * 押せないボタンを隠して全部の種類を出す(読めなくなる選択肢を作らない)。
 */
export function ReuseExplorer({
  categories,
  intro,
  initialOpenId = null,
}: {
  /** その画面で出してよい選択肢だけにしぼった種類(絞り込みは lib/data.ts) */
  categories: ReuseCategory[]
  intro: string
  /** 最初から開いておく種類(無ければ全部閉じておく) */
  initialOpenId?: string | null
}) {
  const { lang } = useLang()
  const t = useT()
  const baseId = useId()
  const [openId, setOpenId] = useState<string | null>(initialOpenId)
  const open = categories.find((c) => c.id === openId)
  const headingId = `${baseId}-heading`

  if (categories.length === 0) return null
  const sorted = [...categories].sort((a, b) => orderOf(a.id) - orderOf(b.id))

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl bg-accent-soft p-4"
    >
      <h2 id={headingId} className="text-base font-bold">
        {t("item.reuseHeading")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-foreground/80">{intro}</p>
      <noscript>
        <style>{`[data-reuse-buttons]{display:none!important}[data-reuse-panel]{display:block!important}`}</style>
      </noscript>
      <div data-reuse-buttons className="mt-3 flex flex-wrap gap-2">
        {sorted.map((c) => {
          const selected = c.id === open?.id
          return (
            <button
              key={c.id}
              type="button"
              aria-expanded={selected}
              aria-controls={`${baseId}-${c.id}`}
              onClick={() => setOpenId(selected ? null : c.id)}
              className={`min-h-11 rounded-full border px-4 text-sm ${
                selected
                  ? "border-accent-strong bg-accent-strong font-medium text-white"
                  : "border-accent/50 bg-card text-accent-strong"
              }`}
            >
              {CATEGORY_EMOJI[c.id] && (
                <span aria-hidden className="mr-1.5">
                  {CATEGORY_EMOJI[c.id]}
                </span>
              )}
              {lang === "en" ? c.label_en : c.label_ja}
            </button>
          )
        })}
      </div>
      {sorted.map((c) => (
        <div
          key={c.id}
          id={`${baseId}-${c.id}`}
          role="group"
          aria-labelledby={`${baseId}-${c.id}-heading`}
          data-reuse-panel
          className={c.id === open?.id ? "mt-4" : "mt-4 hidden"}
        >
          <h3
            id={`${baseId}-${c.id}-heading`}
            className="text-sm font-bold"
          >
            {t("reuse.panelHeading", {
              category: lang === "en" ? c.label_en : c.label_ja,
            })}
          </h3>
          <div className="mt-2 flex flex-col gap-2.5">
            {c.options.map((o) => (
              <ReuseOptionCard key={o.title_ja} option={o} />
            ))}
          </div>
        </div>
      ))}
      <p className="mt-3 text-xs leading-relaxed text-foreground/80">
        {t("reuse.note")}
      </p>
    </section>
  )
}
