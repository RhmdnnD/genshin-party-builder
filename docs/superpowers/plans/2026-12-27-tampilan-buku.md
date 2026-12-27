# Tampilan Buku Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengganti seluruh antarmuka web dengan buku bergaya Adventurer Handbook, dalam bahasa Indonesia dan Inggris, dengan beberapa akun per browser.

**Architecture:** Mesin tim dan data tetap; hanya label slot yang keluar dari mesin. Komponen buku baru dibangun di `src/ui/book/` dan `src/ui/pages/` di samping antarmuka lama, lalu `App` dipindahkan sekaligus di Task 9 dan yang lama dihapus. Setiap halaman hanya memberi `{ title, left, right }`; kerangka buku mengurus tab, panah, rantai, pita, dan gulir.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest 5, Testing Library. Satu paket baru: `@fontsource/proza-libre` 6.0.0 (OFL-1.1), hanya berisi file huruf.

**Spec:** `docs/superpowers/specs/2026-12-27-tampilan-buku-design.md`. Aturan tim, gacha, dan data: `docs/superpowers/specs/2026-12-26-genshin-party-builder-design.md`.

**Contoh yang disetujui:** `.superpowers/brainstorm/ui-baru/` (`buku.html`, `buku.css`, `buku.js`, `core.js`, `elemen/`, `latar-7.3.webp`). Folder ini tidak ikut Git, jadi hanya ada di komputer pemilik. CSS, SVG, dan gambarnya dipindahkan dari sana, bukan digambar ulang.

## Global Constraints

- Tidak ada scroll bar yang terlihat. Isi tidak pernah dipotong tanpa tanda.
- Semua tulisan antarmuka lewat `messages.ts`, dalam `id` dan `en`. Nama karakter, senjata, artefak, tim, dan langkah rotasi tidak diterjemahkan. Tidak ada kalimat antarmuka di `src/engine/`.
- Kalimat Indonesia yang sudah ada di web dipakai persis, kecuali yang disebut di rencana ini.
- `src/engine/` tanpa jaringan, DOM, `Date.now`, atau angka acak.
- Tata letak lebar: lebar minimal 900 px **dan** tinggi minimal 520 px. Selain itu tata letak satu kolom.
- Pada 1366×648, teks isi minimal 12 px (1.42rem) dan nama di bawah ikon minimal 10 px (1.18rem).
- Tidak ada permintaan ke Google Fonts. Gambar dari server HoYoverse memakai `referrerPolicy="no-referrer"`.
- Hasil diperbarui kurang dari 200 ms setelah klik.
- Simpanan lama `party-builder:roster` tidak pernah dihapus atau diubah.
- Commit tanpa baris atribusi Claude, dengan alamat noreply GitHub. Tidak ada push ke `main` tanpa persetujuan pemilik.
- Pemeriksaan penuh setiap task: `npx vitest run --exclude tests/engine/performance.test.ts`, `npx vitest run tests/engine/performance.test.ts` sendirian, dan `npm run typecheck`.

## Review Focus

1. Pengguna lama membuka versi baru: seluruh karakter dan ★ ada di "Akun 1", dan mode terakhirnya sama. (Task 3)
2. Dua tab browser memakai akun berbeda, lalu keduanya mencentang: kedua akun menyimpan perubahannya sendiri. Akun yang dihapus di tab lain tidak hidup lagi karena satu klik. (Task 3)
3. Isi lebih panjang dari halaman, misalnya tabel ER besar atau browser diperbesar: masih bisa dijangkau dengan mouse, sentuhan, dan keyboard. (Task 5)
4. Tombol Back di HP saat membuka detail tim: kembali ke daftar tim, bukan keluar dari web. (Task 5)
5. Tampilan Inggris: tidak ada kalimat Indonesia yang tersisa, termasuk label untuk pembaca layar dan judul halaman. (Task 9)

## Susunan file

