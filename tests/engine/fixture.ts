import { parseSlot } from '../../scripts/kqm-parse'
import { loadGameData, type GameData } from '../../src/data'
import { teamKey } from '../../src/engine/expand'
import type { Guide, TeamTemplate } from '../../src/shared/schema'

const real = loadGameData()
const IDS = [
  'hu-tao', 'xingqiu', 'zhongli', 'albedo', 'kaedehara-kazuha', 'xilonen', 'xiangling', 'bennett', 'yelan',
  'sucrose', 'tartaglia', 'candace', 'yoimiya', 'kaeya', 'fischl', 'razor', 'ganyu', 'shenhe', 'barbara',
  'sayu', 'keqing', 'traveler-cryo', 'traveler-pyro',
]
const characters = new Map(IDS.map(id => [id, real.characters.get(id)!]))

const team = (line: string, name: string | null): TeamTemplate => ({
  name, slots: line.split(' — ').map(s => parseSlot(s, [...real.characters.values()])!) as TeamTemplate['slots'],
})

export const makeGuide = (
  ownerId: string, version: string | null, teammates: string[], lines: string[], name: string | null = null,
): Guide => ({
  slug: `${ownerId}-quickguide`, url: `https://keqingmains.com/q/${ownerId}-quickguide/`, ownerId, version,
  modified: '2026-10-01', teammates, teams: lines.map(l => team(l, name)),
})

const guides = [
  makeGuide('hu-tao', '7.0', ['xingqiu', 'yelan', 'zhongli', 'albedo', 'kaedehara-kazuha'], [
    'Hu Tao — Xingqiu — Zhongli — Albedo',
    'Hu Tao — Xingqiu — Zhongli — Kazuha / Xilonen',
  ], 'Vaporize'),
  makeGuide('xiangling', '4.5', ['xingqiu', 'yelan', 'sucrose', 'kaedehara-kazuha'], [
    'Xiangling — Bennett — Hydro — Flex',
    'Xiangling — Bennett — Tartaglia — Kazuha',
    'Xiangling — Bennett — Yelan — Flex',
  ], 'Reverse Vape'),
  makeGuide('tartaglia', '7.1', ['kaedehara-kazuha', 'xiangling', 'bennett'], ['Tartaglia — Kazuha — Xiangling — Bennett']),
  makeGuide('bennett', '5.7', ['yoimiya', 'yelan'], ['Bennett — Yoimiya — Yelan — Zhongli']),
  makeGuide('candace', '6.0', ['hu-tao', 'yelan'], ['Candace — DPS — Flex — Flex', 'Candace (C6) — Hu Tao — Yelan — Zhongli']),
  makeGuide('keqing', '7.2', ['fischl', 'kaeya', 'sucrose'], ['Keqing — Fischl — Kaeya — Sucrose']),
  makeGuide('ganyu', '7.0', ['shenhe', 'kaedehara-kazuha'], ['Ganyu — Shenhe — Kazuha — Cryo Traveler']),
]

export function makeData(overrides: Partial<GameData> = {}): GameData {
  return {
    characters,
    kqm: { updatedAt: '2026-12-26', guides },
    abyss: { updatedAt: '2026-12-18', gameVersion: '7.3', usage: { 'hu-tao': 20, xingqiu: 30, bennett: 60, sucrose: 25, 'kaedehara-kazuha': 40 } },
    notes: real.notes,
    season: {
      so: {
        start: '2026-12-23', end: '2027-01-26', bosses: [
          { name: 'Bos A', favoredElements: ['Pyro'], favoredReactions: [], resistedElements: ['Pyro'] },
          { name: 'Bos B', favoredElements: [], favoredReactions: ['Vaporize'], resistedElements: [] },
          { name: 'Bos C', favoredElements: ['Cryo'], favoredReactions: [], resistedElements: [] },
        ],
      },
      it: {
        start: '2027-01-01', end: '2027-01-31', elements: ['Electro', 'Cryo', 'Anemo'],
        opening: ['kaeya'], guests: ['xilonen'],
      },
    },
    currentVersion: '7.3',
    ...overrides,
  }
}

export const allIds = [...characters.keys()]
export const keys = (teams: { members: readonly string[] }[]) => teams.map(t => teamKey(t.members))
export function find<T extends { members: readonly string[] }>(teams: T[], members: string[]): T {
  const found = teams.find(t => teamKey(t.members) === teamKey(members))
  if (!found) throw new Error(`Tim tidak ada: ${members.join(', ')}`)
  return found
}
