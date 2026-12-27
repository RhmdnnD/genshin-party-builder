import type { ReactNode } from 'react'
import { seasonState } from '../../data'
import type { RankedTeam } from '../../engine/rank'
import type { Engine, Request, Result } from '../../engine/recommend'
import { useLang } from '../../i18n/lang'
import type { Messages } from '../../i18n/messages'
import type { Boss } from '../../shared/schema'
import { chunk, type Page } from '../book/Book'
import { Divider, ElementIcon, Items, Notice, Row } from '../book/parts'
import { useOnePage } from '../book/layout'
import type { Nav } from '../book/useNavigation'
import { nameOf, namesOf } from '../labels'
import { countPeople } from '../people'
import type { Accounts } from '../useAccounts'
import { AccountButton, OwnedSummary } from './AccountButton'
import { withoutPin } from './choices'
import { charactersOf, faceOf, GuideLink, keyOf, labelOf, newestFirst, titleOf, type FoundTeam } from './teams'

const PER_PAGE = 5
const PER_SINGLE_PAGE = 4
const MIN_ROSTER = 4
const VISIONARY_CAST = 22

export function bossHint({ favoredElements, favoredReactions, resistedElements }: Boss, t: Messages): string {
  const favored = [...favoredElements, ...favoredReactions]
  return [
    favored.length > 0 && t.season.favored(favored.join(', ')),
    resistedElements.length > 0 && t.season.resisted(resistedElements.join(', ')),
  ].filter(Boolean).join(' · ')
}

