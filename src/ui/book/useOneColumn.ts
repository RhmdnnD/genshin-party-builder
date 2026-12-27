import { useSyncExternalStore } from 'react'

/** Harus sama dengan batas satu kolom di book.css. */
const query = () => globalThis.matchMedia?.('(max-width: 1199px), (max-height: 555px)')

function subscribe(onChange: () => void) {
  const media = query()
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

export const useOneColumn = () => useSyncExternalStore(subscribe, () => query()?.matches ?? false)
