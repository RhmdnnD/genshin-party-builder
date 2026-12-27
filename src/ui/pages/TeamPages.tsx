import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { GameData } from '../../data'
import { loadDetails, type DetailsData } from '../../data/details'
import { teamDetails, type TeamRotation } from '../../engine/details'
import type { Source } from '../../engine/expand'
import { isStale, type RankedTeam } from '../../engine/rank'
import { useLang } from '../../i18n/lang'
import type { Rotation } from '../../shared/schema'
import { chunk, type Page } from '../book/Book'
import { Divider, Item, Items, Medal, NameCard, Notice, Row } from '../book/parts'
import { useOnePage } from '../book/layout'
import type { Nav } from '../book/useNavigation'
import { nameOf, namesOf } from '../labels'
import { Block, BuildView, ErView, gearRows, Missing, type BuildPart } from './BuildPage'
import { splitStep } from './steps'
import { sameTeam, type Outcome } from './choices'
import { charactersOf, faceOf, GuideLink, keyOf, newestFirst, titleOf } from './teams'

const STEPS = 10
const STEPS_SINGLE_PAGE = 4
const ONE_COLUMN = 5
const CHOICES_PER_PAGE = 4
const CHOICES_SINGLE_PAGE = 3
/** Lebih banyak baris gambar dari ini tidak muat di satu halaman. */
const GEAR_ROWS = 3
const MAX_CHOICES = 12

type Shared = { data: GameData; today: string }

function GuideLine({ source, data, today }: { source: Source } & Shared) {
  const { t, formatDate } = useLang()
  const version = source.version ? `v${source.version}` : formatDate(source.modified)
  return (
    <p className="source">
      <GuideLink source={source} data={data} /> <span>{version}{isStale([source], data.currentVersion, today) && ` · ${t.details.oldGuide}`}</span>
    </p>
  )
}

type StepsProps = { rotation: Rotation; steps: string[]; from: number; data: GameData }
const Steps = ({ rotation, steps, from, data }: StepsProps) => (
  <ol className="steps" data-two={steps.length > ONE_COLUMN || undefined} start={from + 1}>
    {steps.map((step, i) => {
      const { id, actions } = splitStep(step, rotation, data)
      const character = id ? data.characters.get(id) : undefined
      return (
        <li key={i} data-element={character?.element}>
          {character && <NameCard character={character} />}
          <span className="no">{from + i + 1}</span>
          {character && <Item character={character} />}
          <span className="act">{actions.map((action, j) => action === '/' ? <span key={j}>/</span> : <kbd key={j}>{action}</kbd>)}</span>
        </li>
      )
    })}
  </ol>
)

/** Dimuat saat tim pertama dibuka. */
function useDetails(key: string | null) {
  const [loaded, setLoaded] = useState<DetailsData | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    loadDetails().then(setLoaded, () => setFailed(true))
  }, [])
  useEffect(() => {
    if (key !== null && !loaded) load()
  }, [key, loaded, load])
  return { loaded, failed, load }
}

