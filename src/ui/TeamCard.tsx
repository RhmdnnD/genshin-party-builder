import { useId, type ReactNode } from 'react'
import type { GameData } from '../data'
import type { PureTeam, Source } from '../engine/expand'
import { isStale, type RankedTeam } from '../engine/rank'
import type { Substitution } from '../engine/substitute'
import { patchIndex } from '../shared/versions'
import { formatDate, nameOf } from './labels'
import { Portrait } from './Portrait'
import { TeamDetails } from './TeamDetails'

const ORIGINS = { kqm: 'Dari KQM', substitute: 'Pengganti', auto: 'Susunan otomatis' }
const TIERS = { 2: 'cocok', 1: 'cukup', 0: 'kurang' }

type MembersProps = { members: readonly string[]; missing?: string; starred: Set<string>; data: GameData }
export function TeamMembers({ members, missing, starred, data }: MembersProps) {
  return (
    <ul className="members">
      {members.map(id => {
        const character = data.characters.get(id)!
        return (
          <li key={id} data-element={character.element} data-missing={id === missing || undefined}>
            <Portrait character={character} />
            <span className="member-name">{character.name}</span>
            <span className="element">{character.element}</span>
            {starred.has(id) && <span className="member-star" role="img" aria-label="berbintang">★</span>}
          </li>
        )
      })}
    </ul>
  )
}

/** Panduan terbaru lebih dulu. Panduan tanpa versi diurutkan dari tanggalnya, di belakang yang berversi. */
const newestFirst = (a: Source, b: Source) =>
  (b.version ? patchIndex(b.version) : -1) - (a.version ? patchIndex(a.version) : -1) || (a.modified < b.modified ? 1 : -1)

export function GuideLinks({ sources, data, today }: { sources: Source[]; data: GameData; today: string }) {
  const [main, ...others] = [...sources].sort(newestFirst)
  if (!main) return null
  const owner = (s: Source) => nameOf(data.kqm.guides.find(g => g.slug === s.slug)?.ownerId ?? s.slug, data)
  const version = (s: Source) =>
    `${s.version ? `v${s.version}` : formatDate(s.modified)}${isStale([s], data.currentVersion, today) ? ' · panduan lama' : ''}`
  const link = (s: Source, text: string) => <a href={s.url} target="_blank" rel="noopener noreferrer">{text}</a>
  return (
    <>
      <span>{version(main)}</span>
      {link(main, `Buka panduan KQM ${owner(main)}`)}
      {others.length > 0 && (
        <details className="more">
          <summary>{others.length} panduan lain</summary>
          <ul>{others.map(s => <li key={s.slug}>{link(s, owner(s))} <span>{version(s)}</span></li>)}</ul>
        </details>
      )}
    </>
  )
}

const describe = (s: Substitution, data: GameData) =>
  `${nameOf(s.missing, data)} belum ada, diganti ${nameOf(s.replacement, data)}`

/** KQM hanya menulis jenis slotnya, misalnya Flex; orangnya kami yang pilih. */
export function OurPicks({ team, data }: { team: PureTeam; data: GameData }) {
  const picks = team.members.flatMap((id, i) => (team.generic[i] ? [`${nameOf(id, data)} (slot ${team.labels[i]})`] : []))
  return picks.length > 0 ? <p className="picks">Pilihan kami: {picks.join(', ')}</p> : null
}

type Props = {
  label: string
  hint?: string | null
  team: RankedTeam | null
  showFit: boolean
  starred: Set<string>
  data: GameData
  today: string
}

export function TeamCard({ label, hint, team, showFit, starred, data, today }: Props) {
  const id = useId()
  let body: ReactNode = <p className="empty">Karakter yang tersisa belum cukup untuk tim ini.</p>
  if (team) {
    const notes = [
      ...team.substitutions.filter(s => !s.generic).map(s => describe(s, data)),
      ...team.conditions.map(c => `${nameOf(c.id, data)} perlu ${c.cons}`),
    ]
    body = (
      <>
        <TeamMembers members={team.members} starred={starred} data={data} />
        {notes.length > 0 && <ul className="notes">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
        <OurPicks team={team} data={data} />
        <div className="origin">
          <span className="badge" data-origin={team.origin}>{ORIGINS[team.origin]}</span>
          {showFit && <span>Kecocokan: {TIERS[team.fit.tier]}</span>}
          <GuideLinks sources={team.sources} data={data} today={today} />
        </div>
        <TeamDetails key={team.members.join()} team={team} data={data} today={today} />
      </>
    )
  }
  return (
    <article className="team" aria-labelledby={id} data-empty={!team || undefined}>
      <div className="team-head">
        <h3 id={id}>{label}</h3>
        {team?.name && <span className="team-name">{team.name}</span>}
        {hint && <span className="team-hint">{hint}</span>}
      </div>
      {body}
    </article>
  )
}
