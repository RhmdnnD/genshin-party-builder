import { useEffect, useRef } from 'react'

/** Setelah formulir atau konfirmasi ditutup, fokus kembali ke tombol yang membukanya (`id` = "buka-…"). */
export function useReturnFocus(open: string | null): void {
  const before = useRef(open)
  useEffect(() => {
    if (before.current && !open) document.getElementById(`buka-${before.current}`)?.focus()
    before.current = open
  }, [open])
}
