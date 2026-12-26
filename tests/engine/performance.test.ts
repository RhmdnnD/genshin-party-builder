import { loadGameData } from '../../src/data'
import { createEngine } from '../../src/engine/recommend'

const data = loadGameData()
const engine = createEngine(data)
const all = [...data.characters.keys()]

function median(runs: number, f: () => unknown): number {
  const times = Array.from({ length: runs }, () => {
    const start = performance.now()
    f()
    return performance.now() - start
  })
  return times.sort((a, b) => a - b)[Math.floor(runs / 2)]!
}

test.each(['sa', 'so', 'it', 'exploration'] as const)('%s: roster penuh dan semua bintang di bawah 50 ms', mode => {
  const request = { owned: all, starred: all, mode, today: '2027-01-05' }
  const result = engine.recommend(request)
  expect(result.slots.every(s => s.team !== null)).toBe(true)
  median(5, () => engine.recommend(request))
  expect(median(9, () => engine.recommend(request))).toBeLessThan(50)
})
