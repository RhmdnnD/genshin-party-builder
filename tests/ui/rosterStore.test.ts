// @vitest-environment jsdom
import { defaultRoster, loadRoster, saveRoster, STORAGE_KEY } from '../../src/ui/rosterStore'

beforeEach(() => localStorage.clear())
const throwing = {
  getItem: () => { throw new Error('diblokir') },
  setItem: () => { throw new Error('diblokir') },
} as unknown as Storage

test('roster bertahan setelah dimuat ulang', () => {
  expect(saveRoster(localStorage, { ...defaultRoster(), owned: ['hu-tao'], starred: ['hu-tao'], mode: 'so' })).toBe(true)
  expect(loadRoster(localStorage)).toMatchObject({ owned: ['hu-tao'], starred: ['hu-tao'], mode: 'so' })
})

test('bawaan: tujuh Traveler dan mode SA', () => {
  const { owned, starred, mode } = defaultRoster()
  expect(owned).toHaveLength(7)
  expect(owned.every(id => id.startsWith('traveler-'))).toBe(true)
  expect([starred, mode]).toEqual([[], 'sa'])
})

test.each(['bukan json', '{}', 'null', '{"version":99}'])('simpanan rusak %s memakai bawaan', raw => {
  localStorage.setItem(STORAGE_KEY, raw)
  expect(loadRoster(localStorage)).toEqual(defaultRoster())
})

test('ID ganda dan bintang tanpa centang dirapikan', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(
    { version: 1, owned: ['hu-tao', 'hu-tao'], starred: ['hu-tao', 'xingqiu'], mode: 'sa' }))
  expect(loadRoster(localStorage)).toMatchObject({ owned: ['hu-tao'], starred: ['hu-tao'] })
})

test('penyimpanan diblokir tidak merusak web', () => {
  for (const storage of [null, throwing]) {
    expect(loadRoster(storage)).toEqual(defaultRoster())
    expect(saveRoster(storage, defaultRoster())).toBe(false)
  }
})
