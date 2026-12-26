// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/ui/App'
import { defaultRoster, STORAGE_KEY } from '../../src/ui/rosterStore'
import { owned, seed, star, stored } from './helpers'

const user = userEvent.setup()
beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('centang tersimpan dan terbaca lagi setelah web dibuka ulang', async () => {
  const { unmount } = render(<App />)
  await user.click(owned('Hu Tao'))
  unmount()
  render(<App />)
  expect(owned('Hu Tao')).toBeChecked()
})

test('ID yang tidak ada di data tetap tersimpan', async () => {
  seed({ owned: ['karakter-hilang', 'hu-tao'] })
  render(<App />)
  await user.click(owned('Xingqiu'))
  expect(stored().owned).toEqual(expect.arrayContaining(['karakter-hilang', 'hu-tao', 'xingqiu']))
})

test('perubahan dari tab lain ikut terbaca', async () => {
  render(<App />)
  seed({ owned: ['hu-tao'] })
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY })))
  expect(owned('Hu Tao')).toBeChecked()
  await user.click(owned('Xingqiu'))
  expect(stored().owned).toEqual(expect.arrayContaining(['hu-tao', 'xingqiu']))
})

test('bintang ikut mencentang, hapus centang ikut menghapus bintang', async () => {
  render(<App />)
  await user.click(star('Hu Tao'))
  expect(owned('Hu Tao')).toBeChecked()
  expect(star('Hu Tao')).toHaveAttribute('aria-pressed', 'true')
  await user.click(owned('Hu Tao'))
  expect(star('Hu Tao')).toHaveAttribute('aria-pressed', 'false')
  expect(stored()).toMatchObject({ starred: [] })
})

test('cari dan filter elemen', async () => {
  render(<App />)
  const search = screen.getByRole('searchbox', { name: 'Cari karakter' })
  await user.type(search, 'hu t')
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Hydro' }))
  expect(screen.getByText('Tidak ada karakter yang cocok.')).toBeVisible()
  await user.clear(search)
  expect(owned('Xingqiu')).toBeVisible()
  expect(screen.queryByRole('checkbox', { name: 'Hu Tao' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Hydro' }))
  expect(owned('Hu Tao')).toBeVisible()
})

test('elemen terbaca oleh pembaca layar', () => {
  render(<App />)
  expect(owned('Hu Tao')).toHaveAccessibleDescription('Pyro')
})

test('jumlah dimiliki dan bintang; semua elemen Traveler dihitung satu', () => {
  seed({ owned: [...defaultRoster().owned, 'hu-tao', 'karakter-hilang'], starred: ['hu-tao'] })
  render(<App />)
  expect(screen.getByText('2 dimiliki · 1 ★')).toBeVisible()
})

test('hapus data meminta konfirmasi', async () => {
  seed({ owned: ['hu-tao'] })
  render(<App />)
  const roster = within(screen.getByRole('region', { name: 'Karakter saya' }))
  await user.click(roster.getByRole('button', { name: 'Hapus data' }))
  expect(stored().owned).toContain('hu-tao')
  await user.click(roster.getByRole('button', { name: 'Batal' }))
  expect(stored().owned).toContain('hu-tao')
  await user.click(roster.getByRole('button', { name: 'Hapus data' }))
  await user.click(roster.getByRole('button', { name: 'Ya, hapus' }))
  expect(stored()).toEqual(defaultRoster())
  expect(owned('Hu Tao')).not.toBeChecked()
})

test('penyimpanan diblokir: tetap bisa mencentang dan diberi tahu', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir') })
  render(<App />)
  expect(screen.getByText('Browser memblokir penyimpanan, jadi roster tidak akan tersimpan.')).toBeVisible()
  await user.click(owned('Hu Tao'))
  await user.click(owned('Xingqiu'))
  expect(owned('Hu Tao')).toBeChecked()
  expect(owned('Xingqiu')).toBeChecked()
})
