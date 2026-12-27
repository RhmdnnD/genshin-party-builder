// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Mode } from '../../src/shared/schema'
import { createEngine } from '../../src/engine/recommend'
import { findTeam } from '../../src/ui/pages/teams'
import { allIds, makeData } from '../engine/fixture'
import { button, next, open, seed, tab, useLast } from './helpers'

const user = userEvent.setup()
beforeEach(() => localStorage.clear())
afterEach(cleanup)

type Options = { starred?: string[]; mode?: Mode; today?: string }
function show(owned: string[], { starred = [], mode = 'sa', today }: Options = {}) {
  seed('a', { owned, starred })
  useLast('a', mode)
  return open({ data: makeData(), today })
}
const rows = () => within(document.querySelector<HTMLElement>('.right')!).getAllByRole('listitem').filter(li => li.querySelector(':scope > .row'))
const huTaoTeam = ['hu-tao', 'xingqiu', 'zhongli', 'albedo']

test('baris tim menampilkan nama, slot, anggota, dan kecocokan', () => {
  show(huTaoTeam, { starred: ['hu-tao'] })
  const [first] = rows()
  const row = within(first!)
  expect(row.getByText('Vaporize')).toBeVisible()
  expect(row.getByText('Tim 1')).toBeVisible()
  for (const name of ['Hu Tao, Pyro', 'Xingqiu, Hydro', 'Zhongli, Geo', 'Albedo, Geo']) expect(row.getByText(name)).toBeInTheDocument()
  expect(row.getByText(/[Cc]ocok$/)).toBeVisible()
  expect(row.queryByText('Dengan pengganti')).toBeNull()
})

test('tim pengganti sudah ditandai di daftar', () => {
  show(['xiangling', 'bennett', 'tartaglia', 'sucrose'])
  expect(within(rows()[0]!).getByText('Dengan pengganti')).toBeVisible()
})

test('anggota yang kami pilih untuk slot umum disebutkan', () => {
  show(['xiangling', 'bennett', 'yelan', 'sucrose'])
  expect(within(rows()[0]!).getByText('Pilihan kami: Sucrose')).toBeVisible()
})

test('roster kurang dari empat mengajak ke halaman Karakter', async () => {
  show(['hu-tao', 'xingqiu'])
  expect(screen.getByText('Centang minimal 4 karakter untuk membuat tim.')).toBeVisible()
  await user.click(button('Buka halaman Karakter'))
  expect(tab('Karakter')).toHaveAttribute('aria-selected', 'true')
})

test('hampir jadi punya halamannya sendiri dan menyebut karakter yang kurang', async () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  await user.click(button('Hampir jadi'))
  expect(screen.getByRole('heading', { name: 'Hampir jadi' })).toBeVisible()
  expect(screen.getByText('Kurang Albedo')).toBeVisible()
  expect(screen.getAllByRole('link', { name: 'Panduan KQM Hu Tao' })[0]).toHaveAttribute('href', expect.stringContaining('keqingmains.com/q/hu-tao'))
})

test('empat karakter tetapi tidak ada tim', () => {
  show(['hu-tao', 'keqing', 'candace', 'barbara'])
  expect(screen.getByText('Belum ada tim KQM yang lengkap dari karakter ini.')).toBeVisible()
})

test('slot kosong diberi keterangan dan tidak bisa ditekan', () => {
  show(huTaoTeam)
  const second = within(rows()[1]!)
  expect(second.getByText('Tim 2')).toBeVisible()
  expect(second.getByText('Karakter yang tersisa belum cukup untuk tim ini.')).toBeVisible()
  expect(second.queryByRole('button')).toBeNull()
})

test('musim kedaluwarsa', () => {
  show(allIds, { mode: 'so', today: '2030-01-01' })
  expect(screen.getByText('Data musim ini belum diperbarui')).toBeVisible()
  expect(screen.queryByText(/[Cc]ocok$/)).toBeNull()
  expect(screen.queryByText(/Disarankan/)).toBeNull()
})

test('musim yang belum mulai menyebut tanggal mulainya', () => {
  show(allIds, { mode: 'it', today: '2026-12-27' })
  expect(screen.getByText(/Musim ini mulai 1 Jan 2027/)).toBeVisible()
  expect(screen.queryByText('Data musim ini belum diperbarui')).toBeNull()
})

test('SO menyebut nama bos dan yang disarankan', () => {
  show(allIds, { mode: 'so' })
  expect(screen.getByText('Musim sampai 26 Jan 2027.')).toBeVisible()
  expect(within(rows()[1]!).getByText('Bos B')).toBeVisible()
  expect(within(rows()[1]!).getByText('Disarankan: Vaporize')).toBeVisible()
  expect(within(rows()[0]!).getByText('Disarankan: Pyro · Menahan: Pyro')).toBeVisible()
})

test('IT: jumlah yang memenuhi syarat dan halaman info musim', async () => {
  show(allIds, { mode: 'it' })
  expect(screen.getByText(/dari 22 karakter untuk Visionary Mode\./)).toBeVisible()
  await user.click(button('Info musim'))
  expect(screen.getByRole('heading', { name: 'Info musim' })).toBeVisible()
  expect(within(screen.getByRole('group', { name: 'Opening characters' })).getByText('Kaeya, Cryo')).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'Special guests' })).getByText('Xilonen, Geo')).toBeInTheDocument()
  expect(screen.getByText('Level 70 tidak diperiksa.')).toBeVisible()
  expect(next()).toHaveAttribute('aria-disabled', 'true')
})

test('exploration memakai nama slotnya sendiri dan menandai susunan otomatis', () => {
  show(['hu-tao', 'keqing', 'candace', 'barbara'], { mode: 'exploration' })
  expect(within(rows()[0]!).getByText('Tim utama')).toBeVisible()
  expect(within(rows()[0]!).getByText('Susunan otomatis')).toBeVisible()
})

test('mode terakhir diingat; roster kosong membuka halaman Karakter', async () => {
  show(huTaoTeam)
  await user.click(tab('Imaginarium Theater'))
  cleanup()
  open({ data: makeData() })
  expect(tab('Imaginarium Theater')).toHaveAttribute('aria-selected', 'true')
  cleanup()
  localStorage.clear()
  open({ data: makeData() })
  expect(tab('Karakter')).toHaveAttribute('aria-selected', 'true')
})

test('mencari tim dari kuncinya', () => {
  const result = createEngine(makeData()).recommend({ owned: allIds, starred: [], mode: 'so', today: '2027-01-05' })
  const second = result.slots[1]!.team!
  expect(findTeam(result, second.members.join())).toEqual({ team: second, boss: 1, label: { kind: 'main', n: 2 } })
  expect(findTeam(result, 'a,b,c,d')).toBeNull()
  expect(findTeam(result, null)).toBeNull()
})

test('andalan disebutkan untuk pembaca layar', () => {
  show(huTaoTeam, { starred: ['hu-tao'] })
  const item = (name: string) => within(rows()[0]!).getByText(name).closest('.item')!
  expect(item('Hu Tao, Pyro')).toHaveTextContent('andalan')
  expect(item('Zhongli, Geo')).not.toHaveTextContent('andalan')
})
