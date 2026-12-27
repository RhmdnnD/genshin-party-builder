import type { GameData } from '../../data'
import { resolveName } from '../../shared/names'
import type { Rotation } from '../../shared/schema'

const WORD = "\\p{L}[\\p{L}'’]*"
/** Nama resmi atau panggilan paling panjang dua kata, misalnya "Hu Tao" atau "Pyro Traveler". */
const NAMES = [new RegExp(`^${WORD} ${WORD}`, 'u'), new RegExp(`^${WORD}`, 'u')]

function actorOf(name: string, rotation: Rotation, data: GameData): string | null {
  const actors = rotation.actors.flat()
  const id = resolveName(name, [...data.characters.values()])
  if (id) return actors.includes(id) ? id : null
  const travelers = actors.filter(a => a.startsWith('traveler-'))
  return /^(\p{L}+ )?(Traveler|MC)$/u.test(name) && travelers.length === 1 ? travelers[0]! : null
}

/** Siapa yang beraksi di langkah ini, dan aksinya tanpa nama. `id` null dan langkahnya utuh jika tidak bisa dipastikan. */
export function splitStep(step: string, rotation: Rotation, data: GameData): { id: string | null; actions: string[] } {
  const whole = { id: null, actions: [step] }
  if (step.includes('/')) return whole
  // Kurung pembuka menandai langkah opsional, jadi dipindahkan ke aksinya.
  const open = /^[([]/.exec(step)?.[0] ?? ''
  const text = step.slice(open.length)
  for (const pattern of NAMES) {
    const name = pattern.exec(text)?.[0]
    const id = name && actorOf(name, rotation, data)
    if (!id) continue
    const rest = text.slice(name.length).trimStart()
    if (open && /^($|[)\]])/.test(rest)) return whole
    return { id, actions: rest ? (open + rest).split(' ') : [] }
  }
  return whole
}
