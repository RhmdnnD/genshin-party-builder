import { useSyncExternalStore } from 'react'

/** Harus sama dengan batas lebar di styles.css. */
const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 900px)') : null

const subscribe = (notify: () => void) => {
  query?.addEventListener('change', notify)
  return () => query?.removeEventListener('change', notify)
}

/** Benar jika roster dan hasil tampil berdampingan. */
export const useWide = () => useSyncExternalStore(subscribe, () => query?.matches ?? true)
