import { loadGameData } from '../../src/data'
import { adviseGacha } from '../../src/engine/gacha'
import { createEngine, type Request } from '../../src/engine/recommend'

const data = loadGameData()
const engine = createEngine(data)
const all = [...data.characters.keys()]
const half = all.filter((_, i) => i % 2 === 0)

/** Setiap putaran memakai roster yang berbeda sedikit, supaya daftar tim tidak diambil dari hitungan sebelumnya. */
function median(runs: number, roster: string[], f: (roster: string[]) => unknown): number {
  const times = Array.from({ length: runs }, (_, i) => {
    const owned = roster.filter((_, j) => j !== i)
    const start = performance.now()
    f(owned)
    return performance.now() - start
  })
  return times.sort((a, b) => a - b)[Math.floor(runs / 2)]!
}
const request = (mode: Request['mode'], ids: string[], starred = ids): Request =>
  ({ owned: ids, starred, mode, today: '2027-01-05' })
const modes = ['sa', 'so', 'it', 'exploration'] as const

test.each(modes)('%s: roster penuh dan semua bintang di bawah 50 ms', mode => {
  expect(engine.recommend(request(mode, all)).slots.every(s => s.team !== null)).toBe(true)
  const run = (ids: string[]) => engine.recommend(request(mode, ids))
  median(5, all, run)
  expect(median(9, all, run)).toBeLessThan(50)
})

test.each(modes)('%s: rekomendasi dan saran gacha bersama di bawah 50 ms', mode => {
  const run = (ids: string[]) => {
    const req = request(mode, ids, ids.slice(0, 15))
    return [engine.recommend(req), adviseGacha(engine, req)]
  }
  median(5, half, run)
  expect(median(9, half, run)).toBeLessThan(50)
})
