// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { loadDetails, type DetailsData } from '../../src/data/details'
import type { RankedTeam } from '../../src/engine/rank'
import { LangProvider } from '../../src/i18n/lang'
import { Book } from '../../src/ui/book/Book'
import { useNavigation } from '../../src/ui/book/useNavigation'
import { useTeamPages } from '../../src/ui/pages/TeamPages'
import { button, next, open, seed, useLast } from './helpers'

vi.mock('../../src/data/details', () => ({ loadDetails: vi.fn() }))

const read = (name: string) => JSON.parse(readFileSync(`src/data/generated/${name}.json`, 'utf8'))
const real: DetailsData = { details: read('kqm-details'), gear: read('gear') }
const data = loadGameData()
const user = userEvent.setup()

const sourceOf = (slug: string) => {
  const guide = data.kqm.guides.find(g => g.slug === slug)!
  return { slug, url: guide.url, version: guide.version, modified: guide.modified }
}
const source = sourceOf('xiangling-quickguide')
const teamOf = (members: string[], extra: Partial<RankedTeam> = {}): RankedTeam => ({
  templateId: 'x', members: members as RankedTeam['members'], mainId: members[0]!, name: null, generic: [false, false, false, false],
  labels: members, conditions: [], sources: [source], origin: 'kqm', substitutions: [],
  fit: { tier: 1, fine: 0 }, hasStar: false, staleGuide: false, score: 0, strength: 0, ...extra,
})
const international = teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'])

function Harness({ team, today = '2026-12-27', showFit = true }: { team: RankedTeam | null; today?: string; showFit?: boolean }) {
  const nav = useNavigation('sa')
  const pages = useTeamPages({ team, label: 'Tim 1', showFit, data, today, starred: new Set(), nav })
  return pages.length > 0 ? <Book nav={nav} pages={pages} footer={null} /> : <p>daftar</p>
}
const show = (team: RankedTeam | null, extra: { today?: string; showFit?: boolean } = {}) =>
  render(<LangProvider initial="id"><Harness team={team} {...extra} /></LangProvider>)
const title = () => screen.getByRole('heading', { level: 2 }).textContent
const steps = () => [...document.querySelectorAll('.steps li')].map(li => li.querySelector('.act')!.textContent)
const block = (name: string) => within(screen.getByRole('heading', { level: 3, name }).parentElement!)
const loaded = () => vi.waitFor(() => expect(screen.queryByText('Memuat detail…')).toBeNull())
const openAbout = () => user.click(button('Tentang tim ini'))

/** Semua rotasi punya 14 langkah, tanpa rotasi lanjutan. */
const longRotation = (): DetailsData => ({ ...real, details: { ...real.details, guides: real.details.guides.map(g => ({
  ...g, rotations: { ...g.rotations, data: g.rotations.data.filter(r => r.kind === 'main')
    .map(r => ({ ...r, steps: Array.from({ length: 14 }, (_, i) => `Bennett N${i + 1}`) })) },
})) } })

beforeEach(() => {
  localStorage.clear()
  vi.mocked(loadDetails).mockReset().mockResolvedValue(real)
})
afterEach(cleanup)

test('detail baru dimuat saat ada tim yang dibuka', async () => {
  show(null)
  expect(screen.getByText('daftar')).toBeVisible()
  expect(loadDetails).not.toHaveBeenCalled()
  cleanup()
  show(international)
  expect(screen.getByText('Memuat detail…')).toBeVisible()
  await loaded()
  expect(title()).toBe('Rotasi')
  expect(steps().length).toBeGreaterThan(2)
  expect(screen.getAllByText('Tartaglia, Hydro').length).toBeGreaterThan(0)
  expect(screen.queryByText(/Rotasi ini untuk tim asli/)).toBeNull()
})

