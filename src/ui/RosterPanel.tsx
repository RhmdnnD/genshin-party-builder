import { useMemo, useState } from 'react'
import { personOf } from '../engine/expand'
import { ELEMENTS, type Character, type Element } from '../shared/schema'
import { CharacterTile } from './CharacterTile'
import type { useRoster } from './useRoster'
import { useWide } from './useWide'

type Props = { characters: Map<string, Character>; roster: ReturnType<typeof useRoster> }

export function RosterPanel({ characters, roster }: Props) {
  const { saved, canSave, toggleOwned, toggleStar, clear } = roster
  const [query, setQuery] = useState('')
  const [element, setElement] = useState<Element | null>(null)
  const [confirming, setConfirming] = useState(false)
  const wide = useWide()

  const owned = useMemo(() => new Set(saved.owned), [saved.owned])
  const starred = useMemo(() => new Set(saved.starred), [saved.starred])
  const sorted = useMemo(() => [...characters.values()].sort((a, b) => a.name.localeCompare(b.name)), [characters])
  const people = (ids: string[]) => new Set(ids.filter(id => characters.has(id)).map(personOf)).size
  const count = `${people(saved.owned)} dimiliki · ${people(saved.starred)} ★`

  // Di HP, panel terbuka saat roster masih kosong dan terlipat jika sudah pernah diisi.
  const [open, setOpen] = useState(() => people(saved.owned) <= 1)

  const words = query.trim().toLowerCase()
  const visible = sorted.filter(c => c.name.toLowerCase().includes(words) && (!element || c.element === element))

  return (
    <section className="roster" aria-labelledby="roster-title">
      <details open={wide || open} onToggle={e => { if (!wide) setOpen(e.currentTarget.open) }}>
        <summary tabIndex={wide ? -1 : undefined}>
          <h2 id="roster-title">Karakter saya</h2>
          <span className="count" aria-live="polite">{count}</span>
        </summary>
        <p className="hint">Centang yang kamu miliki. Beri ★ pada karakter andalan yang harus masuk tim utama.</p>
        {!canSave && <p className="notice">Browser memblokir penyimpanan, jadi roster tidak akan tersimpan.</p>}
        <input
          type="search" className="search" aria-label="Cari karakter" placeholder="Cari karakter"
          value={query} onChange={e => setQuery(e.target.value)}
        />
        <div className="elements" role="group" aria-label="Filter elemen">
          {ELEMENTS.map(e => (
            <button
              key={e} type="button" data-element={e} aria-pressed={element === e}
              onClick={() => setElement(element === e ? null : e)}
            >
              {e}
            </button>
          ))}
        </div>
        {visible.length === 0 && <p className="empty">Tidak ada karakter yang cocok.</p>}
        <ul className="tiles">
          {visible.map(c => (
            <CharacterTile
              key={c.id} character={c} owned={owned.has(c.id)} starred={starred.has(c.id)}
              onOwned={toggleOwned} onStar={toggleStar}
            />
          ))}
        </ul>
        <div className="clear">
          {confirming ? (
            <>
              <span>Hapus semua centang dan bintang?</span>
              <button type="button" className="danger" autoFocus onClick={() => { clear(); setConfirming(false) }}>Ya, hapus</button>
              <button type="button" onClick={() => setConfirming(false)}>Batal</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)}>Hapus data</button>
          )}
        </div>
      </details>
    </section>
  )
}