| File | Isi |
|---|---|
| `src/i18n/messages.ts` | Kamus `id` dan `en` |
| `src/i18n/lang.tsx` | Pilihan bahasa, penyimpanan, `useLang` |
| `src/ui/accountStore.ts`, `src/ui/useAccounts.ts` | Beberapa akun; menggantikan `useRoster.ts` |
| `src/ui/book/BookArt.tsx`, `Backdrop.tsx`, `ornaments.tsx` | Gambar buku, latar, hiasan kecil |
| `src/ui/book/Book.tsx`, `Panel.tsx`, `useNavigation.ts` | Kerangka, panel yang bisa digulir, navigasi |
| `src/ui/book/parts.tsx` | `Item`, `Row`, `Medal`, `Segments`, `Divider`, `ElementIcon` |
| `src/ui/pages/*.tsx` | `TeamListPages`, `TeamPages`, `RosterPages`, `GachaPages`, `AccountPages` |
| `src/ui/book.css` | Menggantikan `styles.css` |
| `src/assets/` | `latar.webp`, `elements/<Element>.png` |

Dihapus di Task 9: `RosterPanel`, `CharacterTile`, `ModeTabs`, `Results`, `TeamCard`, `TeamDetails`, `GachaAdvice`, `Footer`, `useWide`, `useRoster`, `styles.css`.

---

### Task 1: Dua bahasa

**Files:** Create `src/i18n/messages.ts`, `src/i18n/lang.tsx`; Test `tests/i18n.test.tsx`

**Interfaces — Produces:**
```ts
export type Lang = 'id' | 'en'
export type Messages = typeof id            // en: Messages, jadi kalimat yang kurang gagal typecheck
export const messages: Record<Lang, Messages>
export const LANG_KEY = 'party-builder:lang'
export function pickLang(saved: string | null, browser: readonly string[]): Lang
export function LangProvider(props: { initial?: Lang; children: ReactNode }): ReactNode
export function useLang(): { lang: Lang; setLang(l: Lang): void; t: Messages; formatDate(iso: string): string }
```
Kalimat dengan isian berupa fungsi, misalnya `missing: (name: string) => string`. Kunci dikelompokkan: `common`, `tabs`, `teams`, `season`, `details`, `roster`, `accounts`, `gacha`, `footer`, `notation`.

- [ ] **Step 1: Tulis tes yang gagal**
```tsx
test('bahasa pertama mengikuti browser, pilihan tersimpan didahulukan', () => {
  expect(pickLang(null, ['id-ID', 'en-US'])).toBe('id')
  expect(pickLang(null, ['ja-JP', 'id-ID'])).toBe('en')
  expect(pickLang(null, [])).toBe('en')
  expect(pickLang('en', ['id-ID'])).toBe('en')
  expect(pickLang('rusak', ['id-ID'])).toBe('id')
})
test('tanggal mengikuti bahasa', …) // formatDate('2026-08-05'): '5 Agu 2026' (id), '5 Aug 2026' (en), lewat komponen kecil
test('jamak bahasa Inggris', () => {
  expect(messages.en.gacha.newTeams(1)).toBe('Unlocks 1 team')
  expect(messages.en.gacha.newTeams(2)).toBe('Unlocks 2 teams')
})
test('berganti bahasa menyimpan pilihan dan mengubah lang serta judul halaman', …) // documentElement.lang, document.title, localStorage[LANG_KEY]
test('penyimpanan diblokir: bahasa tetap bisa diganti', …)
```
- [ ] **Step 2:** `npx vitest run tests/i18n.test.tsx` → FAIL, modul belum ada.
- [ ] **Step 3: Implementasi.** Hanya bahasa pertama di daftar browser yang dilihat. Inggris memakai locale `en-GB` supaya urutannya hari-bulan-tahun. Pindahkan semua kalimat dari `src/ui/*.tsx` dan `labels.ts`; tambahkan kalimat baru dari task berikutnya saat task itu dikerjakan. Istilah Inggris: Andalan = `Favorites`, Hampir jadi = `Almost there`, Dari KQM = `From KQM`, Pengganti = `Substitutes`, Susunan otomatis = `Auto-built`, Cocok / Cukup cocok / Kurang cocok = `Great fit` / `Decent fit` / `Weak fit`, Tidak ditulis KQM = `Not listed by KQM`, Worth it digacha = `Worth pulling`.
- [ ] **Step 4:** Tes lulus, typecheck lulus.
- [ ] **Step 5:** Commit `feat: kamus dua bahasa`.

