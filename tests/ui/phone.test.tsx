// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { ONE_PAGE, OPEN_ON_PHONE } from '../../src/ui/book/layout'
import { button, open, seed, tab, useLast } from './helpers'

vi.mock('../../src/data/details', () => ({ loadDetails: () => new Promise(() => {}) }))

const user = userEvent.setup()
const owned = [...loadGameData().characters.keys()]
const today = '2026-12-27'
const HINT = 'Putar HP-mu. Tampilan landscape lebih bagus.'

let listeners = new Set<() => void>()
let shape: 'tegak' | 'miring' | 'komputer' = 'tegak'
const matches = (query: string) => (shape === 'tegak' ? query !== OPEN_ON_PHONE : shape === 'miring' && query === OPEN_ON_PHONE)
const rotate = (to: typeof shape) => act(() => {
  shape = to
  listeners.forEach(l => l())
})
beforeEach(() => {
  localStorage.clear()
  listeners = new Set()
  shape = 'tegak'
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return matches(query) },
    addEventListener: (_: string, l: () => void) => listeners.add(l), removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }))
  seed('a', { name: 'Akun 1', owned, starred: ['flins', 'sandrone'] })
  useLast('a', 'sa')
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const rows = () => document.querySelectorAll('.rows .row').length
const swipe = (from: Element, dx: number, dy = 0) => {
  fireEvent.touchStart(from, { touches: [{ clientX: 200, clientY: 300 }] })
  fireEvent.touchEnd(from, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
}
const page = () => screen.getByText(/^Halaman \d+ dari \d+$/).textContent

test('syarat layar di CSS sama dengan di kode', () => {
  const css = readFileSync('src/ui/book.css', 'utf8')
  expect(css).toContain(`@media ${ONE_PAGE} {`)
  expect(css).toContain(`@media ${OPEN_ON_PHONE} {`)
})

test('pemberitahuan landscape muncul setiap kali web dibuka, bisa ditutup', async () => {
  for (let i = 0; i < 2; i++) {
    open({ today })
    expect(screen.getByText(HINT)).toBeVisible()
    await user.click(button('Tutup pemberitahuan'))
    expect(screen.queryByText(HINT)).toBeNull()
    cleanup()
  }
})

test('pemberitahuan hilang sendiri, dan tidak muncul lagi setelah HP diputar', () => {
  vi.useFakeTimers()
  open({ today })
  act(() => void vi.advanceTimersByTime(7000))
  expect(screen.getByText(HINT)).toBeVisible()
  act(() => void vi.advanceTimersByTime(2000))
  expect(screen.queryByText(HINT)).toBeNull()
  cleanup()
  open({ today })
  rotate('miring')
  expect(screen.queryByText(HINT)).toBeNull()
  rotate('tegak')
  expect(screen.queryByText(HINT)).toBeNull()
})

test('pemberitahuan tidak muncul di komputer', () => {
  shape = 'komputer'
  open({ today })
  expect(screen.queryByText(HINT)).toBeNull()
})

test('isi per halaman mengikuti bentuk layar', async () => {
  open({ today })
  expect(rows()).toBe(4)
  rotate('miring')
  expect(rows()).toBe(5)
  await user.click(tab('Karakter'))
  expect(screen.getAllByRole('checkbox')).toHaveLength(40)
  rotate('tegak')
  expect(screen.getAllByRole('checkbox')).toHaveLength(20)
})

test('menggeser jari membalik halaman, menggulir dan menggeser tabel tidak', async () => {
  open({ today })
  await user.click(tab('Karakter'))
  const paper = screen.getByRole('tabpanel')
  expect(page()).toBe('Halaman 1 dari 7')
  swipe(paper, -90)
  expect(page()).toBe('Halaman 2 dari 7')
  swipe(paper, 90)
  swipe(paper, 90)
  expect(page()).toBe('Halaman 1 dari 7')
  swipe(paper, -90, 80)
  swipe(paper, -20)
  // Saat halaman diperbesar dengan dua jari, geseran dipakai untuk melihat bagian lain.
  vi.stubGlobal('visualViewport', { scale: 2 })
  swipe(paper, -90)
  expect(page()).toBe('Halaman 1 dari 7')
})

test('pencarian dan "Kosongkan karakter" dibuka lewat satu tombol', async () => {
  open({ today })
  await user.click(tab('Karakter'))
  expect(screen.queryByRole('searchbox')).toBeNull()
  await user.click(button('Cari dan atur'))
  expect(screen.getByRole('searchbox')).toHaveFocus()
  await user.type(screen.getByRole('searchbox'), 'flins')
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  // Pencarian yang disembunyikan tidak boleh diam-diam tetap menyaring.
  await user.click(button('Cari dan atur'))
  expect(screen.getAllByRole('checkbox')).toHaveLength(20)
})

test('sumber data tetap bisa dibaca, dan penanda memakai nama pendek dengan nama lengkap untuk pembaca layar', () => {
  open({ today })
  expect(screen.getByText('Sumber data dan lisensi')).toBeVisible()
  expect(screen.getByRole('link', { name: 'KQM (KeqingMains)', hidden: true })).toBeInTheDocument()
  expect(tab('Stygian Onslaught')).toHaveTextContent('Onslaught')
})
