// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadGameData } from '../../src/data'
import { LangProvider } from '../../src/i18n/lang'
import { Book, chunk, type Page } from '../../src/ui/book/Book'
import { Panel } from '../../src/ui/book/Panel'
import { GearItem, Item, NameCard, shortName } from '../../src/ui/book/parts'
import { useNavigation, type Nav, type Tab } from '../../src/ui/book/useNavigation'

const user = userEvent.setup()
let nav: Nav
function Probe({ initial = 'sa', count = 3 }: { initial?: Tab; count?: number }) {
  nav = useNavigation(initial)
  const pages: Page[] = Array.from({ length: count }, (_, i) => ({ key: `p${i}`, title: `Judul ${i + 1}`, left: 'kiri', right: `isi ${i + 1}` }))
  return <Book nav={nav} pages={nav.team ? [{ key: 't', title: 'Tim', left: '', right: nav.team }] : pages} footer="kaki" />
}
const show = (props = {}) => render(<LangProvider initial="id"><Probe {...props} /></LangProvider>)
const tab = (name: string) => screen.getByRole('tab', { name })
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => history.replaceState(null, ''))
afterEach(cleanup)

test('tab berpindah dengan klik dan keyboard', async () => {
  show()
  expect(tab('Spiral Abyss')).toHaveAttribute('aria-selected', 'true')
  await user.click(tab('Karakter'))
  expect(tab('Karakter')).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{ArrowDown}')
  expect(tab('Gacha')).toHaveFocus()
  expect(tab('Gacha')).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{ArrowRight}')
  expect(tab('Spiral Abyss')).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{End}')
  expect(tab('Gacha')).toHaveFocus()
  await user.keyboard('{Home}')
  expect(tab('Spiral Abyss')).toHaveFocus()
})

test('panah membalik halaman dan berhenti di ujung', async () => {
  show()
  expect(screen.getByText('Halaman 1 dari 3')).toBeInTheDocument()
  expect(button('Halaman sebelumnya')).toHaveAttribute('aria-disabled', 'true')
  await user.click(button('Halaman sebelumnya'))
  expect(screen.getByText('isi 1')).toBeVisible()
  await user.click(button('Halaman berikutnya'))
  await user.click(button('Halaman berikutnya'))
  expect(screen.getByText('isi 3')).toBeVisible()
  expect(button('Halaman berikutnya')).toHaveAttribute('aria-disabled', 'true')
  // Tombolnya tidak kehilangan fokus saat sampai di ujung.
  expect(button('Halaman berikutnya')).toHaveFocus()
  await user.click(tab('Gacha'))
  expect(screen.getByText('isi 1')).toBeVisible()
})

test('halaman yang sudah tidak ada diganti halaman terakhir', () => {
  const { rerender } = show()
  act(() => nav.goPage(2))
  rerender(<LangProvider initial="id"><Probe count={2} /></LangProvider>)
  expect(screen.getByText('isi 2')).toBeVisible()
})

test('membagi isi ke halaman', () => {
  expect(chunk([], 5)).toEqual([[]])
  expect(chunk(Array.from({ length: 11 }, (_, i) => i), 5).map(p => p.length)).toEqual([5, 5, 1])
})

test('Back browser dan pita sama-sama kembali ke halaman daftar yang tadi', async () => {
  show()
  expect(button('Kembali ke daftar tim')).toHaveAttribute('aria-disabled', 'true')
  for (const goBack of [() => history.back(), () => void button('Kembali ke daftar tim').click()]) {
    act(() => nav.goPage(1))
    act(() => nav.openTeam('a,b,c,d'))
    expect(screen.getByText('a,b,c,d')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Tim' })).toHaveFocus()
    act(goBack)
    expect(await screen.findByText('isi 2')).toBeVisible()
  }
  await waitFor(() => expect(history.state).toBeNull())
  expect(nav.team).toBeNull()
  expect(nav.tab).toBe('sa')
})

test('pindah tab dari dalam detail menutup detail', async () => {
  show()
  act(() => nav.openTeam('a,b,c,d'))
  await user.click(tab('Gacha'))
  expect(nav.team).toBeNull()
  act(() => history.back())
  await new Promise(done => setTimeout(done, 50))
  expect(nav.team).toBeNull()
})

function sized(scroll: number, client: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scroll)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(client)
}
test('panel yang terlalu panjang bisa digulir dan diberi tanda', () => {
  sized(900, 500)
  const { rerender } = render(<Panel side="right" pageKey="a" label="Isi">panjang</Panel>)
  const panel = screen.getByRole('group', { name: 'Isi' })
  expect(panel).toHaveAttribute('tabindex', '0')
  expect(panel).toHaveAttribute('data-more')
  panel.scrollTop = 400
  fireEvent.scroll(panel)
  expect(panel).not.toHaveAttribute('data-more')
  expect(panel).toHaveAttribute('tabindex', '0')
  rerender(<Panel side="right" pageKey="b" label="Isi">lain</Panel>)
  expect(panel.scrollTop).toBe(0)
  expect(panel).toHaveAttribute('data-more')
  vi.restoreAllMocks()
})
test('panel yang pas tidak ikut urutan Tab', () => {
  sized(500, 500)
  render(<Panel side="right" pageKey="a" label="Isi">pas</Panel>)
  expect(screen.getByText('pas')).not.toHaveAttribute('tabindex')
  expect(screen.getByText('pas')).not.toHaveAttribute('data-more')
  vi.restoreAllMocks()
})

test('gambar item yang gagal diganti simbol, namanya tetap terbaca', () => {
  const { container } = render(<LangProvider initial="id"><GearItem name="Staff of Homa" icon="https://contoh.com/a.png" rarity={5} band="★★★★★" /></LangProvider>)
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('img')).toBeNull()
  expect(screen.getByText('✦')).toBeInTheDocument()
  expect(screen.getByText('Staff of Homa')).toBeInTheDocument()
})

