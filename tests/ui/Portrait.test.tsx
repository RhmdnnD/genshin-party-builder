// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { Character } from '../../src/shared/schema'
import { App } from '../../src/ui/App'
import { Portrait } from '../../src/ui/Portrait'
import { owned, seed } from './helpers'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const huTao: Character = {
  id: 'hu-tao', name: 'Hu Tao', element: 'Pyro', rarity: 5, version: '1.3', gacha: true, icon: 'https://upload-os-bbs.mihoyo.com/a.png',
}

test('menampilkan gambar, atau inisial jika gambarnya gagal dimuat', () => {
  const { container } = render(<Portrait character={huTao} />)
  const img = container.querySelector('img')!
  expect(img).toHaveAttribute('src', huTao.icon)
  expect(img).toHaveAttribute('alt', '')
  expect(container).not.toHaveTextContent('HT')
  fireEvent.error(img)
  expect(container.querySelector('img')).toBeNull()
  expect(container).toHaveTextContent('HT')
})

test('karakter tanpa ikon memakai inisial', () => {
  const { container } = render(<Portrait character={{ ...huTao, icon: undefined }} />)
  expect(container.querySelector('img')).toBeNull()
  expect(container).toHaveTextContent('HT')
})

test('gambar muncul di roster, tim, dan saran gacha', () => {
  seed({ owned: ['hu-tao', 'xingqiu', 'zhongli', 'albedo', 'bennett', 'xiangling', 'sucrose', 'fischl'], starred: ['hu-tao'] })
  const { container } = render(<App />)
  expect(owned('Hu Tao').closest('li')!.querySelector('img')).not.toBeNull()
  expect(container.querySelector('.members li img')).not.toBeNull()
  expect(container.querySelector('.advice img')).not.toBeNull()
})
