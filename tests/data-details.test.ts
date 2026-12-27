import { loadDetails } from '../src/data/details'

afterEach(() => vi.unstubAllGlobals())

test('kegagalan tidak diingat, keberhasilan diingat', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 })
  vi.stubGlobal('fetch', fetchMock)
  await expect(loadDetails()).rejects.toThrow('HTTP 404')
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ guides: [] }) })
  await expect(loadDetails()).resolves.toMatchObject({ details: { guides: [] } })
  await loadDetails()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
