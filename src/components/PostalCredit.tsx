"use client"

import { useT } from "@/lib/i18n"

/** 郵便番号データの案内のページ(日本郵便。著作権を主張しない旨は utf-readme.html) */
const POSTAL_SOURCE_URL =
  "https://www.post.japanpost.jp/service/search/zipcode/download/utf-zip.html"

/**
 * 郵便番号で選ぶ機能の出典表記(About)。日本郵便は郵便番号データの著作権を主張しないが、
 * 地図と同じく、どこから来たデータかを示す。
 */
export function PostalCredit({ className }: { className?: string }) {
  const t = useT()
  return (
    <p className={className}>
      {t("postal.credit")}{" "}
      <a
        href={POSTAL_SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-strong underline underline-offset-2"
      >
        {t("postal.creditSource")}
      </a>
    </p>
  )
}
