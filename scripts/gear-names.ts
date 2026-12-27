import { MAX_LABEL, type Gear, type SetChoice, type WeaponChoice } from '../src/shared/schema'
import { squash } from './names'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Sebagian halaman menulis nama yang sama dua kali berturut-turut. */
function undouble(text: string): string {
  const half = clean(text.slice(0, text.length / 2))
  return half && clean(text.slice(text.length / 2)) === half ? half : text
}

/** Tanpa kelangkaan, catatan dalam kurung, dan tanda bintang catatan. */
const bare = (text: string) => clean(undouble(clean(text)).replace(/\d\s*★/g, '').replace(/\([^)]*\)?/g, '').replace(/\*/g, ''))

const find = <T extends { name: string }>(list: T[], name: string) => {
  const key = squash(name)
  return key ? list.find(item => squash(item.name) === key) : undefined
}

export function resolveWeapon(text: string, gear: Gear): WeaponChoice | null {
  const name = bare(text)
  const refinement = /\bR([1-5])\b/.exec(name)?.[0]
  const weapon = find(gear.weapons, name.replace(/\bR[1-5]\+?(\s*[-–]\s*R?[1-5])?(?=\s|$)/g, ''))
  if (!weapon) return null
  return refinement ? { id: weapon.id, refinement } : { id: weapon.id }
}

/** Set yang dikenal, atau susunan umum seperti "2pc EM + 2pc EM". */
export function resolveSet(text: string, gear: Gear): SetChoice | null {
  const label = bare(text)
  if (!label || label.length > MAX_LABEL) return null
  const parts = label.split(/\s*[/+]\s*|\s+or\s+/)
  const ids = parts.flatMap(part => find(gear.artifacts, part.replace(/^[1245]\s*-?\s*(pc|piece)s?\.?\s*/i, ''))?.id ?? [])
  return ids.length > 0 || /^[24]\s*pc/i.test(label) ? { label, ids } : null
}
