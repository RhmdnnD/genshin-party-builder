import type { CheerioAPI } from 'cheerio'
import {
  MAX_LABEL, teamLine, type Build, type Character, type ErTable, type Gear, type Group, type GuideDetails, type Rotation, type WeaponChoice,
} from '../src/shared/schema'
import { parseVersion } from '../src/shared/versions'
import { resolveSet, resolveWeapon } from './gear-names'
import { readGuide, slugOf, type ParseIssue } from './kqm-parse'
import { resolveName } from '../src/shared/names'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()
const NOTE_MARK = '\u0001'
const FOOTNOTE = /[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g
/** Rotasi yang dimainkan setelah rotasi pertama. */
const EXTRA = /follow|subsequent|ongoing|downtime|second|later|repeat/i
const TITLE = /^(sample|example) rotations?\s*(\([^)]*\))?\s*:?$/i
const PHASE = /^((?:opener|opening|ongoing|first|second|following|subsequent)(?: rot(?:ation)?s?)?|downtime)\s*:\s*/i

/** Teks per baris, tanpa angka catatan kaki. Baris yang diawali angka itu adalah isi catatannya, jadi dibuang. */
function linesOf($: CheerioAPI, el: Parameters<CheerioAPI>[0]): string[] {
  const node = $(el as never).clone()
  node.find('sup').replaceWith(NOTE_MARK)
  node.find('br').replaceWith('\n')
  return node.text().split('\n').map(clean).filter(line => !line.startsWith(NOTE_MARK)).map(line => clean(line.replaceAll(NOTE_MARK, ''))).filter(Boolean)
}

/** "Pyro Traveler hE Q" -> traveler-pyro. Nama terpanjang yang dikenal menang. */
function actorOf(step: string, characters: Character[]): string | null {
  const words = step.replace(/^[([]+/, '').split(' ').map(w => w.replace(/[)\],:]+$/, ''))
  for (let n = Math.min(3, words.length); n > 0; n--) {
    const id = resolveName(words.slice(0, n).join(' '), characters)
    if (id) return id
  }
  return null
}

function readSteps(text: string): string[] | null {
  const steps = text.replace(FOOTNOTE, '').split(/\s*>\s*/).map(clean).filter(Boolean)
  return steps.length > 1 && steps.every(step => step.length <= MAX_LABEL) ? steps : null
}

/** Judul blok, misalnya "Sample Rotation (Xilonen)". */
function readTitle(line: string): { title: string | null; phase: string | null } {
  const text = clean(line.replace(FOOTNOTE, ''))
  const variant = /\(([^)]+)\)?/.exec(text)?.[1]
  const phase = clean(text.replace(/\(.*$/, '').replace(/:$/, ''))
  const short = (value: string | undefined) => (value && value.length <= MAX_LABEL ? value : null)
  return { title: short(variant && clean(variant)), phase: /^(sample|example) rotation?s?$/i.test(phase) ? null : short(phase) }
}

export function parseRotations(html: string, url: string, characters: Character[]): Rotation[] {
  return readRotations(readGuide(html, url, characters), characters)
}

export function readRotations({ $, guide, teamAt }: ReturnType<typeof readGuide>, characters: Character[]): Rotation[] {
  const rotations: Rotation[] = []
  if (!guide) return rotations
  let team: string | null = null
  let traveler: string | null = null
  $('body *').each((_, el) => {
    if (teamAt.has(el)) {
      const index = teamAt.get(el)!
      const slots = index === null ? [] : guide.teams[index]!.slots
      team = index === null ? null : teamLine(slots.map(s => s.label))
      const travelers = slots.flatMap(s => s.options.flatMap(o => (o.type === 'character' && o.id.startsWith('traveler-') ? [o.id] : [])))
      traveler = travelers.length === 1 ? travelers[0]! : null
    }
    if (el.tagName !== 'p' || !$(el).hasClass('rot') || team === null) return
    let heading: ReturnType<typeof readTitle> = { title: null, phase: null }
    for (const line of linesOf($, el)) {
      const prefix = PHASE.exec(line)
      const steps = /^[¹²³⁴⁵⁶*]/.test(line) || TITLE.test(line) ? null : readSteps(prefix ? line.slice(prefix[0].length) : line)
      if (!steps) {
        if (TITLE.test(line) || (/rotatio|downtime/i.test(line) && !line.includes('>') && line.length <= 90)) heading = readTitle(line)
        continue
      }
      const phase = prefix ? clean(prefix[1]!) : heading.phase
      const actors = steps.map(s => [...new Set(s.split('/').flatMap(part => actorOf(part.trim(), characters) ?? (/^\W*(Traveler|MC)\b/.test(part) && traveler ? traveler : [])))])
      rotations.push({ team, title: heading.title, phase, kind: EXTRA.test(phase ?? '') ? 'extra' : 'main', steps, actors: [...new Map(actors.filter(a => a.length > 0).map(a => [a.join(), a])).values()] })
    }
  })
  return rotations
}

