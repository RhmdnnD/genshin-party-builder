import { useEffect, useId, useState, type FormEvent } from 'react'
import type { GameData } from '../../data'
import { useLang } from '../../i18n/lang'
import { checkName, type Account, type NameProblem } from '../accountStore'
import { chunk, type Page } from '../book/Book'
import { Divider, Items, Row } from '../book/parts'
import { useOnePage } from '../book/layout'
import type { Nav } from '../book/useNavigation'
import { countPeople } from '../people'
import type { Accounts } from '../useAccounts'
import { useReturnFocus } from '../useReturnFocus'
import { OwnedSummary } from './AccountButton'

const PER_PAGE = 5
const PER_SINGLE_PAGE = 4
const SAMPLE = 4

type NameFormProps = { initial: string; others: readonly Account[]; onSave(name: string): void; onCancel(): void }
function NameForm({ initial, others, onSave, onCancel }: NameFormProps) {
  const { t } = useLang()
  const id = useId()
  const [name, setName] = useState(initial)
  const [problem, setProblem] = useState<NameProblem | null>(null)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = checkName(name, others)
    setProblem(found)
    if (!found) onSave(name)
  }
  return (
    <form className="panel-form" onSubmit={submit}>
      <label htmlFor={id}>{t.accounts.name}</label>
      <input
        id={id} type="text" autoFocus autoComplete="off" value={name} onChange={e => setName(e.target.value)}
        aria-invalid={problem !== null} aria-describedby={problem ? `${id}-p` : undefined}
      />
      {problem && <p className="problem" role="alert" id={`${id}-p`}>{t.accounts.problems[problem]}</p>}
      <button type="submit" className="pillbtn">{t.common.save}</button>
      <button type="button" className="pillbtn" data-plain onClick={onCancel}>{t.common.cancel}</button>
    </form>
  )
}

type Props = { data: GameData; accounts: Accounts; nav: Nav }
export function useAccountPages({ data, accounts, nav }: Props): Page[] {
  const { t } = useLang()
  const perPage = useOnePage() ? PER_SINGLE_PAGE : PER_PAGE
  const { accounts: list, current, select, add, rename, remove } = accounts
  const [task, setTask] = useState<'tambah' | 'nama' | 'hapus' | null>(null)
  useEffect(() => setTask(null), [nav.accounts])
  useReturnFocus(nav.accounts ? task : null)

  const done = () => setTask(null)
  const left = (
    <>
      <OwnedSummary accounts={accounts} data={data} heading={<p className="name">{current.name}</p>} />
      {task === 'tambah' && <NameForm key="tambah" initial="" others={list} onCancel={done} onSave={name => { add(name); nav.goTab('roster') }} />}
      {task === 'nama' && (
        <NameForm key="nama" initial={current.name} others={list.filter(a => a !== current)} onCancel={done} onSave={name => { rename(name); done() }} />
      )}
      {task === 'hapus' && (
        <div className="panel-form" role="group" aria-label={t.accounts.remove}>
          <p className="problem">{t.accounts.confirmRemove(current.name, countPeople(current.owned, data))}</p>
          <button type="button" className="pillbtn" data-danger onClick={() => { remove(); done() }}>{t.accounts.yesRemove}</button>
          <button type="button" className="pillbtn" data-plain autoFocus onClick={done}>{t.common.cancel}</button>
        </div>
      )}
      {task === null && (
        <>
          <Divider>{t.accounts.current}</Divider>
          <button type="button" className="pillbtn" id="buka-nama" onClick={() => setTask('nama')}>{t.accounts.rename}</button>
          <button type="button" className="pillbtn" id="buka-hapus" disabled={list.length < 2} onClick={() => setTask('hapus')}>{t.accounts.remove}</button>
        </>
      )}
      <p className="foot">{t.accounts.separate}</p>
      <p className="foot">{t.accounts.local}</p>
    </>
  )

  const row = (account: Account) => {
    const known = [...new Set([...account.starred, ...account.owned])].flatMap(id => data.characters.get(id) ?? [])
    const active = account.id === current.id
    return (
      <Row
        key={account.id} character={known[0] ?? null} title={account.name} pill={t.accounts.characters(countPeople(account.owned, data))}
        items={<Items characters={known.slice(0, SAMPLE)} starred={new Set(account.starred)} />}
        end={active ? t.accounts.current : t.accounts.use}
        onClick={() => { select(account.id); nav.goTab(nav.tab) }}
      />
    )
  }
  const plus = (
    <li key="tambah"><button type="button" className="row plus" id="buka-tambah" onClick={() => setTask('tambah')}><span aria-hidden="true">+&nbsp;</span>{t.accounts.add}</button></li>
  )
  return chunk([...list.map(row), plus], perPage).map((rows, i) => ({
    key: `accounts-${i}`, title: t.accounts.title, left, right: <ul className="rows">{rows}</ul>,
  }))
}