### Task 2: Mesin tim tidak membuat tulisan

**Files:** Modify `src/engine/recommend.ts:10-41,123-143`, `src/ui/Results.tsx`; Test `tests/engine/recommend.test.ts:29`

**Interfaces — Produces:** `Result['slots']: { boss: number | null; team: RankedTeam | null }[]`. `boss` adalah indeks `season.so.bosses` untuk SO, selain itu `null`.

- [ ] **Step 1:** Ganti tes `label slot` menjadi:
```ts
test('jumlah slot dan bosnya', () => {
  const bosses = (mode: Request['mode']) => engine.recommend(req(mode)).slots.map(s => s.boss)
  expect(bosses('sa')).toEqual([null, null])
  expect(bosses('so')).toEqual([0, 1, 2])
  expect(bosses('it')).toEqual([null, null, null, null])
  expect(bosses('exploration')).toEqual([null])
})
```
- [ ] **Step 2:** Jalankan → FAIL, `boss` undefined.
- [ ] **Step 3:** Ganti `slotLabels` dengan `slotBosses(mode: Mode): (number | null)[]`. `Results.tsx` lama membuat labelnya sendiri supaya web tetap berjalan sampai Task 9.
- [ ] **Step 4:** Pemeriksaan penuh lulus. **Step 5:** Commit `refactor: label slot dibuat antarmuka`.

### Task 3: Beberapa akun

**Files:** Create `src/ui/accountStore.ts`, `src/ui/useAccounts.ts`; Test `tests/ui/accountStore.test.ts`, `tests/ui/useAccounts.test.tsx`. `rosterStore.ts` tetap ada untuk membaca simpanan lama.

**Interfaces — Produces:**
```ts
export const ACCOUNT_PREFIX = 'party-builder:account:'   // satu kunci per akun
export const LAST_KEY = 'party-builder:last'             // { account: string; mode: Mode }
export const MAX_NAME = 20
export type Account = { version: 1; id: string; name: string; created: number; owned: string[]; starred: string[] }
export function loadAccounts(storage: Storage | null, defaultName: string): Account[]   // urut created, lalu id
export type NameProblem = 'empty' | 'long' | 'taken'
export function checkName(name: string, others: readonly Account[]): NameProblem | null  // trim, tanpa beda huruf besar

export function useAccounts(defaultName: string): {
  accounts: Account[]; current: Account; mode: Mode; canSave: boolean
  toggleOwned(id: string): void; toggleStar(id: string): void; setMode(m: Mode): void
  select(id: string): void; add(name: string): void; rename(name: string): void
  empty(): void; remove(): void       // remove tidak berbuat apa-apa untuk akun terakhir
}
```
Tidak ada daftar akun terpusat: daftar didapat dari kunci berawalan `ACCOUNT_PREFIX`. Dengan begitu satu simpanan rusak tidak merusak akun lain, dan dua tab tidak berebut satu daftar.

Aturan:
- Tidak ada satu pun kunci akun: buat akun ber-ID tetap `pertama` dari simpanan lama, atau roster bawaan (tujuh Traveler). ID tetap membuat dua tab yang terbuka bersamaan menghasilkan akun yang sama.
- Ada kunci akun tetapi semuanya rusak: buat akun baru dengan ID baru. Kunci yang rusak dibiarkan.
- Setiap perubahan membaca ulang akun itu dari penyimpanan lebih dulu, seperti `useRoster.ts` sekarang. Jika akunnya sudah dihapus tab lain, perubahan dibatalkan dan tab pindah ke akun pertama.
- Tab yang sedang terbuka tetap di akunnya walaupun tab lain berganti akun; `LAST_KEY` hanya dibaca saat web dibuka.