type Kind = 'stats' | 'sets' | 'weapons' | 'er' | 'other'
/** Judul bagian. Yang lebih dulu cocok menang. */
const KINDS: [RegExp, Kind][] = [
  [/team|synerg|combo|playstyle|talent(?! level)|constellation|mechanic|new content|infographic/i, 'other'],
  [/\ber\b.*(req|need)|energy (recharge )?req/i, 'er'],
  [/artifacts? (main )?stats?|^(main |sub)?stats?( priorit\w+)?$/i, 'stats'],
  [/artifact sets?|artifact recommend/i, 'sets'],
  [/weapons?\b/i, 'weapons'],
]
/** Judul yang hanya membagi daftar, bukan nama build. */
const GENERIC = /^(artifacts?|builds?|gearing|equipment)$|quick guide|character overview|(?<!not )recc?omm?end|\bother\b|options?$|\bbest\b|general|alternative|situational|^\d\s*(★|-?\s*stars?)/i
/** "Other 5★ CRIT Swords" adalah kelompok, bukan nama senjata. */
const CATEGORY = /\b(other|any|crit|er|em|atk|hp|def|dps|recommended|solid|support|offensive|solo|mono|double|options?|weapons|swords|bows|catalysts|claymores|polearms|stat sticks|sidegrades|downgrades)\b|(ER|EM|ATK|HP|DEF)%/i
const TABLE_HEADINGS = /^(weapons?|artifact sets?|sets?|notes?|name|sword|bow|catalyst|claymore|polearm)s?$/i
const [MAX_WEAPONS, MAX_SETS, MAX_GROUPS, MAX_ER_ROWS, MAX_ER_COLUMNS] = [5, 3, 5, 14, 8]

type Heading = { level: number; kind: Kind | null; label: string | null; substats: boolean }

function readHeading(level: number, text: string): Heading {
  const kind = KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? null
  // "Reverse Melt Artifact Sets" dan "Artifact Sets — On-Field" memuat nama build di sekitar nama bagiannya.
  const rest = clean(text
    .replace(/artifacts? ((main )?stats?|sets?)|weapons?|\ber\b (req\w*|needs?)|energy (recharge )?req\w*/gi, ' ')
    .replace(/^[\s—–:-]+|[\s—–:-]+$/g, ''))
  const usable = rest && rest.length <= MAX_LABEL && !GENERIC.test(rest) && kind !== 'other' && !/^(main |sub)?stats?( priorit\w+)?$/i.test(rest)
  return { level, kind, label: usable ? rest : null, substats: /^(sub)?stats? priorit/i.test(text) }
}

/** Isi <strong> terluar saja, karena sebagian halaman menulisnya bersarang sehingga nama terbaca dua kali. */
function namesIn($: CheerioAPI, cell: Parameters<CheerioAPI>[0]): string[] {
  const strong = $(cell as never).find('strong').filter((_, s) => $(s).parents('strong').length === 0)
  const texts = [...new Set(strong.toArray().map(s => clean($(s).text())).filter(Boolean))]
  return texts.length > 0 ? texts : [clean($(cell as never).text())]
}

const note = (text: string) => clean(text.replace(FOOTNOTE, '').replace(/\*/g, ''))
const short = (text: string | undefined) => (text && text.length <= MAX_LABEL ? text : null)

/** Teks sel, dengan baris baru dibaca sebagai pilihan lain. */
function cellText($: CheerioAPI, cell: Parameters<CheerioAPI>[0]): string {
  const node = $(cell as never).clone()
  node.find('sup').remove()
  node.find('br').replaceWith('\n')
  node.find('p,li,div').append('\n')
  return note(node.text().split('\n').map(clean).filter(Boolean).join(' / ').replace(/\b(or|and) \/ |(?<=\b(?:or|and)) \/|\/ (?=or\b|and\b)/g, m => m.replace('/', '').replace(/ +/g, ' ')))
}

/** Sel per baris dan kolom. Sel yang digabung (rowspan, colspan) diulang di setiap tempatnya. */
function gridOf($: CheerioAPI, table: Parameters<CheerioAPI>[0]) {
  const cellsOf = (tr: Parameters<CheerioAPI>[0]) => $(tr as never).children('td,th').toArray()
  const grid: ReturnType<typeof cellsOf>[] = []
  const span = (cell: Parameters<CheerioAPI>[0], name: string) => Math.min(20, Math.max(1, Number($(cell as never).attr(name)) || 1))
  $(table as never).find('tr').toArray().forEach((tr, y) => {
    let x = 0
    for (const cell of cellsOf(tr)) {
      while (grid[y]?.[x]) x++
      for (let dy = 0; dy < span(cell, 'rowspan'); dy++) {
        for (let dx = 0; dx < span(cell, 'colspan'); dx++) (grid[y + dy] ??= [])[x + dx] = cell
      }
    }
  })
  return grid
}

