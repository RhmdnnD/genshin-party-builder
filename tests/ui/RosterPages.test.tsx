// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { patchIndex } from '../../src/shared/versions'
import { ACCOUNT_PREFIX } from '../../src/ui/accountStore'
import { defaultRoster } from '../../src/ui/rosterStore'
import { box, button, next, open, raw, seed, stored, tab } from './helpers'

const user = userEvent.setup()
const data = loadGameData()
const travelers = defaultRoster().owned
beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
async function roster(owned: string[] = travelers, starred: string[] = []) {
  seed('a', { name: 'Akun 1', owned, starred })
  open()
  await user.click(tab('Karakter'))
}
const names = () => screen.getAllByRole('checkbox').map(b => b.getAttribute('aria-label'))

test('centang tersimpan dan terbaca lagi setelah web dibuka ulang', async () => {
  await roster()
  await user.type(screen.getByRole('searchbox'), 'hu tao')
  await user.click(box('Hu Tao'))
  cleanup()
  open()
  await user.click(tab('Karakter'))
  expect(box('Hu Tao')).toBeChecked()
})

test('131 karakter dibagi ke empat halaman, yang dimiliki di depan', async () => {
  await roster(['yelan', 'bennett'])
  expect(names().slice(0, 2)).toEqual(['Yelan', 'Bennett'])
  expect(names()).toHaveLength(40)
  for (let i = 0; i < 3; i++) await user.click(next())
  expect(names()).toHaveLength(11)
  expect(next()).toHaveAttribute('aria-disabled', 'true')
})

test('semua bintang 5 dulu, lalu bintang 4, masing-masing dari rilis terbaru', async () => {
  await roster([])
  const all = names()
  for (let i = 0; i < 3; i++) {
    await user.click(next())
    all.push(...names())
  }
  const list = all.map(name => [...data.characters.values()].find(c => c.name === name)!)
  expect(list).toHaveLength(131)
  for (const [i, b] of list.entries()) {
    const a = list[i - 1]
    if (!a) continue
    const newer = patchIndex(a.version) - patchIndex(b.version)
    expect(a.rarity > b.rarity || (a.rarity === b.rarity && newer >= 0), `${a.name} sebelum ${b.name}`).toBe(true)
  }
  expect(all.indexOf('Odette')).toBeLessThan(all.indexOf('Skirk'))
  expect(all.indexOf('Skirk')).toBeLessThan(all.indexOf('Dahlia'))
})

test('mencentang tidak memindahkan karakter', async () => {
  await roster(['yelan'])
  const before = names()
  await user.click(box('Odette'))
  await user.click(box('Yelan'))
  expect(names()).toEqual(before)
  await user.click(tab('Gacha'))
  await user.click(tab('Karakter'))
  expect(names()[0]).toBe('Odette')
})

test('ID yang tidak ada di data tetap tersimpan', async () => {
  await roster(['karakter-hilang', 'hu-tao'])
  await user.click(box('Odette'))
  expect(stored('a')!.owned).toEqual(['karakter-hilang', 'hu-tao', 'odette'])
})

test('perubahan dari tab lain ikut terbaca', async () => {
  await roster(['hu-tao'])
  seed('a', { owned: ['hu-tao', 'odette'] })
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: `${ACCOUNT_PREFIX}a` })))
  expect(box('Odette')).toBeChecked()
})

test('bintang hanya untuk yang dimiliki, dan ikut hilang saat centangnya dihapus', async () => {
  await roster(['hu-tao'])
  expect(screen.queryByRole('button', { name: 'Prioritaskan Odette' })).toBeNull()
  await user.click(button('Prioritaskan Hu Tao'))
  expect(button('Prioritaskan Hu Tao')).toHaveAttribute('aria-pressed', 'true')
  expect(stored('a')!.starred).toEqual(['hu-tao'])
  await user.click(box('Hu Tao'))
  expect(screen.queryByRole('button', { name: 'Prioritaskan Hu Tao' })).toBeNull()
  expect(stored('a')).toMatchObject({ owned: [], starred: [] })
})