- [ ] **Step 1: Tulis tes yang gagal**, satu tes per baris:
  - simpanan lama `{owned:['hu-tao','xingqiu'],starred:['hu-tao'],mode:'it'}` menjadi satu akun "Akun 1" dengan isi dan mode yang sama, dan nilai mentah `party-builder:roster` tidak berubah
  - tanpa simpanan: satu akun dengan tujuh Traveler, mode `sa`
  - akun baru dimulai dengan tujuh Traveler, langsung dipakai, dan akun pertama tidak berubah
  - akun rusak (`"{"`) dilewati, akun lain terbaca, kunci rusak masih ada
  - semua akun rusak: akun baru dibuat dan kunci rusak masih ada
  - `checkName`: `''` dan `'  '` → `empty`; 21 huruf → `long`; `'akun 1'` saat ada `Akun 1` → `taken`; `'Asia'` → `null`
  - ganti nama, kosongkan, dan hapus hanya mengubah akun yang dipakai (bandingkan JSON akun lain sebelum dan sesudah)
  - akun terakhir tidak bisa dihapus
  - dua `useAccounts` pada akun berbeda mencentang bergantian: kedua kunci memuat perubahannya
  - akun dihapus tab lain, lalu `toggleOwned`: kuncinya tidak dibuat lagi dan `current` menjadi akun lain
  - bintang ikut mencentang; hapus centang ikut menghapus bintang; ID tak dikenal tetap tersimpan
  - penyimpanan diblokir: `canSave` false, semua aksi tetap bekerja di memori
- [ ] **Step 2:** Jalankan → FAIL. **Step 3:** Implementasi. ID baru: `created.toString(36)` ditambah enam huruf acak. **Step 4:** Lulus. **Step 5:** Commit `feat: beberapa akun di satu browser`.

### Task 4: Gambar senjata, artefak, dan elemen

**Files:** Modify `src/shared/schema.ts:112-116`, `scripts/build-gear.ts`, `scripts/icon.ts`, `src/data/generated/gear.json`; Create `src/assets/elements/{Pyro,Hydro,Anemo,Electro,Dendro,Cryo,Geo}.png` (dari `elemen/`), `src/assets/latar.webp` (dari `latar-7.3.webp`); Test `tests/icon.test.ts`, `tests/generated-details.test.ts`

**Interfaces — Produces:** `GearIdSchema` mendapat `icon: z.url({ protocol: /^https$/ }).optional()`; `gearIcon(filename: string | undefined): string | undefined` di `scripts/icon.ts`.

- [ ] **Step 1: Tes yang gagal:** `gearIcon('UI_EquipIcon_Pole_Homa')` → `https://upload-os-bbs.mihoyo.com/game_record/genshin/equip/UI_EquipIcon_Pole_Homa.png?x-oss-process=image/resize,w_128/format,webp`; `gearIcon(undefined)` → `undefined`; nama dengan `/` atau `?` → `undefined`. Di `gear.json`: setiap senjata punya `icon`, dan jumlah senjata serta artefak tidak berkurang (257 senjata).
- [ ] **Step 2:** FAIL. **Step 3:** Senjata memakai `images.filename_icon`; artefak memakai `filename_flower`, atau `filename_circlet` untuk set yang hanya punya mahkota. Jalankan `npm run gear`. **Step 4:** Lulus. **Step 5:** Commit `feat: alamat gambar senjata, artefak, dan elemen`.

### Task 5: Kerangka buku

**Files:** Create `src/ui/book/*`, `src/ui/book.css`; Modify `package.json`; Test `tests/ui/Book.test.tsx`

