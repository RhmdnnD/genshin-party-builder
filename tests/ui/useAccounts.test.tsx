// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { ACCOUNT_PREFIX, loadAccounts } from '../../src/ui/accountStore'
import { defaultRoster, STORAGE_KEY } from '../../src/ui/rosterStore'
import { useAccounts } from '../../src/ui/useAccounts'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const open = () => renderHook(() => useAccounts('Akun 1')).result
const raw = (id: string) => localStorage.getItem(ACCOUNT_PREFIX + id)
const saved = (name: string) => loadAccounts(localStorage).find(a => a.name === name)!
const travelers = defaultRoster().owned

test('akun baru kosong, langsung dipakai, dan akun pertama tidak berubah', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultRoster(), owned: ['hu-tao'], starred: ['hu-tao'] }))
  const hook = open()
  const first = hook.current.current.id
  const before = raw(first)
  act(() => hook.current.add(' Asia '))
  expect(hook.current.current).toMatchObject({ name: 'Asia', owned: travelers, starred: [] })
  act(() => hook.current.toggleOwned('keqing'))
  expect(raw(first)).toBe(before)
  act(() => hook.current.select(first))
  expect(hook.current.current.owned).toEqual(['hu-tao'])
})

test('ganti nama, kosongkan, dan hapus hanya mengubah akun yang dipakai', () => {
  const hook = open()
  const first = hook.current.current.id
  act(() => hook.current.toggleStar('hu-tao'))
  const before = raw(first)
  act(() => hook.current.add('Asia'))
  const second = hook.current.current.id
  act(() => hook.current.rename('Eropa'))
  expect(hook.current.current.name).toBe('Eropa')
  act(() => hook.current.toggleStar('keqing'))
  act(() => hook.current.empty())
  expect(hook.current.current).toMatchObject({ name: 'Eropa', owned: travelers, starred: [] })
  expect(raw(first)).toBe(before)
  act(() => hook.current.remove())
  expect(raw(second)).toBeNull()
  expect(raw(first)).toBe(before)
  expect(hook.current.current.id).toBe(first)
})

test('akun terakhir tidak bisa dihapus', () => {
  const hook = open()
  act(() => hook.current.remove())
  expect(hook.current.accounts).toHaveLength(1)
  expect(raw(hook.current.current.id)).not.toBeNull()
})

test('akun dan mode terakhir dibuka lagi', () => {
  const hook = open()
  act(() => hook.current.add('Asia'))
  act(() => hook.current.setMode('so'))
  cleanup()
  const again = open()
  expect(again.current.current.name).toBe('Asia')
  expect(again.current.mode).toBe('so')
})

test('dua tab di akun berbeda menyimpan perubahannya sendiri', () => {
  const one = open()
  act(() => one.current.add('Asia'))
  const two = open()
  act(() => two.current.select(two.current.accounts[0]!.id))
  act(() => one.current.toggleOwned('keqing'))
  act(() => two.current.toggleOwned('hu-tao'))
  act(() => one.current.toggleOwned('fischl'))
  expect(saved('Asia').owned).toEqual([...travelers, 'keqing', 'fischl'])
  expect(saved('Akun 1').owned).toEqual([...travelers, 'hu-tao'])
  expect(one.current.current.name).toBe('Asia')
})

test('dua tab di akun yang sama tidak saling menimpa', () => {
  const one = open()
  const two = open()
  act(() => one.current.toggleOwned('keqing'))
  act(() => two.current.toggleOwned('hu-tao'))
  expect(saved('Akun 1').owned).toEqual([...travelers, 'keqing', 'hu-tao'])
})

test('akun yang dihapus tab lain tidak hidup lagi', () => {
  const hook = open()
  act(() => hook.current.add('Asia'))
  const { id } = hook.current.current
  localStorage.removeItem(ACCOUNT_PREFIX + id)
  act(() => hook.current.toggleOwned('keqing'))
  expect(raw(id)).toBeNull()
  expect(hook.current.current.name).toBe('Akun 1')
  expect(hook.current.current.owned).not.toContain('keqing')
})

test('perubahan dan akun baru dari tab lain ikut terbaca', () => {
  const hook = open()
  localStorage.setItem(`${ACCOUNT_PREFIX}lain`, JSON.stringify({ version: 1, name: 'Lain', created: 5, owned: ['hu-tao'], starred: [] }))
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: `${ACCOUNT_PREFIX}lain` })))
  expect(hook.current.accounts.map(a => a.name)).toEqual(['Akun 1', 'Lain'])
  expect(hook.current.current.name).toBe('Akun 1')
})

test('semua simpanan dibersihkan dari tab lain: web tetap punya akun', () => {
  const hook = open()
  localStorage.clear()
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })))
  expect(hook.current.accounts).toHaveLength(1)
  act(() => hook.current.toggleOwned('hu-tao'))
  expect(saved('Akun 1').owned).toContain('hu-tao')
})

test('bintang ikut mencentang, hapus centang ikut menghapus bintang, ID tak dikenal tetap ada', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultRoster(), owned: ['karakter-hilang'] }))
  const hook = open()
  act(() => hook.current.toggleStar('hu-tao'))
  expect(saved('Akun 1')).toMatchObject({ owned: ['karakter-hilang', 'hu-tao'], starred: ['hu-tao'] })
  act(() => hook.current.toggleOwned('hu-tao'))
  expect(saved('Akun 1')).toMatchObject({ owned: ['karakter-hilang'], starred: [] })
})

test('penyimpanan diblokir: semua aksi tetap bekerja di memori', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir') })
  const hook = open()
  expect(hook.current.canSave).toBe(false)
  act(() => hook.current.toggleOwned('hu-tao'))
  act(() => hook.current.toggleOwned('xingqiu'))
  act(() => hook.current.add('Asia'))
  act(() => hook.current.setMode('it'))
  expect(hook.current.accounts).toHaveLength(2)
  expect(hook.current.mode).toBe('it')
  act(() => hook.current.remove())
  expect(hook.current.current.owned).toEqual([...travelers, 'hu-tao', 'xingqiu'])
})
