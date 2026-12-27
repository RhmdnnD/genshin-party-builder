// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { createEngine, type Engine, type Request } from '../../src/engine/recommend'
import { useResults } from '../../src/ui/useResults'
import { allIds, makeData } from '../engine/fixture'

afterEach(cleanup)
const owned = allIds
const starred = ['hu-tao']
const req = (mode: Request['mode'], extra: Partial<Request> = {}): Request => ({ owned, starred, mode, today: '2027-01-05', ...extra })

test('hanya bagian yang tampil yang dihitung, dan hasilnya diingat selama karakternya sama', () => {
  const real = createEngine(makeData())
  const recommend = vi.fn(real.recommend)
  const engine: Engine = { ...real, recommend }
  type Props = { r: Request; show: 'teams' | 'gacha' | null }
  const { result, rerender } = renderHook(({ r, show }: Props) => useResults(engine, r, show), { initialProps: { r: req('sa'), show: null } as Props })
  expect(result.current).toEqual({ result: null, advice: null })
  expect(recommend).not.toHaveBeenCalled()

  rerender({ r: req('sa'), show: 'teams' })
  const sa = result.current.result
  expect(sa!.slots).toHaveLength(2)
  expect(result.current.advice).toBeNull()
  rerender({ r: req('so'), show: 'teams' })
  expect(result.current.result!.slots).toHaveLength(3)
  rerender({ r: req('sa'), show: 'gacha' })
  expect(result.current.result).toBeNull()
  expect(result.current.advice).not.toBeNull()
  rerender({ r: req('sa'), show: 'teams' })
  expect(result.current.result).toBe(sa)
  expect(recommend).toHaveBeenCalledTimes(2)

  rerender({ r: req('sa', { owned: ['hu-tao'] }), show: 'teams' })
  expect(result.current.result).not.toBe(sa)
  expect(recommend).toHaveBeenCalledTimes(3)
})
