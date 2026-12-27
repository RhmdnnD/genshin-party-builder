import { useEffect, useMemo, useState } from 'react'
import type { GameData } from '../../data'
import { useLang } from '../../i18n/lang'
import { ELEMENTS, type Element } from '../../shared/schema'
import { chunk, type Page } from '../book/Book'
import { Search } from '../book/ornaments'
import { Divider, ElementIcon, Item, Notice } from '../book/parts'
import { useOnePage } from '../book/layout'
import type { Nav } from '../book/useNavigation'
import { MAX_STARS } from '../accountStore'
import type { Accounts } from '../useAccounts'
import { patchIndex } from '../../shared/versions'
import { useReturnFocus } from '../useReturnFocus'
import { AccountButton, OwnedSummary } from './AccountButton'

const PER_PAGE = 40
const PER_SINGLE_PAGE = 20

type Props = { data: GameData; accounts: Accounts; nav: Nav }
export function useRosterPages({ data, accounts, nav }: Props): Page[] {
  const { t } = useLang()
  const { current, canSave, toggleOwned, toggleStar, empty } = accounts
  const [query, setQuery] = useState('')
  const [element, setElement] = useState<Element | null>(null)
  const [clearing, setClearing] = useState(false)
  const onePage = useOnePage()
  const [tools, setTools] = useState(false)
  // Pencarian milik satu akun, dan konfirmasi hanya berlaku selama halaman ini terbuka.
  useEffect(() => {
    setQuery('')
    setElement(null)
  }, [current.id])
  useEffect(() => setClearing(false), [current.id, nav.tab, nav.accounts])
  useReturnFocus(clearing ? 'kosongkan' : null)

  // Yang dimiliki di depan, lalu bintang 5, lalu rilis terbaru. Yang dimiliki hanya dihitung saat halaman ini dibuka, supaya karakter tidak melompat ketika dicentang.
  const order = useMemo(() => {
    const first = new Set(current.owned)
    return [...data.characters.values()]
      .sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)) || b.rarity - a.rarity || patchIndex(b.version) - patchIndex(a.version) || a.name.localeCompare(b.name))
  }, [data, current.id, nav.tab])

  const owned = new Set(current.owned)
  const starred = new Set(current.starred)
  const full = starred.size >= MAX_STARS
  const words = query.trim().toLowerCase()
  const visible = order.filter(c => c.name.toLowerCase().includes(words) && (!element || c.element === element))
  const filter = (apply: () => void) => {
    apply()
    nav.goPage(0)
  }

  const left = (
    <>
      <OwnedSummary accounts={accounts} data={data} heading={<AccountButton accounts={accounts} nav={nav} />} />
      {!canSave && <Notice>{t.roster.blocked}</Notice>}
      <Divider>{t.roster.elements}</Divider>
      <div className="els" role="group" aria-label={t.roster.filter}>
        {ELEMENTS.map(e => (
          <button key={e} type="button" aria-pressed={element === e} onClick={() => filter(() => setElement(element === e ? null : e))}>
            <ElementIcon element={e} label={e} />
          </button>
        ))}
      </div>
      {onePage && (
        <button
          type="button" className="tools" aria-label={t.roster.tools} aria-expanded={tools}
          onClick={() => { setTools(!tools); setClearing(false); filter(() => setQuery('')) }}
        >
          <Search />
        </button>
      )}
      {(!onePage || tools) && <input
        autoFocus={onePage} type="search" aria-label={t.roster.search} placeholder={t.roster.search}
        value={query} onChange={e => filter(() => setQuery(e.target.value))}
      />}
      {clearing ? (
        <div className="panel-form" role="group" aria-label={t.roster.clear}>
          <p className="problem">{t.roster.confirmClear(current.name)}</p>
          <button type="button" className="pillbtn" data-danger onClick={() => { empty(); setClearing(false) }}>{t.roster.yesClear}</button>
          <button type="button" className="pillbtn" data-plain autoFocus onClick={() => setClearing(false)}>{t.common.cancel}</button>
        </div>
      ) : (!onePage || tools) && (
        <button type="button" className="pillbtn" data-plain id="buka-kosongkan" onClick={() => setClearing(true)}>{t.roster.clear}</button>
      )}
      <p className="foot">{t.roster.stars(starred.size, MAX_STARS)}</p>
      <p className="foot" role="status">{full ? t.roster.full(MAX_STARS) : t.roster.hint}</p>
    </>
  )

  return chunk(visible, onePage ? PER_SINGLE_PAGE : PER_PAGE).map((characters, i) => ({
    key: `roster-${i}`, title: t.roster.page(i + 1), left,
    right: characters.length === 0 ? <p className="empty">{t.roster.noMatch}</p> : (
      <ul className="cgrid">
        {characters.map(c => (
          <li key={c.id}>
            <Item character={c} button={{ role: 'checkbox', on: owned.has(c.id), onClick: () => toggleOwned(c.id) }} />
            {owned.has(c.id) && (
              <button type="button" className="star" aria-pressed={starred.has(c.id)} aria-label={t.roster.prioritize(c.name)}
                aria-disabled={full && !starred.has(c.id)} onClick={() => toggleStar(c.id)}
              >
                {starred.has(c.id) ? '★' : '☆'}
              </button>
            )}
          </li>
        ))}
      </ul>
    ),
  }))
}
