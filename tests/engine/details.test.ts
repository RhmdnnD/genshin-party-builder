import { createTeamBook } from '../../src/engine/expand'
import { teamDetails } from '../../src/engine/details'
import { buildTeams, type Team } from '../../src/engine/substitute'
import type { Build, ErTable, GuideDetails, KqmDetails, Rotation } from '../../src/shared/schema'
import { find, makeData, makeGuide } from './fixture'

const data = makeData()
const teamOf = (ids: string[], d = data): Team => find(buildTeams(createTeamBook(d), new Set(ids), new Set(), d), ids)

const build = (label: string | null, sands = 'ATK%'): Build => ({
  label, sands, goblet: 'ATK%', circlet: 'CRIT', substats: [], sets: [], weapons: [], weaponsOrdered: true,
})
const rotation = (team: string, title: string | null, steps: [string, string][], kind: 'main' | 'extra' = 'main'): Rotation => ({
  team, title, kind, phase: kind === 'extra' ? 'Downtime' : null, steps: steps.map(([name, act]) => `${name} ${act}`), actors: [...new Set(steps.map(([name]) => name))].map(name => name.split('/')),
})
const guide = (ownerId: string, data: { rotations?: Rotation[]; builds?: Build[]; er?: ErTable[] }): GuideDetails => {
  const section = <T,>(list: T[] = []) => ({ version: '7.0', modified: '2026-10-01', data: list })
  return {
    slug: `${ownerId}-quickguide`, url: `https://keqingmains.com/q/${ownerId}-quickguide/`, ownerId,
    rotations: section(data.rotations), builds: section(data.builds), er: section(data.er),
  }
}
const details = (...guides: GuideDetails[]): KqmDetails => ({ updatedAt: '2026-12-27', guides })

const XL = 'Xiangling — Bennett — Tartaglia — Kazuha'
const xl = guide('xiangling', { rotations: [
  rotation(XL, null, [['tartaglia', 'E'], ['bennett', 'Q'], ['kaedehara-kazuha', 'E'], ['xiangling', 'Q']]),
  rotation(XL, null, [['bennett', 'E'], ['xiangling', 'N2']], 'extra'),
  rotation('Xiangling — Bennett — Hydro — Flex', null, [['xingqiu', 'Q'], ['bennett', 'Q'], ['sucrose', 'E'], ['xiangling', 'Q']]),
] })