test('karakter: nama lengkap dan elemen terbaca, nama pendek terlihat', () => {
  const { characters } = loadGameData()
  const press = vi.fn()
  render(
    <LangProvider initial="id">
      <Item character={characters.get('kaedehara-kazuha')!} />
      <Item character={characters.get('hu-tao')!} button={{ role: 'checkbox', on: true, onClick: press }} />
    </LangProvider>,
  )
  expect(screen.getByText('Kaedehara Kazuha, Anemo')).toBeInTheDocument()
  expect(screen.getByText('Kazuha')).toBeVisible()
  const box = screen.getByRole('checkbox', { name: 'Hu Tao' })
  expect(box).toBeChecked()
  expect(box).toHaveAccessibleDescription('Pyro')
  box.click()
  expect(press).toHaveBeenCalled()
  const short = (id: string) => shortName(characters.get(id)!)
  expect(['raiden-shogun', 'traveler-dendro', 'yae-miko', 'lan-yan', 'arataki-itto', 'furina'].map(short))
    .toEqual(['Raiden', 'Traveler', 'Yae', 'Lan Yan', 'Itto', 'Furina'])
})

test('tombol bahasa mengganti nama tab; hiasan disembunyikan dari pembaca layar', async () => {
  const { container } = show()
  const lang = within(screen.getByRole('group', { name: 'Bahasa' }))
  expect(lang.getByRole('button', { name: 'Indonesia' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(lang.getByRole('button', { name: 'English' }))
  expect(tab('Characters')).toBeVisible()
  for (const art of container.querySelectorAll('.sky, .back, .chain, .orn')) expect(art).toHaveAttribute('aria-hidden', 'true')
})

test('panel yang ukurannya ikut berubah saat ditandai meluap tidak membuat halaman macet', () => {
  // Tanda meluap mengubah tata letak, sehingga isinya muat lagi; tanpa pengaman, ini berulang tanpa henti.
  const height = vi.spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) { return this.hasAttribute('data-more') ? 100 : 110 })
  const client = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100)
  try {
    expect(() => render(<Panel side="left" pageKey="a" label="x"><p>isi</p></Panel>)).not.toThrow()
    expect(screen.getByText('isi')).toBeInTheDocument()
  } finally {
    height.mockRestore()
    client.mockRestore()
  }
})

describe('susunan satu kolom', () => {
  const scrolled = vi.fn()
  beforeEach(() => {
    scrolled.mockReset()
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    Element.prototype.scrollIntoView = function (this: Element) { scrolled(this.className) }
  })
  afterEach(() => vi.unstubAllGlobals())

  test('nomor halaman terlihat, dan halaman bisa diganti dari bawah', async () => {
    show()
    expect(screen.getAllByText('1 / 3')).toHaveLength(2)
    const [, bottom] = screen.getAllByRole('button', { name: 'Halaman berikutnya' })
    expect(bottom!.compareDocumentPosition(document.querySelector('.right')!)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
    await user.click(bottom!)
    expect(screen.getByText('isi 2')).toBeVisible()
    expect(screen.getAllByText('2 / 3')).toHaveLength(2)
    expect(scrolled.mock.calls).toEqual([['right']])
  })

  test('tombol atas tidak menggulir, dan satu halaman tidak diberi nomor', async () => {
    show()
    await user.click(screen.getAllByRole('button', { name: 'Halaman berikutnya' })[0]!)
    expect(scrolled).not.toHaveBeenCalled()
    cleanup()
    show({ count: 1 })
    expect(screen.queryByText('1 / 1')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Halaman berikutnya' })).toHaveLength(1)
  })

  test('tab yang aktif digulir sampai terlihat', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(438)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(104)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(375)
    show({ initial: 'roster' })
    expect(document.querySelector('.tabs')!.scrollLeft).toBe(438 - (375 - 104) / 2)
    vi.restoreAllMocks()
  })
})

test('di layar lebar halaman hanya diganti dari atas', () => {
  show()
  expect(screen.getAllByRole('button', { name: 'Halaman berikutnya' })).toHaveLength(1)
  expect(screen.queryByText('1 / 3')).toBeNull()
})

test('gambar item yang tidak ada di HoYoverse diambil dari Enka, lalu simbol', () => {
  const icon = 'https://upload-os-bbs.mihoyo.com/game_record/genshin/equip/UI_EquipIcon_Catalyst_Yue.png?x-oss-process=image/resize,w_128/format,webp'
  const { container } = render(<LangProvider initial="id"><GearItem name="Sacrificial Jade" icon={icon} rarity={4} band="★★★★" /></LangProvider>)
  const img = () => container.querySelector('.ph img')
  expect(img()).toHaveAttribute('src', icon)
  fireEvent.error(img()!)
  expect(img()).toHaveAttribute('src', 'https://enka.network/ui/UI_EquipIcon_Catalyst_Yue.png')
  fireEvent.error(img()!)
  expect(img()).toBeNull()
  expect(screen.getByText('✦')).toBeInTheDocument()
})

test('ujung baris: kartu nama karakter, atau lambang elemen untuk Traveler', () => {
  const of = (id: string) => render(<NameCard character={loadGameData().characters.get(id)!} />).container
  const odette = of('odette')
  expect(odette.querySelector('img')).toHaveAttribute('src', 'https://enka.network/ui/UI_NameCardPic_Odette_Alpha.png')
  fireEvent.error(odette.querySelector('img')!)
  expect(odette.querySelector('img')).toBeNull()
  expect(of('traveler-cryo').querySelector('img')).toHaveClass('el')
})