test('cari dan filter elemen kembali ke halaman pertama', async () => {
  await roster()
  await user.click(next())
  const search = screen.getByRole('searchbox', { name: 'Cari karakter' })
  await user.type(search, 'hu t')
  expect(names()).toEqual(['Hu Tao'])
  await user.click(button('Hydro'))
  expect(screen.getByText('Tidak ada karakter yang cocok.')).toBeVisible()
  await user.clear(search)
  expect(names()).toContain('Vodyanitsa')
  expect(names()).not.toContain('Hu Tao')
  await user.click(button('Hydro'))
  expect(names()).toHaveLength(40)
})

test('jumlah dimiliki; semua elemen Traveler dihitung satu dan ID tak dikenal tidak dihitung', async () => {
  await roster([...travelers, 'hu-tao', 'karakter-hilang'], ['hu-tao'])
  expect(screen.getByText('2 dimiliki')).toBeInTheDocument()
})

test('kosongkan karakter meminta konfirmasi dan hanya mengubah akun ini', async () => {
  seed('b', { name: 'Asia', owned: ['keqing'], created: 2 })
  const other = raw('b')
  await roster(['hu-tao'], ['hu-tao'])
  await user.click(button('Kosongkan karakter'))
  expect(screen.getByText('Kosongkan karakter dan ★ di Akun 1?')).toBeVisible()
  await user.click(button('Batal'))
  expect(button('Kosongkan karakter')).toHaveFocus()
  expect(stored('a')!.owned).toEqual(['hu-tao'])
  await user.click(button('Kosongkan karakter'))
  await user.click(button('Ya, kosongkan'))
  expect(stored('a')).toMatchObject({ name: 'Akun 1', owned: travelers, starred: [] })
  expect(raw('b')).toBe(other)
})

test('penyimpanan diblokir: tetap bisa mencentang dan diberi tahu', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir') })
  open()
  expect(within(screen.getByRole('tabpanel')).getByText('Browser memblokir penyimpanan, jadi roster tidak akan tersimpan.')).toBeVisible()
  await user.click(box('Odette'))
  await user.click(box('Skirk'))
  expect(box('Odette')).toBeChecked()
  expect(box('Skirk')).toBeChecked()
})

test('pencarian dan konfirmasi tidak terbawa ke akun lain', async () => {
  seed('a', { owned: ['traveler-pyro', 'hu-tao'] })
  seed('b', { name: 'Asia', created: 2 })
  open()
  if (tab('Karakter').getAttribute('aria-selected') !== 'true') await user.click(tab('Karakter'))
  await user.type(screen.getByRole('searchbox'), 'hu tao')
  await user.click(button('Kosongkan karakter'))
  expect(button('Ya, kosongkan')).toBeVisible()
  await user.click(button('a, ganti akun'))
  await user.click(screen.getAllByText('Asia').at(-1)!)
  await user.click(tab('Karakter'))
  expect(screen.queryByRole('button', { name: 'Ya, kosongkan' })).toBeNull()
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(10)
})

test('konfirmasi tertutup saat pindah tab', async () => {
  seed('a', { owned: ['traveler-pyro', 'hu-tao'] })
  open()
  await user.click(tab('Karakter'))
  await user.click(button('Kosongkan karakter'))
  await user.click(tab('Gacha'))
  await user.keyboard('{ArrowLeft}')
  expect(tab('Karakter')).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Ya, kosongkan' })).toBeNull()
})

test('andalan dibatasi tiga, dan bisa diganti setelah satu dilepas', async () => {
  await roster([...travelers, 'hu-tao', 'xingqiu', 'zhongli', 'albedo'], ['hu-tao', 'xingqiu'])
  const star = (name: string) => button(`Prioritaskan ${name}`)
  expect(screen.getByText('Andalan 2/3')).toBeVisible()
  expect(star('Albedo')).toHaveAttribute('aria-disabled', 'false')
  await user.click(star('Zhongli'))
  expect(screen.getByText('Andalan 3/3')).toBeVisible()
  expect(screen.getByText('Andalan sudah 3. Lepas satu ★ untuk menggantinya.')).toBeVisible()
  expect(star('Albedo')).toHaveAttribute('aria-disabled', 'true')
  await user.click(star('Albedo'))
  expect(stored('a')!.starred).toEqual(['hu-tao', 'xingqiu', 'zhongli'])
  expect(star('Hu Tao')).toHaveAttribute('aria-disabled', 'false')
  await user.click(star('Hu Tao'))
  await user.click(star('Albedo'))
  expect(stored('a')!.starred).toEqual(['xingqiu', 'zhongli', 'albedo'])
})
