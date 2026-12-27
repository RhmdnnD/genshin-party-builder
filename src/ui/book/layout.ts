import { useCallback, useSyncExternalStore } from 'react'

/**
 * Tiga susunan: buku lebar di komputer, satu halaman di layar tegak, dan buku terbuka penuh di HP yang dimiringkan.
 * Browser komputer yang sempit atau diperbesar juga memakai satu halaman, supaya tulisannya ikut membesar.
 * Kedua syarat ini harus sama persis dengan yang ada di book.css.
 */
export const ONE_PAGE = '(max-width: 1199px) and (orientation: portrait), (max-width: 1199px) and (pointer: fine), (max-height: 555px) and (pointer: fine), (max-width: 559px)'
export const OPEN_ON_PHONE = '(min-width: 560px) and (max-width: 1199px) and (orientation: landscape) and (pointer: coarse), (min-width: 1200px) and (max-height: 555px) and (pointer: coarse)'
/** Hanya smartphone: layar tablet dan HP lipat yang terbuka lebih lebar, dan komputer memakai tetikus. */
export const HELD_UPRIGHT = '(max-width: 599px) and (orientation: portrait) and (pointer: coarse)'

function useMedia(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const media = globalThis.matchMedia?.(query)
    media?.addEventListener('change', onChange)
    return () => media?.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => globalThis.matchMedia?.(query).matches ?? false)
}

export const useOnePage = () => useMedia(ONE_PAGE)
export const useOpenOnPhone = () => useMedia(OPEN_ON_PHONE)
/** Smartphone tegak yang bisa dimiringkan untuk membuka buku penuh. */
export const useHeldUpright = () => useMedia(HELD_UPRIGHT)
