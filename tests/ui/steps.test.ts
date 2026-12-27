import { readFileSync } from 'node:fs'
import { loadGameData } from '../../src/data'
import { resolveName } from '../../src/shared/names'
import type { KqmDetails, Rotation } from '../../src/shared/schema'
import { splitStep } from '../../src/ui/pages/steps'

const data = loadGameData()
const characters = [...data.characters.values()]
const rotationOf = (...actors: string[][]): Rotation => ({ team: 'x', title: null, phase: null, kind: 'main', steps: ['a', 'b'], actors })
const cast = rotationOf(['hu-tao'], ['tartaglia'], ['yelan', 'xingqiu'], ['bennett'], ['traveler-pyro'])

test.each([
  ['Hu Tao E', 'hu-tao', ['E']],
  ['Childe Q', 'tartaglia', ['Q']],
  ['Bennett E N1 Q', 'bennett', ['E', 'N1', 'Q']],
  ['Bennett', 'bennett', []],
  // Kurung berarti opsional, jadi tidak boleh hilang.
  ['(Bennett Q)', 'bennett', ['(Q)']],
  ['Traveler E', 'traveler-pyro', ['E']],
  ['Pyro Traveler E', 'traveler-pyro', ['E']],
  // Garis miring di antara tombol berarti pilihan aksi, bukan pilihan karakter.
  ['Bennett Q/E E', 'bennett', ['Q/E', 'E']],
  ['Bennett E / Q N1', 'bennett', ['E', '/', 'Q', 'N1']],
])('%s: pelakunya dikenali', (step, id, actions) => {
  expect(splitStep(step, cast, data)).toEqual({ id, actions })
})

test.each(['Yelan/Xingqiu EQ', 'Yelan / Xingqiu EQ', 'Yelan E/Xingqiu E', '(Hu Tao tEP / Childe C)', 'Bennett E / Pyro Traveler E', 'E N1C', '(Bennett)', 'repeat', 'Barbarafield E', 'Fischl E'])('%s: ditampilkan utuh tanpa menebak', step => {
  expect(splitStep(step, cast, data)).toEqual({ id: null, actions: [step] })
})

test('tidak ada teks langkah yang hilang di seluruh data', () => {
  const { guides } = JSON.parse(readFileSync('src/data/generated/kqm-details.json', 'utf8')) as KqmDetails
  let [known, total] = [0, 0]
  const lost: string[] = []
  for (const rotation of guides.flatMap(g => g.rotations.data)) {
    for (const step of rotation.steps) {
      total++
      const { id, actions } = splitStep(step, rotation, data)
      const text = actions.join(' ')
      if (id === null) {
        if (text !== step) lost.push(step)
        continue
      }
      known++
      const open = /^[([]/.test(step) ? step[0]! : ''
      const rest = text.slice(open.length)
      const name = step.slice(open.length, step.length - rest.length).trim()
      const isPerson = resolveName(name, characters) === id || (/(Traveler|MC)$/.test(name) && id.startsWith('traveler-'))
      if (!text.startsWith(open) || !step.endsWith(rest) || !isPerson || !rotation.actors.flat().includes(id)) lost.push(step)
    }
  }
  expect(lost).toEqual([])
  expect(known / total).toBeGreaterThan(0.95)
}, 30_000)