**Interfaces — Consumes:** `useLang` (Task 1), `src/assets` (Task 4). **Produces:**
```ts
export type Tab = Mode | 'roster' | 'gacha'
export type Page = { key: string; title: string; left: ReactNode; right: ReactNode }
export type Nav = {
  tab: Tab; team: string | null; accounts: boolean; page: number   // team = members.join()
  goTab(tab: Tab): void; openTeam(key: string): void; openAccounts(): void
  goPage(page: number): void; back(): void
}
export function useNavigation(initial: Tab): Nav
export function Book(props: { nav: Nav; pages: Page[]; footer: ReactNode }): ReactNode
export function Panel(props: { side: 'left' | 'right'; pageKey: string; label: string; children: ReactNode }): ReactNode
export const chunk: <T>(items: readonly T[], size: number) => T[][]   // selalu minimal satu halaman

export function ElementIcon(props: { element: Element }): ReactNode                    // img, alt = nama elemen
export function Item(props: { character: Character; starred?: boolean } & ({ onClick(): void; pressed: boolean } | { onClick?: never })): ReactNode
export function GearItem(props: { name: string; icon?: string; rarity: number; band: string }): ReactNode   // ✦ jika gagal
export function Row(props: { character: Character | null; title: string; pill?: string; items?: ReactNode; end?: ReactNode; note?: ReactNode; onClick?(): void }): ReactNode
export function Medal(props: { children: ReactNode }): ReactNode
export function Segments(props: { value: number; total: number }): ReactNode
export function Divider(props: { children: ReactNode }): ReactNode
```
`ElementIcon` tidak dibacakan dua kali: di dalam `Item`, `alt` kosong dan nama elemen masuk ke `aria-label` tombolnya.

Perilaku:
- `openTeam` dan `openAccounts` memakai `history.pushState`; pita dan tombol Back browser sama-sama kembali ke daftar. `goTab` memakai `replaceState`.
- Tab memakai pola `tablist` yang ada di `ModeTabs.tsx` (panah, Home, End; vertikal di layar lebar, jadi panah atas/bawah juga bekerja).
- Halaman di luar jangkauan disesuaikan ke halaman terakhir yang ada.
- `Panel` memakai `overflow-y: auto` tanpa scroll bar terlihat. Jika isinya lebih tinggi dari panel, ia mendapat `data-more`, tepi bawah memudar, dan `tabIndex={0}` dengan `role="group"`. Tanda hilang saat sudah di ujung. Ukuran dipantau `ResizeObserver` bila ada. Ganti `pageKey` mengembalikan gulir ke atas.
- Rantai menampilkan paling banyak 14 lingkaran; lebih dari itu, tulisan `3 / 18`. Posisi halaman juga tersedia sebagai teks untuk pembaca layar.
- Tombol `ID | EN` di kanan atas adalah dua tombol dengan `aria-pressed`.

- [ ] **Step 1: Tulis tes yang gagal:**
  - tab berpindah dengan klik, panah, Home, dan End; tab aktif `aria-selected`
  - ‹ › nonaktif di ujung; `chunk([], 5)` → `[[]]`, 11 item → 3 halaman
  - `openTeam` lalu `history.back()` (tunggu `popstate`) → `team` null, tab tetap; pita memberi hasil sama
  - membuka tim, kembali, lalu Back sekali lagi tidak membuka tim itu lagi
  - `Panel` dengan `scrollHeight` 900 dan `clientHeight` 500 (didefinisikan di elemen): ada `data-more` dan `tabindex="0"`; setelah digulir ke ujung `data-more` hilang; dengan 500/500 tidak ada `tabindex`
  - `GearItem` yang gambarnya gagal menampilkan ✦ dan namanya tetap terbaca
  - ID | EN mengganti nama tab "Karakter" menjadi "Characters"
  - gambar hiasan (`BookArt`, `Backdrop`) `aria-hidden`
- [ ] **Step 2:** FAIL. **Step 3: Implementasi.** Pasang `@fontsource/proza-libre@6.0.0`, impor hanya subset latin 400, 500, 600, 700. Pindahkan `BACK`, `CORNER`, `DIAMOND`, `COMPASS`, `CHECK`, dan medali dari `buku.js` ke JSX. Gabungkan aturan CSS yang bertumpuk di `buku.css` menjadi satu aturan akhir per selector. Ganti semua `@media(max-width:899px)` menjadi `@media (max-width:899px), (max-height:519px)`, dan pasangannya menjadi `(min-width:900px) and (min-height:520px)`. Nama di bawah ikon menjadi minimal 1.18rem. Fokus: garis luar 2 px `#2f6f9f` dengan celah putih. `prefers-reduced-motion` mematikan transisi. Kontras tulisan status (`#a39480` di contoh) digelapkan sampai minimal 4,5:1.
- [ ] **Step 4:** Lulus. **Step 5:** Commit `feat: kerangka buku`.

