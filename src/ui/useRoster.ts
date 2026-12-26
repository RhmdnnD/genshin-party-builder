import { useCallback, useEffect, useRef, useState } from 'react'
import type { Mode } from '../shared/schema'
import { browserStorage, defaultRoster, isWritable, loadRoster, saveRoster, STORAGE_KEY, type Saved } from './rosterStore'

const without = (ids: string[], id: string) => ids.filter(x => x !== id)
const withId = (ids: string[], id: string) => (ids.includes(id) ? ids : [...ids, id])

export function useRoster() {
  const [saved, setSaved] = useState(() => loadRoster(browserStorage()))
  const [canSave, setCanSave] = useState(() => isWritable(browserStorage()))
  const memory = useRef({ saved, canSave })

  const show = useCallback((next: Saved, writable: boolean) => {
    memory.current = { saved: next, canSave: writable }
    setSaved(next)
    setCanSave(writable)
  }, [])

  /** Berangkat dari isi simpanan terbaru, supaya perubahan dari tab lain tidak tertimpa. */
  const change = useCallback((update: (current: Saved) => Saved) => {
    const storage = browserStorage()
    const next = update(memory.current.canSave ? loadRoster(storage) : memory.current.saved)
    show(next, saveRoster(storage, next))
  }, [show])

  useEffect(() => {
    // `key` bernilai null jika tab lain menghapus seluruh simpanan.
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) show(loadRoster(browserStorage()), memory.current.canSave)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [show])

  const toggleOwned = useCallback((id: string) => change(s => (s.owned.includes(id)
    ? { ...s, owned: without(s.owned, id), starred: without(s.starred, id) }
    : { ...s, owned: withId(s.owned, id) })), [change])
  const toggleStar = useCallback((id: string) => change(s => (s.starred.includes(id)
    ? { ...s, starred: without(s.starred, id) }
    : { ...s, owned: withId(s.owned, id), starred: withId(s.starred, id) })), [change])
  const setMode = useCallback((mode: Mode) => change(s => ({ ...s, mode })), [change])
  const clear = useCallback(() => change(defaultRoster), [change])

  return { saved, canSave, toggleOwned, toggleStar, setMode, clear }
}
