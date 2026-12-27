import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/lang'
import { useHeldUpright } from './layout'

const SHOWN_FOR = 8000

/** Muncul setiap kali web dibuka di HP yang tegak, sampai ditutup, HP-nya dimiringkan, atau waktunya habis. */
export function LandscapeHint() {
  const { t } = useLang()
  const upright = useHeldUpright()
  const [open, setOpen] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setOpen(false), SHOWN_FOR)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (!upright) setOpen(false)
  }, [upright])
  if (!open || !upright) return null
  return (
    <div className="hint" role="status">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="11" rx="2.5" /><path d="M8 3.5h5.5a3 3 0 0 1 3 1.5M8 3.5l2-2M8 3.5l2 2" /></svg>
      <p>{t.common.landscape}</p>
      <button type="button" aria-label={t.common.dismiss} onClick={() => setOpen(false)}>×</button>
    </div>
  )
}