### Task 6: Halaman Karakter dan akun

**Files:** Create `src/ui/pages/RosterPages.tsx`, `AccountPages.tsx`, `AccountButton.tsx`; Test `tests/ui/RosterPages.test.tsx`, `tests/ui/AccountPages.test.tsx`

**Interfaces — Consumes:** `useAccounts` (Task 3), bagian buku (Task 5). **Produces:** hook `useRosterPages(p: { data: GameData; accounts: Accounts; nav: Nav }): Page[]`, `useAccountPages(…sama…): Page[]`, `AccountButton({ accounts, nav })`; `type Accounts = ReturnType<typeof useAccounts>`.

- 40 karakter per halaman, urut nama. Urutan tidak berubah saat dicentang, supaya karakter tidak melompat; contoh menaruh yang dimiliki di depan, dan itu dihitung sekali saat tab Karakter dibuka atau akun diganti.
- Karakter memakai `role="checkbox"` dengan nama karakter; tombol ★ hanya tampil untuk yang dimiliki.
- Pencarian atau filter mengembalikan ke halaman 1.
- Nama akun diisi lewat formulir di panel kiri, bukan `prompt`. Konfirmasi juga di panel, bukan `confirm`.
- Kalimat konfirmasi: `Hapus Akun kedua beserta 5 karakternya?` / `Delete Akun kedua and its 5 characters?`; `Kosongkan karakter dan ★ di Akun kedua?` / `Clear all characters and ★ in Akun kedua?`. Penjelasan simpan: `Semua akun tersimpan di browser ini saja.` / `All accounts are stored in this browser only.`

- [ ] **Step 1: Tes yang gagal:** pindahkan sembilan tes `RosterPanel.test.tsx` ke susunan baru; tambah: 131 karakter dibagi 4 halaman dan yang dimiliki di depan; mencentang tidak memindahkan karakter; menambah akun lewat formulir, lalu akun pertama tetap utuh; nama kosong, terlalu panjang, dan sama menampilkan pesannya dan tidak menyimpan; menghapus menyebut nama dan jumlah; batal tidak menghapus; tombol hapus nonaktif untuk akun terakhir; enam akun menjadi dua halaman dengan "Tambah akun" di akhir.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus. **Step 5:** Commit `feat: halaman karakter dan akun`.

### Task 7: Daftar tim dan musim

**Files:** Create `src/ui/pages/TeamListPages.tsx`, `src/ui/useResults.ts`; Test `tests/ui/TeamListPages.test.tsx`

**Interfaces — Consumes:** `Result.slots[].boss` (Task 2). **Produces:** `useResults(engine: Engine, req: Request): { result: Result; advice: GachaAdvice }` (kedua hitungan di-memo; `advice` memakai mode yang sama); `useTeamListPages(p: { engine: Engine; req: Request; result: Result; accounts: Accounts; nav: Nav }): Page[]`; `findTeam(result: Result, key: string): { team: RankedTeam; boss: number | null; label: { kind: 'main' | 'alternative'; n: number } } | null`.

- Urutan halaman: tim utama dan alternatif (5 baris), lalu "Hampir jadi" (5 baris) dengan judul halamannya, lalu "Info musim" hanya untuk IT.
- Kolom kanan baris: `Dengan pengganti` jika ada pengganti bernama; `Susunan otomatis` untuk tim otomatis; selain itu tingkat kecocokan, dan kosong jika musim kedaluwarsa. Tim KQM dengan slot umum yang kami isi diberi `Pilihan kami` di bawahnya.
- Baris SO berjudul nama tim, pil berisi nama bos, dan di bawahnya petunjuk "Disarankan … · Menahan …".
- Slot kosong tampil sebagai baris tanpa tombol dengan pesan yang ada sekarang.
- Potret baris: anggota berbintang pertama, atau `mainId`.
- Ringkasan musim di panel kiri; tombol "Info musim" menuju halamannya.
- Roster kurang dari empat: ajakan dan tombol "Buka halaman Karakter".

