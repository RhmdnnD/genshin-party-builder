import type { KeyboardEvent } from 'react'
import { MODES, type Mode } from '../shared/schema'
import { MODE_NAMES } from './labels'

export const RESULTS_ID = 'hasil'
export const tabId = (mode: Mode) => `tab-${mode}`

export function ModeTabs({ mode, onMode }: { mode: Mode; onMode(mode: Mode): void }) {
  const onKeyDown = (event: KeyboardEvent) => {
    const at = MODES.indexOf(mode)
    const target = {
      ArrowRight: (at + 1) % MODES.length, ArrowLeft: (at + MODES.length - 1) % MODES.length,
      Home: 0, End: MODES.length - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    onMode(MODES[target]!)
    document.getElementById(tabId(MODES[target]!))?.focus()
  }
  return (
    <div className="tabs" role="tablist" aria-label="Mode" onKeyDown={onKeyDown}>
      {MODES.map(m => (
        <button
          key={m} type="button" role="tab" id={tabId(m)} aria-selected={m === mode} aria-controls={RESULTS_ID}
          tabIndex={m === mode ? 0 : -1} onClick={() => onMode(m)}
        >
          {MODE_NAMES[m]}
        </button>
      ))}
    </div>
  )
}
