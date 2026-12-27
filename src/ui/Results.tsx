import { useMemo } from 'react'
import { seasonState } from '../data'
import { personOf } from '../engine/expand'
import { adviseGacha } from '../engine/gacha'
import type { Engine, Request, Result } from '../engine/recommend'
import type { Boss } from '../shared/schema'
import { GachaAdvice } from './GachaAdvice'
import { formatDate, namesOf } from './labels'
import { RESULTS_ID, tabId } from './ModeTabs'
import { GuideLinks, OurPicks, TeamCard, TeamMembers } from './TeamCard'

const MIN_ROSTER = 4
const VISIONARY_CAST = 22

function SeasonNote({ engine: { data }, req, result }: { engine: Engine; req: Request; result: Result }) {
  if (req.mode === 'sa') return <p className="hint">Diurutkan dari pemakaian tiap karakter, bukan data tim.</p>
  if (req.mode === 'exploration') return null
  const season = data.season[req.mode]
  if (seasonState(season, req.today) === 'upcoming') {
    return <p className="notice">Musim ini mulai {formatDate(season.start)}. Sampai saat itu, tim tidak diurutkan menurut syarat musim.</p>
  }
  if (result.seasonStale) return <p className="notice">Data musim ini belum diperbarui</p>
  if (req.mode === 'so') return <p className="hint">Musim sampai {formatDate(season.end)}.</p>
  const { elements, opening, guests } = data.season.it
  return (
    <div className="hint">
      <p>{result.itEligible} dari {VISIONARY_CAST} karakter untuk Visionary Mode. Level 70 tidak diperiksa.</p>
      <p>Elemen sampai {formatDate(season.end)}: {elements.join(', ')}</p>
      <p>Opening characters: {namesOf(opening, data)}</p>
      <p>Special guests: {namesOf(guests, data)}</p>
    </div>
  )
}

function bossHint({ favoredElements, favoredReactions, resistedElements }: Boss): string | null {
  const favored = [...favoredElements, ...favoredReactions]
  const parts = [
    favored.length > 0 && `Disarankan: ${favored.join(', ')}`,
    resistedElements.length > 0 && `Menahan: ${resistedElements.join(', ')}`,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}

export function Results({ engine, req }: { engine: Engine; req: Request }) {
  const { data } = engine
  const result = useMemo(() => engine.recommend(req), [engine, req])
  const advice = useMemo(() => adviseGacha(engine, req), [engine, req])
  const starred = useMemo(() => new Set(req.starred), [req])

  const people = new Set(req.owned.filter(id => data.characters.has(id)).map(personOf)).size
  const hasTeam = result.slots.some(s => s.team)
  const usable = engine.usable(req)
  const stars = req.starred.length === 0 ? 'none' : req.starred.some(id => usable.has(id)) ? 'usable' : 'ineligible'
  const shared = { showFit: !result.seasonStale, starred, data, today: req.today }

  return (
    <div className="results" role="tabpanel" id={RESULTS_ID} aria-labelledby={tabId(req.mode)}>
      <SeasonNote engine={engine} req={req} result={result} />
      {people < MIN_ROSTER && <p className="prompt">Centang minimal {MIN_ROSTER} karakter untuk membuat tim.</p>}
      {people >= MIN_ROSTER && !hasTeam && (
        <p className="prompt">Belum ada tim KQM yang lengkap dari karakter ini.</p>
      )}
      {hasTeam && (
        <div className="teams">
          {result.slots.map(({ boss, team }, i) => (
            <TeamCard
              key={i} label={boss !== null ? data.season.so.bosses[boss]!.name : req.mode === 'exploration' ? 'Tim utama' : `Tim ${i + 1}`} team={team} {...shared}
              hint={req.mode === 'so' && !result.seasonStale ? bossHint(data.season.so.bosses[i]!) : null}
            />
          ))}
        </div>
      )}
      {result.alternatives.length > 0 && (
        <section aria-labelledby="alternatives-title">
          <h2 id="alternatives-title">Alternatif</h2>
          <div className="teams">
            {result.alternatives.map((team, i) => (
              <TeamCard key={team.members.join()} label={`Alternatif ${i + 1}`} team={team} {...shared} />
            ))}
          </div>
        </section>
      )}
      {result.nearlyComplete.length > 0 && (
        <section aria-labelledby="nearly-title">
          <h2 id="nearly-title">Hampir jadi</h2>
          <ul className="teams">
            {result.nearlyComplete.map(({ team, missing }) => (
              <li key={team.members.join()} className="team">
                <p className="team-head">
                  <strong>Kurang {namesOf([missing], data)}</strong>
                  {team.name && <span className="team-name">{team.name}</span>}
                </p>
                <TeamMembers members={team.members} missing={missing} starred={starred} data={data} />
                <OurPicks team={team} data={data} />
                <div className="origin"><GuideLinks sources={team.sources} data={data} today={req.today} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <GachaAdvice advice={advice} stars={stars} data={data} />
    </div>
  )
}
