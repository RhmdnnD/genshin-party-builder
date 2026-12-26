import { parseVersion, patchesBehind } from '../src/shared/versions'

test('membaca versi', () => {
  expect(parseVersion('Updated for Version 7.1')).toBe('7.1')
  expect(parseVersion('Updated for Version “Luna VI“')).toBe('6.5')
  expect(parseVersion('Updated for Version “Luna II” (6.1)')).toBe('6.1')
  expect(parseVersion('Updated recently')).toBeNull()
})

test('menghitung jarak patch melewati versi mayor', () => {
  expect(patchesBehind('7.1', '7.3')).toBe(2)
  expect(patchesBehind('6.7', '7.0')).toBe(1)
  expect(patchesBehind('5.8', '7.3')).toBe(12)
})