export type Choice = {
  /** Tim lain dengan karakter yang sama, terbaik lebih dulu. */
  options: RankedTeam[]
  /** Tim yang dibuka mengisi slot utama, bukan alternatif. */
  inUse: boolean
  pinned: boolean
  outcome(team: RankedTeam): Outcome
  slotLabel(slot: number): string
  use(team: RankedTeam): void
  release(): void
}
type Props = Shared & {
  /** Tanpa ini, halaman "Pilihan lain" tidak ada. */
  choice?: Choice | null
  /** null jika tidak ada tim yang dibuka. */
  team: RankedTeam | null
  label: string
  showFit: boolean
  starred: Set<string>
  nav: Nav
}
/** Rotasi, keterangan, lalu build setiap anggota. */
export function useTeamPages({ team, label, showFit, data, today, starred, nav, choice }: Props): Page[] {
  const { t } = useLang()
  const key = team && keyOf(team)
  const onePage = useOnePage()
  const stepsPerPage = onePage ? STEPS_SINGLE_PAGE : STEPS
  const { loaded, failed, load } = useDetails(key)
  const found = useMemo(() => team && loaded && teamDetails(team, loaded.details, data), [team, loaded, data])
  const [chosen, setChosen] = useState<Record<string, number>>({})
  const [filter, setFilter] = useState<{ team: string | null; id: string }>({ team: null, id: '' })

  const pages: (Omit<Page, 'left'> & { member?: string })[] = []
  if (team) {
    const waiting = failed ? (
      <div className="empty" role="alert">
        <p>{t.details.failed}</p>
        <button type="button" className="pillbtn" onClick={load}>{t.details.retry}</button>
      </div>
    ) : <p className="empty" role="status">{t.details.loading}</p>
    pages.push(...(found ? rotationPages(found.rotation) : [{ key: 'rotation-0', title: t.details.rotation, right: waiting }]))
    pages.push({ key: 'about', title: t.details.about, right: about(team) })
    for (const id of team.members) {
      const name = nameOf(id, data)
      const member = found?.members.find(m => m.id === id)
      const guide = member?.source && <GuideLine source={member.source} data={data} today={today} />
      const selected = member && (chosen[`${key} ${id}`] ?? member.selected)
      const build = member?.builds[selected!]
      const split = onePage && build && gearRows(build) > GEAR_ROWS
      const view = (part?: BuildPart) => !member || !loaded ? waiting : !member.source ? <div className="empty"><Missing /></div> : (
        <>
          <BuildView
            member={member} name={name} gear={loaded.gear} selected={selected!} part={part}
            onSelect={index => { setChosen(all => ({ ...all, [`${key} ${id}`]: index })); goTo(`build-${id}`) }}
          />
          {guide}
        </>
      )
      pages.push({ key: `build-${id}`, title: t.details.build(name), member: id, right: view(split ? 'weapons' : undefined) })
      if (split) pages.push({ key: `build-${id}-2`, title: t.details.build(name), member: id, right: view('rest') })
      if (member && member.er.tables.length > 0) {
        pages.push({ key: `er-${id}`, title: t.details.er(name), member: id, right: <><ErView er={member.er} name={name} />{guide}</> })
      }
    }
  }

  if (team && choice) pages.push(...choicePages(team, choice))

  function choicePages(opened: RankedTeam, { options, inUse, pinned, outcome, slotLabel, use, release }: Choice): typeof pages {
    const wanted = filter.team === key ? filter.id : ''
    const face = faceOf(opened, starred)
    const partners = [...new Set(options.flatMap(o => o.members))].filter(id => id !== face)
      .sort((a, b) => nameOf(a, data).localeCompare(nameOf(b, data)))
    // Tim yang dibuka selalu di baris pertama, sebagai pembanding.
    const list = [opened, ...options.filter(o => !sameTeam(o.members, opened.members))]
      .filter(o => !wanted || o.members.includes(wanted)).slice(0, MAX_CHOICES)
    return chunk(list, onePage ? CHOICES_SINGLE_PAGE : CHOICES_PER_PAGE).map((teams, i) => ({
      key: `choice-${i}`, title: t.choice.open,
      right: (
        <>
          <div className="choose">
            <select aria-label={t.choice.mustHave} value={wanted} onChange={e => { setFilter({ team: key, id: e.target.value }); goTo('choice-0') }}>
              <option value="">{t.choice.mustHave}: {t.choice.anyone}</option>
              {partners.map(id => <option key={id} value={id}>{nameOf(id, data)}</option>)}
            </select>
            {pinned
              ? <button type="button" className="pillbtn" data-plain onClick={release}>{t.choice.release}</button>
              : <p>{t.choice.hint}</p>}
          </div>
          <ul className="rows">
            {teams.map(option => {
              const current = inUse && sameTeam(option.members, opened.members)
              const { takes, drops } = outcome(option)
              return (
                <Row
                  key={keyOf(option)} character={data.characters.get(face) ?? null} title={titleOf(option, data, t)}
                  note={!current && [
                    ...takes.map(({ slot, ids }) => <span key={`t${slot}`}>{t.choice.takes(namesOf(ids, data), slotLabel(slot))}</span>),
                    ...drops.map(slot => <span key={`d${slot}`}>{t.choice.drops(slotLabel(slot))}</span>),
                  ]}
                  items={<Items characters={charactersOf(option.members, data)} starred={starred} />}
                  end={current ? (pinned ? t.choice.yours : t.choice.current) : t.choice.use}
                  onClick={current ? undefined : () => use(option)}
                />
              )
            })}
          </ul>
        </>
      ),
    }))
  }

  function rotationPages(rotation: TeamRotation | null): typeof pages {
    if (!rotation) return [{ key: 'rotation-0', title: t.details.rotation, right: <p className="empty">{t.details.noRotation}</p> }]
    const { originalFor, unmentioned, source } = rotation
    return [rotation.rotation, ...rotation.extras].flatMap((part, i) => {
      const extra = i > 0
      const heading = [!extra && part.title, part.phase].filter(Boolean).join(' · ')
      return chunk(part.steps, stepsPerPage).map((steps, j) => ({
        key: `rotation-${i === 0 ? j : `${i}-${j}`}`,
        title: extra ? t.details.continued : t.details.rotation,
        right: (
          <>
            {!extra && j === 0 && originalFor.length > 0 && <Notice>{t.details.originalFor(namesOf(originalFor, data))}</Notice>}
            {!extra && j === 0 && unmentioned.length > 0 && <Notice>{t.details.unmentioned(namesOf(unmentioned, data))}</Notice>}
            {heading && <p className="label">{heading}</p>}
            <Steps rotation={part} steps={steps} from={j * stepsPerPage} data={data} />
            <p className="source">{t.details.key}</p>
            <GuideLine source={source} data={data} today={today} />
          </>
        ),
      }))
    })
  }

  function about({ origin, fit, substitutions, conditions, members, generic, labels, sources }: RankedTeam): ReactNode {
    const picks = members.flatMap((id, i) => (generic[i] ? [t.teams.slot(nameOf(id, data), labels[i]!)] : []))
    const notes = [
      ...substitutions.filter(s => !s.generic).map(s => t.teams.replaced(nameOf(s.missing, data), nameOf(s.replacement, data))),
      ...conditions.map(c => t.teams.needs(nameOf(c.id, data), c.cons)),
      // KQM hanya menulis jenis slotnya, misalnya Flex; orangnya kami yang pilih.
      ...(picks.length > 0 ? [t.teams.ourPicks(picks.join(', '))] : []),
    ]
    return (
      <div className="blocks">
        <Block title={t.details.origin}><p>{t.teams.origins[origin]}</p></Block>
        {showFit && <Block title={t.details.fit}><p>{t.teams.fits[fit.tier]}</p></Block>}
        {notes.length > 0 && <Block title={t.details.notes}><ul>{notes.map(note => <li key={note}>{note}</li>)}</ul></Block>}
        {sources.length > 0 && (
          <Block title={t.details.guides}>
            {[...sources].sort(newestFirst).map(s => <GuideLine key={s.slug} source={s} data={data} today={today} />)}
          </Block>
        )}
        <Block title={t.details.notation}>
          <dl data-wide>{t.notation.map(([sign, meaning]) => <div key={sign}><dt>{sign}</dt><dd>{meaning}</dd></div>)}</dl>
        </Block>
      </div>
    )
  }

  const at = Math.min(nav.page, pages.length - 1)
  const current = pages[at]
  const { goPage } = nav
  const indexOf = (wanted: string) => pages.findIndex(p => p.key === wanted)
  const goTo = (wanted: string) => goPage(indexOf(wanted))

  // Jumlah halaman berubah setelah detail dimuat atau HP diputar; halaman yang sedang dibaca tetap terbuka.
  const shown = useRef<{ team: string | null; count: number; page?: string }>({ team: null, count: 0 })
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { team: key, count: pages.length, page: current?.key }
    if (before.team !== key || before.count === pages.length || !before.page || before.page === current?.key) return
    const same = indexOf(before.page)
    if (same < 0) return
    shown.current.page = before.page
    goPage(same)
  })

  if (!team) return []
  const left = (
    <>
      <p className="name">{titleOf(team, data, t)}</p>
      <Medal><small>{label}</small></Medal>
      <Divider>{t.details.members}</Divider>
      <div className="four">
        {charactersOf(team.members, data).map(c => (
          <Item key={c.id} character={c} starred={starred.has(c.id)} button={{ on: current?.member === c.id, onClick: () => goTo(`build-${c.id}`) }} />
        ))}
      </div>
      <button type="button" className="pillbtn" aria-pressed={current?.key.startsWith('rotation')} onClick={() => goPage(0)}>{t.details.rotation}</button>
      <button type="button" className="pillbtn" aria-pressed={current?.key === 'about'} onClick={() => goTo('about')}>{t.details.about}</button>
      {choice && <button type="button" className="pillbtn" aria-pressed={current?.key.startsWith('choice')} onClick={() => goTo('choice-0')}>{t.choice.open}</button>}
    </>
  )
  return pages.map(({ key: page, title, right }) => ({ key: `${key} ${page}`, title, left, right }))
}
