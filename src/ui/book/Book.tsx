import { useEffect, useRef, type KeyboardEvent, type ReactNode, type TouchEvent } from 'react'
import bookArt from '../../assets/book.svg'
import { useLang } from '../../i18n/lang'
import { MODES } from '../../shared/schema'
import { LandscapeHint } from './LandscapeHint'
import { useOnePage, useOpenOnPhone } from './layout'
import { Check, Compass, Cross, Diamond } from './ornaments'
import { Panel } from './Panel'
import type { Nav, Tab } from './useNavigation'

export type Page = { key: string; title: string; left: ReactNode; right: ReactNode }

const TABS: readonly Tab[] = [...MODES, 'roster', 'gacha']
const PAGE_ID = 'halaman'
const tabId = (tab: Tab) => `tab-${tab}`
/** Lebih dari ini, rantai diganti angka supaya tidak menabrak judul. */
const MAX_LINKS = 14
const ROOMY_LINKS = 7
const MAX_DOTS = 8
/** Geseran jari yang lebih pendek dari ini dianggap ketukan. */
const SWIPE = 48

/** Selalu menghasilkan minimal satu halaman. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < items.length || i === 0; i += size) pages.push(items.slice(i, i + size))
  return pages
}

function Tabs({ nav }: { nav: Nav }) {
  const { t } = useLang()
  const onePage = useOnePage()
  const onKeyDown = (event: KeyboardEvent) => {
    const at = TABS.indexOf(nav.tab)
    const next = (at + 1) % TABS.length
    const previous = (at + TABS.length - 1) % TABS.length
    const target = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: TABS.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    nav.goTab(TABS[target]!)
    document.getElementById(tabId(TABS[target]!))?.focus()
  }
  return (
    <div className="tabs" role="tablist" aria-label={t.common.sections} onKeyDown={onKeyDown}>
      {TABS.map(tab => (
        <button
          key={tab} type="button" role="tab" id={tabId(tab)} data-tab={tab} aria-selected={tab === nav.tab}
          aria-label={t.tabs[tab]}
          aria-controls={PAGE_ID} tabIndex={tab === nav.tab ? 0 : -1} onClick={() => nav.goTab(tab)}
        >
          {tab === nav.tab ? <Compass /> : <Diamond />}
          {/* Penanda di satu halaman sempit, jadi hanya kata terakhirnya: "Onslaught", "Theater". */}
          <span>{onePage ? t.tabs[tab].split(' ').at(-1) : t.tabs[tab]}</span>
        </button>
      ))}
    </div>
  )
}

function Languages() {
  const { lang, setLang, t } = useLang()
  return (
    <div className="lang" role="group" aria-label={t.common.language}>
      <button type="button" aria-pressed={lang === 'id'} aria-label="Indonesia" lang="id" onClick={() => setLang('id')}>ID</button>
      <button type="button" aria-pressed={lang === 'en'} aria-label="English" lang="en" onClick={() => setLang('en')}>EN</button>
    </div>
  )
}

function Chain({ at, total }: { at: number; total: number }) {
  if (total < 2) return null
  return (
    <div className="chain" aria-hidden="true" data-tight={total > ROOMY_LINKS || undefined}>
      {total > MAX_LINKS ? <b>{at + 1} / {total}</b> : Array.from({ length: total }, (_, i) => (
        <i key={i} data-now={i === at || undefined}>{i < at && <Check />}</i>
      ))}
    </div>
  )
}

export function Book({ nav, pages, footer }: { nav: Nav; pages: Page[]; footer: ReactNode }) {
  const { t } = useLang()
  const at = Math.min(nav.page, pages.length - 1)
  const page = pages[at]!
  const heading = useRef<HTMLHeadingElement>(null)
  const detail = nav.accounts ? 'accounts' : nav.team
  const shown = useRef({ detail, tab: nav.tab })

  useEffect(() => {
    const before = shown.current
    shown.current = { detail, tab: nav.tab }
    // Tombol yang tadi ditekan sudah hilang, jadi fokus dipindahkan ke judul. Tab mengurus fokusnya sendiri.
    if (before.detail !== detail && before.tab === nav.tab) heading.current?.focus({ preventScroll: true })
    if (window.scrollY > 0 && (before.detail !== detail || before.tab !== nav.tab)) window.scrollTo(0, 0)
  }, [detail, nav.tab])

  const onePage = useOnePage()
  const openOnPhone = useOpenOnPhone()
  const exists = (to: number) => to >= 0 && to < pages.length
  const turn = (label: string, to: number, sign: string) => (
    // aria-disabled, bukan disabled, supaya fokus tidak hilang di halaman terakhir.
    <button type="button" aria-label={label} aria-disabled={!exists(to)} onClick={() => exists(to) && nav.goPage(to)}>{sign}</button>
  )
  const previous = turn(t.common.previous, at - 1, '‹')
  const next = turn(t.common.next, at + 1, '›')

  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = ({ touches, target }: TouchEvent) => {
    const own = (target as Element).closest('input, select, .er-scroll')
    const zoomed = (globalThis.visualViewport?.scale ?? 1) > 1.05
    touch.current = touches.length === 1 && !own && !zoomed ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : null
  }
  const onTouchEnd = ({ changedTouches }: TouchEvent) => {
    const end = changedTouches[0]
    const start = touch.current
    touch.current = null
    if (!start || !end) return
    const [dx, dy] = [end.clientX - start.x, end.clientY - start.y]
    const to = at - Math.sign(dx)
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(dy) && exists(to)) nav.goPage(to)
  }

  return (
    <>
      <div className="sky" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <main className="book">
        <h1 className="sr">Genshin Party Builder</h1>
        <img className="back" src={bookArt} alt="" aria-hidden="true" />
        <Tabs nav={nav} />
        <Languages />
        <LandscapeHint />
        <button
          type="button" className="ribbon" aria-label={t.common.back} title={detail === null ? undefined : t.common.back}
          aria-disabled={detail === null} onClick={() => detail !== null && nav.back()}
        >
          <Cross />
        </button>
        <div className="paper" role="tabpanel" id={PAGE_ID} aria-labelledby={tabId(nav.tab)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <Chain at={at} total={pages.length} />
          <div className="turn">
            {!onePage && previous}
            <h2 ref={heading} tabIndex={-1}>{page.title}</h2>
            {!onePage && next}
            <p className="sr" role="status">{t.common.pageOf(at + 1, pages.length)}</p>
          </div>
          <Panel side="left" pageKey={page.key} label={t.common.leftPanel}>{page.left}</Panel>
          <Panel side="right" pageKey={page.key} label={page.title}>{page.right}</Panel>
          {onePage && pages.length > 1 && (
            <div className="turn" data-end>
              {previous}
              <span className="dots" aria-hidden="true">
                {pages.length > MAX_DOTS ? `${at + 1} / ${pages.length}` : pages.map((p, i) => <i key={p.key} data-now={i === at || undefined} />)}
              </span>
              {next}
            </div>
          )}
        </div>
      </main>
      {onePage || openOnPhone
        ? <footer><details className="credits"><summary>{t.footer.short}</summary><div>{footer}</div></details></footer>
        : <footer className="footer">{footer}</footer>}
    </>
  )
}
