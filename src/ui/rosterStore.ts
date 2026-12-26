import { z } from 'zod'
import { ELEMENTS, ModeSchema } from '../shared/schema'

export const STORAGE_KEY = 'party-builder:roster'

const SavedSchema = z.object({
  version: z.literal(1),
  owned: z.array(z.string()),
  starred: z.array(z.string()),
  mode: ModeSchema,
})
export type Saved = z.infer<typeof SavedSchema>

/** Traveler dimiliki setiap pemain sejak awal. */
export const defaultRoster = (): Saved => ({
  version: 1, owned: ELEMENTS.map(e => `traveler-${e.toLowerCase()}`), starred: [], mode: 'sa',
})

/** Tidak pernah melempar: simpanan yang rusak atau diblokir diganti roster bawaan. */
export function loadRoster(storage: Storage | null): Saved {
  try {
    const saved = SavedSchema.parse(JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null'))
    const owned = new Set(saved.owned)
    return { ...saved, owned: [...owned], starred: [...new Set(saved.starred)].filter(id => owned.has(id)) }
  } catch {
    return defaultRoster()
  }
}

/** false jika browser menolak menyimpan. */
export function saveRoster(storage: Storage | null, saved: Saved): boolean {
  try {
    if (!storage) return false
    storage.setItem(STORAGE_KEY, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

/** null jika browser melarang akses ke localStorage, misalnya karena cookie diblokir. */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Mencoba menulis kunci sementara, tanpa menyentuh roster yang tersimpan. */
export function isWritable(storage: Storage | null): boolean {
  try {
    if (!storage) return false
    const probe = `${STORAGE_KEY}:tes`
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return true
  } catch {
    return false
  }
}
