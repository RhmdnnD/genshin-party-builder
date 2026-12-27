// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import userEvent from '@testing-library/user-event'
import { loadDetails, type DetailsData } from '../../src/data/details'
import type { Lang } from '../../src/i18n/messages'
import type { Mode } from '../../src/shared/schema'
import { LAST_KEY } from '../../src/ui/accountStore'
import { allIds, makeData } from '../engine/fixture'
import { box, button, next, open, seed, tab, useLast } from './helpers'

vi.mock('../../src/data/details', () => ({ loadDetails: vi.fn() }))
const read = (name: string) => JSON.parse(readFileSync(`src/data/generated/${name}.json`, 'utf8'))
const real: DetailsData = { details: read('kqm-details'), gear: read('gear') }

const user = userEvent.setup()
beforeEach(() => {
  localStorage.clear()
  vi.mocked(loadDetails).mockReset().mockResolvedValue(real)
})
afterEach(cleanup)

type Options = { starred?: string[]; mode?: Mode; today?: string; lang?: Lang }
function show(owned: string[], { starred = [], mode = 'sa', today, lang }: Options = {}) {
  seed('a', { owned, starred })
  useLast('a', mode)
  return open({ data: makeData(), today, lang })
}
const title = () => screen.getByRole('heading', { level: 2 }).textContent
const right = () => within(document.querySelector<HTMLElement>('.right')!)
const lastMode = () => JSON.parse(localStorage.getItem(LAST_KEY)!).mode
const huTaoTeam = ['hu-tao', 'xingqiu', 'zhongli', 'albedo']

test('dua daftar gacha', async () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  await user.click(tab('Gacha'))
  expect(title()).toBe('Memperkuat ★')
  expect(screen.getByText('Beri bintang pada karakter andalanmu untuk melihat saran ini.')).toBeVisible()
  expect(screen.getByText('Web ini tidak tahu banner yang sedang berjalan.')).toBeVisible()
  await user.click(next())
  expect(title()).toBe('Membuka tim baru')
  const row = within(right().getAllByText('Albedo')[0]!.closest('li')!)
  expect(row.getByText('Membuka 1 tim')).toBeVisible()
  // Yang belum dimiliki ditandai di contoh timnya.
  expect(row.getByText('Albedo, Geo').closest('.item')).toHaveAttribute('data-missing')
  expect(row.getByText('Hu Tao, Pyro').closest('.item')).not.toHaveAttribute('data-missing')
})

test('saran untuk bintang menyebut tim dan yang digantikan', async () => {
  show(['xiangling', 'bennett', 'tartaglia', 'sucrose'], { starred: ['xiangling'] })
  await user.click(tab('Gacha'))
  const row = within(right().getAllByRole('listitem')[0]!)
  expect(row.getAllByText('Kaedehara Kazuha')[0]).toBeVisible()
  expect(row.getByText('Melengkapi Reverse Vape untuk Xiangling, menggantikan Sucrose')).toBeVisible()
})

test('IT: bintang yang tidak memenuhi syarat dijelaskan, dan mode bisa diganti dari halaman gacha', async () => {
  show(allIds, { mode: 'it', starred: ['hu-tao'] })
  await user.click(tab('Gacha'))
  expect(screen.getByText('Karakter berbintangmu tidak memenuhi syarat musim ini.')).toBeVisible()
  expect(button('Imaginarium Theater')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('Spiral Abyss'))
  expect(button('Spiral Abyss')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByText('Karakter berbintangmu tidak memenuhi syarat musim ini.')).toBeNull()
  expect(title()).toBe('Memperkuat ★')
  expect(lastMode()).toBe('sa')
})

test('gambar di saran gacha diganti inisial jika gagal dimuat', async () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  await user.click(tab('Gacha'))
  await user.click(next())
  const portrait = right().getAllByText('Hu Tao, Pyro')[0]!.closest('.item')!
  expect(portrait.querySelector('.ph img')).not.toBeNull()
  fireEvent.error(portrait.querySelector('.ph img')!)
  expect(portrait.querySelector('.ph img')).toBeNull()
  expect(portrait.querySelector('.ph')).toHaveTextContent('Hu')
})

test('pengguna baru mulai dari Karakter, pengguna lama dari mode terakhirnya', () => {
  open({ data: makeData() })
  expect(tab('Karakter')).toHaveAttribute('aria-selected', 'true')
  cleanup()
  show(allIds, { mode: 'so' })
  expect(tab('Stygian Onslaught')).toHaveAttribute('aria-selected', 'true')
})

test('mode terakhir diingat dan tab bisa dipindah dengan panah', async () => {
  show(allIds)
  await user.click(tab('Stygian Onslaught'))
  expect(lastMode()).toBe('so')
  await user.keyboard('{ArrowRight}')
  expect(lastMode()).toBe('it')
  expect(tab('Imaginarium Theater')).toHaveFocus()
  await user.keyboard('{Home}')
  expect(lastMode()).toBe('sa')
  await user.keyboard('{End}')
  expect(tab('Gacha')).toHaveFocus()
  expect(lastMode()).toBe('sa')
})

