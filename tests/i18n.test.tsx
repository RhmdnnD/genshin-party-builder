// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LANG_KEY, LangProvider, pickLang, useLang } from '../src/i18n/lang'
import { messages } from '../src/i18n/messages'

const user = userEvent.setup()
beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Probe() {
  const { lang, setLang, t, formatDate } = useLang()
  return (
    <>
      <p>{lang} {t.tabs.roster} {formatDate('2026-08-05')}</p>
      <button type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')}>ganti</button>
    </>
  )
}

test('bahasa pertama mengikuti browser, pilihan tersimpan didahulukan', () => {
  expect(pickLang(null, ['id-ID', 'en-US'])).toBe('id')
  expect(pickLang(null, ['ja-JP', 'id-ID'])).toBe('en')
  expect(pickLang(null, [])).toBe('en')
  expect(pickLang('en', ['id-ID'])).toBe('en')
  expect(pickLang('rusak', ['id-ID'])).toBe('id')
})

test('jamak bahasa Inggris', () => {
  expect(messages.en.gacha.newTeams(1)).toBe('Unlocks 1 team')
  expect(messages.en.gacha.newTeams(2)).toBe('Unlocks 2 teams')
})

test('berganti bahasa mengubah tulisan, tanggal, dan judul halaman, lalu diingat', async () => {
  const { unmount } = render(<LangProvider initial="id"><Probe /></LangProvider>)
  expect(screen.getByText('id Karakter 5 Agu 2026')).toBeVisible()
  expect(document.documentElement.lang).toBe('id')
  const title = document.title
  await user.click(screen.getByRole('button'))
  expect(screen.getByText('en Characters 5 Aug 2026')).toBeVisible()
  expect(document.documentElement.lang).toBe('en')
  expect(document.title).not.toBe(title)
  expect(localStorage.getItem(LANG_KEY)).toBe('en')
  unmount()
  render(<LangProvider><Probe /></LangProvider>)
  expect(screen.getByText(/^en/)).toBeVisible()
})

test('membuka web tidak menyimpan bahasa sebelum dipilih', () => {
  render(<LangProvider><Probe /></LangProvider>)
  expect(localStorage.getItem(LANG_KEY)).toBeNull()
})

test('penyimpanan diblokir: bahasa tetap bisa diganti', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('diblokir') })
  render(<LangProvider initial="id"><Probe /></LangProvider>)
  await user.click(screen.getByRole('button'))
  expect(screen.getByText(/^en/)).toBeVisible()
})
