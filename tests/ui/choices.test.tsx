// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { createEngine, type Pin, type Request } from '../../src/engine/recommend'
import { outcomeOf } from '../../src/ui/pages/choices'
import { findTeam, keyOf } from '../../src/ui/pages/teams'
import { box, button, next, open, seed, stored, tab, useLast } from './helpers'

vi.mock('../../src/data/details', () => ({ loadDetails: () => new Promise(() => {}) }))

const data = loadGameData()
const engine = createEngine(data)
const user = userEvent.setup()
const owned = [...data.characters.keys()]
const starred = ['flins', 'sandrone']
const today = '2026-12-27'
const req = (pins: Pin[] = []): Request => ({ owned, starred, mode: 'sa', today, pins })

beforeEach(() => {
  localStorage.clear()
  seed('a', { name: 'Akun 1', owned, starred })
  useLast('a', 'sa')
})
afterEach(cleanup)

const rows = () => [...document.querySelectorAll<HTMLElement>('.rows .row')]
const members = (row: HTMLElement) => [...row.querySelectorAll('.items .item')].map(i => i.getAttribute('title')!)
const rowWith = (...names: string[]) => rows().find(r => names.every(n => members(r).includes(n)))!
async function openChoices(...names: string[]) {
  await user.click(rowWith(...names))
  await user.click(button('Pilihan lain'))
}
const pins = () => stored('a')!.pins.sa ?? []

test('Sucrose dipindah ke tim Flins, lalu pilihan dilepas', async () => {
  open({ today })
  const before = rows().slice(0, 2).map(members)
  expect(before[0]).toContain('Sucrose')
  await openChoices('Flins', 'Durin')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Harus ada' }), 'Sucrose')
  expect(rows().every(r => members(r).includes('Flins') && members(r).includes('Sucrose'))).toBe(true)
  const pick = rowWith('Flins', 'Sucrose', 'Ineffa', 'Columbina')
  expect(pick).toHaveTextContent('Memakai Sucrose dari Tim 1')
  await user.click(pick)

  await vi.waitFor(() => expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Daftar tim'))
  expect(pins()).toHaveLength(1)
  const mine = rows().slice(0, 2).find(r => r.textContent!.includes('Pilihanmu'))!
  expect(members(mine)).toEqual(expect.arrayContaining(['Flins', 'Sucrose', 'Ineffa', 'Columbina']))
  const other = rows().slice(0, 2).find(r => r !== mine)!
  expect(members(other)).toContain('Sandrone')
  expect(members(other)).not.toContain('Sucrose')

  await user.click(mine)
  await user.click(button('Pilihan lain'))
  await user.click(button('Lepas pilihan'))
  await vi.waitFor(() => expect(rows().slice(0, 2).map(members)).toEqual(before))
  expect(pins()).toEqual([])
})

test('tim yang sedang dipakai ditandai, dan alternatif bisa langsung dipakai', async () => {
  open({ today })
  await openChoices('Flins', 'Durin')
  expect(rowWith('Flins', 'Durin', 'Ineffa', 'Columbina')).toHaveTextContent('Dipakai sekarang')
  await user.click(tab('Spiral Abyss'))
  const alternative = members(rows()[2]!)
  await user.click(rows()[2]!)
  await user.click(button('Pilihan lain'))
  const same = rows().find(r => members(r).join() === alternative.join())!
  expect(same).toHaveTextContent('Pakai')
  await user.click(same)
  await vi.waitFor(() => expect(rows().slice(0, 2).map(r => members(r).join())).toContain(alternative.join()))
})

test('anggota tidak dicentang lagi: diberi tahu, bisa dihapus, dan aktif lagi jika dicentang', async () => {
  seed('a', { name: 'Akun 1', owned, starred, pins: { sa: [{ boss: null, members: ['flins', 'ineffa', 'columbina', 'sucrose'] }] } })
  open({ today })
  expect(document.body).toHaveTextContent('Pilihanmu')
  await user.click(tab('Karakter'))
  await user.type(screen.getByRole('searchbox'), 'sucrose')
  await user.click(box('Sucrose'))
  await user.click(tab('Spiral Abyss'))
  expect(screen.getByText('Tim pilihanmu tidak dipakai karena Sucrose belum dicentang.')).toBeVisible()
  await user.click(button('Hapus pilihan itu'))
  expect(screen.queryByText(/pilihanmu/i)).toBeNull()
  expect(pins()).toEqual([])
})

test('halaman pilihan dibagi empat baris, paling banyak 12 tim', async () => {
  open({ today })
  await openChoices('Flins', 'Durin')
  let total = rows().length
  expect(total).toBe(4)
  for (let i = 0; i < 2; i++) {
    await user.click(next())
    total += rows().length
  }
  expect(total).toBe(12)
  expect(next()).toHaveAttribute('aria-disabled', 'true')
  expect(within(document.body).getByText('Pilih tim, lalu tim lain disusun ulang tanpa karakternya.')).toBeVisible()
})

test('memilih tim yang memakai anggota tim terkunci melepas kuncian itu', () => {
  const flins = engine.options(req(), 'flins', null).find(t => t.members.includes('sucrose'))!
  const first = engine.recommend(req([{ boss: null, members: flins.members }]))
  const at = first.slots.findIndex(s => s.pinned)
  const opened = findTeam(first, keyOf(first.slots[1 - at]!.team!))!
  const greedy = engine.options(req(), 'sandrone', null)
    .find(t => t.members.filter(id => flins.members.includes(id)).join() === 'sucrose')!
  expect(outcomeOf(first, opened, greedy, data)).toMatchObject({
    pins: [{ boss: null, members: greedy.members }], drops: [at], takes: [{ slot: at, ids: ['sucrose'] }],
  })
  const calm = engine.options(req(), 'sandrone', null).find(t => !t.members.some(id => flins.members.includes(id)))!
  expect(outcomeOf(first, opened, calm, data)).toMatchObject({ drops: [], takes: [], pins: [{ members: flins.members }, { members: calm.members }] })
})
