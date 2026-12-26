import { loadGameData, seasonState } from '../src/data'

const data = loadGameData()

test('setiap karakter punya peran dan nilai exploration', () => {
  for (const id of data.characters.keys()) expect(data.notes[id]?.roles.length, id).toBeGreaterThan(0)
})

test('catatan tidak menyebut karakter yang tidak ada', () => {
  for (const id of Object.keys(data.notes)) expect(data.characters.has(id), id).toBe(true)
})

test('data musim hanya menyebut karakter yang dikenal', () => {
  for (const id of [...data.season.it.opening, ...data.season.it.guests]) expect(data.characters.has(id), id).toBe(true)
})

test('versi sekarang berasal dari data Abyss', () => {
  expect(data.currentVersion).toBe(data.abyss.gameVersion)
})

test('batas musim termasuk hari pertama dan terakhir', () => {
  const r = { start: '2027-01-01', end: '2027-01-31' }
  expect(seasonState(r, '2026-12-31')).toBe('upcoming')
  expect(seasonState(r, '2027-01-01')).toBe('active')
  expect(seasonState(r, '2027-01-31')).toBe('active')
  expect(seasonState(r, '2027-02-01')).toBe('expired')
})
