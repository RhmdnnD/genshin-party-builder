// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadAccounts } from '../../src/ui/accountStore'
import { box, button, next, open, raw, seed, stored, tab } from './helpers'

const user = userEvent.setup()
beforeEach(() => localStorage.clear())
afterEach(cleanup)
const change = () => user.click(button(/, ganti akun$/))
const field = () => screen.getByRole('textbox', { name: 'Nama akun' })

test('menambah akun: akun pertama tetap utuh dan yang baru langsung dipakai', async () => {
  seed('a', { name: 'Akun 1', owned: ['hu-tao'], starred: ['hu-tao'] })
  const before = raw('a')
  open()
  await change()
  expect(screen.getByRole('heading', { name: 'Pilih akun' })).toHaveFocus()
  expect(screen.getByText('Semua akun tersimpan di browser ini saja.')).toBeVisible()
  await user.click(button('Tambah akun'))
  await user.type(field(), 'Asia{Enter}')
  expect(tab('Karakter')).toHaveAttribute('aria-selected', 'true')
  expect(button('Asia, ganti akun')).toBeVisible()
  expect(screen.getByText('1 dimiliki')).toBeInTheDocument()
  await user.type(screen.getByRole('searchbox'), 'hu tao')
  await user.click(box('Hu Tao'))
  await user.click(box('Hu Tao'))
  expect(raw('a')).toBe(before)
})

test('nama kosong, terlalu panjang, atau sama tidak disimpan', async () => {
  seed('a', { name: 'Akun 1' })
  open()
  await change()
  await user.click(button('Tambah akun'))
  for (const [name, problem] of [
    ['  ', 'Nama akun belum diisi.'], ['a'.repeat(21), 'Nama akun paling panjang 20 huruf.'], ['akun 1', 'Nama ini sudah dipakai akun lain.'],
  ] as const) {
    await user.clear(field())
    await user.type(field(), `${name}{Enter}`)
    expect(screen.getByRole('alert')).toHaveTextContent(problem)
    expect(field()).toHaveAccessibleDescription(problem)
  }
  expect(loadAccounts(localStorage)).toHaveLength(1)
})

test('berganti dan mengganti nama akun', async () => {
  seed('a', { name: 'Akun 1', owned: ['hu-tao'] })
  seed('b', { name: 'Asia', owned: ['keqing', 'fischl'], created: 2 })
  open()
  await change()
  expect(button(/^Akun 1.*1 karakter.*Sedang dipakai/)).toBeVisible()
  await user.click(button(/^Asia.*2 karakter.*Pakai akun ini/))
  expect(button('Asia, ganti akun')).toBeVisible()
  await change()
  await user.click(button('Ganti nama'))
  expect(field()).toHaveValue('Asia')
  // Nama yang sama dengan namanya sendiri boleh, misalnya hanya mengubah huruf besar.
  await user.clear(field())
  await user.type(field(), 'ASIA')
  await user.click(button('Simpan'))
  expect(stored('b')).toMatchObject({ name: 'ASIA', owned: ['keqing', 'fischl'] })
  expect(button('Ganti nama')).toHaveFocus()
})

test('menghapus menyebut nama dan jumlahnya, dan bisa dibatalkan', async () => {
  seed('a', { name: 'Akun 1', owned: ['hu-tao'] })
  seed('b', { name: 'Asia', owned: ['keqing', 'fischl'], created: 2 })
  const other = raw('b')
  open()
  await change()
  await user.click(button('Hapus akun'))
  expect(screen.getByText('Hapus Akun 1 beserta 1 karakternya?')).toBeVisible()
  await user.click(button('Batal'))
  expect(stored('a')).toBeDefined()
  await user.click(button('Hapus akun'))
  await user.click(button('Ya, hapus'))
  expect(stored('a')).toBeUndefined()
  expect(raw('b')).toBe(other)
  expect(button('Hapus akun')).toBeDisabled()
})

test('enam akun dibagi dua halaman, tombol tambah di akhir', async () => {
  for (let i = 1; i <= 6; i++) seed(`x${i}`, { name: `Akun ${i}`, created: i })
  open()
  await change()
  expect(screen.queryByRole('button', { name: 'Tambah akun' })).toBeNull()
  await user.click(next())
  expect(button(/^Akun 6/)).toBeVisible()
  expect(button('Tambah akun')).toBeVisible()
})

test('konfirmasi yang belum dijawab tidak terbuka lagi saat halaman akun dibuka ulang', async () => {
  seed('a', { name: 'Akun 1' })
  seed('b', { name: 'Asia', created: 2 })
  open()
  await change()
  await user.click(button('Hapus akun'))
  await user.click(tab('Gacha'))
  await change()
  expect(button('Hapus akun')).toBeVisible()
})
