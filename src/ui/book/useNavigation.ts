import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Mode } from '../../shared/schema'

export type Tab = Mode | 'roster' | 'gacha'
type Detail = { team: string | null; accounts: boolean }
type View = Detail & {
  tab: Tab
  page: number
  /** Halaman daftar yang dibuka lagi setelah kembali dari detail. */
  listPage: number
  /** Bertambah setiap kali isi halaman perlu digulir ke layar. */
  shown: number
}
const CLOSED: Detail = { team: null, accounts: false }

export type Nav = {
  tab: Tab
  /** Kunci tim yang sedang dibuka. */
  team: string | null
  accounts: boolean
  page: number
  shown: number
  goTab(tab: Tab): void
  openTeam(key: string): void
  openAccounts(): void
  goPage(page: number): void
  /** Seperti goPage, untuk tombol yang letaknya jauh dari isi halaman di susunan satu kolom. */
  showPage(page: number): void
  back(): void
}

/** Detail punya entri riwayat sendiri, supaya tombol Back menutup detail, bukan meninggalkan web. */
export function useNavigation(initial: Tab): Nav {
  const [view, setView] = useState<View>({ ...CLOSED, tab: initial, page: 0, listPage: 0, shown: 0 })

  useEffect(() => {
    history.replaceState(null, '')
    const onPop = (event: PopStateEvent) => {
      const detail = event.state as Detail | null
      setView(v => ({ ...v, ...(detail ?? CLOSED), page: detail ? 0 : v.listPage }))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const open = useCallback((detail: Detail) => {
    history.pushState(detail, '')
    setView(v => ({ ...v, ...detail, page: 0 }))
  }, [])
  const goTab = useCallback((tab: Tab) => {
    history.replaceState(null, '')
    setView(v => ({ ...v, ...CLOSED, tab, page: 0, listPage: 0 }))
  }, [])
  const goPage = useCallback((page: number) =>
    setView(v => ({ ...v, page, listPage: v.team === null && !v.accounts ? page : v.listPage })), [])

  const showPage = useCallback((page: number) => {
    goPage(page)
    setView(v => ({ ...v, shown: v.shown + 1 }))
  }, [goPage])

  return useMemo(() => ({
    tab: view.tab, team: view.team, accounts: view.accounts, page: view.page, shown: view.shown,
    goTab, goPage, showPage,
    openTeam: key => open({ team: key, accounts: false }),
    openAccounts: () => open({ team: null, accounts: true }),
    back: () => history.back(),
  }), [view, goTab, goPage, showPage, open])
}