test('tim ikut berubah setelah mencentang', async () => {
  show(['hu-tao', 'xingqiu', 'zhongli'])
  expect(right().queryByText('Tim 1')).toBeNull()
  await user.click(tab('Karakter'))
  await user.click(box('Albedo'))
  await user.click(tab('Spiral Abyss'))
  expect(right().getByText('Tim 1')).toBeVisible()
})

test('mengganti bahasa tidak menutup detail tim', async () => {
  show(huTaoTeam)
  await user.click(document.querySelector('button.row')!)
  await user.click(button('Zhongli'))
  expect(title()).toBe('Build Zhongli')
  await user.click(button('English'))
  expect(title()).toBe('Zhongli build')
  expect(document.documentElement.lang).toBe('en')
})

test('ganti akun mengubah daftar tim', async () => {
  seed('b', { name: 'Kedua', owned: ['xiangling', 'bennett', 'tartaglia', 'sucrose'], created: 2 })
  show(huTaoTeam)
  expect(right().getByText('Vaporize')).toBeVisible()
  await user.click(button('a, ganti akun'))
  await user.click(right().getByText('Kedua'))
  await user.click(tab('Spiral Abyss'))
  expect(right().queryByText('Vaporize')).toBeNull()
  expect(right().getAllByText('Sucrose, Anemo').length).toBeGreaterThan(0)
})

test('sumber data dan keterangan tidak berafiliasi', () => {
  show(allIds)
  const footer = within(screen.getByRole('contentinfo'))
  expect(footer.getByText(/26 Des 2026/)).toBeVisible()
  expect(footer.getByText(/18 Des 2026/)).toBeVisible()
  expect(footer.getByRole('link', { name: /KQM/ })).toBeVisible()
  expect(footer.getByRole('link', { name: /YShelper/ })).toBeVisible()
  expect(footer.getByText('Gambar karakter, item, elemen, dan latar: © HoYoverse.')).toBeVisible()
  expect(footer.getByText('Tidak berafiliasi dengan HoYoverse atau KQM.')).toBeVisible()
})

const INDONESIAN = /\b(yang|dari|untuk|tidak|karakter|tim|akun|halaman|senjata|artefak|dimiliki|belum|dengan)\b/i
const ATTRIBUTES = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt']
/** Teks setiap elemen dibaca sendiri-sendiri, supaya kata dari elemen yang bersebelahan tidak menyatu. */
function leaks(): string[] {
  const texts = [document.title]
  for (const element of document.body.querySelectorAll('*')) {
    for (const node of element.childNodes) if (node.nodeType === Node.TEXT_NODE) texts.push(node.textContent!)
    for (const name of ATTRIBUTES) texts.push(element.getAttribute(name) ?? '')
  }
  return texts.filter(text => INDONESIAN.test(text))
}
const nextEn = () => button('Next page')
const everyPage = async () => {
  const found = leaks()
  for (let i = 0; i < 40 && nextEn().getAttribute('aria-disabled') !== 'true'; i++) {
    await user.click(nextEn())
    found.push(...leaks())
  }
  return found
}


test('bahasa Inggris: tidak ada sisa bahasa Indonesia di halaman mana pun', async () => {
  show([...allIds.filter(id => id !== 'albedo' && id !== 'kaedehara-kazuha')], { lang: 'en', starred: ['xiangling'] })
  for (const name of ['Spiral Abyss', 'Stygian Onslaught', 'Imaginarium Theater', 'Exploration', 'Characters', 'Wishes']) {
    await user.click(tab(name))
    expect(await everyPage(), name).toEqual([])
  }
  await user.click(tab('Spiral Abyss'))
  await user.click(document.querySelector('button.row')!)
  await vi.waitFor(() => expect(screen.queryByText('Loading details…')).toBeNull())
  expect(await everyPage(), 'detail').toEqual([])
  await user.click(tab('Spiral Abyss'))
  await user.click(button('a, switch account'))
  expect(leaks()).toEqual([])
  await user.click(button('Add account'))
  await user.click(button('Save'))
  expect(leaks()).toEqual([])
}, 60_000)

test('bahasa Inggris: pesan kosong dan gagal', async () => {
  vi.mocked(loadDetails).mockRejectedValue(new Error('offline'))
  show(['hu-tao'], { lang: 'en', mode: 'so', today: '2030-01-01' })
  await user.click(tab('Stygian Onslaught'))
  for (const name of ['Stygian Onslaught', 'Imaginarium Theater', 'Characters', 'Wishes']) {
    await user.click(tab(name))
    expect(await everyPage(), name).toEqual([])
  }
  cleanup()
  show(huTaoTeam, { lang: 'en' })
  await user.click(document.querySelector('button.row')!)
  await screen.findByRole('alert')
  expect(await everyPage()).toEqual([])
}, 60_000)
