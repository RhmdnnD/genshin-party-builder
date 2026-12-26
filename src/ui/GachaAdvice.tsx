import { useId, type ReactNode } from 'react'
import type { GameData } from '../data'
import type { GachaAdvice as Advice, StarAdvice } from '../engine/gacha'
import { nameOf, namesOf } from './labels'
import { Portrait } from './Portrait'

type Props = {
  advice: Advice
  /** Ada bintang, dan ada bintang yang boleh dipakai di mode ini. */
  stars: 'none' | 'ineligible' | 'usable'
  data: GameData
}

const NO_STRENGTHEN = {
  none: 'Beri bintang pada karakter andalanmu untuk melihat saran ini.',
  ineligible: 'Karakter berbintangmu tidak memenuhi syarat musim ini.',
  usable: 'Tidak ada satu karakter pun yang membuat tim karakter berbintangmu lebih baik di mode ini.',
}

function describe({ starId, team, replaces }: StarAdvice['helps'][number], data: GameData): string {
  const target = `Melengkapi ${team.name ?? 'tim'} untuk ${nameOf(starId, data)}`
  return replaces ? `${target}, menggantikan ${nameOf(replaces, data)}` : target
}

function List({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  const id = useId()
  return (
    <section className="advice-list" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children.length > 0 ? <ul>{children}</ul> : <p className="empty">{empty}</p>}
    </section>
  )
}

function Item({ id, count, data, children }: { id: string; count?: number; data: GameData; children: ReactNode }) {
  const character = data.characters.get(id)!
  return (
    <li className="advice" data-element={character.element}>
      <div className="advice-head">
        <Portrait character={character} />
        <strong>{character.name}</strong>
        <span className="advice-meta">{character.rarity}★ {character.element}</span>
        {count !== undefined && <span className="advice-count">+{count} tim</span>}
      </div>
      {children}
    </li>
  )
}

export function GachaAdvice({ advice, stars, data }: Props) {
  return (
    <section className="gacha" aria-labelledby="gacha-title">
      <h2 id="gacha-title">Worth it digacha</h2>
      <div className="advice-lists">
        <List title="Memperkuat ★" empty={NO_STRENGTHEN[stars]}>
          {advice.strengthen.map(a => (
            <Item key={a.id} id={a.id} data={data}>
              {a.helps.map(help => (
                <div key={help.starId}>
                  <p>{describe(help, data)}</p>
                  <p className="advice-team">{namesOf(help.team.members, data)}</p>
                </div>
              ))}
            </Item>
          ))}
        </List>
        <List title="Membuka tim baru" empty="Tidak ada karakter yang langsung membuka tim baru di mode ini.">
          {advice.unlock.map(a => (
            <Item key={a.id} id={a.id} count={a.count} data={data}>
              <ul>
                {a.examples.map(t => (
                  <li key={t.members.join()} className="advice-team">{t.name && `${t.name}: `}{namesOf(t.members, data)}</li>
                ))}
              </ul>
            </Item>
          ))}
        </List>
      </div>
      <p className="hint">Web ini tidak tahu banner yang sedang berjalan.</p>
      <p className="hint">Slot bebas seperti Flex pada contoh tim diisi dari karaktermu.</p>
    </section>
  )
}