type Props = { engine: Engine; req: Request; result: Result | null; accounts: Accounts; nav: Nav }
export function useTeamListPages({ engine: { data }, req, result, accounts, nav }: Props): Page[] {
  const { t, formatDate } = useLang()
  const perPage = useOnePage() ? PER_SINGLE_PAGE : PER_PAGE
  if (!result) return []
  const { mode, today } = req
  const starred = new Set(req.starred)
  const season = mode === 'so' || mode === 'it' ? data.season[mode] : null
  const active = season !== null && !result.seasonStale && seasonState(season, today) === 'active'

  const status = (team: RankedTeam): ReactNode => {
    const picks = charactersOf(team.members.filter((_, i) => team.generic[i]), data).map(c => c.name)
    return (
      <>
        {team.origin === 'auto' ? t.teams.origins.auto
          : team.substitutions.some(s => !s.generic) ? t.teams.withSubstitute
            : !result.seasonStale && t.teams.fits[team.fit.tier]}
        {picks.length > 0 && <small>{t.teams.ourPicks(picks.join(', '))}</small>}
      </>
    )
  }
  const face = (team: RankedTeam) => data.characters.get(faceOf(team, starred)) ?? null
  const row = ({ team, pinned, ...slot }: Omit<FoundTeam, 'team'> & { team: RankedTeam | null; pinned?: boolean }) => {
    const pill = labelOf(slot, mode, data, t)
    const hint = slot.boss !== null && !result.seasonStale ? bossHint(data.season.so.bosses[slot.boss]!, t) : ''
    if (!team) return <Row key={pill} character={null} title={t.teams.emptySlot} pill={pill} note={hint} />
    return (
      <Row
        key={pill} character={face(team)} title={titleOf(team, data, t)} pill={pill} note={hint}
        items={<Items characters={charactersOf(team.members, data)} starred={starred} />}
        end={pinned ? <>{t.choice.yours}<small>{status(team)}</small></> : status(team)} onClick={() => nav.openTeam(keyOf(team))}
      />
    )
  }

  const people = countPeople(req.owned, data)
  const hasTeam = result.slots.some(s => s.team)
  const nearly = result.nearlyComplete
  const listPages: ReactNode[] = hasTeam
    ? chunk([
      ...result.slots.map(({ team, boss, pinned }, i) => row({ team, boss, pinned, label: { kind: 'main', n: i + 1 } })),
      ...result.alternatives.map((team, i) => row({ team, boss: null, label: { kind: 'alternative', n: i + 1 } })),
    ], perPage).map(rows => <ul className="rows">{rows}</ul>)
    : [
      <div className="empty">
        <p>{people < MIN_ROSTER ? t.teams.tooFew(MIN_ROSTER) : t.teams.none}</p>
        <button type="button" className="pillbtn" onClick={() => nav.goTab('roster')}>{t.teams.openRoster}</button>
        {nearly.length > 0 && <button type="button" className="pillbtn" data-plain onClick={() => nav.goPage(1)}>{t.teams.nearly}</button>}
      </div>,
    ]
  const nearlyPages = nearly.length === 0 ? [] : chunk(nearly.map(({ team, missing }) => (
    <Row
      key={keyOf(team)} character={data.characters.get(missing) ?? null} title={titleOf(team, data, t)} pill={t.teams.missing(nameOf(missing, data))}
      items={<Items characters={charactersOf(team.members, data)} starred={starred} missing={missing} />}
      end={team.sources.length > 0 && <GuideLink source={[...team.sources].sort(newestFirst)[0]!} data={data} />}
    />
  )), perPage).map(rows => <ul className="rows">{rows}</ul>)
  const seasonPage = listPages.length + nearlyPages.length

  const favorites = charactersOf(req.starred, data)
  const left = (
    <>
      <OwnedSummary accounts={accounts} data={data} heading={<AccountButton accounts={accounts} nav={nav} />} />
      <Divider>{t.teams.favorites}</Divider>
      {favorites.length > 0 ? <Items characters={favorites} /> : <p className="quiet">{t.teams.noFavorites}</p>}
      <div className="foot">
        {result.unusedPins.length > 0 && (
          <>
            {result.unusedPins.map(({ members }) => {
              const missing = members.filter(id => !req.owned.includes(id))
              return <Notice key={members.join()}>{missing.length > 0 ? t.choice.notOwned(namesOf(missing, data)) : t.choice.unavailable(namesOf(members, data))}</Notice>
            })}
            <button
              type="button" className="pillbtn" data-plain
              onClick={() => accounts.setPins(mode, result.unusedPins.reduce((pins, p) => withoutPin(pins, p.members), accounts.current.pins[mode] ?? []))}
            >
              {t.choice.forget}
            </button>
          </>
        )}
        {mode === 'sa' && result.unusedPins.length === 0 && <p>{t.season.abyss}</p>}
        {season && seasonState(season, today) === 'upcoming' && <Notice>{t.season.upcoming(formatDate(season.start))}</Notice>}
        {season && result.seasonStale && seasonState(season, today) !== 'upcoming' && <Notice>{t.season.stale}</Notice>}
        {active && mode === 'so' && <p>{t.season.until(formatDate(season.end))}</p>}
        {active && mode === 'it' && (
          <>
            <p>{t.season.eligible(result.itEligible ?? 0, VISIONARY_CAST)}</p>
            <button type="button" className="pillbtn" onClick={() => nav.goPage(seasonPage)}>{t.season.info}</button>
          </>
        )}
      </div>
    </>
  )

  const group = (title: string, ids: string[]) => (
    <section className="block" role="group" aria-label={title}><h3>{title}</h3><div><Items characters={charactersOf(ids, data)} /></div></section>
  )
  const { elements, end, opening, guests } = data.season.it
  return [
    ...listPages.map((right, i) => ({ key: `${mode}-${i}`, title: t.teams.list, left, right })),
    ...nearlyPages.map((right, i) => ({ key: `${mode}-nearly-${i}`, title: t.teams.nearly, left, right })),
    ...(active && mode === 'it' ? [{
      key: 'season', title: t.season.info, left, right: (
        <div className="blocks">
          <section className="block" role="group" aria-label={t.season.elements(formatDate(end))}>
            <h3>{t.season.elements(formatDate(end))}</h3>
            <ul className="people">{elements.map(e => <li key={e}><ElementIcon element={e} />{e}</li>)}</ul>
          </section>
          {group(t.season.opening, opening)}
          {group(t.season.guests, guests)}
          <p className="source">{t.season.eligible(result.itEligible ?? 0, VISIONARY_CAST)}</p>
          <p className="source">{t.season.levels}</p>
        </div>
      ),
    }] : []),
  ]
}
