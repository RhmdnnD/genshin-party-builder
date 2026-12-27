import { render, screen } from '@testing-library/react'
import { ACCOUNT_PREFIX, LAST_KEY, loadAccounts, type Account } from '../../src/ui/accountStore'
import { App } from '../../src/ui/App'
import type { GameData } from '../../src/data'
import type { Lang } from '../../src/i18n/messages'
import type { Mode } from '../../src/shared/schema'
import { defaultRoster } from '../../src/ui/rosterStore'

type Seed = Partial<Pick<Account, 'name' | 'owned' | 'starred' | 'created' | 'pins'>>
/** Menyimpan satu akun langsung ke penyimpanan. */
export function seed(id: string, { name = id, owned = defaultRoster().owned, starred = [], created = 1, pins = {} }: Seed = {}) {
  localStorage.setItem(ACCOUNT_PREFIX + id, JSON.stringify({ version: 1, name, created, owned, starred, pins }))
}
export const useLast = (account: string, mode: Mode) => localStorage.setItem(LAST_KEY, JSON.stringify({ account, mode }))
export const stored = (id: string) => loadAccounts(localStorage).find(a => a.id === id)
export const raw = (id: string) => localStorage.getItem(ACCOUNT_PREFIX + id)

type Options = { data?: GameData; today?: string; lang?: Lang }
export const open = ({ data, today = '2027-01-05', lang = 'id' }: Options = {}) => render(<App data={data} today={today} lang={lang} />)

export const tab = (name: string) => screen.getByRole('tab', { name })
export const button = (name: string | RegExp) => screen.getByRole('button', { name })
export const box = (name: string) => screen.getByRole('checkbox', { name })
export const next = () => button('Halaman berikutnya')