test('tombol anggota ketiga membuka build anggota ketiga', async () => {
  show(international)
  await loaded()
  await user.click(button('Tartaglia'))
  expect(title()).toBe('Build Tartaglia')
  expect(button('Tartaglia')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Tidak berurutan')).toBeVisible()
  await user.click(button('Rotasi'))
  expect(title()).toBe('Rotasi')
})

test('build menampilkan artefak, senjata, stats, ER, dan sumbernya', async () => {
  show(international)
  await loaded()
  await user.click(button('Xiangling'))
  expect(block('Artefak').getByText('Emblem of Severed Fate')).toBeVisible()
  expect(block('Artefak').getAllByText('4 bagian').length).toBeGreaterThan(0)
  expect(block('Senjata').getByText(/The Catch/)).toBeVisible()
  expect(block('Senjata').getAllByRole('img', { name: /^bintang \d$/ }).length).toBeGreaterThan(0)
  expect(block('Stat utama').getByText('Pyro DMG Bonus')).toBeVisible()
  expect(block('Substat').getByText('ER% (until requirement) > CRIT > ATK% (= EM)')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Panduan KQM Xiangling' })).toHaveAttribute('href', source.url)
  await user.click(next())
  expect(title()).toBe('Target ER Xiangling')
  expect(screen.getByText('Target ER (umum)')).toBeVisible()
  expect(button('Xiangling')).toHaveAttribute('aria-pressed', 'true')
})

test('tim pengganti diberi keterangan', async () => {
  show(teamOf(['xiangling', 'bennett', 'tartaglia', 'sucrose'], {
    origin: 'substitute', substitutions: [{ missing: 'kaedehara-kazuha', replacement: 'sucrose', generic: false }],
  }))
  expect(await screen.findByText('Rotasi ini untuk tim asli dengan Kaedehara Kazuha.')).toBeVisible()
  expect(screen.getByText('Rotasi ini tidak menyebut Sucrose.')).toBeVisible()
  await openAbout()
  expect(screen.getByText('Kaedehara Kazuha belum ada, diganti Sucrose')).toBeVisible()
  expect(screen.getByText('Pengganti')).toBeVisible()
})

test('tanpa rotasi dan tanpa panduan', async () => {
  show(teamOf(['anastasya', 'bennett', 'tartaglia', 'sucrose']))
  expect(await screen.findByText('Rotasi belum tersedia.')).toBeVisible()
  await user.click(button('Anastasya'))
  expect(screen.getByText('Tidak ditulis KQM')).toBeVisible()
  await user.click(next())
  expect(title()).toBe('Build Bennett')
})

test('pindah build', async () => {
  show(teamOf(['xiangling', 'bennett', 'tartaglia', 'sangonomiya-kokomi']))
  await loaded()
  await user.click(button('Sangonomiya Kokomi'))
  const choice = screen.getByRole('combobox', { name: 'Build Sangonomiya Kokomi' })
  expect(choice).toHaveDisplayValue('Off-Field Support')
  await user.selectOptions(choice, 'Bloom DPS')
  expect(block('Artefak').getByText('Flower of Paradise Lost')).toBeVisible()
})

test('gagal dimuat bisa dicoba lagi, dan panduan tetap bisa dibuka', async () => {
  vi.mocked(loadDetails).mockRejectedValueOnce(new Error('offline'))
  show(international)
  expect(await screen.findByRole('alert')).toHaveTextContent('Detail gagal dimuat')
  await openAbout()
  expect(screen.getByRole('link', { name: 'Panduan KQM Xiangling' })).toHaveAttribute('href', source.url)
  await user.click(button('Rotasi'))
  await user.click(button('Coba lagi'))
  await loaded()
  expect(steps().length).toBeGreaterThan(2)
})

test('halaman yang sedang dibaca tidak bergeser saat detail selesai dimuat', async () => {
  let finish!: (value: DetailsData) => void
  vi.mocked(loadDetails).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  show(international)
  await openAbout()
  finish(longRotation())
  await vi.waitFor(() => expect(screen.getByText(/^Halaman 3 dari/)).toBeInTheDocument())
  expect(title()).toBe('Tentang tim ini')
})

test('rotasi 14 langkah menjadi dua halaman tanpa langkah hilang', async () => {
  vi.mocked(loadDetails).mockResolvedValue(longRotation())
  show(international)
  await loaded()
  const first = steps()
  expect(first).toHaveLength(10)
  await user.click(next())
  expect(title()).toBe('Rotasi')
  expect([...first, ...steps()]).toEqual(Array.from({ length: 14 }, (_, i) => `N${i + 1}`))
  expect(document.querySelector('.steps .no')).toHaveTextContent('11')
  await user.click(next())
  expect(title()).toBe('Tentang tim ini')
})

test('tabel ER tanpa baris judul tidak menjadikan datanya judul', async () => {
  show(teamOf(['razor', 'bennett', 'fischl', 'xingqiu']))
  await loaded()
  const headers = async (name: string) => {
    await user.click(button(name))
    await user.click(next())
    expect(title()).toBe(`Target ER ${name}`)
    return screen.queryAllByRole('columnheader')
  }
  expect(await headers('Fischl')).toHaveLength(0)
  expect((await headers('Xingqiu')).length).toBeGreaterThan(0)
  await headers('Razor')
  expect(screen.getByText('Target ER (untuk tim ini)')).toBeVisible()
  const [value] = screen.getAllByText('100%')
  expect(value!.previousElementSibling).toHaveTextContent('Double Electro with Fischl')
  expect(document.querySelectorAll('.er [data-ours]')).toHaveLength(1)
  expect(document.querySelector('.er [data-ours]')).toHaveTextContent('Double Electro with Fischl')
})

test('Keqing di tim Aggravate memakai build Dendro', async () => {
  show(teamOf(['keqing', 'fischl', 'nahida', 'kaedehara-kazuha'], { name: 'Aggravate' }))
  await loaded()
  await user.click(button('Keqing'))
  expect(screen.getByRole('combobox', { name: 'Build Keqing' })).toHaveDisplayValue('Dendro')
})

test('tentang tim: asal, kecocokan, versi, syarat, pilihan kami, dan arti singkatan', async () => {
  const other = sourceOf('bennett-quickguide')
  show(teamOf(['xiangling', 'bennett', 'tartaglia', 'sucrose'], {
    sources: [source, other], conditions: [{ id: 'bennett', cons: 'C6' }],
    generic: [false, false, false, true], labels: ['Xiangling', 'Bennett', 'Childe', 'Flex'],
  }), { today: '2030-01-01' })
  await openAbout()
  expect(screen.getByText('Dari KQM')).toBeVisible()
  expect(screen.getByText('Cukup cocok')).toBeVisible()
  expect(screen.getByText('Bennett perlu C6')).toBeVisible()
  expect(screen.getByText('Pilihan kami: Sucrose (slot Flex)')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Panduan KQM Xiangling' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Panduan KQM Bennett' })).toHaveAttribute('href', other.url)
  expect(screen.getAllByText(/panduan lama/)).toHaveLength(2)
  expect(screen.getByText('Elemental Burst')).toBeVisible()
})

