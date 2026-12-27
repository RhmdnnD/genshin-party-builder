import type { ReactNode } from 'react'
import type { GameData } from '../../data'
import type { PureTeam } from '../../engine/expand'
import type { GachaAdvice } from '../../engine/gacha'
import { useLang } from '../../i18n/lang'
import { MODES, type Mode } from '../../shared/schema'
import type { Page } from '../book/Book'
import { Divider, Items, Row } from '../book/parts'
import type { Nav } from '../book/useNavigation'
import { nameOf } from '../labels'
import type { Accounts } from '../useAccounts'
import { AccountButton } from './AccountButton'
import { charactersOf, titleOf } from './teams'

type Props = {
  /** null jika halaman ini tidak tampil. */
  advice: GachaAdvice | null
  /** Ada bintang, dan ada bintang yang boleh dipakai di mode ini. */
  stars: 'none' | 'ineligible' | 'usable'
  mode: Mode
  onMode(mode: Mode): void
  data: GameData
  starred: Set<string>
  accounts: Accounts
  nav: Nav
}
export function useGachaPages({ advice, stars, mode, onMode, data, starred, accounts, nav }: Props): Page[] {
  const { t } = useLang()
  if (!advice) return []
  const left = (
    <>
      <AccountButton accounts={accounts} nav={nav} />
      <Divider>{t.gacha.mode}</Divider>
      <div className="modes" role="group" aria-label={t.gacha.mode}>
        {MODES.map(m => (
          <button key={m} type="button" className="pillbtn" aria-pressed={m === mode} onClick={() => onMode(m)}>{t.tabs[m]}</button>
        ))}
      </div>
      <p className="foot">{t.gacha.noBanner}</p>
      <p className="foot">{t.gacha.flex}</p>
    </>
  )
  const row = (id: string, team: PureTeam, reasons: string[], end?: ReactNode) => {
    const character = data.characters.get(id)!
    return (
      <Row
        key={id} character={character} title={character.name} pill={`${character.rarity}★`}
        note={reasons.map(reason => <span key={reason}>{reason}</span>)}
        items={<Items characters={charactersOf(team.members, data)} starred={starred} missing={id} />} end={end}
      />
    )
  }
  const list = (rows: ReactNode[], empty: string) => rows.length > 0 ? <ul className="rows">{rows}</ul> : <p className="empty">{empty}</p>
  return [
    {
      key: 'strengthen', title: t.gacha.strengthen, left,
      right: list(advice.strengthen.map(({ id, helps }) => row(id, helps[0]!.team, helps.map(({ starId, team, replaces }) =>
        t.gacha.completes(team.name, nameOf(starId, data), replaces && nameOf(replaces, data))))), t.gacha.empty[stars]),
    },
    {
      key: 'unlock', title: t.gacha.unlock, left,
      right: list(advice.unlock.map(({ id, count, examples }) =>
        row(id, examples[0]!, [[...new Set(examples.map(team => titleOf(team, data, t)))].join(' · ')], t.gacha.newTeams(count))), t.gacha.noUnlock),
    },
  ]
}