- [ ] **Step 1: Tes yang gagal:** pindahkan tes `App.test.tsx` tentang roster kurang, hampir jadi, tidak ada tim, slot kosong, musim kedaluwarsa, musim belum mulai, bos SO, dan IT; tambah: tim pengganti ditandai di daftar; opening characters dan special guests tampil di halaman Info musim dengan catatan level 70; tombol ajakan membuka tab Karakter; `findTeam` mengembalikan `null` untuk tim yang sudah tidak ada.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus. **Step 5:** Commit `feat: daftar tim di buku`.

### Task 8: Detail tim

**Files:** Create `src/ui/pages/TeamPages.tsx`, `src/ui/pages/BuildPage.tsx`, `src/ui/pages/steps.ts`; Test `tests/ui/TeamPages.test.tsx`, `tests/ui/steps.test.ts`

**Interfaces — Consumes:** `teamDetails`, `loadDetails` yang ada; `findTeam` (Task 7). **Produces:**
```ts
export function useTeamPages(p: { found: NonNullable<ReturnType<typeof findTeam>> | null; data: GameData; today: string; starred: Set<string>; nav: Nav }): Page[]
/** Siapa yang beraksi di langkah ini, dan aksinya tanpa nama. id null jika tidak bisa dipastikan. */
export function splitStep(step: string, index: number, rotation: Rotation, data: GameData): { id: string | null; actions: string[] }
```
Hook selalu dipanggil; `found: null` menghasilkan daftar kosong dan tidak memuat apa pun.

Urutan halaman: Rotasi (10 langkah per halaman) → rotasi lanjutan dan downtime → Tentang tim ini → untuk setiap anggota: Build, lalu Target ER. Anggota tanpa panduan hanya punya satu halaman berisi "Tidak ditulis KQM". Tombol anggota di panel kiri menuju halaman build-nya.

- `splitStep` tidak menebak: nama di awal langkah harus cocok dengan salah satu `rotation.actors` (nama penuh, satu kata nama, atau nama panggilan yang sudah dikenal `scripts/names.ts`; bila tabel itu dibutuhkan antarmuka, pindahkan ke `src/shared/`). Langkah dengan `/` atau tanpa nama ditampilkan utuh tanpa potret. Tidak ada teks langkah yang hilang: nama ditambah aksi selalu sama dengan teks asalnya.
- Peringatan "tim asli" dan "tidak menyebut" berada di halaman Rotasi pertama.
- "Tentang tim ini" memuat asal, kecocokan, pengganti, syarat constellation, pilihan kami, semua panduan (`newestFirst`), dan arti singkatan.
- Build: pilihan build di atas; Senjata menampilkan semua yang tersimpan dengan label kelompok dan "Tidak berurutan"; Artefak, Stat utama, Substat. `certain: false` menampilkan keterangan yang ada sekarang.
- Target ER memakai `hasHeader`, `erPairs`, dan tabel dari `TeamDetails.tsx`; pindahkan apa adanya.
- Memuat dan gagal tampil di kanan; "Tentang tim ini" tetap bisa dibuka walaupun detail gagal dimuat.

- [ ] **Step 1: Tes yang gagal:** pindahkan sembilan tes `TeamDetails.test.tsx` dan tes kartu tim (asal, versi, tautan, pengganti, C6, panduan lama, pilihan kami); tambah: rotasi 14 langkah menjadi dua halaman tanpa langkah hilang; `splitStep` untuk `Hu Tao E`, `Childe Q`, `Yelan/Xingqiu EQ`, `(Bennett Q)`, dan `E N1C`; untuk **setiap** rotasi di `kqm-details.json`, gabungan nama dan aksi sama dengan teks asal; tombol anggota ketiga membuka build anggota ketiga; detail gagal dimuat tetapi panduan masih bisa dibuka.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus. **Step 5:** Commit `feat: rotasi dan build di buku`.

### Task 9: Gacha, lalu pindah ke buku

**Files:** Create `src/ui/pages/GachaPages.tsx`; Modify `src/ui/App.tsx`, `src/main.tsx`, `index.html`, `tests/ui/App.test.tsx`; Delete file lama di "Susunan file" beserta tesnya