test('kecocokan disembunyikan saat data musim kedaluwarsa', async () => {
  show(international, { showFit: false })
  await openAbout()
  expect(screen.queryByText('Cukup cocok')).toBeNull()
})

test('dari daftar ke detail, lalu kembali ke halaman daftar yang sama', async () => {
  seed('a', { owned: ['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha', 'sucrose', 'fischl', 'xingqiu', 'beidou', 'traveler-pyro'] })
  useLast('a', 'sa')
  open()
  const [row] = document.querySelectorAll<HTMLButtonElement>('button.row')
  const name = row!.querySelector('b')!.textContent!
  await user.click(row!)
  await loaded()
  expect(title()).toBe('Rotasi')
  expect(document.querySelector('.left')).toHaveTextContent(name)
  await user.click(button('Kembali ke daftar tim'))
  await vi.waitFor(() => expect(title()).toBe('Daftar tim'))
})

test('di HP, build yang panjang dibagi dua halaman dan rotasi empat langkah per halaman', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.mocked(loadDetails).mockResolvedValue(longRotation())
  show(teamOf(['durin', 'flins', 'ineffa', 'columbina'], { sources: [sourceOf('durin-quickguide')] }))
  await loaded()
  expect(steps()).toHaveLength(4)
  await user.click(button('Durin'))
  expect(title()).toBe('Build Durin')
  expect(screen.getByRole('heading', { level: 3, name: 'Senjata' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 3, name: 'Artefak' })).toBeNull()
  await user.click(next())
  expect(title()).toBe('Build Durin')
  expect(screen.queryByRole('heading', { level: 3, name: 'Senjata' })).toBeNull()
  for (const name of ['Artefak', 'Stat utama', 'Substat']) expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument()
  vi.unstubAllGlobals()
})
