import { z } from 'zod'
import {
  AbyssDataSchema, CharacterNotesSchema, CharacterSchema, KqmDataSchema, SeasonSchema,
  type AbyssData, type Character, type CharacterNotes, type KqmData, type Season,
} from '../shared/schema'
import abyss from './generated/abyss.json'
import characters from './generated/characters.json'
import kqm from './generated/kqm.json'
import roles from './manual/roles.json'
import season from './manual/season.json'

export type GameData = {
  characters: Map<string, Character>
  kqm: KqmData
  abyss: AbyssData
  notes: Record<string, CharacterNotes>
  season: Season
  currentVersion: string
}

export function loadGameData(): GameData {
  const abyssData = AbyssDataSchema.parse(abyss)
  return {
    characters: new Map(CharacterSchema.array().parse(characters).map(c => [c.id, c])),
    kqm: KqmDataSchema.parse(kqm),
    abyss: abyssData,
    notes: z.record(z.string(), CharacterNotesSchema).parse(roles),
    season: SeasonSchema.parse(season),
    currentVersion: abyssData.gameVersion,
  }
}

/** Tanggal berformat YYYY-MM-DD, jadi bisa dibandingkan sebagai teks. */
export function seasonState(
  range: { start: string; end: string }, today: string,
): 'active' | 'upcoming' | 'expired' {
  if (today < range.start) return 'upcoming'
  return today > range.end ? 'expired' : 'active'
}
