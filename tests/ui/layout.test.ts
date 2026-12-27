import { HELD_UPRIGHT, ONE_PAGE, OPEN_ON_PHONE } from '../../src/ui/book/layout'

/** Penilai kecil untuk syarat layar yang dipakai aplikasi: lebar, tinggi, arah, dan jenis penunjuk. */
const matches = (query: string, width: number, height: number, pointer: string) =>
  query.split(', ').some(part => part.split(' and ').every(rule => {
    const [, name, value] = /^\(([a-z-]+): ([a-z0-9]+)\)$/.exec(rule)!
    switch (name) {
      case 'max-width': return width <= parseInt(value!)
      case 'min-width': return width >= parseInt(value!)
      case 'max-height': return height <= parseInt(value!)
      case 'orientation': return value === (height >= width ? 'portrait' : 'landscape')
      case 'pointer': return value === pointer
      default: throw new Error(`Syarat tidak dikenal: ${rule}`)
    }
  }))

test.each([
  // perangkat, lebar, tinggi, penunjuk, susunan, pemberitahuan landscape
  ['HP kecil tegak', 320, 568, 'coarse', 'satu halaman', true],
  ['HP tegak', 390, 664, 'coarse', 'satu halaman', true],
  ['HP besar tegak', 440, 956, 'coarse', 'satu halaman', true],
  ['HP kecil miring', 568, 320, 'coarse', 'buku HP', false],
  ['HP miring', 844, 390, 'coarse', 'buku HP', false],
  ['HP besar miring', 956, 440, 'coarse', 'buku HP', false],
  ['HP lipat terbuka', 690, 829, 'coarse', 'satu halaman', false],
  ['tablet kecil tegak', 600, 960, 'coarse', 'satu halaman', false],
  ['tablet tegak', 768, 1024, 'coarse', 'satu halaman', false],
  ['tablet miring', 1024, 768, 'coarse', 'buku HP', false],
  ['tablet besar tegak', 1024, 1366, 'coarse', 'satu halaman', false],
  ['tablet besar miring', 1366, 1024, 'coarse', 'komputer', false],
  ['jendela komputer sempit', 400, 800, 'fine', 'satu halaman', false],
  ['laptop kecil', 1280, 600, 'fine', 'komputer', false],
  ['laptop', 1366, 641, 'fine', 'komputer', false],
  ['monitor', 1920, 950, 'fine', 'komputer', false],
  ['monitor lebar', 3440, 1300, 'fine', 'komputer', false],
])('%s (%i x %i)', (_, width, height, pointer, layout, hint) => {
  const one = matches(ONE_PAGE, width, height, pointer)
  const open = matches(OPEN_ON_PHONE, width, height, pointer)
  expect(one && open).toBe(false)
  expect(one ? 'satu halaman' : open ? 'buku HP' : 'komputer').toBe(layout)
  expect(matches(HELD_UPRIGHT, width, height, pointer)).toBe(hint)
})
