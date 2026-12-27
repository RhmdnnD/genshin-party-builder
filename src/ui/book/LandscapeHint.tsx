import { useEffect, useState } from 'react'
import happy from '../../assets/paimon-peti.webp'
import smug from '../../assets/paimon-bangga.webp'
import { useLang } from '../../i18n/lang'
import { browserStorage } from '../rosterStore'
import { useHeldUpright } from './layout'

/** Sama dengan lama animasi .splash di book.css. */
const SHOWN_FOR = 3000
const LAST_STICKER = 'party-builder:paimon'
const STICKERS = { happy, smug }

function nextSticker(): keyof typeof STICKERS {
  try {
    return browserStorage()?.getItem(LAST_STICKER) === 'happy' ? 'smug' : 'happy'
  } catch {
    return 'happy'
  }
}

/** Layar muat seperti di Genshin, setiap kali web dibuka di HP yang tegak. Hilang sendiri, atau saat HP dimiringkan. */
export function LandscapeHint() {
  const { t } = useLang()
  const upright = useHeldUpright()
  const [open, setOpen] = useState(upright)
  const [sticker] = useState(nextSticker)
  useEffect(() => {
    const timer = setTimeout(() => setOpen(false), SHOWN_FOR)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (!upright) setOpen(false)
  }, [upright])
  useEffect(() => {
    if (!open) return
    try {
      browserStorage()?.setItem(LAST_STICKER, sticker)
    } catch { /* Tanpa simpanan, stikernya selalu sama. */ }
  }, [open, sticker])
  if (!open || !upright) return null
  return (
    <div className="splash" role="status">
      <img src={STICKERS[sticker]} alt="" />
      <b>{t.common.landscape}</b>
      <p>{t.common.landscapeWhy}</p>
      <svg viewBox="0 0 120 96" aria-hidden="true">
        <rect x="8" y="14" width="34" height="62" rx="6" opacity=".45" strokeDasharray="5 6" /><rect x="38" y="48" width="74" height="38" rx="6" fill="#fff" />
        <path d="M46 60v14M56 16c20-6 36 4 38 22M94 38l-8-8M94 38l7-9" />
      </svg>
      <i className="elements" />
    </div>
  )
}
