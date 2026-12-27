import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { browserStorage } from '../ui/rosterStore'
import { messages, type Lang, type Messages } from './messages'

export const LANG_KEY = 'party-builder:lang'

/** Hanya bahasa utama browser yang dilihat; selain Indonesia memakai Inggris. */
export function pickLang(saved: string | null, browser: readonly string[]): Lang {
  if (saved === 'id' || saved === 'en') return saved
  return browser[0]?.toLowerCase().split('-')[0] === 'id' ? 'id' : 'en'
}

function initialLang(): Lang {
  let saved: string | null = null
  try {
    saved = browserStorage()?.getItem(LANG_KEY) ?? null
  } catch { /* penyimpanan diblokir */ }
  return pickLang(saved, navigator.languages ?? [])
}

// en-GB supaya urutannya sama: hari, bulan, tahun.
const formatter = (lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

type LangValue = { lang: Lang; setLang(lang: Lang): void; t: Messages; formatDate(iso: string): string }
const LangContext = createContext<LangValue | null>(null)

export function LangProvider({ initial, children }: { initial?: Lang; children: ReactNode }) {
  const [lang, choose] = useState(() => initial ?? initialLang())
  const setLang = useCallback((next: Lang) => {
    choose(next)
    try {
      browserStorage()?.setItem(LANG_KEY, next)
    } catch { /* tetap berlaku sampai web ditutup */ }
  }, [])
  useEffect(() => {
    const { pageTitle, description } = messages[lang].common
    document.documentElement.lang = lang
    document.title = pageTitle
    document.querySelector('meta[name=description]')?.setAttribute('content', description)
  }, [lang])
  const value = useMemo((): LangValue => {
    const format = formatter(lang)
    return { lang, setLang, t: messages[lang], formatDate: iso => format.format(new Date(iso)) }
  }, [lang, setLang])
  return <LangContext value={value}>{children}</LangContext>
}

export function useLang(): LangValue {
  const value = useContext(LangContext)
  if (!value) throw new Error('useLang dipakai di luar LangProvider')
  return value
}
