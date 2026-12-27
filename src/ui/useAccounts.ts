import { useCallback, useEffect, useRef, useState } from 'react'
import type { Pin } from '../engine/recommend'
import type { Mode } from '../shared/schema'
import { ACCOUNT_PREFIX, loadAccounts, MAX_STARS, newAccount, openAccounts, saveAccount, saveLast, type Account, type Opened } from './accountStore'
import { browserStorage, defaultRoster } from './rosterStore'

const without = (ids: string[], id: string) => ids.filter(x => x !== id)
const withId = (ids: string[], id: string) => (ids.includes(id) ? ids : [...ids, id])

export function useAccounts(defaultName: string) {
  const [state, setState] = useState(() => openAccounts(browserStorage(), defaultName))
  const memory = useRef(state)
  const name = useRef(defaultName)
  name.current = defaultName

  const show = useCallback((next: Opened) => {
    memory.current = next
    setState(next)
  }, [])

  /** Isi simpanan terbaru. Akun yang dipakai tab ini dipertahankan selama masih ada. */
  const refresh = useCallback((): Opened => {
    const now = memory.current
    if (!now.canSave) return now
    const storage = browserStorage()
    let accounts = storage ? loadAccounts(storage) : []
    if (accounts.length === 0) accounts = openAccounts(storage, name.current).accounts
    return { ...now, accounts, currentId: accounts.some(a => a.id === now.currentId) ? now.currentId : accounts[0]!.id }
  }, [])

  const change = useCallback((update: (current: Account) => Account) => {
    const fresh = refresh()
    // Akunnya sudah dihapus di tab lain, jadi perubahan ini tidak punya tempat.
    if (fresh.currentId !== memory.current.currentId) return show(fresh)
    const next = update(fresh.accounts.find(a => a.id === fresh.currentId)!)
    show({
      ...fresh, accounts: fresh.accounts.map(a => (a.id === next.id ? next : a)),
      canSave: fresh.canSave && saveAccount(browserStorage(), next),
    })
  }, [refresh, show])

  useEffect(() => {
    // `key` bernilai null jika tab lain menghapus seluruh simpanan.
    const onStorage = ({ key }: StorageEvent) => {
      if (key === null || key.startsWith(ACCOUNT_PREFIX)) show(refresh())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refresh, show])

  const go = useCallback((next: Opened) => {
    if (next.canSave) saveLast(browserStorage(), next.currentId, next.mode)
    show(next)
  }, [show])

  const toggleOwned = useCallback((id: string) => change(a => (a.owned.includes(id)
    ? { ...a, owned: without(a.owned, id), starred: without(a.starred, id) }
    : { ...a, owned: withId(a.owned, id) })), [change])
  const toggleStar = useCallback((id: string) => change(a => (a.starred.includes(id)
    ? { ...a, starred: without(a.starred, id) }
    : a.starred.length >= MAX_STARS ? a : { ...a, owned: withId(a.owned, id), starred: withId(a.starred, id) })), [change])
  const empty = useCallback(() => change(a => ({ ...a, owned: defaultRoster().owned, starred: [], pins: {} })), [change])
  const setPins = useCallback((mode: Mode, pins: Pin[]) => change(a => ({ ...a, pins: { ...a.pins, [mode]: pins } })), [change])
  const rename = useCallback((to: string) => change(a => ({ ...a, name: to.trim() })), [change])

  const setMode = useCallback((mode: Mode) => go({ ...memory.current, mode }), [go])
  const select = useCallback((id: string) => {
    const fresh = refresh()
    go(fresh.accounts.some(a => a.id === id) ? { ...fresh, currentId: id } : fresh)
  }, [go, refresh])
  const add = useCallback((to: string) => {
    const fresh = refresh()
    const account = newAccount(to.trim())
    const canSave = fresh.canSave && saveAccount(browserStorage(), account)
    go({ ...fresh, canSave, accounts: [...fresh.accounts, account], currentId: account.id })
  }, [go, refresh])
  const remove = useCallback(() => {
    const wanted = memory.current.currentId
    const fresh = refresh()
    if (fresh.accounts.length < 2 || fresh.currentId !== wanted) return show(fresh)
    if (fresh.canSave) browserStorage()?.removeItem(ACCOUNT_PREFIX + wanted)
    const accounts = fresh.accounts.filter(a => a.id !== wanted)
    go({ ...fresh, accounts, currentId: accounts[0]!.id })
  }, [go, refresh, show])

  const { accounts, currentId, mode, canSave } = state
  return {
    accounts, current: accounts.find(a => a.id === currentId)!, mode, canSave,
    toggleOwned, toggleStar, setPins, setMode, select, add, rename, empty, remove,
  }
}
export type Accounts = ReturnType<typeof useAccounts>