**Interfaces — Consumes:** semua di atas. **Produces:** `useGachaPages(p: { advice: GachaAdvice; stars: 'none' | 'ineligible' | 'usable'; mode: Mode; onMode(m: Mode): void; data: GameData; starred: Set<string> }): Page[]`; `App({ data?, today?, lang? })`.

- Gacha: halaman "Memperkuat ★" lalu "Membuka tim baru". Setiap baris menyebut alasannya (`Melengkapi X untuk Y, menggantikan Z`) dan contoh timnya. Pilihan mode di panel kiri mengubah mode yang tersimpan.
- Tab awal: Karakter jika akun hanya berisi Traveler atau kosong; selain itu mode terakhir. `useDeferredValue` dipertahankan.
- Kaki halaman: sumber dan tanggal KQM serta YShelper; `Gambar karakter, item, elemen, dan latar: © HoYoverse.`; tidak berafiliasi. Di layar lebar satu baris di bawah buku, minimal 11 px dan terbaca di atas latar.
- `index.html`: `color-scheme` menjadi `light`; `theme-color` `#22314c`.

- [ ] **Step 1: Tes yang gagal:** tes gacha lama di susunan baru; tab awal untuk pengguna baru dan lama; mode terakhir diingat; berganti bahasa di detail tim tidak menutup detail; ganti akun mengubah daftar tim. Tes bahasa: render setiap tab, detail tim, build, akun, dan pesan kosong dalam `en`, lalu pastikan teks dan `aria-label` tidak memuat kata utuh `yang|dari|untuk|tidak|karakter|tim|akun|halaman|senjata|artefak|dimiliki|belum|dengan` (nama akun buatan pengguna dikecualikan).
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi, lalu hapus file lama. `grep -rn "useRoster\|styles.css\|useWide" src tests` kosong.
- [ ] **Step 4:** Pemeriksaan penuh dan `npm run build` lulus. **Step 5:** Commit `feat: web memakai tampilan buku`.

### Task 10: Dokumen dan pemeriksaan di browser

**Files:** Modify `README.md`, `CONTRIBUTING.md`, `docs/superpowers/specs/2026-12-26-genshin-party-builder-design.md` (catatan di bagian 2 yang menunjuk dokumen baru); Create `README.en.md`

- [ ] **Step 1:** README: beberapa akun, dua bahasa, `latar.webp` dan ikon elemen di luar lisensi MIT, tautan ke versi Inggris. CONTRIBUTING: cara mengganti latar setiap patch (nama file, 1920×1080 WebP di bawah 500 kB, gambar resmi tanpa tulisan, ubah nomor versi di keterangan) dan cara menambah kalimat dua bahasa.
- [ ] **Step 2:** `npm run build`, lalu `npx vite preview --port 4319`. Dengan Playwright dari folder sementara, bukan dari repo, periksa 1366×648, 1920×950, 768×1024, 375×800, dan 911×432 (zoom 150%), dalam `id` dan `en`, untuk setiap tab, detail tim, build dengan 15 senjata, tabel ER terbesar, dan enam akun. Setiap ukuran dijalankan bersamaan. Expected: tidak ada scroll bar atau gulir mendatar di halaman; tidak ada error; setiap elemen yang isinya meluap punya `data-more`; ukuran huruf sesuai batas; tidak ada permintaan ke `fonts.googleapis.com`.
- [ ] **Step 3:** Bandingkan gambar 1366 dan 375 dengan contoh yang disetujui. Bedanya hanya yang disebut di rencana ini.
- [ ] **Step 4:** Pakai buku hanya dengan keyboard: pilih karakter, beri ★, buka tim, baca build, kembali, ganti bahasa. Fokus selalu terlihat dan tidak hilang saat halaman berganti.
- [ ] **Step 5:** Hentikan preview yang dijalankan di Step 2. Pemeriksaan penuh lulus. Commit `docs: panduan tampilan buku`.

Setelah itu: satu pemeriksaan akhir oleh reviewer baru untuk seluruh branch, perbaikan, lalu tanya pemilik sebelum menggabungkan ke `main`.
