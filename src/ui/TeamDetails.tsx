import { useId, useMemo, useState, type ReactNode } from 'react'
import type { GameData } from '../data'
import { loadDetails, type DetailsData } from '../data/details'
import { teamDetails, type MemberBuild, type TeamRotation } from '../engine/details'
import type { Source } from '../engine/expand'
import { isStale, type RankedTeam } from '../engine/rank'
import type { Build, ErTable, Gear, Group, Rotation, SetChoice, WeaponChoice } from '../shared/schema'
import { formatDate, nameOf, namesOf, NOTATION, NOT_WRITTEN } from './labels'
import { Portrait } from './Portrait'

type Shared = { data: GameData; today: string }

function SourceLine({ source, ownerId, data, today }: { source: Source; ownerId: string } & Shared) {
  const version = source.version ? `v${source.version}` : formatDate(source.modified)
  return (
    <p className="detail-source">
      <a href={source.url} target="_blank" rel="noopener noreferrer">Panduan KQM {nameOf(ownerId, data)}</a>
      <span>{version}{isStale([source], data.currentVersion, today) && ' · panduan lama'}</span>
    </p>
  )
}

const Steps = ({ rotation }: { rotation: Rotation }) => (
  <ol className="steps">{rotation.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
)

function RotationView({ found, data, today }: { found: TeamRotation | null } & Shared) {
  if (!found) return <p className="empty">Rotasi belum tersedia.</p>
  const { rotation, extras, originalFor, unmentioned, source } = found
  const heading = [rotation.title, rotation.phase].filter(Boolean).join(' · ')
  const owner = data.kqm.guides.find(g => g.slug === source.slug)?.ownerId ?? source.slug
  return (
    <>
      {originalFor.length > 0 && <p className="notice">Rotasi ini untuk tim asli dengan {namesOf(originalFor, data)}.</p>}
      {unmentioned.length > 0 && <p className="notice">Rotasi ini tidak menyebut {namesOf(unmentioned, data)}.</p>}
      {heading && <p className="detail-label">{heading}</p>}
      <Steps rotation={rotation} />
      <details className="more">
        <summary>Lihat lengkap</summary>
        {extras.map((extra, i) => (
          <div key={i} className="extra">
            <p className="detail-label">{extra.phase ?? 'Lanjutan'}</p>
            <Steps rotation={extra} />
          </div>
        ))}
        <p className="detail-label">Arti singkatan</p>
        <dl className="notation">
          {NOTATION.map(([sign, meaning]) => <div key={sign}><dt>{sign}</dt><dd>{meaning}</dd></div>)}
        </dl>
      </details>
      <SourceLine source={source} ownerId={owner} data={data} today={today} />
    </>
  )
}

const Field = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="field"><h5>{title}</h5>{children}</div>
)
const Missing = () => <p className="empty">{NOT_WRITTEN}</p>

type GroupsProps<T> = { groups: Group<T>[]; ordered: boolean; render: (item: T) => ReactNode }
function Groups<T>({ groups, ordered, render }: GroupsProps<T>) {
  if (groups.length === 0) return <Missing />
  const List = ordered ? 'ol' : 'ul'
  return groups.map((group, i) => (
    <div key={i}>
      {group.label && <p className="detail-label">{group.label}</p>}
      <List>{group.items.map((item, j) => <li key={j}>{render(item)}</li>)}</List>
    </div>
  ))
}

/** Sebagian tabel KQM tidak punya baris judul; baris pertamanya sudah berisi target ER. */
const hasHeader = (table: ErTable) => !table.rows[0]!.slice(1).some(cell => /\d\s*%/.test(cell))

/** Satu baris tabel sebagai pasangan nama dan isi. */
function erPairs(table: ErTable, index: number): [name: string, value: string][] {
  const [first = '', ...rest] = table.rows[index]!
  if (!hasHeader(table)) return [[first, rest.filter(Boolean).join(' / ')]]
  return [first, ...rest].map((cell, i) => [table.rows[0]![i] || 'Kondisi', cell])
}