describe('rotasi', () => {
  test('tim asli mendapat rotasi beserta lanjutannya', () => {
    const { rotation: r } = teamDetails(teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']), details(xl), data)
    expect(r).toMatchObject({ originalFor: [], unmentioned: [], source: { slug: 'xiangling-quickguide', version: '7.0' } })
    expect(r!.rotation).toBe(xl.rotations.data[0])
    expect(r!.extras).toEqual([xl.rotations.data[1]])
  })

  test('tim pengganti menyebut anggota aslinya', () => {
    const team = teamOf(['xiangling', 'bennett', 'tartaglia', 'sucrose'])
    expect(team.origin).toBe('substitute')
    const { rotation: r } = teamDetails(team, details(xl), data)
    expect(r!.rotation).toBe(xl.rotations.data[0])
    expect(r!.originalFor).toEqual(['kaedehara-kazuha'])
    expect(r!.unmentioned).toEqual(['sucrose'])
  })

  test('anggota asli disebut walaupun rotasinya tidak menyebutnya', () => {
    const silent = guide('xiangling', { rotations: [rotation(XL, null, [['tartaglia', 'E'], ['bennett', 'Q'], ['xiangling', 'Q']])] })
    const { rotation: r } = teamDetails(teamOf(['xiangling', 'bennett', 'tartaglia', 'sucrose']), details(silent), data)
    expect(r!.originalFor).toEqual(['kaedehara-kazuha'])
  })

  test('pelaku pilihan cukup diwakili salah satunya', () => {
    const either = guide('xiangling', { rotations: [rotation(XL, null, [['tartaglia', 'E'], ['bennett', 'Q'], ['sucrose/kaedehara-kazuha', 'E'], ['xiangling', 'Q']])] })
    const { rotation: r } = teamDetails(teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']), details(either), data)
    expect(r).toMatchObject({ originalFor: [], unmentioned: [] })
  })

  test('varian yang sesuai anggota didahulukan', () => {
    const line = 'Hu Tao — Xingqiu — Zhongli — Kazuha / Xilonen'
    const base: [string, string][] = [['hu-tao', 'E'], ['xingqiu', 'Q'], ['zhongli', 'hE']]
    const ht = guide('hu-tao', { rotations: [rotation(line, 'Xilonen', [...base, ['xilonen', 'E']]), rotation(line, 'Kazuha', [...base, ['kaedehara-kazuha', 'E']])] })
    const { rotation: r } = teamDetails(teamOf(['hu-tao', 'xingqiu', 'zhongli', 'kaedehara-kazuha']), details(ht), data)
    expect(r!.rotation.title).toBe('Kazuha')
  })

  test('rotasi baris lain tidak dipakai, dan tanpa data hasilnya null', () => {
    const team = teamOf(['keqing', 'fischl', 'kaeya', 'sucrose'])
    expect(teamDetails(team, details(xl), data).rotation).toBeNull()
    expect(teamDetails(team, details(guide('keqing', {})), data).rotation).toBeNull()
  })

  test('rotasi dari panduan anggota lain dipakai hanya untuk empat karakter yang sama persis', () => {
    const line = 'Tartaglia — Kazuha — Xiangling — Bennett'
    const only = makeData({ kqm: { updatedAt: '2026-12-26', guides: [makeGuide('xiangling', '4.5', [], [XL]), makeGuide('tartaglia', '7.1', [], [line])] } })
    const team: Team = { ...teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'], only) }
    team.sources = team.sources.filter(s => s.slug === 'xiangling-quickguide')
    const full = rotation(line, null, [['tartaglia', 'E'], ['bennett', 'Q'], ['kaedehara-kazuha', 'E'], ['xiangling', 'Q']])
    const partial = rotation(line, null, [['tartaglia', 'E'], ['bennett', 'Q'], ['xiangling', 'Q']])
    expect(teamDetails(team, details(guide('tartaglia', { rotations: [full] })), only).rotation).toMatchObject({ source: { slug: 'tartaglia-quickguide' } })
    expect(teamDetails(team, details(guide('tartaglia', { rotations: [partial] })), only).rotation).toBeNull()
  })

  test('susunan otomatis tidak punya rotasi', () => {
    const team: Team = { ...teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']), origin: 'auto' }
    expect(teamDetails(team, details(xl), data).rotation).toBeNull()
  })
})

describe('build', () => {
  const pick = (ids: string[], id: string, builds: Build[], name?: string) => {
    const team = { ...teamOf(ids), ...(name ? { name } : {}) }
    return teamDetails(team, details(guide(id, { builds })), data).members.find(m => m.id === id)!
  }
  const xlTeam = ['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']

  test('satu build selalu pasti', () => {
    expect(pick(xlTeam, 'bennett', [build(null)])).toMatchObject({ selected: 0, certain: true, source: { version: '7.0' } })
  })

  test('peran menentukan build', () => {
    const builds = [build('On-Field DPS'), build('Off-Field Support')]
    expect(pick(xlTeam, 'bennett', builds)).toMatchObject({ selected: 1, certain: true })
    expect(pick(['hu-tao', 'xingqiu', 'zhongli', 'albedo'], 'hu-tao', builds)).toMatchObject({ selected: 0, certain: true })
  })

  test('build reaksi hanya untuk tim reaksi itu', () => {
    const builds = [build('Bloom Support'), build('Off-Field Support')]
    expect(pick(xlTeam, 'bennett', builds)).toMatchObject({ selected: 1, certain: true })
    expect(pick(xlTeam, 'bennett', builds, 'Nilou Bloom')).toMatchObject({ selected: 0, certain: true })
    // Hyperbloom bukan Bloom.
    expect(pick(xlTeam, 'bennett', builds, 'Hyperbloom')).toMatchObject({ selected: 1 })
  })

  test('ejaan Overload dan keluarga Dendro dikenali', () => {
    const builds = [build('Overload'), build('Dendro'), build('Lunar-Charged')]
    for (const name of ['Aggravate', 'Quickbloom', 'Spread']) expect(pick(xlTeam, 'bennett', builds, name)).toMatchObject({ selected: 1, certain: true })
    expect(pick(xlTeam, 'bennett', builds, 'Overloaded')).toMatchObject({ selected: 0, certain: true })
    expect(pick(xlTeam, 'bennett', [build('Quicken'), build('Hyperbloom')], 'Aggravate')).toMatchObject({ selected: 0, certain: true })
  })

  test('build yang tidak disarankan KQM tidak dipilih, tanpa label berarti build utama', () => {
    expect(pick(xlTeam, 'bennett', [build('Pure Healer (Not Recommended)'), build('C0–C5')])).toMatchObject({ selected: 1 })
    expect(pick(xlTeam, 'xiangling', [build(null), build('Driver Build')])).toMatchObject({ selected: 0 })
    expect(pick(xlTeam, 'bennett', [build('On-Field Healer / Enabler'), build('Off-Field Support')])).toMatchObject({ selected: 1, certain: true })
  })

  test('jika tidak bisa dipastikan, yang pertama dipakai dan ditandai', () => {
    expect(pick(xlTeam, 'bennett', [build('C0–C5'), build('C6')])).toMatchObject({ selected: 0, certain: false })
  })

  test('karakter tanpa panduan', () => {
    const { members } = teamDetails(teamOf(xlTeam), details(), data)
    expect(members.map(m => m.id)).toEqual(teamOf(xlTeam).members)
    expect(members[0]).toMatchObject({ builds: [], source: null, er: { tables: [], teamRow: null } })
  })
})

describe('target ER', () => {
  const er = (...heads: string[]) => [{ label: null, rows: [['', 'C0'], ...heads.map(h => [h, '200%'])] }]
  const rowOf = (heads: string[]) =>
    teamDetails(teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha']), details(guide('xiangling', { er: er(...heads) })), data)
      .members.find(m => m.id === 'xiangling')!.er.teamRow

  test('baris yang menyebut rekan setim', () => {
    expect(rowOf(['Solo Pyro', 'With Bennett', 'With Fischl'])).toEqual({ table: 0, row: 2 })
    expect(rowOf(['With Kazuha'])).toEqual({ table: 0, row: 1 })
  })

  test('jumlah elemen harus sesuai timnya', () => {
    expect(rowOf(['Solo Pyro with Bennett'])).toBeNull()
    expect(rowOf(['Double Pyro with Bennett'])).toEqual({ table: 0, row: 1 })
    expect(rowOf(['Solo Pyro with Bennett', 'Double Pyro (Bennett)'])).toEqual({ table: 0, row: 2 })
    expect(rowOf(['Triple or Double Pyro w/ Bennett'])).toEqual({ table: 0, row: 1 })
  })

  test('syarat yang tidak bisa diperiksa dianggap umum', () => {
    expect(rowOf(['On-Field Bennett'])).toBeNull()
    expect(rowOf(['With C6 Bennett'])).toBeNull()
  })

  test('selain itu umum', () => {
    expect(rowOf(['Solo Pyro', 'With Fischl'])).toBeNull()
    expect(rowOf(['With Bennett and Fischl'])).toBeNull()
    expect(rowOf(['Without Bennett'])).toBeNull()
    expect(rowOf(['With Bennett', 'With Kazuha'])).toBeNull()
  })
})

test('data panduan yang tidak punya baris tim itu tidak dipakai', () => {
  const d = makeData({ kqm: { updatedAt: '2026-12-26', guides: [makeGuide('xiangling', '4.5', [], [XL])] } })
  const wrong = guide('xiangling', { rotations: [rotation('Xiangling — Bennett — Yelan — Zhongli', null, [['xiangling', 'Q'], ['bennett', 'Q']])] })
  expect(teamDetails(teamOf(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'], d), details(wrong), d).rotation).toBeNull()
})
