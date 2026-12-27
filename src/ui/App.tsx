import { useDeferredValue, useEffect, useMemo } from 'react'
import { loadGameData, type GameData } from '../data'
import { createEngine, type Request } from '../engine/recommend'
import { LangProvider, useLang } from '../i18n/lang'
import type { Lang } from '../i18n/messages'
import { MODES, type Mode } from '../shared/schema'
import { Book } from './book/Book'
import { useNavigation, type Tab } from './book/useNavigation'
import { Footer } from './Footer'
import { localToday } from './labels'
import { useAccountPages } from './pages/AccountPages'
import { useGachaPages } from './pages/GachaPages'
import { useRosterPages } from './pages/RosterPages'
import { useTeamListPages } from './pages/TeamListPages'
import { useTeamPages } from './pages/TeamPages'
import { findTeam, labelOf } from './pages/teams'
import { countPeople } from './people'
import { useAccounts } from './useAccounts'
import { useResults } from './useResults'

const gameData = loadGameData()
const isMode = (tab: Tab): tab is Mode => (MODES as readonly Tab[]).includes(tab)

function Pages({ data, today }: { data: GameData; today: string }) {
  const { t } = useLang()
  const accounts = useAccounts(t.accounts.fallback)
  // Roster yang baru berisi Traveler berarti belum pernah diisi.
  const nav = useNavigation(countPeople(accounts.current.owned, data) <= 1 ? 'roster' : accounts.mode)
  const { current, setMode } = accounts
  // Tab mode yang dibuka menjadi mode terakhir; Gacha memakai mode itu juga.
  const mode = isMode(nav.tab) ? nav.tab : accounts.mode
  useEffect(() => {
    if (mode !== accounts.mode) setMode(mode)
  }, [mode, accounts.mode, setMode])
  // Centang langsung terlihat; hasil menyusul supaya klik beruntun tetap ringan di HP.
  const { owned, starred } = useDeferredValue(current)
  const req = useMemo((): Request => ({ owned, starred, mode, today }), [owned, starred, mode, today])
  const engine = useMemo(() => createEngine(data), [data])
  const { result, advice } = useResults(engine, req, nav.accounts || nav.tab === 'roster' ? null : nav.tab === 'gacha' ? 'gacha' : 'teams')
  const stars = useMemo(() => new Set(starred), [starred])

  const accountPages = useAccountPages({ data, accounts, nav })
  const rosterPages = useRosterPages({ data, accounts, nav })
  const listPages = useTeamListPages({ engine, req, result, accounts, nav })
  const found = nav.team === null || !result ? null : findTeam(result, nav.team)
  const teamPages = useTeamPages({
    team: found?.team ?? null, label: found ? labelOf(found, mode, data, t) : '', showFit: !result?.seasonStale,
    data, today, starred: stars, nav,
  })
  const usable = engine.usable(req)
  const gachaPages = useGachaPages({
    advice, stars: starred.length === 0 ? 'none' : starred.some(id => usable.has(id)) ? 'usable' : 'ineligible',
    mode, onMode: setMode, data, starred: stars, accounts, nav,
  })
  const pages = nav.accounts ? accountPages : nav.tab === 'roster' ? rosterPages : found ? teamPages : isMode(nav.tab) ? listPages : gachaPages
  return <Book nav={nav} pages={pages} footer={<Footer data={data} />} />
}

type Props = { data?: GameData; today?: string; lang?: Lang }
export function App({ data = gameData, today = localToday(), lang }: Props) {
  return <LangProvider initial={lang}><Pages data={data} today={today} /></LangProvider>
}