function readSubstats(lines: string[], headed: boolean): Build['substats'] {
  const text = (headed ? 'Substats: ' : '') + note(lines.join(' ; '))
  const [, label, body] = /^(?:stat priority|substats?(?: priorit\w+)?)\s*(?:\(([^)]*)\))?\s*:?[\s;]*(.*)$/i.exec(text) ?? []
  if (!body) return []
  // "Nilou Bloom: ER% > HP%" di baris sendiri adalah urutan terpisah.
  const orders = body.split(/\s*;\s*/).flatMap(part => {
    const [, name, order] = /^([^:>]+):\s*(.*>.*)$/.exec(part) ?? []
    return order && order.length <= 160 ? [{ label: short(name), text: order }] : []
  })
  if (orders.length > 1) return orders
  const order = clean(body.split(';').map(part => part.replace(/^\s*\d+\.\s*/, '')).map(clean).filter(Boolean).join(' > '))
  return order.length <= 160 ? [{ label: short(label), text: order }] : []
}

/** Lima teratas, dengan minimal satu senjata 4★ ke bawah jika KQM menulisnya. */
function topWeapons(items: WeaponChoice[], gear: Gear): WeaponChoice[] {
  const easy = (w: WeaponChoice) => gear.weapons.find(g => g.id === w.id)!.rarity <= 4
  const top = items.slice(0, MAX_WEAPONS)
  const first = items.find(easy)
  return !first || top.some(easy) ? top : [...top.slice(0, -1), first]
}

type Listed<T> = { path: string[]; items: T[] }

/** Kelompok yang berlaku untuk satu build: miliknya sendiri, ditambah yang tidak menyebut build mana pun. */
function groupsFor<T extends { id: string } | { label: string }>(lists: Listed<T>[], scope: string[], scopes: string[][]): Group<T>[] {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const groups: Group<T>[] = []
  for (const { path, items } of lists) {
    const owner = scopes.find(s => path.some(p => s.some(q => same(p, q))))
    if (owner && !path.some(p => scope.some(q => same(p, q)))) continue
    const label = path.filter(p => !scope.some(q => same(p, q))).at(-1) ?? null
    const group = groups.find(g => g.label === label)
    if (group) group.items.push(...items)
    else groups.push({ label, items: [...items] })
  }
  for (const group of groups) {
    group.items = [...new Map(group.items.map(item => ['id' in item ? item.id : item.label, item])).values()]
  }
  return groups.slice(0, MAX_GROUPS)
}

