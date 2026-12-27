import { readFileSync } from 'node:fs'
import raw from '../src/data/generated/characters.json'
import gearRaw from '../src/data/generated/gear.json'
import { parseDetails, parseRotations } from '../scripts/details-parse'
import { parseGuide } from '../scripts/kqm-parse'
import { CharacterSchema, GearSchema, GuideDetailsSchema, teamLine } from '../src/shared/schema'

const characters = CharacterSchema.array().parse(raw)
const gear = GearSchema.parse(gearRaw)
const urlOf = (slug: string) => `https://keqingmains.com/q/${slug}-quickguide/`
const fixture = (slug: string) => readFileSync(`tests/fixtures/kqm-details/${slug}.html`, 'utf8')
const rotationsOf = (slug: string, html = fixture(slug)) => parseRotations(html, urlOf(slug), characters)
const page = (body: string) =>
  `<html><head><meta property="article:modified_time" content="2026-01-01"></head><body><h1>Teams</h1>${body}</body></html>`

describe('rotasi', () => {
  test('rotasi pertama, lanjutan, dan downtime', () => {
    const [first, downtime, following] = rotationsOf('xiangling')
    expect(first).toMatchObject({ kind: 'main', phase: 'First Rotation', title: null })
    expect(first!.steps[0]).toBe('Childe E')
    expect(first!.actors).toEqual([['tartaglia'], ['bennett'], ['kaedehara-kazuha'], ['xiangling']])
    expect(downtime).toMatchObject({ kind: 'extra', phase: 'Downtime', team: first!.team })
    expect(following).toMatchObject({ kind: 'extra', phase: 'Following Rotation', team: first!.team })
  })

  test('varian, dan angka catatan kaki dibuang', () => {
    const furina = rotationsOf('furina')
    expect(furina[0]).toMatchObject({ title: 'Xilonen', kind: 'main' })
    expect(furina[1]!.steps).toContain('Zhongli hED')
    expect(JSON.stringify(furina)).not.toMatch(/[¹²³⁴⁵⁶]/)
  })

  test('beberapa rotasi dalam satu blok', () => {
    const [nicole, escoffier] = rotationsOf('qiqi')
    expect(nicole).toMatchObject({ title: 'Nicole', actors: [['yae-miko'], ['qiqi'], ['nicole'], ['sandrone']] })
    expect(escoffier).toMatchObject({ title: 'Escoffier', team: nicole!.team })
    expect(nicole!.steps[1]).toBe('Qiqi E (Q)')
  })

  test('awalan Opener dan Ongoing', () => {
    const html = page(`<figcaption>Clorinde — Sara — Chevreuse — Mavuika</figcaption>
      <p class="rot"><strong>Sample Rotation (Mavuika)</strong><br>Opener: Sara E &gt; Mavuika Q &gt; Clorinde E<br>Ongoing Rotation: Sara C &gt; Clorinde Q</p>`)
    expect(rotationsOf('clorinde', html)).toEqual([
      expect.objectContaining({ title: 'Mavuika', phase: 'Opener', kind: 'main', steps: ['Sara E', 'Mavuika Q', 'Clorinde E'] }),
      expect.objectContaining({ title: 'Mavuika', phase: 'Ongoing Rotation', kind: 'extra' }),
    ])
  })

  test('Traveler tanpa elemen adalah Traveler di baris timnya', () => {
    const html = page('<figcaption>Alyosha — Qiqi — Cryo Traveler — Sandrone</figcaption><p class="rot">Alyosha EQ &gt; Traveler¹ E N1C Q &gt; Sandrone combo</p>')
    expect(rotationsOf('alyosha', html)[0]!.actors).toEqual([['alyosha'], ['traveler-cryo'], ['sandrone']])
  })

  test('catatan kaki dan judul yang memuat ">" bukan rotasi', () => {
    const html = page(`<figcaption>Skirk — Furina — Escoffier — Vodyanitsa</figcaption>
      <p class="rot"><strong>Sample Rotation (&lt;250ms ping)</strong><br>(Escoffier E &gt; Furina Q)<sup>1</sup> &gt; Skirk tE<br><br>
      <strong>Sample Rotation (&gt;250ms ping)</strong><br>Furina Q &gt; Skirk tE<br><br><sup>1</sup>In the first rotation, do (Furina Q &gt; Escoffier E) instead.</p>`)
    expect(rotationsOf('skirk', html).map(r => [r.title, r.steps])).toEqual([
      ['<250ms ping', ['(Escoffier E', 'Furina Q)', 'Skirk tE']], ['>250ms ping', ['Furina Q', 'Skirk tE']],
    ])
  })

  test('pelaku yang bisa saling menggantikan disimpan bersama', () => {
    const html = page('<figcaption>Sigewinne — Nilou — Nahida — Yelan / Xingqiu</figcaption><p class="rot">Nilou E &gt; Yelan/Xingqiu EQ &gt; Nahida E Q/N2</p>')
    expect(rotationsOf('sigewinne', html)[0]!.actors).toEqual([['nilou'], ['yelan', 'xingqiu'], ['nahida']])
  })

  test('rotasi setelah baris tim yang tidak terbaca tidak menempel ke tim sebelumnya', () => {
    const html = page(`<figcaption>Clorinde — Sara — Chevreuse — Mavuika</figcaption>
      <figcaption>Clorinde — Siapa — Chevreuse — Mavuika</figcaption><p class="rot">Siapa E &gt; Clorinde E</p>`)
    expect(rotationsOf('clorinde', html)).toEqual([])
  })

  test.each(['furina', 'xiangling', 'qiqi', 'kokomi', 'raiden'])('%s: tim ada dan tidak ada catatan', slug => {
    const { guide } = parseGuide(fixture(slug), urlOf(slug), characters)
    const rotations = rotationsOf(slug)
    expect(rotations.length).toBeGreaterThan(3)
    for (const r of rotations) {
      expect(guide!.teams.map(t => teamLine(t.slots.map(s => s.label)))).toContain(r.team)
      expect(r.steps.join()).not.toContain('catatan')
      expect(r.steps.length).toBeGreaterThan(1)
    }
  })

  test('panduan tanpa rotasi', () => expect(rotationsOf('hu-tao')).toEqual([]))
})

