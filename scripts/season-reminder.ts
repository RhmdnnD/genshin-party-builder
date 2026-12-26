/** Mencetak data manual yang perlu diisi, satu baris per hal. Pakai: npm run reminders */
import { pathToFileURL } from 'node:url'
import { loadGameData } from '../src/data'
import type { CharacterNotes, Season } from '../src/shared/schema'

const DAYS_BEFORE_END = 3
const NAMES = { so: 'Stygian Onslaught', it: 'Imaginarium Theater' } as const

export function seasonReminders(season: Season, today: string): string[] {
  return (['so', 'it'] as const).flatMap(mode => {
    const { end } = season[mode]
    const daysLeft = (Date.parse(end) - Date.parse(today)) / 86_400_000
    return daysLeft <= DAYS_BEFORE_END ? [`Perbarui data ${NAMES[mode]} (berakhir ${end})`] : []
  })
}

/** Karakter tanpa peran tetap bisa dipakai di tim KQM, tetapi tidak dipilih sebagai pengganti. */
export function roleReminders(ids: Iterable<string>, notes: Record<string, CharacterNotes>): string[] {
  return [...ids].filter(id => !notes[id]).map(id => `Isi peran di roles.json: ${id}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = loadGameData()
  const today = new Date().toISOString().slice(0, 10)
  for (const line of [...seasonReminders(data.season, today), ...roleReminders(data.characters.keys(), data.notes)]) {
    console.log(`- ${line}`)
  }
}