export function parseDetails(
  html: string, url: string, characters: Character[], gear: Gear,
): { details: GuideDetails | null; issues: ParseIssue[] } {
  const slug = slugOf(url)
  const reading = readGuide(html, url, characters)
  const { $ } = reading
  const ownerId = resolveName(slug.replace(/-quickguide$/, ''), characters)
  const modified = $('meta[property="article:modified_time"]').attr('content')?.slice(0, 10)
  if (!ownerId || !modified || $('h1').length === 0) return { details: null, issues: [] }

  const stats: { table: unknown; path: string[]; build: Pick<Build, 'sands' | 'goblet' | 'circlet' | 'substats'> }[] = []
  const sets: Listed<Build['sets'][number]['items'][number]>[] = []
  const weapons: Listed<WeaponChoice>[] = []
  const er: ErTable[] = []
  const unknown = new Set<string>()
  let weaponsOrdered = true
  let headings: Heading[] = []

  $('h1,h2,h3,h4,h5,h6,p,table').each((_, el) => {
    const node = $(el)
    if (/^h\d$/.test(el.tagName)) {
      const level = Number(el.tagName[1])
      const heading = readHeading(level, clean(node.text()))
      headings = [...headings.filter(h => h.level < level), heading]
    }
    const kind = headings.findLast(h => h.kind)?.kind
    const path = headings.flatMap(h => h.label ?? [])
    if (el.tagName !== 'table') {
      if (kind === 'weapons' && /alphabetical|(no|any) (particular|specific) order|not ranked/i.test(node.text())) weaponsOrdered = false
      const lines = kind === 'stats' && el.tagName === 'p' ? linesOf($, el) : []
      // Isi substat kadang ditulis di paragraf biasa, tetapi selalu diawali judulnya.
      const headed = headings.some(h => h.substats) && lines.length === 1 && /[>≥]/.test(lines[0]!) && !/^(stat|substat)/i.test(lines[0]!)
      if (headed || /^(stat priority|substats?$|substats?( priorit\w+)?\b.*:)/i.test(lines[0] ?? '')) {
        // "Off-Field" di antara judul "Stat Priority" dan isinya membedakan urutan-urutan itu.
        const above = headings.slice(headings.findIndex(h => h.substats) + 1).findLast(h => h.label)?.label ?? null
        const found = readSubstats(lines, headed).map(s => ({ ...s, label: s.label ?? (headings.some(h => h.substats) ? above : null) }))
        const table = stats.at(-1)?.table
        for (const s of stats) if (s.table === table) s.build.substats.push(...found)
      }
      return
    }
    const rows = gridOf($, el)
    const first = (rows[0] ?? []).map(cell => clean($(cell).text()).toLowerCase())
    const columns = ['sands', 'goblet', 'circlet'].map(name => first.findIndex(text => text.startsWith(name)))
    if (columns.every(i => i >= 0)) {
      const cells = rows.slice(1).map(row => row.map(cell => cellText($, cell)))
      const named = !columns.includes(0) && cells.length > 1
      // Baris bernama adalah build tersendiri; baris tanpa nama adalah pilihan lain untuk build yang sama.
      for (const group of named ? cells.map(row => [row]) : [cells]) {
        const [sands, goblet, circlet] = columns.map(i => short([...new Set(group.map(row => row[i]).filter(Boolean))].join(' or ')))
        const label = named ? short(group[0]![0]) : null
        stats.push({ table: el, path: label ? [...path, label] : path, build: { sands: sands!, goblet: goblet!, circlet: circlet!, substats: [] } })
      }
      return
    }
    if (kind === 'er') {
      const cells = rows.map(row => row.map(cell => cellText($, cell)))
      const usable = cells.length > 1 && cells.length <= MAX_ER_ROWS && cells.every(r => r.length <= MAX_ER_COLUMNS && r.every(c => c.length <= MAX_LABEL))
      if (usable && cells.flat().some(c => /\d/.test(c))) er.push({ label: short(path.join(' · ')) ?? path.at(-1) ?? null, rows: cells.map(r => r.map(c => (/XX/.test(c) ? '' : c))) })
      return
    }
    if (kind !== 'sets' && kind !== 'weapons') return
    const names = rows.map(row => (row[0] ? namesIn($, row[0]) : [])).filter(texts => texts[0] && !TABLE_HEADINGS.test(texts.join(' ')))
    if (kind === 'sets') {
      const items = names.flatMap(texts => resolveSet(texts.join(' ').replace(/ (?=[245]\s*-?(pc|p|piece)\b)/g, (space, _unit, at: number, all: string) => (/[+/,]$|\bor$/.test(all.slice(0, at)) ? space : ' / ')), gear) ?? [])
      if (items.length > 0) sets.push({ path, items })
      return
    }
    const items = names.flatMap(texts => {
      const name = texts.join(' ')
      const whole = resolveWeapon(name, gear)
      if (whole) return [whole]
      const parts = texts.flatMap(text => resolveWeapon(text, gear) ? [text] : text.split(/\s*[,/&]\s*|\s+(?:and|or)\s+/)).filter(part => /[a-z]{3}/i.test(part))
      const found = parts.flatMap(part => resolveWeapon(part, gear) ?? [])
      if (found.length < parts.length && name.length <= MAX_LABEL && !CATEGORY.test(name)) unknown.add(name)
      return found
    })
    if (items.length > 0) weapons.push({ path, items })
  })

  const scopes = stats.map(s => s.path)
  // Label yang sama di semua build tidak membedakan apa pun.
  const labelOf = (path: string[]) => (stats.length > 1 ? path.findLast(p => scopes.filter(s => s.includes(p)).length === 1) ?? path.at(-1) ?? null : null)
  const builds: Build[] = stats.map(({ path, build }) => ({
    label: labelOf(path),
    ...build,
    sets: groupsFor(sets, path, scopes).map(g => ({ ...g, items: g.items.slice(0, MAX_SETS) })),
    weapons: groupsFor(weapons, path, scopes).map(g => ({ ...g, items: topWeapons(g.items, gear) })),
    weaponsOrdered,
  }))

  const version = parseVersion($('body').text())
  const section = <T>(data: T[]) => ({ version, modified, data })
  return {
    details: { slug, url, ownerId, rotations: section(readRotations(reading, characters)), builds: section(builds), er: section(er) },
    issues: unknown.size > 0 ? [{ slug, kind: 'build-unknown', detail: [...unknown].join(', ') }] : [],
  }
}
