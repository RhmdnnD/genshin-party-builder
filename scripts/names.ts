import type { Character } from '../src/shared/schema'

/** Nama panggilan yang tidak bisa ditebak dari nama resminya. */
const ALIASES: Record<string, string> = {
  childe: 'tartaglia', ambor: 'amber', dmc: 'traveler-dendro', cmc: 'traveler-cryo', xilo: 'xilonen',
  // Salah ketik yang ada di panduan KQM.
  xingqui: 'xingqiu', xinqiu: 'xingqiu', wriothesely: 'wriothesley', vent: 'venti',
  sigewine: 'sigewinne', neuvilette: 'neuvillette', alhatiham: 'alhaitham', vodynitsa: 'vodyanitsa', akaya: 'kamisato-ayaka',
  lneffa: 'ineffa', chevereuse: 'chevreuse', charlottel: 'charlotte',
}

export const toId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const squash = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')

/** Mengubah nama atau slug menjadi ID karakter; null jika tidak dikenal atau ambigu. */
export function resolveName(name: string, characters: Character[]): string | null {
  const key = squash(name)
  if (!key) return null
  if (ALIASES[key]) return ALIASES[key]
  const exact = characters.find(c => squash(c.name) === key || squash(c.id) === key)
  if (exact) return exact.id
  // Kata seperti "Anemo" bukan nama panggilan Traveler.
  const byWord = characters.filter(c => !c.id.startsWith('traveler-') && c.name.split(' ').some(word => squash(word) === key))
  return byWord.length === 1 ? byWord[0]!.id : null
}