describe('build', () => {
  const detailsOf = (slug: string, html = fixture(slug)) => {
    const { details } = parseDetails(html, urlOf(slug), characters, gear)
    return GuideDetailsSchema.parse(details)
  }
  const buildsOf = (slug: string, html?: string) => detailsOf(slug, html).builds.data

  test('satu build per bab: Kokomi', () => {
    const builds = buildsOf('kokomi')
    expect(builds.map(b => b.label)).toEqual(['On-Field Healer / Enabler', 'Off-Field Support', 'Bloom DPS'])
    expect(builds[1]!.weapons[0]!.items[0]).toEqual({ id: 'thrilling-tales-of-dragon-slayers' })
    expect(builds[2]!.sets[0]!.items[0]!.ids).toEqual(['flower-of-paradise-lost'])
    expect(builds[2]!.sets.flatMap(g => g.items.flatMap(i => i.ids))).not.toContain('ocean-hued-clam')
  })

  test('beberapa main stat, set dan senjata dipakai bersama: Bennett', () => {
    const builds = buildsOf('bennett')
    expect(builds.map(b => b.label).slice(0, 2)).toEqual(['Healing Support', 'Invested Support or DPS'])
    expect(builds[0]).toMatchObject({ sands: 'ER / HP%', goblet: 'HP%' })
    expect(builds[1]).toMatchObject({ sands: 'EM / ATK% / ER', goblet: 'Pyro DMG Bonus' })
    expect(builds[0]!.sets.length).toBeGreaterThan(0)
    expect(builds[0]!.sets).toEqual(builds[1]!.sets)
  })

  test('Xiangling', () => {
    const { builds, er, version } = { ...detailsOf('xiangling'), builds: buildsOf('xiangling'), version: detailsOf('xiangling').builds.version }
    expect(builds).toHaveLength(1)
    expect(builds[0]).toMatchObject({
      label: null, sands: 'ER% or EM or ATK%', goblet: 'Pyro DMG Bonus', circlet: 'CRIT Rate or CRIT DMG',
      substats: [{ label: null, text: 'ER% (until requirement) > CRIT > ATK% (= EM)' }], weaponsOrdered: true,
    })
    expect(builds[0]!.sets).toHaveLength(1)
    expect(builds[0]!.sets[0]!.items[0]).toEqual({ label: '4pc Emblem of Severed Fate', ids: ['emblem-of-severed-fate'] })
    expect(builds[0]!.sets[0]!.items).toHaveLength(3)
    expect(builds[0]!.weapons[0]!.items).toHaveLength(5)
    expect(builds[0]!.weapons[0]!.items).toContainEqual({ id: 'the-catch', refinement: 'R5' })
    expect(er.data[0]!.rows.length).toBeGreaterThan(2)
    expect(version).toBe('4.5')
  })

  test('baris judul tabel dan substat bernomor: Hu Tao', () => {
    const [build] = buildsOf('hu-tao')
    expect(build!.weapons[0]!.items[0]).toEqual({ id: 'staff-of-homa' })
    expect(build!.substats[0]!.text).toMatch(/^EM to ~100 > CRIT > EM to 200-300 > HP%/)
  })

  test('prioritas talent bukan substat: Raiden', () => {
    const builds = buildsOf('raiden')
    expect(builds.map(b => b.label)).toEqual(['On-Field DPS', 'Hyperbloom / Overloaded Trigger'])
    expect(builds[1]).toMatchObject({ sands: 'Elemental Mastery', goblet: 'Elemental Mastery', circlet: 'Elemental Mastery', substats: [{ text: 'EM' }] })
    expect(JSON.stringify(builds)).not.toContain('Talent')
  })

  test('daftar senjata menurut abjad: Tartaglia', () => {
    const [build] = buildsOf('tartaglia')
    expect(build!.weaponsOrdered).toBe(false)
    expect(build!.weapons.length).toBeGreaterThan(0)
  })

  test('kelompok senjata tetap memakai label KQM: Ganyu', () => {
    const [build] = buildsOf('ganyu')
    expect(build!.weapons.map(g => g.label)).toEqual(['Freeze / Mono Cryo', 'Melt', 'Off-Field'])
    expect(build!.substats.map(s => s.label)).toEqual(['Freeze / Support', 'Melt'])
  })

  test('kelompok set: Mavuika', () =>
    expect(buildsOf('mavuika')[0]!.sets.map(g => g.label)).toEqual(['On-Field', 'Off-Field']))

  test('tanpa baris tim, build tetap terbaca: Lisa', () => {
    const details = detailsOf('lisa')
    expect(details.rotations.data).toEqual([])
    expect(details.builds.data.map(b => b.label)).toEqual(['On-Field Electro DPS', 'Off-Field Electro DPS / Support'])
  })

  const table = (...cells: string[]) => `<table>${cells.map(c => `<tr><td><strong>${c}</strong></td><td>x</td></tr>`).join('')}</table>`
  const stats = '<h2>Artifact Stats</h2><table><tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>ATK%</td><td>ATK%</td><td>CRIT</td></tr></table>'

  const statPage = (rows: string, after = '') => page(`<h2>Artifact Stats</h2><table>${rows}</table>${after}`)

  test('pilihan main stat di baris terpisah tidak menempel', () => {
    const [build] = buildsOf('sara', statPage('<tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>ER%<br>ATK%</td><td><p>Electro DMG%</p><p>ATK%</p></td><td>CRIT Rate<br>CRIT DMG</td></tr>',
      '<p><strong>Substats</strong><br>ER% (until requirement) &gt; ATK%</p>'))
    expect(build).toMatchObject({ sands: 'ER% / ATK%', goblet: 'Electro DMG% / ATK%', circlet: 'CRIT Rate / CRIT DMG', substats: [{ label: null, text: 'ER% (until requirement) > ATK%' }] })
  })

  test('satu baris per gaya main menjadi build sendiri', () => {
    const builds = buildsOf('hu-tao', statPage(
      '<tr><td>Mainstats</td><td>Sands</td><td>Goblet</td><td>Circlet*</td></tr><tr><td>Quicken</td><td>ER</td><td>ATK</td><td>CRIT</td></tr><tr><td>Bloom</td><td>EM</td><td>EM</td><td>EM</td></tr>',
      '<h3>Substat Priority</h3><p>ER &gt; EM<sup>1</sup> &gt; CRIT</p>'))
    expect(builds.map(b => [b.label, b.sands])).toEqual([['Quicken', 'ER'], ['Bloom', 'EM']])
    expect(builds.map(b => b.substats)).toEqual([[{ label: null, text: 'ER > EM > CRIT' }], [{ label: null, text: 'ER > EM > CRIT' }]])
  })

  test('baris kedua tanpa nama adalah pilihan lain', () => {
    const [build] = buildsOf('hu-tao', statPage('<tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>EM</td><td>EM</td><td>EM</td></tr><tr><td>HP%</td><td>EM</td><td>HP%</td></tr>'))
    expect(build).toMatchObject({ sands: 'EM or HP%', goblet: 'EM' })
  })

  test('judul yang menyebut level talent tetap bagian stats', () => {
    const builds = buildsOf('hu-tao', statPage('', `<h4>C0–C5 and Burst Talent Level 9</h4><table><tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>ATK%</td><td>Geo</td><td>CRIT</td></tr></table>
      <p class="substats">Stat Priority: ATK% &gt; CRIT</p><h4>C6 or Burst Talent Level 10+</h4><table><tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>DEF%</td><td>Geo</td><td>CRIT</td></tr></table>`))
    expect(builds.map(b => b.label)).toEqual(['C0–C5 and Burst Talent Level 9', 'C6 or Burst Talent Level 10+'])
    expect(builds[0]!.substats).toHaveLength(1)
  })

  test('sel ER yang digabung diulang, sehingga kolomnya tetap lurus', () => {
    const html = page('<h2>ER Requirements</h2><table><tr><td rowspan="2">Solo</td><td>C0</td><td>200%</td></tr><tr><td>C2</td><td>180%</td></tr></table>')
    expect(detailsOf('hu-tao', html).er.data[0]!.rows).toEqual([['Solo', 'C0', '200%'], ['Solo', 'C2', '180%']])
  })

  test('beberapa nama dalam satu sel tidak menempel', () => {
    const cell = (...names: string[]) => `<table><tr><td>${names.map(n => `<strong>${n}</strong>`).join('<br>')}</td><td>x</td></tr></table>`
    const [build] = buildsOf('nicole', page(`${stats}<h2>Artifact Sets</h2>${cell('4pc Instructor', '4pc Noblesse Oblige')}<h2>Weapons</h2>${cell('5★', 'Azurelight,', 'Summit Shaper')}`))
    expect(build!.sets[0]!.items).toEqual([{ label: '4pc Instructor / 4pc Noblesse Oblige', ids: ['instructor', 'noblesse-oblige'] }])
    expect(build!.weapons[0]!.items.map(w => w.id)).toEqual(['azurelight', 'summit-shaper'])
    expect(parseDetails(page(`${stats}<h2>Weapons</h2>${cell('5★', 'Azurelight,', 'Summit Shaper')}`), urlOf('nicole'), characters, gear).issues.filter(i => i.kind === 'build-unknown')).toEqual([])
  })

  test('dua urutan substat dalam satu paragraf dipisah', () => {
    const [build] = buildsOf('yaoyao', page(`${stats}<p class="substats">Stat Priority:<br>Nilou Bloom: ER% &gt; HP%<br>Spread: CRIT &gt; EM</p>`))
    expect(build!.substats).toEqual([{ label: 'Nilou Bloom', text: 'ER% > HP%' }, { label: 'Spread', text: 'CRIT > EM' }])
  })

  test('angka ER yang belum diisi KQM dikosongkan, dan label memuat nama build', () => {
    const html = page('<h2>Freeze</h2><h3>ER Requirements</h3><h4>Solo Cryo</h4><table><tr><td></td><td>C0</td></tr><tr><td>1 Skill</td><td>XXX–YYY%</td></tr><tr><td>2 Skills</td><td>150%</td></tr></table>')
    expect(detailsOf('rosaria', html).er.data).toEqual([{ label: 'Freeze · Solo Cryo', rows: [['', 'C0'], ['1 Skill', ''], ['2 Skills', '150%']] }])
  })

  test('kelompok umum bukan nama yang tidak dikenal', () => {
    const { issues } = parseDetails(page(`${stats}<h2>Weapons</h2>${table('Other 5★ CRIT Swords', 'ER% Bows', '5★ Tombak Baru')}`), urlOf('hu-tao'), characters, gear)
    expect(issues.find(i => i.kind === 'build-unknown')!.detail).toBe('5★ Tombak Baru')
  })

  test('selalu ada pilihan 4★ ke bawah jika KQM menulisnya', () => {
    const five = ['Staff of Homa', 'Engulfing Lightning', 'Skyward Spine', 'Vortex Vanquisher', 'Calamity Queller', 'Primordial Jade Winged-Spear']
    const [build] = buildsOf('hu-tao', page(`${stats}<h2>Weapons</h2>${table(...five.map(n => `5★ ${n}`), '4★ Dragon’s Bane')}`))
    expect(build!.weapons[0]!.items.map(w => w.id)).toEqual(['staff-of-homa', 'engulfing-lightning', 'skyward-spine', 'vortex-vanquisher', 'dragon-s-bane'])
  })

  test('beberapa senjata dalam satu sel, dan judul tim menutup bagian senjata', () => {
    const [build] = buildsOf('hu-tao', page(`${stats}<h2>Weapons</h2>${table('5★ Staff of Homa, Skyward Spine')}<h4>Teambuilding</h4>${table('Deathmatch')}`))
    expect(build!.weapons[0]!.items.map(w => w.id)).toEqual(['staff-of-homa', 'skyward-spine'])
  })

  test('nama tak dikenal dilaporkan satu baris per panduan, kalimat tidak disimpan', () => {
    const { details, issues } = parseDetails(
      page(`${stats}<h2>Weapons</h2>${table('5★ Tombak Baru', '4★ Pedang Baru', 'Staff of Homa')}<h2>ER Requirements</h2>${table('a'.repeat(200))}`),
      urlOf('hu-tao'), characters, gear)
    expect(issues.filter(i => i.kind === 'build-unknown')).toEqual([{ slug: 'hu-tao-quickguide', kind: 'build-unknown', detail: '5★ Tombak Baru, 4★ Pedang Baru' }])
    expect(details!.er.data).toEqual([])
  })
})

test('urutan substat memakai judul kecil di atasnya sebagai label', () => {
  const html = page(`<h1>Artifacts</h1><h2>Artifact Stats</h2><table><tr><td>Sands</td><td>Goblet</td><td>Circlet</td></tr><tr><td>EM</td><td>EM</td><td>EM</td></tr></table>
    <h3>Stat Priority</h3><h4>Off-Field</h4><p class="substats">ER &gt; EM</p><h4>On-Field</h4><p class="substats">ER &gt; CRIT</p>`)
  expect(parseDetails(html, urlOf('nahida'), characters, gear).details!.builds.data[0]!.substats).toEqual([
    { label: 'Off-Field', text: 'ER > EM' }, { label: 'On-Field', text: 'ER > CRIT' },
  ])
})
