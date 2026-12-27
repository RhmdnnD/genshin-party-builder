// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { loadDetails, type DetailsData } from '../../src/data/details'
import type { RankedTeam } from '../../src/engine/rank'
import { TeamCard } from '../../src/ui/TeamCard'

vi.mock('../../src/data/details', () => ({ loadDetails: vi.fn() }))

const read = (name: string) => JSON.parse(readFileSync(`src/data/generated/${name}.json`, 'utf8'))
const real: DetailsData = { details: read('kqm-details'), gear: read('gear') }
const data = loadGameData()
const user = userEvent.setup()

const guide = data.kqm.guides.find(g => g.slug === 'xiangling-quickguide')!
const source = { slug: guide.slug, url: guide.url, version: guide.version, modified: guide.modified }
const teamOf = (members: string[], extra: Partial<RankedTeam> = {}): RankedTeam => ({
  templateId: 'x', members: members as RankedTeam['members'], mainId: members[0]!, name: null, generic: [false, false, false, false],
  labels: members, conditions: [], sources: [source], origin: 'kqm', substitutions: [],
  fit: { tier: 1, fine: 0 }, hasStar: false, staleGuide: false, score: 0, strength: 0, ...extra,
})
const international = teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'])
const card = (team: RankedTeam) => <TeamCard label="Tim 1" team={team} showFit starred={new Set()} data={data} today="2026-12-27" />
const toggle = () => screen.getByRole('button', { name: 'Rotasi & build' })
const member = (name: string) => within(screen.getByRole('region', { name: `Build ${name}` }))

beforeEach(() => void vi.mocked(loadDetails).mockReset().mockResolvedValue(real))
afterEach(cleanup)

test('dibuka dan ditutup dengan keyboard, data baru dimuat saat dibuka', async () => {
  render(card(international))
  expect(loadDetails).not.toHaveBeenCalled()
  expect(toggle()).toHaveAttribute('aria-expanded', 'false')
  toggle().focus()
  await user.keyboard('{Enter}')
  expect(toggle()).toHaveAttribute('aria-expanded', 'true')
  expect(await screen.findByText('Childe E')).toBeVisible()
  expect(screen.queryByText(/Rotasi ini untuk tim asli/)).toBeNull()
  await user.keyboard('{Enter}')
  expect(screen.queryByText('Childe E')).toBeNull()
})

test('build menampilkan artefak, senjata, stats, ER, dan sumbernya', async () => {
  render(card(international))
  await user.click(toggle())
  await screen.findByText('Childe E')
  const xiangling = member('Xiangling')
  expect(xiangling.getByText('4pc Emblem of Severed Fate')).toBeVisible()
  expect(xiangling.getByText(/"?The Catch"?/)).toBeVisible()
  expect(xiangling.getByText('Pyro DMG Bonus')).toBeVisible()
  expect(xiangling.getByText('ER% (until requirement) > CRIT > ATK% (= EM)')).toBeVisible()
  expect(xiangling.getByText('Target ER (umum)')).toBeVisible()
  expect(xiangling.getByRole('link', { name: 'Panduan KQM Xiangling' })).toHaveAttribute('href', guide.url)
  expect(member('Tartaglia').getByText('Tidak berurutan')).toBeVisible()
})

test('tim pengganti diberi keterangan', async () => {
  render(card(teamOf(['xiangling', 'bennett', 'tartaglia', 'sucrose'], {
    origin: 'substitute', substitutions: [{ missing: 'kaedehara-kazuha', replacement: 'sucrose', generic: false }],
  })))
  await user.click(toggle())
  expect(await screen.findByText('Rotasi ini untuk tim asli dengan Kaedehara Kazuha.')).toBeVisible()
  expect(screen.getByText('Rotasi ini tidak menyebut Sucrose.')).toBeVisible()
})

test('tanpa rotasi dan tanpa panduan', async () => {
  render(card(teamOf(['anastasya', 'bennett', 'tartaglia', 'sucrose'])))
  await user.click(toggle())
  expect(await screen.findByText('Rotasi belum tersedia.')).toBeVisible()
  expect(member('Anastasya').getByText('Tidak ditulis KQM')).toBeVisible()
})

test('pindah build', async () => {
  render(card(teamOf(['xiangling', 'bennett', 'tartaglia', 'sangonomiya-kokomi'])))
  await user.click(toggle())
  const kokomi = await screen.findByRole('combobox', { name: 'Build Sangonomiya Kokomi' })
  expect(kokomi).toHaveDisplayValue('Off-Field Support')
  await user.selectOptions(kokomi, 'Bloom DPS')
  expect(member('Sangonomiya Kokomi').getByText('4pc Flower of Paradise Lost')).toBeVisible()
})

test('gagal dimuat bisa dicoba lagi', async () => {
  vi.mocked(loadDetails).mockRejectedValueOnce(new Error('offline'))
  render(card(international))
  await user.click(toggle())
  expect(await screen.findByText(/Detail gagal dimuat/)).toBeVisible()
  expect(screen.getByRole('link', { name: /Buka panduan KQM/ })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Coba lagi' }))
  expect(await screen.findByText('Childe E')).toBeVisible()
})

test('detail tertutup saat anggota tim berubah', async () => {
  const { rerender } = render(card(international))
  await user.click(toggle())
  await screen.findByText('Childe E')
  rerender(card(teamOf(['xiangling', 'bennett', 'yelan', 'sucrose'])))
  expect(toggle()).toHaveAttribute('aria-expanded', 'false')
})

test('tabel ER tanpa baris judul tidak menjadikan datanya judul', async () => {
  render(card(teamOf(['razor', 'bennett', 'fischl', 'xingqiu'])))
  await user.click(toggle())
  await screen.findByRole('region', { name: 'Build Fischl' })
  const headers = (name: string) => member(name).queryAllByRole('columnheader', { hidden: true })
  expect(headers('Fischl')).toHaveLength(0)
  expect(headers('Xingqiu').length).toBeGreaterThan(0)
  const razor = member('Razor')
  expect(razor.getByText('Target ER (untuk tim ini)')).toBeVisible()
  const [value] = razor.getAllByText('100%')
  expect(value).toBeVisible()
  expect(value!.previousElementSibling).toHaveTextContent('Double Electro with Fischl')
})

test('Keqing di tim Aggravate memakai build Dendro', async () => {
  render(card(teamOf(['keqing', 'fischl', 'nahida', 'kaedehara-kazuha'], { name: 'Aggravate' })))
  await user.click(toggle())
  expect(await screen.findByRole('combobox', { name: 'Build Keqing' })).toHaveDisplayValue('Dendro')
})
