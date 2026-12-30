"use client"

import { useId, useRef, useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"
import { useLang, useT } from "@/lib/i18n"
import { prefNameEn } from "@/lib/japan-tiles"
import {
  isPostalShard,
  lookupPostal,
  normalizePostalCode,
  postalShardUrl,
  type PostalMatch,
  type PostalShard,
} from "@/lib/postal"

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "error" }
  | { kind: "found"; code: string; matches: PostalMatch[] }

/**
 * S0: 郵便番号で選ぶ(screens.md §9)。7桁を入れると自治体の名前を出し、ボタンで進む。
 * 入れただけでは進まない(打ち間違いで別の市の分別を見せないため)。
 * 上3桁のファイル(gzip で数KB)だけを、番号が7桁そろったときに読む。
 */
export function PostalLookup({ version }: { version: string }) {
  const { lang } = useLang()
  const t = useT()
  const inputId = useId()
  const resultId = useId()
  const [value, setValue] = useState("")
  const [state, setState] = useState<State>({ kind: "idle" })
  const cacheRef = useRef(new Map<string, PostalShard>())
  const lastCodeRef = useRef("")
  // 何回目の検索か。最後の検索だけが結果を出す(同じ番号を引き直したときに、前の失敗で上書きしないため)
  const requestRef = useRef(0)
  // 日本語入力の変換中か。変換中は、入力しても検索ボタンの送信が起きても検索しない
  const composingRef = useRef(false)

  async function lookup(code: string) {
    lastCodeRef.current = code
    const request = ++requestRef.current
    // 上3桁の URL(版つき)ごとに覚える
    const url = postalShardUrl(code.slice(0, 3), version)
    let matches: PostalMatch[]
    try {
      let shard = cacheRef.current.get(url)
      if (!shard) {
        setState({ kind: "loading" })
        // 自治体の無い上3桁にも空のファイルがあるので、404 も配信の失敗
        const res = await fetch(url)
        if (!res.ok)
          throw new Error(`郵便番号のデータの取得に失敗: ${res.status}`)
        const data: unknown = await res.json()
        // 形の壊れた応答は覚えない(覚えると、やり直しても直らないため)
        if (!isPostalShard(data))
          throw new Error("郵便番号のデータの形が想定と違います")
        shard = data
        cacheRef.current.set(url, shard)
      }
      matches = lookupPostal(shard, code)
    } catch (err) {
      console.error(err)
      if (requestRef.current === request) setState({ kind: "error" })
      return
    }
    // 読み込みのあいだに打ち直し・引き直しがあれば、古い結果は出さない
    if (requestRef.current !== request) return
    setState({ kind: "found", code, matches })
  }

  function onChange(next: string) {
    setValue(next)
    const code = composingRef.current ? null : normalizePostalCode(next)
    if (code) {
      if (code !== lastCodeRef.current || state.kind === "error")
        void lookup(code)
    } else {
      lastCodeRef.current = ""
      requestRef.current++
      setState({ kind: "idle" })
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (composingRef.current) return
    const code = normalizePostalCode(value)
    if (code) void lookup(code)
    else {
      requestRef.current++
      setState({ kind: "invalid" })
    }
  }

  const name = (m: PostalMatch) => {
    const pref = lang === "en" ? prefNameEn(m.pref) : m.pref
    const muni = lang === "en" ? m.name_en : m.name_ja
    return lang === "en" ? `${muni}, ${pref}` : `${pref} ${muni}`
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-1.5" noValidate>
      <label htmlFor={inputId} className="text-sm text-muted">
        {t("postal.label")}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          enterKeyHint="search"
          placeholder={t("postal.placeholder")}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onCompositionStart={() => {
            composingRef.current = true
          }}
          onCompositionEnd={(e) => {
            composingRef.current = false
            onChange(e.currentTarget.value)
          }}
          aria-describedby={resultId}
          className="min-h-12 w-full min-w-0 flex-1 rounded-2xl border border-border bg-card px-4 text-base text-foreground placeholder:text-muted"
        />
        <button
          type="submit"
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl border border-border bg-card px-4 text-sm font-bold active:bg-accent-soft"
        >
          <Search aria-hidden className="size-4" />
          {t("postal.submit")}
        </button>
      </div>
      <div id={resultId} aria-live="polite" className="text-sm">
        {state.kind === "loading" && (
          <p className="text-muted">{t("select.loading")}</p>
        )}
        {state.kind === "invalid" && (
          <p className="text-muted">{t("postal.invalid")}</p>
        )}
        {state.kind === "error" && (
          <p className="text-muted">{t("postal.error")}</p>
        )}
        {state.kind === "found" && state.matches.length === 0 && (
          <p className="text-muted">{t("postal.notFound")}</p>
        )}
        {state.kind === "found" && state.matches.length > 0 && (
          <div className="mt-1 flex flex-col gap-2">
            {state.matches.length > 1 && (
              <p className="text-muted">{t("postal.multiple")}</p>
            )}
            <ul role="list" className="flex flex-col gap-2">
              {state.matches.map((m) => (
                <li key={m.slug}>
                  <Link
                    href={`/${m.slug}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-accent bg-accent-soft px-4 py-2.5 font-bold active:opacity-80"
                  >
                    <span>
                      {t("select.muniMapOpen", {
                        name: `${name(m)}${m.supported ? "" : t("select.unsupportedMark")}`,
                      })}
                    </span>
                    <span aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </form>
  )
}