function ErView({ er, name }: { er: MemberBuild['er']; name: string }) {
  const { tables, teamRow } = er
  if (tables.length === 0) return <Field title="Target ER"><Missing /></Field>
  const table = teamRow && tables[teamRow.table]
  return (
    <Field title={teamRow ? 'Target ER (untuk tim ini)' : 'Target ER (umum)'}>
      {table && (
        <dl className="er-row">
          {erPairs(table, teamRow.row).map(([title, value], i) => value && <div key={i}><dt>{title}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
      <details className="more">
        <summary>{teamRow ? 'Lihat kondisi lain' : 'Lihat tabel ER'}</summary>
        {tables.map((t, i) => <ErTableView key={i} table={t} name={name} />)}
      </details>
    </Field>
  )
}

function ErTableView({ table, name }: { table: ErTable; name: string }) {
  const head = hasHeader(table) ? table.rows[0]! : null
  const rows = head ? table.rows.slice(1) : table.rows
  return (
    <>
      {table.label && <p className="detail-label">{table.label}</p>}
      {/* Bisa difokuskan supaya tabel lebar dapat digeser dengan keyboard. */}
      <div className="er-table" role="group" aria-label={`Tabel ER ${name}`} tabIndex={0}>
        <table>
          {head && <thead><tr>{head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr></thead>}
          <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  )
}

function BuildView({ build, gear }: { build: Build; gear: Gear }) {
  return (
    <>
      <Field title="Artefak"><Groups<SetChoice> groups={build.sets} ordered={false} render={set => set.label} /></Field>
      <Field title="Senjata">
        {!build.weaponsOrdered && build.weapons.length > 0 && <p className="hint">Tidak berurutan</p>}
        <Groups<WeaponChoice> groups={build.weapons} ordered={build.weaponsOrdered} render={choice => {
          const weapon = gear.weapons.find(w => w.id === choice.id)
          return (
            <>
              <span>{weapon?.name ?? choice.id}</span>{choice.refinement && ` ${choice.refinement}`}
              {weapon && <span className="rarity" role="img" aria-label={`bintang ${weapon.rarity}`}> {weapon.rarity}★</span>}
            </>
          )
        }} />
      </Field>
      <Field title="Stat utama">
        <dl className="stats">
          <div><dt>Sands</dt><dd>{build.sands ?? NOT_WRITTEN}</dd></div>
          <div><dt>Goblet</dt><dd>{build.goblet ?? NOT_WRITTEN}</dd></div>
          <div><dt>Circlet</dt><dd>{build.circlet ?? NOT_WRITTEN}</dd></div>
        </dl>
      </Field>
      <Field title="Substat">
        {build.substats.length === 0 ? <Missing /> : build.substats.map((s, i) => (
          <div key={i}>{s.label && <p className="detail-label">{s.label}</p>}<p>{s.text}</p></div>
        ))}
      </Field>
    </>
  )
}

function MemberColumn({ member, gear, data, today }: { member: MemberBuild; gear: Gear } & Shared) {
  const [selected, setSelected] = useState(member.selected)
  const character = data.characters.get(member.id)!
  const { builds, source } = member
  const build = builds[selected]
  return (
    <section className="member-build" aria-label={`Build ${character.name}`} data-element={character.element}>
      <div className="member-build-head"><Portrait character={character} /><h4>{character.name}</h4></div>
      {builds.length > 1 && (
        <select aria-label={`Build ${character.name}`} value={selected} onChange={e => setSelected(Number(e.target.value))}>
          {builds.map((b, i) => <option key={i} value={i}>{b.label ?? 'Build utama'}</option>)}
        </select>
      )}
      {!member.certain && <p className="hint">Build bisa berbeda untuk tim ini</p>}
      {build ? <BuildView build={build} gear={gear} /> : <Missing />}
      {source && (build || member.er.tables.length > 0) && <ErView er={member.er} name={character.name} />}
      {source && <SourceLine source={source} ownerId={member.id} data={data} today={today} />}
    </section>
  )
}

function Loaded({ team, loaded, data, today }: { team: RankedTeam; loaded: DetailsData } & Shared) {
  const found = useMemo(() => teamDetails(team, loaded.details, data), [team, loaded, data])
  return (
    <>
      <section className="rotation" aria-label="Rotasi"><h4>Rotasi</h4><RotationView found={found.rotation} data={data} today={today} /></section>
      <div className="member-builds">
        {found.members.map(m => <MemberColumn key={m.id} member={m} gear={loaded.gear} data={data} today={today} />)}
      </div>
    </>
  )
}

/** Beri `key` dari anggota tim, supaya detail menutup saat timnya berganti. */
export function TeamDetails({ team, data, today }: { team: RankedTeam } & Shared) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState<DetailsData | null>(null)
  const [failed, setFailed] = useState(false)
  const load = () => {
    setFailed(false)
    loadDetails().then(setLoaded, () => setFailed(true))
  }
  const toggle = () => {
    if (!open && !loaded) load()
    setOpen(!open)
  }
  return (
    <>
      <button type="button" className="details-toggle" aria-expanded={open} aria-controls={id} onClick={toggle}>Rotasi & build</button>
      <div id={id} className="details" hidden={!open}>
        {open && (loaded ? <Loaded team={team} loaded={loaded} data={data} today={today} />
          : failed ? (
            <div role="alert"><p>Detail gagal dimuat. Periksa koneksi internetmu.</p><button type="button" onClick={load}>Coba lagi</button></div>
          ) : <p role="status" className="empty">Memuat detail…</p>)}
      </div>
    </>
  )
}
