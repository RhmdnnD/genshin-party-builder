// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GameData } from '../../src/data'
import type { Mode } from '../../src/shared/schema'
import { App } from '../../src/ui/App'
import { allIds, makeData } from '../engine/fixture'
import { owned, seed, stored } from './helpers'

const user = userEvent.setup()
beforeEach(() => localStorage.clear())
afterEach(cleanup)

type Options = { starred?: string[]; mode?: Mode; today?: string; data?: GameData }
function show(ids: string[], { starred = [], mode = 'sa', today = '2027-01-05', data = makeData() }: Options = {}) {
  cleanup()
  seed({ owned: ids, starred, mode })
  return render(<App data={data} today={today} />)
}
const card = (name: string) => within(screen.getByRole('article', { name }))
const huTaoTeam = ['hu-tao', 'xingqiu', 'zhongli', 'albedo']

test('kartu tim menampilkan anggota, asal, versi, dan tautan', () => {
  show(huTaoTeam, { starred: ['hu-tao'] })
  const c = card('Tim 1')
  for (const name of ['Hu Tao', 'Xingqiu', 'Zhongli', 'Albedo']) expect(c.getByText(name)).toBeVisible()
  expect(c.getByText('Vaporize')).toBeVisible()
  expect(c.getByText('Dari KQM')).toBeVisible()
  expect(c.getByText('v7.0')).toBeVisible()
  const link = c.getByRole('link', { name: /Buka panduan KQM/ })
  expect(link).toHaveAttribute('href', expect.stringContaining('keqingmains.com/q/hu-tao'))
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
})

test('pengganti disebutkan', () => {
  show(['xiangling', 'bennett', 'tartaglia', 'sucrose'])
  expect(card('Tim 1').getByText('Pengganti')).toBeVisible()
  expect(card('Tim 1').getByText('Kaedehara Kazuha belum ada, diganti Sucrose')).toBeVisible()
})

test('syarat constellation ditampilkan', () => {
  show(['candace', 'hu-tao', 'yelan', 'zhongli'])
  expect(screen.getByText('Candace perlu C6')).toBeVisible()
})

test('panduan lama diberi tanda', () => {
  show(['xiangling', 'bennett', 'yelan', 'sucrose'])
  expect(screen.getAllByText('v4.5 · panduan lama')[0]).toBeVisible()
})

test('roster kurang dari empat', () => {
  show(['hu-tao'])
  expect(screen.getByText('Centang minimal 4 karakter untuk membuat tim.')).toBeVisible()
  expect(screen.queryByRole('article', { name: 'Tim 1' })).toBeNull()
})

test('hampir jadi menyebut karakter yang kurang', () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  expect(screen.getByRole('heading', { name: 'Hampir jadi' })).toBeVisible()
  expect(screen.getByText('Kurang Albedo')).toBeVisible()
})

test('empat karakter tetapi tidak ada tim', () => {
  show(['hu-tao', 'keqing', 'candace', 'barbara'])
  expect(screen.getByText('Belum ada tim KQM yang lengkap dari karakter ini.')).toBeVisible()
})

test('slot kosong diberi keterangan', () => {
  show(huTaoTeam)
  expect(card('Tim 2').getByText('Karakter yang tersisa belum cukup untuk tim ini.')).toBeVisible()
})

test('musim kedaluwarsa', () => {
  show(allIds, { mode: 'so', today: '2030-01-01' })
  expect(screen.getByText('Data musim ini belum diperbarui')).toBeVisible()
  expect(screen.queryByText(/^Kecocokan/)).toBeNull()
})

test('musim yang belum mulai menyebut tanggal mulainya', () => {
  show(allIds, { mode: 'it', today: '2026-12-27' })
  expect(screen.getByText(/Musim ini mulai 1 Jan 2027/)).toBeVisible()
  expect(screen.queryByText('Data musim ini belum diperbarui')).toBeNull()
})

test('SO menyebut nama bos dan yang disarankan', () => {
  show(allIds, { mode: 'so' })
  expect(card('Bos B').getByText('Disarankan: Vaporize')).toBeVisible()
  expect(card('Bos A').getByText('Disarankan: Pyro · Menahan: Pyro')).toBeVisible()
})

