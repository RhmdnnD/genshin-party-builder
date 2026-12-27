import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { GameData } from '../../data'
import { loadDetails, type DetailsData } from '../../data/details'
import { teamDetails, type TeamRotation } from '../../engine/details'
import type { Source } from '../../engine/expand'
import { isStale, type RankedTeam } from '../../engine/rank'
import { useLang } from '../../i18n/lang'
import type { Rotation } from '../../shared/schema'
import { chunk, type Page } from '../book/Book'
import { Divider, Item, Medal, NameCard, Notice } from '../book/parts'
import type { Nav } from '../book/useNavigation'
import { nameOf, namesOf } from '../labels'
import { Block, BuildView, ErView, Missing } from './BuildPage'
import { splitStep } from './steps'
import { charactersOf, GuideLink, keyOf, newestFirst, titleOf } from './teams'

const STEPS = 10
const ONE_COLUMN = 5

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

type Props = Shared & {
  /** null jika tidak ada tim yang dibuka. */
  team: RankedTeam | null
  label: string
  showFit: boolean
  starred: Set<string>
  nav: Nav
}
/** Rotasi, keterangan, lalu build setiap anggota. */
export function useTeamPages({ team, label, showFit, data, today, starred, nav }: Props): Page[] {
  const { t } = useLang()
  const key = team && keyOf(team)
  const { loaded, failed, load } = useDetails(key)
  const found = useMemo(() => team && loaded && teamDetails(team, loaded.details, data), [team, loaded, data])
  const [chosen, setChosen] = useState<Record<string, number>>({})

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
      pages.push({
        key: `build-${id}`, title: t.details.build(name), member: id,
        right: !member || !loaded ? waiting : !member.source ? <div className="empty"><Missing /></div> : (
          <>
            <BuildView
              member={member} name={name} gear={loaded.gear} selected={chosen[`${key} ${id}`] ?? member.selected}
              onSelect={index => setChosen(all => ({ ...all, [`${key} ${id}`]: index }))}
            />
            {guide}
          </>
        ),
      })
      if (member && member.er.tables.length > 0) {
        pages.push({ key: `er-${id}`, title: t.details.er(name), member: id, right: <><ErView er={member.er} name={name} />{guide}</> })
      }
    }
  }

  function rotationPages(rotation: TeamRotation | null): typeof pages {
    if (!rotation) return [{ key: 'rotation-0', title: t.details.rotation, right: <p className="empty">{t.details.noRotation}</p> }]
    const { originalFor, unmentioned, source } = rotation
    return [rotation.rotation, ...rotation.extras].flatMap((part, i) => {
      const extra = i > 0
      const heading = [!extra && part.title, part.phase].filter(Boolean).join(' · ')
      return chunk(part.steps, STEPS).map((steps, j) => ({
        key: `rotation-${i === 0 ? j : `${i}-${j}`}`,
        title: extra ? t.details.continued : t.details.rotation,
        right: (
          <>
            {!extra && j === 0 && originalFor.length > 0 && <Notice>{t.details.originalFor(namesOf(originalFor, data))}</Notice>}
            {!extra && j === 0 && unmentioned.length > 0 && <Notice>{t.details.unmentioned(namesOf(unmentioned, data))}</Notice>}
            {heading && <p className="label">{heading}</p>}
            <Steps rotation={part} steps={steps} from={j * STEPS} data={data} />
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
  const { goPage, showPage } = nav
  const indexOf = (wanted: string) => pages.findIndex(p => p.key === wanted)
  const goTo = (wanted: string) => showPage(indexOf(wanted))

  // Jumlah halaman bertambah setelah detail dimuat; halaman yang sedang dibaca tetap terbuka.
  const shown = useRef<{ team: string | null; ready: boolean; page?: string }>({ team: null, ready: false })
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { team: key, ready: found !== null, page: current?.key }
    if (before.team !== key || before.ready === (found !== null) || !before.page || before.page === current?.key) return
    shown.current.page = before.page
    goPage(indexOf(before.page))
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
      <button type="button" className="pillbtn" aria-pressed={current?.key.startsWith('rotation')} onClick={() => showPage(0)}>{t.details.rotation}</button>
      <button type="button" className="pillbtn" aria-pressed={current?.key === 'about'} onClick={() => goTo('about')}>{t.details.about}</button>
    </>
  )
  return pages.map(({ key: page, title, right }) => ({ key: `${key} ${page}`, title, left, right }))
}
