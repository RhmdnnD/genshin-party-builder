import type { GameData } from '../data'
import { personOf } from '../engine/expand'

/** Jumlah karakter; semua elemen Traveler dihitung satu, dan ID yang tidak dikenal tidak dihitung. */
export const countPeople = (ids: readonly string[], data: GameData) =>
  new Set(ids.filter(id => data.characters.has(id)).map(personOf)).size
