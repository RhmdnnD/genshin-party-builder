// @vitest-environment jsdom
import { ACCOUNT_PREFIX, checkName, loadAccounts, openAccounts, type Account } from '../../src/ui/accountStore'
import { defaultRoster, STORAGE_KEY } from '../../src/ui/rosterStore'

beforeEach(() => localStorage.clear())
const keys = () => Object.keys(localStorage).filter(k => k.startsWith(ACCOUNT_PREFIX)).sort()
const put = (id: string, name: string, created: number, owned: string[] = []) =>
  localStorage.setItem(ACCOUNT_PREFIX + id, JSON.stringify({ version: 1, name, created, owned, starred: [] }))

test('simpanan lama menjadi akun pertama dan tidak diubah', () => {
  const old = JSON.stringify({ version: 1, owned: ['hu-tao', 'xingqiu'], starred: ['hu-tao'], mode: 'it' })
  localStorage.setItem(STORAGE_KEY, old)
  const opened = openAccounts(localStorage, 'Akun 1')
  expect(opened.accounts).toMatchObject([{ name: 'Akun 1', owned: ['hu-tao', 'xingqiu'], starred: ['hu-tao'] }])
  expect(opened).toMatchObject({ mode: 'it', canSave: true, currentId: opened.accounts[0]!.id })
  expect(localStorage.getItem(STORAGE_KEY)).toBe(old)
  // Tab kedua yang dibuka bersamaan mendapat akun yang sama, bukan akun kembar.
  expect(openAccounts(localStorage, 'Account 1').accounts).toEqual(opened.accounts)
  expect(keys()).toHaveLength(1)
})

test('tanpa simpanan: satu akun dengan tujuh Traveler dan mode SA', () => {
  const { accounts, mode } = openAccounts(localStorage, 'Akun 1')
  expect(accounts).toMatchObject([{ owned: defaultRoster().owned, starred: [] }])
  expect(mode).toBe('sa')
})

test('akun rusak dilewati tanpa dihapus', () => {
  put('b', 'Kedua', 2)
  put('a', 'Pertama', 1)
  localStorage.setItem(`${ACCOUNT_PREFIX}rusak`, '{')
  expect(loadAccounts(localStorage).map(a => a.name)).toEqual(['Pertama', 'Kedua'])
  expect(localStorage.getItem(`${ACCOUNT_PREFIX}rusak`)).toBe('{')
})

test('semua akun rusak: dibuat akun baru, yang rusak dibiarkan', () => {
  localStorage.setItem(`${ACCOUNT_PREFIX}pertama`, '{')
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultRoster(), owned: ['hu-tao'] }))
  expect(openAccounts(localStorage, 'Akun 1').accounts).toMatchObject([{ owned: defaultRoster().owned }])
  expect(localStorage.getItem(`${ACCOUNT_PREFIX}pertama`)).toBe('{')
  expect(keys()).toHaveLength(2)
})

test('ID ganda dan bintang tanpa centang dirapikan', () => {
  localStorage.setItem(`${ACCOUNT_PREFIX}a`, JSON.stringify({ version: 1, name: 'A', created: 1, owned: ['x', 'x'], starred: ['x', 'y'] }))
  expect(loadAccounts(localStorage)[0]).toMatchObject({ owned: ['x'], starred: ['x'] })
})

test('penyimpanan diblokir tidak merusak web', () => {
  expect(openAccounts(null, 'Akun 1')).toMatchObject({ canSave: false, mode: 'sa', accounts: [{ name: 'Akun 1' }] })
  const broken = { get length() { throw new Error('diblokir') } } as unknown as Storage
  expect(openAccounts(broken, 'Akun 1')).toMatchObject({ canSave: false, accounts: [{ name: 'Akun 1' }] })
})

test('nama akun', () => {
  const others = [{ name: 'Akun 1' }] as Account[]
  expect(checkName('', others)).toBe('empty')
  expect(checkName('  ', others)).toBe('empty')
  expect(checkName('a'.repeat(21), others)).toBe('long')
  expect(checkName('a'.repeat(20), others)).toBeNull()
  expect(checkName(' akun 1 ', others)).toBe('taken')
  expect(checkName('Asia', others)).toBeNull()
})

test('paling banyak tiga andalan; simpanan lama yang lebih memakai tiga yang pertama', () => {
  const ids = ['hu-tao', 'xingqiu', 'zhongli', 'albedo', 'bennett']
  localStorage.setItem(`${ACCOUNT_PREFIX}a`, JSON.stringify({ version: 1, name: 'A', created: 1, owned: ids, starred: ids }))
  expect(loadAccounts(localStorage)[0]!.starred).toEqual(ids.slice(0, 3))
  expect(loadAccounts(localStorage)[0]!.owned).toEqual(ids)
  localStorage.clear()
  localStorage.setItem('party-builder:roster', JSON.stringify({ version: 1, owned: ids, starred: ids, mode: 'sa' }))
  expect(openAccounts(localStorage, 'Akun 1').accounts[0]!.starred).toEqual(ids.slice(0, 3))
})

test('tim yang dikunci tersimpan per mode, dan isinya yang rusak tidak merusak akun', () => {
  const pins = { sa: [{ boss: null, members: ['a', 'b', 'c', 'd'] }], so: [{ boss: 'Bos', members: ['a', 'b', 'c', 'd'] }] }
  const save = (value: unknown) => localStorage.setItem(`${ACCOUNT_PREFIX}a`, JSON.stringify({ version: 1, name: 'A', created: 1, owned: ['x'], starred: [], pins: value }))
  save(pins)
  expect(loadAccounts(localStorage)[0]!.pins).toEqual(pins)
  for (const broken of [undefined, 'x', { sa: [{ boss: null, members: ['a'] }] }, { lain: [] }]) {
    save(broken)
    expect(loadAccounts(localStorage)[0]).toMatchObject({ owned: ['x'], pins: {} })
  }
})