test('IT menampilkan jumlah yang memenuhi syarat dan karakter pinjaman', () => {
  show(allIds, { mode: 'it' })
  expect(screen.getByText(/dari 22 karakter untuk Visionary Mode\. Level 70 tidak diperiksa\./)).toBeVisible()
  expect(screen.getByText('Opening characters: Kaeya')).toBeVisible()
  expect(screen.getByText('Special guests: Xilonen')).toBeVisible()
})

test('IT: bintang yang tidak memenuhi syarat dijelaskan', () => {
  show(allIds, { mode: 'it', starred: ['hu-tao'] })
  expect(screen.getByText('Karakter berbintangmu tidak memenuhi syarat musim ini.')).toBeVisible()
})

test('dua daftar gacha', () => {
  show(['hu-tao', 'xingqiu', 'zhongli'], { starred: [] })
  expect(screen.getByText('Beri bintang pada karakter andalanmu untuk melihat saran ini.')).toBeVisible()
  const unlock = within(screen.getByRole('region', { name: 'Membuka tim baru' }))
  expect(unlock.getByText('Albedo')).toBeVisible()
  expect(unlock.getAllByText('+1 tim')[0]).toBeVisible()
  expect(screen.getByText('Web ini tidak tahu banner yang sedang berjalan.')).toBeVisible()
})

test('saran untuk bintang menyebut tim dan yang digantikan', () => {
  show(['xiangling', 'bennett', 'tartaglia', 'sucrose'], { starred: ['xiangling'] })
  const list = within(screen.getByRole('region', { name: 'Memperkuat ★' }))
  expect(list.getByText('Kaedehara Kazuha')).toBeVisible()
  expect(list.getByText('Melengkapi Reverse Vape untuk Xiangling, menggantikan Sucrose')).toBeVisible()
})

test('mode terakhir diingat dan tab bisa dipindah dengan panah', async () => {
  show(allIds)
  await user.click(screen.getByRole('tab', { name: 'Stygian Onslaught' }))
  expect(stored().mode).toBe('so')
  await user.keyboard('{ArrowRight}')
  expect(stored().mode).toBe('it')
  expect(screen.getByRole('tab', { name: 'Imaginarium Theater' })).toHaveFocus()
  await user.keyboard('{Home}')
  expect(stored().mode).toBe('sa')
})

test('hasil ikut berubah setelah mencentang', async () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  await user.click(owned('Albedo'))
  expect(card('Tim 1').getByText('Dari KQM')).toBeVisible()
})

test('sumber data dan keterangan tidak berafiliasi', () => {
  show(allIds)
  const footer = within(screen.getByRole('contentinfo'))
  expect(footer.getByText(/26 Des 2026/)).toBeVisible()
  expect(footer.getByText(/18 Des 2026/)).toBeVisible()
  expect(footer.getByRole('link', { name: /KQM/ })).toBeVisible()
  expect(footer.getByRole('link', { name: /YShelper/ })).toBeVisible()
  expect(footer.getByText('Tidak berafiliasi dengan HoYoverse atau KQM.')).toBeVisible()
})

test('anggota yang kami pilih untuk slot umum disebutkan', () => {
  show(['xiangling', 'bennett', 'yelan', 'sucrose'])
  expect(screen.getAllByText(/^Pilihan kami: .*Sucrose \(slot Flex\)/)[0]).toBeVisible()
  show(huTaoTeam)
  expect(screen.queryByText(/^Pilihan kami/)).toBeNull()
})

test('elemen tertulis di kartu tim dan roster, bukan hanya warna', () => {
  show(huTaoTeam)
  expect(card('Tim 1').getByText('Pyro')).toBeVisible()
  expect(card('Tim 1').getAllByText('Geo')).toHaveLength(2)
  const tile = owned('Hu Tao').closest('li')!
  expect(within(tile).getByText('Pyro')).not.toHaveClass('sr-only')
})
