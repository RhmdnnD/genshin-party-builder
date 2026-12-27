import type { ReactNode } from 'react'
import type { GameData } from '../../data'
import { useLang } from '../../i18n/lang'
import { Medal, Segments } from '../book/parts'
import type { Nav } from '../book/useNavigation'
import { countPeople } from '../people'
import type { Accounts } from '../useAccounts'

export function AccountButton({ accounts, nav }: { accounts: Accounts; nav: Nav }) {
  const { t } = useLang()
  const { name } = accounts.current
  return <button type="button" className="acc" aria-label={t.accounts.change(name)} onClick={nav.openAccounts}>{name}<i aria-hidden="true">⇄</i></button>
}

/** Bagian atas panel kiri: nama akun dan jumlah karakternya. */
export function OwnedSummary({ accounts, data, heading }: { accounts: Accounts; data: GameData; heading: ReactNode }) {
  const { t } = useLang()
  const owned = countPeople(accounts.current.owned, data)
  const total = countPeople([...data.characters.keys()], data)
  return (
    <>
      {heading}
      <Medal><span className="sr">{t.roster.owned(owned)}</span><b aria-hidden="true">{owned}/{total}</b></Medal>
      <Segments value={owned} total={total} />
    </>
  )
}
