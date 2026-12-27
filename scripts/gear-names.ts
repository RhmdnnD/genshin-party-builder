import { MAX_LABEL, type Gear, type SetChoice, type WeaponChoice } from '../src/shared/schema'
import { squash } from '../src/shared/names'

/** Singkatan dan salah ketik yang ada di panduan KQM. */
const WEAPON_ALIASES: Record<string, string> = {
  ttds: 'thrillingtalesofdragonslayers', widsith: 'thewidsith', homa: 'staffofhoma', jadecutter: 'primordialjadecutter',
  elegyoftheend: 'elegyfortheend', staffofscarletsands: 'staffofthescarletsands', viridescenthunt: 'theviridescenthunt',
  prototypeambe: 'prototypeamber', lostprayerstothesacredwinds: 'lostprayertothesacredwinds', lostprayer: 'lostprayertothesacredwinds',
}

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Sebagian halaman menulis nama yang sama dua kali berturut-turut. */
function undouble(text: string): string {
  const half = clean(text.slice(0, text.length / 2))
  return half && clean(text.slice(text.length / 2)) === half ? half : text
}

/** Tanpa kelangkaan, catatan dalam kurung, dan tanda bintang catatan. */
const bare = (text: string) => clean(undouble(clean(text)).replace(/\d\s*[★*]|^\d\s+(?=[A-Z][a-z])/g, '').replace(/\([^)]*\)?/g, '').replace(/\*/g, ''))

const find = <T extends { name: string }>(list: T[], name: string) => {
  const key = squash(name)
  return key ? list.find(item => squash(item.name) === key) : undefined
}

export function resolveWeapon(text: string, gear: Gear): WeaponChoice | null {
  const name = bare(text)
  const refinement = /\bR([1-5])\b/.exec(name)?.[0]
  const plain = name.replace(/\bR[1-5]\+?(\s*[-–]\s*R?[1-5])?(?=\s|$)/g, '')
  const weapon = find(gear.weapons, WEAPON_ALIASES[squash(plain)] ?? plain)
  if (!weapon) return null
  return refinement ? { id: weapon.id, refinement } : { id: weapon.id }
}

/** Set yang dikenal, atau susunan umum seperti "2pc EM + 2pc EM". */
export function resolveSet(text: string, gear: Gear): SetChoice | null {
  const label = undouble(clean(text)).replace(/\([^)]*\)?/g, '').replace(/\*/g, '')
    .replace(/\b([1245])\s*-?\s*(?:pieces?|pcs?|p)?\.?\s+(?=[A-Z])/g, '$1pc ').replace(/\s+/g, ' ').trim()
  if (!label || label.length > MAX_LABEL) return null
  const parts = label.split(/\s*[/+,]\s*|\s+or\s+/)
  const ids = parts.flatMap(part => find(gear.artifacts, part.replace(/^[1245]pc /, ''))?.id ?? [])
  return ids.length > 0 || /^[24]\s*pc/i.test(label) ? { label, ids } : null
}
