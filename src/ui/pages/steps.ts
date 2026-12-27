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

/** "Yelan/Xingqiu E" dan "Kazuha E / Childe C" memberi pilihan karakter; "Odette Q/E" hanya pilihan aksi. */
function offersOthers(rest: string, data: GameData): boolean {
  if (!rest.includes('/')) return false
  if (rest.startsWith('/')) return true
  const words = rest.match(/\p{L}[\p{L}'’]{2,}/gu) ?? []
  const names = [...words, ...words.slice(1).map((word, i) => `${words[i]} ${word}`), ...(rest.match(/\p{L}{2} \p{L}{3}/gu) ?? [])]
  return /\b(Traveler|MC)\b/.test(rest) || names.some(name => resolveName(name, [...data.characters.values()]))
}

/** Siapa yang beraksi di langkah ini, dan aksinya tanpa nama. `id` null dan langkahnya utuh jika tidak bisa dipastikan. */
export function splitStep(step: string, rotation: Rotation, data: GameData): { id: string | null; actions: string[] } {
  const whole = { id: null, actions: [step] }
  // Kurung pembuka menandai langkah opsional, jadi dipindahkan ke aksinya.
  const open = /^[([]/.exec(step)?.[0] ?? ''
  const text = step.slice(open.length)
  for (const pattern of NAMES) {
    const name = pattern.exec(text)?.[0]
    const id = name && actorOf(name, rotation, data)
    if (!id) continue
    const rest = text.slice(name.length).trimStart()
    if (offersOthers(rest, data)) return whole
    if (open && /^($|[)\]])/.test(rest)) return whole
    return { id, actions: rest ? (open + rest).split(' ') : [] }
  }
  return whole
}
