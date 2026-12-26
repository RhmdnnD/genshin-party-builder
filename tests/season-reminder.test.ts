import { roleReminders, seasonReminders } from '../scripts/season-reminder'
import { loadGameData } from '../src/data'
import type { Season } from '../src/shared/schema'

const boss = { name: 'Bos', favoredElements: [], favoredReactions: [], resistedElements: [] }
const season: Season = {
  so: { start: '2026-12-23', end: '2027-01-26', bosses: [boss, boss, boss] },
  it: { start: '2027-01-01', end: '2027-01-31', elements: [], opening: [], guests: [] },
}

test('mengingatkan mulai tiga hari sebelum musim berakhir', () => {
  expect(seasonReminders(season, '2027-01-22')).toEqual([])
  expect(seasonReminders(season, '2027-01-23')).toEqual(['Perbarui data Stygian Onslaught (berakhir 2027-01-26)'])
  expect(seasonReminders(season, '2027-02-01')).toEqual([
    'Perbarui data Stygian Onslaught (berakhir 2027-01-26)',
    'Perbarui data Imaginarium Theater (berakhir 2027-01-31)',
  ])
})

test('karakter baru tanpa peran diingatkan, bukan menggagalkan pembaruan', () => {
  const { notes } = loadGameData()
  expect(roleReminders(['hu-tao'], notes)).toEqual([])
  expect(roleReminders(['hu-tao', 'karakter-baru'], notes)).toEqual(['Isi peran di roles.json: karakter-baru'])
})
