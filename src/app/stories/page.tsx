import type { Metadata } from "next"
import { StoriesShell } from "@/components/StoriesShell"
import { getSupportedEntries, getTownStories } from "@/lib/data"

export const metadata: Metadata = {
  title: "ほかの街の、分け方・減らし方 | もったいナビ",
  description:
    "ごみの収集車が走っていない町、レジ袋を渡さない街。ごみとの付き合い方を、ほかの街の話から知る読みものです。",
  alternates: { canonical: "/stories" },
}

/** ほかの街の事例(screens.md §14) */
export default function StoriesPage() {
  return (
    <StoriesShell
      stories={getTownStories()}
      supportedSlugs={getSupportedEntries().map((e) => e.slug)}
    />
  )
}
