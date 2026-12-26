# Party Builder (Tahap 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web yang menyusun tim Genshin dari karakter yang dicentang pengguna, per mode, lengkap dengan saran gacha dan data KQM yang diperbarui otomatis setiap hari.

**Architecture:** Skrip pengambil data mengubah halaman KQM dan YShelper menjadi file JSON yang divalidasi dan di-commit. Mesin tim adalah fungsi murni yang membaca JSON itu di browser. Antarmuka React hanya memanggil `recommend()` dan menyimpan roster di `localStorage`.

**Tech Stack:** Node 24, TypeScript, Vite, React, Zod, Cheerio, Vitest, Testing Library, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-26-genshin-party-builder-design.md`

**Cakupan:** hanya tahap 1 dari bab 6 spec. Detail tim (rotasi, artefak, senjata, stats) mendapat rencana sendiri setelah tahap 1 bisa dipakai, karena pembacanya bergantung pada pembaca KQM dari Task 2-3 dan hasil nyatanya di semua panduan.

## Global Constraints

- Antarmuka berbahasa Indonesia; nama karakter dan istilah game tetap Inggris.
- Tidak ada akun, analitik, atau pengiriman roster ke mana pun.
- Jeda minimal 2 detik antarhalaman KQM. User-Agent: `guide-sync/1.0`, tanpa nama proyek, email, atau nama pemilik.
- Simpan susunan tim, nama rekan, versi, tanggal, dan tautan saja. Jangan simpan paragraf KQM, termasuk di fixture tes.
- `src/engine/` tidak boleh memakai jaringan, DOM, `Date.now()`, atau angka acak. Tanggal selalu masuk sebagai parameter.
- Hasil diperbarui kurang dari 200 ms di HP kelas menengah dengan roster penuh.
- Setiap tim menautkan panduan KQM asalnya. Halaman menyatakan tidak berafiliasi dengan HoYoverse atau KQM.
- Semua kontrol bisa dipakai dengan keyboard. Status dimiliki, bintang, dan elemen tidak hanya dibedakan lewat warna.
- Deploy tetap nonaktif sampai pemilik mendapat izin KQM dan YShelper. (Repo dibuat publik atas keputusan pemilik pada 27 Desember 2026.)
- Pasang versi stabil terbaru setiap paket lalu commit `package-lock.json`.

## Review Focus

1. KQM menjawab 200 tetapi isinya halaman blokir atau kosong: data lama panduan itu dipertahankan. (Task 3)
2. Roster tersimpan memuat ID yang hilang dari data terbaru: ID tidak dihapus dari simpanan dan muncul lagi saat datanya kembali. (Task 9)
3. Web dibuka di dua tab: perubahan di satu tab tidak ditimpa tab lain. (Task 9)
4. Roster hanya cukup untuk satu dari dua atau tiga tim: tampilkan tim yang ada dengan keterangan, bukan layar kosong. (Task 7)
5. Semua karakter dicentang dan dibintangi: hasil tetap valid dan cepat. (Task 7)

## Fakta yang sudah diverifikasi (26 Desember 2026)

- `genshin-db@5.2.18` memuat semua karakter YShelper 7.3. Selisihnya: YShelper menulis `Traveler` dan `Ambor` (= Amber). `genshin-db` juga memuat `Aether`, `Lumine`, `Manekin`, dan `Manekina`. Ukurannya 183 MB, jadi hanya dipakai skrip.
- Pada 19 panduan contoh, semua baris tim berada di `<figcaption>` dan dipisah ` — `.
- Rekan yang disarankan berada di tabel setelah judul `Notable Teammates`; nama ada di `<strong>` pada sel pertama, dan `<h4>` menjadi nama kelompok.
- Versi ditulis `Updated for Version 7.1`, `"Luna VI"`, atau `"Luna II" (6.1)`. Tanda kutip bisa berupa entity. `Luna N` berarti `6.(N-1)`.
- Patch terakhir tiap versi mayor: 1.6, 2.8, 3.8, 4.8, 5.8, 6.7.

## Struktur File

```
src/shared/schema.ts        skema Zod dan tipe untuk semua file data
src/shared/versions.ts      membaca dan membandingkan versi game
src/data/generated/*.json   characters, kqm, abyss (ditulis skrip)
src/data/manual/roles.json  peran dan nilai exploration
src/data/manual/season.json bos SO dan elemen IT
src/data/index.ts           memuat dan memvalidasi semua data menjadi GameData
src/engine/expand.ts        baris tim -> tim konkret
src/engine/substitute.ts    pengganti
src/engine/fit.ts           kecocokan mode
src/engine/rank.ts          urutan dan pemilihan set
src/engine/recommend.ts     pintu masuk untuk antarmuka
src/engine/gacha.ts         dua daftar saran
src/ui/*                    antarmuka dan penyimpanan
scripts/names.ts            nama atau slug -> ID karakter
scripts/build-characters.ts genshin-db -> characters.json
scripts/kqm-parse.ts        HTML -> Guide
scripts/sync.ts             ambil, periksa, tulis
scripts/season-reminder.ts  pengingat data musim
tests/                      mencerminkan src/ dan scripts/
```

---

### Task 1: Fondasi, skema, dan data karakter

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `src/shared/schema.ts`, `src/shared/versions.ts`, `scripts/names.ts`, `scripts/build-characters.ts`, `src/data/generated/characters.json`
- Test: `tests/versions.test.ts`, `tests/names.test.ts`, `tests/characters.test.ts`

**Interfaces — Produces:**

```ts
// schema.ts: setiap tipe punya skema Zod bernama `${Nama}Schema`
type Element = 'Pyro'|'Hydro'|'Anemo'|'Electro'|'Dendro'|'Cryo'|'Geo'
type Role = 'dps'|'subdps'|'support'|'healer'|'shielder'
type Mode = 'sa'|'so'|'it'|'exploration'
type Character = { id: string; name: string; element: Element; rarity: 4|5; version: string; gacha: boolean }
type SlotOption =
  | { type: 'character'; id: string; cons?: string }   // cons: 'C6', 'C5-'
  | { type: 'element'; element: Element; role?: Role }
  | { type: 'role'; role: Role }
  | { type: 'flex' }
type Slot = { label: string; options: SlotOption[] }
type TeamTemplate = { name: string | null; slots: [Slot, Slot, Slot, Slot] }
type Guide = { slug: string; url: string; ownerId: string; version: string | null; modified: string;
               teammates: string[]; teams: TeamTemplate[] }
type KqmData = { updatedAt: string; guides: Guide[] }
type AbyssData = { updatedAt: string; gameVersion: string; usage: Record<string, number> }
type CharacterNotes = { roles: Role[]; exploration: { mobility: 0|1|2|3; sustain: 0|1|2|3; ease: 0|1|2|3 } }
type Boss = { name: string; favoredElements: Element[]; favoredReactions: Reaction[]; resistedElements: Element[] }
type Season = { so: { start: string; end: string; bosses: [Boss, Boss, Boss] };
                it: { start: string; end: string; elements: Element[]; opening: string[]; guests: string[] } }
type Reaction = 'Vaporize'|'Melt'|'Freeze'|'Overloaded'|'Superconduct'|'Electro-Charged'|'Quicken'|'Bloom'|'Burning'|'Swirl'|'Crystallize'
// versions.ts
parseVersion(text: string): string | null
patchesBehind(version: string, current: string): number
// names.ts
resolveName(name: string, characters: Character[]): string | null
```

- [ ] **Step 1: Siapkan proyek.** Jalankan `git init -b main`. `.gitignore` memuat `node_modules`, `dist`, `.superpowers`, `.omc`. Script npm: `dev`, `build`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `characters`, `sync`. `genshin-db`, `cheerio`, dan `tsx` masuk `devDependencies`.

- [ ] **Step 2: Tulis tes yang gagal**

```ts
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
test.each([
  ['Childe', 'tartaglia'], ['Raiden', 'raiden-shogun'], ['Kazuha', 'kaedehara-kazuha'],
  ['Yae', 'yae-miko'], ['Itto', 'arataki-itto'], ['Mizuki', 'yumemizuki-mizuki'],
  ['yunjin', 'yun-jin'], ['Ambor', 'amber'], ['Kuki Shinobu', 'kuki-shinobu'],
  ['Pyro Traveler', 'traveler-pyro'], ['dendro-traveler', 'traveler-dendro'],
])('%s -> %s', (name, id) => expect(resolveName(name, characters)).toBe(id))
test('nama tidak dikenal atau ambigu menjadi null', () => {
  expect(resolveName('Bukan Karakter', characters)).toBeNull()
  expect(resolveName('Traveler', characters)).toBeNull()
})
test('data karakter lengkap', () => {
  const ids = characters.map(c => c.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).toEqual(expect.arrayContaining(['odette', 'vesna', 'anastasya', 'danica', 'mitya', 'valeriy']))
  expect(ids).not.toEqual(expect.arrayContaining(['aether', 'manekin']))
  expect(characters.filter(c => c.id.startsWith('traveler-'))).toHaveLength(7)
  expect(characters.find(c => c.id === 'aloy')!.gacha).toBe(false)
})
```

- [ ] **Step 3:** Run `npm test`. Expected: FAIL karena modul belum ada.
- [ ] **Step 4: Implementasikan.** ID adalah nama dalam huruf kecil dengan tanda hubung. Buang `Aether`, `Lumine`, `Manekin`, `Manekina`; tambah tujuh Traveler. `gacha: false` untuk semua Traveler dan Aloy. `resolveName` mencoba berurutan: alias tetap (`Childe`, `Ambor`), kecocokan penuh tanpa spasi dan tanda baca, lalu satu kata yang hanya dimiliki satu karakter.
- [ ] **Step 5:** Run `npm run characters && npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** `git add -A && git commit -m "feat: add project foundation and character data"`

---

### Task 2: Pembaca panduan KQM

**Files:**
- Create: `scripts/kqm-parse.ts`, `scripts/trim-fixture.ts`, `tests/fixtures/kqm/{xiangling,hu-tao,flins,escoffier,aloy,candace,wriothesley}.html`
- Test: `tests/kqm-parse.test.ts`

**Interfaces**
- Consumes: `resolveName`, `parseVersion`, tipe Task 1.
- Produces:

```ts
type ParseIssue = { slug: string; kind: 'unknown-name' | 'bad-slot-count' | 'no-teams' | 'not-a-guide'; detail: string }
parseSlot(text: string, characters: Character[]): Slot | null
parseGuide(html: string, url: string, characters: Character[]): { guide: Guide | null; issues: ParseIssue[] }
```

- [ ] **Step 1: Buat fixture.** `trim-fixture.ts <slug>` mengunduh satu panduan, mempertahankan meta `article:modified_time`, semua judul, `figcaption`, dan tabel, lalu mengosongkan isi `<p>`, `<li>`, dan sel tabel selain sel pertama. Baris `Updated for Version` dipertahankan. Unduh tujuh fixture dengan jeda 2 detik.

- [ ] **Step 2: Tulis tes yang gagal**

```ts
test.each([
  ['Candace (C6)', [{ type: 'character', id: 'candace', cons: 'C6' }]],
  ['(C6) Bennett', [{ type: 'character', id: 'bennett', cons: 'C6' }]],
  ['Candace (C5-)', [{ type: 'character', id: 'candace', cons: 'C5-' }]],
  ['Itto/Noelle', [{ type: 'character', id: 'arataki-itto' }, { type: 'character', id: 'noelle' }]],
  ['Anemo / Xiangling', [{ type: 'element', element: 'Anemo' }, { type: 'character', id: 'xiangling' }]],
  ['Primary Cryo DPS', [{ type: 'element', element: 'Cryo', role: 'dps' }]],
  ['Pyro Enabler', [{ type: 'element', element: 'Pyro' }]],
  ['Normal Attack DPS', [{ type: 'role', role: 'dps' }]],
  ['Flex', [{ type: 'flex' }]],
])('slot %s', (text, options) => expect(parseSlot(text, characters)!.options).toEqual(options))

test('Xiangling', () => {
  const { guide } = parse('xiangling')
  expect(guide!.ownerId).toBe('xiangling')
  expect(guide!.version).toBe('4.5')
  expect(guide!.teams).toHaveLength(27)
  expect(teamIds(guide!)).toContainEqual(['xiangling', 'bennett', 'tartaglia', 'kaedehara-kazuha'])
  expect(guide!.teammates).toEqual(expect.arrayContaining(['yelan', 'sucrose', 'chongyun']))
})
test.each(['hu-tao', 'flins', 'escoffier', 'aloy', 'candace', 'wriothesley'])('%s punya tim', slug => {
  expect(parse(slug).guide!.teams.length).toBeGreaterThan(3)
})
test('nama asing hanya menahan timnya', () => {
  const { guide, issues } = parseGuide(withCaption('Xiangling — Bennett — Siapa — Sucrose'), url, characters)
  expect(guide!.teams).toHaveLength(27)
  expect(issues).toContainEqual(expect.objectContaining({ kind: 'unknown-name', detail: 'Siapa' }))
})
test('halaman blokir bukan panduan', () => {
  const r = parseGuide('<html><title>Just a moment...</title></html>', url, characters)
  expect(r.guide).toBeNull()
  expect(r.issues[0].kind).toBe('not-a-guide')
})
```
`parse`, `teamIds`, dan `withCaption` adalah pembantu di file tes. `withCaption` menambah satu `figcaption` pada fixture Xiangling.

- [ ] **Step 3:** Run `npm test -- kqm-parse`. Expected: FAIL.
- [ ] **Step 4: Implementasikan dengan Cheerio.**
  - Pemilik berasal dari slug URL tanpa `-quickguide`.
  - Hanya `figcaption` dengan tepat empat bagian yang menjadi tim. Keterangan dengan tiga atau lima bagian menghasilkan `bad-slot-count`.
  - Nama tim adalah judul terdekat sebelumnya, kecuali judul umum: `Teams`, `Teambuilding`, `Example Teams`, `Other Teams`, `Notable Teammates`, `Miscellaneous Teams`.
  - `teammates` menjaga urutan halaman dan tidak berulang.
  - Halaman tanpa judul `h1` atau tanpa `article:modified_time` adalah `not-a-guide`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** `git add -A && git commit -m "feat: parse KQM team lines and teammates"`

---

### Task 3: Sinkronisasi dan pemeriksaan data

**Files:**
- Create: `scripts/sync.ts`, `scripts/abyss-parse.ts`, `src/data/generated/kqm.json`, `src/data/generated/abyss.json`
- Test: `tests/sync.test.ts`, `tests/abyss-parse.test.ts`

**Interfaces**
- Consumes: `parseGuide`, `ParseIssue`, skema Task 1.
- Produces:

```ts
parseAbyss(json: unknown, characters: Character[], now: string): AbyssData   // melempar jika bentuknya salah
mergeKqm(prev: KqmData | null, results: GuideResult[], now: string): { data: KqmData; accepted: boolean; issues: string[] }
type GuideResult = { slug: string; guide: Guide | null; issues: ParseIssue[] }
```
`npm run sync` menulis file data yang diterima dan `sync-report.md` (di-ignore Git). File laporan hanya dibuat jika ada masalah.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('panduan gagal memakai data lamanya', () => {
  const r = mergeKqm(prev(100), results(99).concat({ slug: 'g99', guide: null, issues: [] }), now)
  expect(r.accepted).toBe(true)
  expect(r.data.guides.find(g => g.slug === 'g99')).toEqual(prev(100).guides[99])
  expect(r.issues.join()).toContain('g99')
})
test('menolak jika jumlah panduan terbaca turun lebih dari 10%', () => {
  const r = mergeKqm(prev(100), results(89), now)
  expect(r.accepted).toBe(false)
  expect(r.data).toEqual(prev(100))
})
test('menolak jika jumlah tim turun lebih dari 10%', () => {
  expect(mergeKqm(prev(100, 10), results(100, 8), now).accepted).toBe(false)
})
test('pengambilan pertama diterima tanpa data lama', () => {
  expect(mergeKqm(null, results(5), now).accepted).toBe(true)
})
test('membaca pemakaian Abyss', () => {
  const d = parseAbyss(abyssFixture, characters, now)
  expect(d.gameVersion).toBe('7.3')
  expect(d.usage['odette']).toBe(91.3)
  expect(d.usage['traveler-pyro']).toBe(d.usage['traveler-cryo'])
  expect(d.usage['amber']).toBeDefined()
})
test('bentuk Abyss yang salah ditolak', () => {
  expect(() => parseAbyss({ code: 500 }, characters, now)).toThrow()
})
```
`prev(n, teams)` dan `results(n, teams)` membuat `n` panduan `g0..` dengan `teams` tim masing-masing (bawaan 5). `abyssFixture` adalah objek kecil di file tes dengan `code`, `title`, `last_update`, dan `result` bersarang seperti jawaban asli.

- [ ] **Step 2:** Run `npm test -- sync abyss`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.**
  - Batas 10% dihitung dari panduan yang berhasil dibaca pada pengambilan ini, sebelum data lama dipakai sebagai cadangan.
  - Daftar panduan berasal dari `https://keqingmains.com/wp-sitemap-posts-quick-guides-1.xml`. Abaikan `sample-guide` dan `keqmeow-quickguide`.
  - `updatedAt` Abyss memakai `last_update` dari sumber; versi berasal dari angka pertama di `title`.
  - KQM dan YShelper diproses terpisah; satu gagal tidak menahan yang lain. Tulis ke file sementara lalu ganti nama.
  - Kode keluar 0 saat data ditolak, karena laporan yang memberi tahu pemilik.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Jalankan sungguhan.** Run `npm run sync` di latar belakang (sekitar 121 halaman dengan jeda 2 detik). Expected: sedikitnya 115 panduan tersimpan. Periksa `sync-report.md`; tambahkan alias untuk nama yang seharusnya dikenal beserta kasusnya di `names.test.ts`, lalu ulangi hanya untuk panduan yang bermasalah dengan `npm run sync -- --only <slug>`.
- [ ] **Step 6:** `git add -A && git commit -m "feat: sync and validate KQM and Abyss data"`

---

### Task 4: Data manual dan pemuat data

**Files:**
- Create: `src/data/manual/roles.json`, `src/data/manual/season.json`, `src/data/index.ts`
- Test: `tests/manual-data.test.ts`

**Interfaces — Produces:**

```ts
type GameData = { characters: Map<string, Character>; kqm: KqmData; abyss: AbyssData;
                  notes: Record<string, CharacterNotes>; season: Season; currentVersion: string }
loadGameData(): GameData          // currentVersion = abyss.gameVersion
seasonState(range: { start: string; end: string }, today: string): 'active' | 'upcoming' | 'expired'
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('setiap karakter punya peran dan nilai exploration', () => {
  for (const id of data.characters.keys()) expect(data.notes[id]?.roles.length, id).toBeGreaterThan(0)
})
test('data musim hanya menyebut karakter yang dikenal', () => {
  for (const id of [...data.season.it.opening, ...data.season.it.guests]) expect(data.characters.has(id), id).toBe(true)
})
test('batas musim termasuk hari pertama dan terakhir', () => {
  const r = { start: '2027-01-01', end: '2027-01-31' }
  expect(seasonState(r, '2026-12-31')).toBe('upcoming')
  expect(seasonState(r, '2027-01-01')).toBe('active')
  expect(seasonState(r, '2027-01-31')).toBe('active')
  expect(seasonState(r, '2027-02-01')).toBe('expired')
})
```

- [ ] **Step 2:** Run `npm test -- manual-data`. Expected: FAIL.
- [ ] **Step 3: Isi `roles.json`.** Peran diambil dari bagian Playstyles panduan KQM karakter itu. Nilai exploration: `mobility` 3 untuk terbang atau lari cepat di luar pertarungan, 1 untuk bonus kecil; `sustain` 3 untuk heal atau shield kuat tanpa syarat; `ease` 3 untuk karakter yang berguna dengan satu tombol. Nilai 0 berarti tidak ada.
- [ ] **Step 4: Isi `season.json`.**
  - IT Januari 2027: elemen Electro, Cryo, Anemo; opening `yae-miko`, `beidou`, `sandrone`, `charlotte`, `yumemizuki-mizuki`, `jahoda`; guests `nicole`, `durin`, `xilonen`, `aino`; 2027-01-01 sampai 2027-01-31. Cocokkan dengan [pengumuman 7.3](https://genshin.hoyoverse.com/en/news/detail/168359).
  - SO 7.3: 2026-12-23 sampai 2027-01-26. Isi tiga bos dari [panduan SO 7.3](https://gamingonphone.com/guides/genshin-impact-version-7-3-stygian-onslaught-guide-boss-mechanics-best-teams-and-tips/) dan cocokkan dengan [Game8](https://game8.co/games/Genshin-Impact/archives/531537). Reaksi khusus Lunar atau Stellar dicatat lewat elemennya. Jika kedua sumber berbeda, tanyakan pemilik.
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** `git add -A && git commit -m "feat: add role and season data"`

---

### Task 5: Menyusun tim dan pengganti

**Files:**
- Create: `src/engine/expand.ts`, `src/engine/substitute.ts`, `tests/engine/fixture.ts`
- Test: `tests/engine/expand.test.ts`, `tests/engine/substitute.test.ts`

**Interfaces — Produces:**

```ts
type Source = { slug: string; url: string; version: string | null; modified: string }
type PureTeam = { templateId: string; members: [string, string, string, string]; mainId: string; name: string | null;
                  generic: boolean[]; labels: string[]; conditions: { id: string; cons: string }[]; sources: Source[] }
type Substitution = { missing: string; replacement: string; generic: boolean }  // missing: ID, atau label slot
type Team = PureTeam & { origin: 'kqm' | 'substitute' | 'auto'; substitutions: Substitution[] }
expandTeams(data: GameData): PureTeam[]                        // sekali saat data dimuat
buildTeams(pure: PureTeam[], owned: Set<string>, data: GameData): Team[]
teamKey(members: readonly string[]): string                    // tidak bergantung urutan
// tests/engine/fixture.ts
makeData(overrides?: Partial<GameData>): GameData              // sekitar 20 karakter nyata, 6 panduan kecil
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('pilihan slot menjadi tim terpisah', () => {
  // Hu Tao — Xingqiu — Zhongli — Kazuha / Xilonen
  expect(keys(expandTeams(data))).toEqual(expect.arrayContaining([
    teamKey(['hu-tao','xingqiu','zhongli','kaedehara-kazuha']), teamKey(['hu-tao','xingqiu','zhongli','xilonen'])]))
})
test('slot elemen diisi rekan yang disebut panduan', () => {
  // Xiangling — Bennett — Hydro — Flex; rekan: xingqiu, yelan, sucrose
  expect(keys(expandTeams(data))).toContain(teamKey(['xiangling','bennett','xingqiu','sucrose']))
})
test('templat dengan tiga slot umum dibuang', () => { /* Candace — DPS — Flex — Flex */
  expect(expandTeams(data).some(t => t.mainId === 'candace')).toBe(false)
})
test('tidak ada karakter ganda atau dua Traveler', () => {
  for (const t of expandTeams(data)) {
    expect(new Set(t.members).size).toBe(4)
    expect(t.members.filter(m => m.startsWith('traveler-')).length).toBeLessThan(2)
  }
})
test('tim sama dari dua panduan digabung', () => {
  expect(find(expandTeams(data), ['xiangling','bennett','tartaglia','kaedehara-kazuha']).sources).toHaveLength(2)
})
test('karakter utama adalah DPS jika pemilik panduan hanya support', () => {
  expect(find(expandTeams(data), ['bennett','yoimiya','yelan','zhongli']).mainId).toBe('yoimiya')
})
test('Kazuha diganti Sucrose dan dicatat', () => {
  const t = find(buildTeams(pure, own('xiangling','bennett','tartaglia','sucrose'), data), ['xiangling','bennett','tartaglia','sucrose'])
  expect(t.origin).toBe('substitute')
  expect(t.substitutions).toEqual([{ missing: 'kaedehara-kazuha', replacement: 'sucrose', generic: false }])
})
test('karakter utama tidak pernah diganti', () => {
  expect(buildTeams(pure, allExcept('hu-tao'), data).every(t => t.mainId !== 'hu-tao')).toBe(true)
})
test('tiga karakter bernama yang kurang tidak menghasilkan tim', () => {
  expect(buildTeams(pure, own('hu-tao','kaeya','fischl','razor'), data)).toEqual([])
})
test('versi asli menang atas versi pengganti untuk anggota yang sama', () => {
  const teams = buildTeams(pure, all, data)
  expect(new Set(keys(teams)).size).toBe(teams.length)
  expect(teams.every(t => t.origin === 'kqm')).toBe(true)
})
```
`keys`, `find`, `own`, `allExcept`, dan `all` diekspor dari `tests/engine/fixture.ts`. Panduan fixture memuat tim yang disebut di komentar dan tes.

- [ ] **Step 2:** Run `npm test -- engine`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `expandTeams`.**
  - Slot umum adalah slot tanpa pilihan karakter. Templat dengan lebih dari dua slot umum dibuang.
  - Slot elemen diisi rekan panduan dengan elemen (dan peran, jika ada) yang cocok; slot peran dengan peran yang cocok; `Flex` dengan semua rekan.
  - `templateId` adalah `{slug}#{nomor baris tim}`; pada tim gabungan, pakai yang pertama.
  - `mainId`: pemilik panduan jika berperan `dps`; jika tidak, anggota `dps` pertama menurut urutan slot; jika tidak ada, pemilik.
- [ ] **Step 4: Implementasikan `buildTeams`.**
  - Tim yang semua anggotanya dimiliki berasal `kqm`.
  - Selain itu, ganti setiap anggota yang kurang jika anggota utama dimiliki dan maksimal dua anggota bernama kurang. Slot umum tidak masuk batas dua itu.
  - Calon pengganti berurutan: (1) rekan pada panduan karakter utama dengan elemen sama; (2) karakter pada slot yang sama di tim lain dengan tiga anggota lain yang sama; (3) karakter dengan elemen sama dan sedikitnya satu peran sama. Pakai calon pertama yang dimiliki dan belum ada di tim.
  - Urutan di dalam satu tingkat: urutan panduan, lalu ID, supaya hasil selalu sama.
  - Untuk anggota yang sama, simpan versi dengan pengganti paling sedikit dan gabungkan `sources`.
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** `git add -A && git commit -m "feat: build teams from owned characters"`

---

### Task 6: Kecocokan mode

**Files:**
- Create: `src/engine/fit.ts`
- Test: `tests/engine/fit.test.ts`

**Interfaces**
- Consumes: `PureTeam`, `GameData`, `seasonState`.
- Produces:

```ts
type Fit = { tier: 2 | 1 | 0; fine: number }   // 2 cocok, 1 cukup, 0 kurang
type FitContext = { mode: Mode; fit(team: Pick<PureTeam,'members'|'mainId'>, boss?: number): Fit | null; stale: boolean }
createFit(mode: Mode, data: GameData, pure: PureTeam[], today: string): FitContext   // null = tim tidak boleh tampil
eligibleForIt(id: string, data: GameData): boolean
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('SA: kuartil dari rata-rata pemakaian', () => {
  // empat tim dengan rata-rata pemakaian 10, 20, 30, 40
  expect(tiers('sa')).toEqual([0, 1, 1, 2])
})
test('SA: karakter tanpa data pemakaian bernilai 0', () => {
  expect(ctx('sa').fit(teamWithoutUsage)!.fine).toBe(0)
})
test('SO: DPS yang ditahan bos selalu kurang', () => {
  // bos 0: favored Pyro, resisted Pyro. bos 1: favored Vaporize. bos 2: favored Cryo.
  expect(ctx('so').fit(huTaoVape, 0)!.tier).toBe(0)
  expect(ctx('so').fit(huTaoVape, 1)!.tier).toBe(2)
  expect(ctx('so').fit(huTaoVape, 2)!.tier).toBe(1)
})
test('IT: satu anggota tidak memenuhi syarat menyembunyikan tim', () => {
  expect(ctx('it').fit(huTaoVape)).toBeNull()
  expect(ctx('it').fit(electroCryoAnemoTeam)!.tier).toBe(2)
})
test('IT: special guest memenuhi syarat walau elemennya berbeda', () => {
  expect(eligibleForIt('xilonen', data)).toBe(true)
  expect(eligibleForIt('zhongli', data)).toBe(false)
})
test.each(['so', 'it'] as const)('%s kedaluwarsa: semua cukup dan ditandai', mode => {
  const c = createFit(mode, data, pure, '2030-01-01')
  expect(c.stale).toBe(true)
  expect(c.fit(huTaoVape, 0)).toEqual({ tier: 1, fine: 0 })
})
```

- [ ] **Step 2:** Run `npm test -- fit`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.**
  - Batas SA adalah persentil 25 dan 75 dari semua `PureTeam`; nilai tepat di batas atas masuk "cocok", tepat di batas bawah masuk "cukup".
  - SO "cocok" jika tim memuat salah satu elemen yang disarankan atau pasangan elemen dari reaksinya. `fine` adalah jumlah syarat yang terpenuhi.
  - Pasangan reaksi: Vaporize Pyro+Hydro; Melt Pyro+Cryo; Freeze Hydro+Cryo; Overloaded Pyro+Electro; Superconduct Cryo+Electro; Electro-Charged Electro+Hydro; Quicken Dendro+Electro; Bloom Dendro+Hydro; Burning Dendro+Pyro; Swirl Anemo dan salah satu Pyro/Hydro/Electro/Cryo; Crystallize Geo dan salah satu dari empat elemen itu.
  - Exploration: `fine` adalah rata-rata `mobility + sustain + ease`; tingkat memakai batas sepertiga dari semua `PureTeam`.
  - Musim `upcoming` diperlakukan sama dengan `expired`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** `git add -A && git commit -m "feat: score teams per game mode"`

---

### Task 7: Urutan, set tim, dan rekomendasi

**Files:**
- Create: `src/engine/rank.ts`, `src/engine/recommend.ts`
- Test: `tests/engine/rank.test.ts`, `tests/engine/recommend.test.ts`, `tests/engine/performance.test.ts`

**Interfaces**
- Consumes: `buildTeams`, `expandTeams`, `createFit`, `patchesBehind`.
- Produces:

```ts
type RankedTeam = Team & { fit: Fit; hasStar: boolean; staleGuide: boolean; key: number[] }
rankTeam(team: Team, fit: Fit, starred: Set<string>, data: GameData, today: string): RankedTeam
compareTeams(a: RankedTeam, b: RankedTeam): number              // negatif = a lebih dulu
chooseSet(pools: RankedTeam[][]): (RankedTeam | null)[]         // satu per pool, tanpa karakter sama
type Request = { owned: string[]; starred: string[]; mode: Mode; today: string }
type Result = { slots: { label: string; team: RankedTeam | null }[]; alternatives: RankedTeam[];
                nearlyComplete: { team: PureTeam; missing: string }[];
                seasonStale: boolean; itEligible: number | null }
createEngine(data: GameData): { recommend(req: Request): Result; pure: PureTeam[] }
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('urutan prioritas', () => {
  // setiap pasangan hanya berbeda pada satu hal; yang pertama harus menang
  expectBefore({ star: true, tier: 0 }, { star: false, tier: 2 })
  expectBefore({ tier: 2, subs: 2 }, { tier: 1, subs: 0 })
  expectBefore({ subs: 0, fine: 1 }, { subs: 1, fine: 99 })
  expectBefore({ stale: false, fine: 1 }, { stale: true, fine: 99 })
  expectBefore({ version: '7.1', fine: 1 }, { version: '7.0', fine: 99 })
  expectBefore({ fine: 2 }, { fine: 1 })
})
test('panduan lama: lebih dari 8 patch', () => {
  // versi sekarang 7.3
  expect(stale('6.3')).toBe(false)   // 8 patch
  expect(stale('6.2')).toBe(true)    // 9 patch
  expect(stale(null, '2026-06-01')).toBe(false)
  expect(stale(null, '2025-06-01')).toBe(true)
})
test('set tidak serakah: Bennett dilepas agar tim kedua ada', () => {
  // A memakai Bennett dan terbaik; B hanya bisa dengan Bennett; C sedikit di bawah A tanpa Bennett
  expect(names(chooseSet([[A, C, B], [A, C, B]]))).toEqual(expect.arrayContaining(['C', 'B']))
})
test('bintang dibagi ke dua tim', () => {
  const r = engine.recommend(req('sa', { starred: ['hu-tao', 'xiangling'] }))
  expect(r.slots.every(s => s.team!.hasStar)).toBe(true)
})
test.each([['sa', 2], ['so', 3], ['it', 4], ['exploration', 1]] as const)('%s punya %i slot tanpa karakter sama', (mode, n) => {
  const r = engine.recommend(req(mode))
  expect(r.slots).toHaveLength(n)
  const m = r.slots.flatMap(s => s.team?.members ?? [])
  expect(new Set(m).size).toBe(m.length)
  expect(m.filter(x => x.startsWith('traveler-')).length).toBeLessThan(2)
})
test('roster hanya cukup untuk satu tim', () => {
  const r = engine.recommend(req('sa', { owned: ['hu-tao','xingqiu','zhongli','albedo'] }))
  expect(r.slots.map(s => s.team === null)).toEqual([false, true])
})
test('tidak ada tim lengkap: tampilkan hampir jadi', () => {
  const r = engine.recommend(req('sa', { owned: ['hu-tao','xingqiu','zhongli'] }))
  expect(r.nearlyComplete[0]).toMatchObject({ missing: 'albedo' })
})
test('exploration memberi susunan otomatis saat tidak ada tim KQM', () => {
  const r = engine.recommend(req('exploration', { owned: ['kaeya','barbara','razor','sayu'] }))
  expect(r.slots[0].team!.origin).toBe('auto')
})
test('masukan sama dengan urutan berbeda memberi hasil sama', () => {
  expect(engine.recommend(req('sa', { owned: allIds }))).toEqual(engine.recommend(req('sa', { owned: [...allIds].reverse() })))
})
// performance.test.ts, memakai loadGameData() sungguhan
test.each(['sa','so','it','exploration'] as const)('%s: roster penuh dan semua bintang di bawah 50 ms', mode => {
  const e = createEngine(loadGameData()); const r = { owned: allReal, starred: allReal, mode, today: '2027-01-05' }
  e.recommend(r)
  expect(median(5, () => e.recommend(r))).toBeLessThan(50)
})
```

- [ ] **Step 2:** Run `npm test -- rank recommend performance`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `rankTeam`.** `key` berisi, dari paling penting, semuanya makin besar makin baik: `hasStar`, `tier`, `-jumlah pengganti` (tim `auto` dihitung 4), `-staleGuide`, urutan patch panduan terbaru, `fine`. Seri terakhir diputuskan oleh `teamKey`. Jika versi `null`, panduan lama berarti `modified` lebih dari 336 hari.
- [ ] **Step 4: Implementasikan `chooseSet`.** Nilai set, dari paling penting: jumlah pool terisi, lalu jumlah tiap posisi `key` semua tim. Pakai beam search selebar 200. Setiap pool dipangkas menjadi 300 tim terbaik ditambah 3 terbaik per karakter utama. Dua Traveler dianggap karakter yang sama. Tambahkan tes yang membandingkannya dengan pencarian lengkap pada 12 tim fixture.
- [ ] **Step 5: Implementasikan `createEngine`.**
  - Label slot: SA `Tim 1`, `Tim 2`; SO nama bos; IT `Tim 1` sampai `Tim 4`; Exploration `Tim utama`.
  - Alternatif: SA 3, Exploration 2, mode lain 0. Alternatif harus berbeda sedikitnya dua anggota dari tim terpilih dan alternatif lain.
  - Untuk SA, tim dengan bintang ditempatkan lebih dulu.
  - `nearlyComplete` diisi maksimal 5, hanya jika semua slot kosong.
  - `itEligible` adalah jumlah karakter dimiliki yang memenuhi syarat; Traveler dihitung sekali; `null` untuk mode lain atau musim tidak aktif.
  - Exploration juga membuat tim `auto`: semua kombinasi empat dari 12 karakter dimiliki dengan nilai exploration tertinggi, minimal satu anggota `sustain >= 2` jika ada.
- [ ] **Step 6:** Run `npm test && npm run typecheck`. Expected: PASS. Jika tes kecepatan gagal, profil dulu; perkecil pool sebelum memperkecil beam.
- [ ] **Step 7:** `git add -A && git commit -m "feat: recommend team sets per mode"`

---

### Task 8: Saran gacha

**Files:**
- Create: `src/engine/gacha.ts`
- Test: `tests/engine/gacha.test.ts`

**Interfaces**
- Consumes: `PureTeam`, `rankTeam`, `compareTeams`, `createFit`, `Request`.
- Produces:

```ts
type StarAdvice = { id: string; helps: { starId: string; team: PureTeam; replaces: string | null }[] }
type NewTeamAdvice = { id: string; count: number; examples: PureTeam[] }   // maksimal 3 contoh
adviseGacha(engine: { pure: PureTeam[]; recommend(r: Request): Result }, data: GameData, req: Request):
  { strengthen: StarAdvice[]; unlock: NewTeamAdvice[] }                     // masing-masing maksimal 5
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('memperkuat bintang: melengkapi tim asli yang lebih baik', () => {
  const r = advise({ owned: ['xiangling','bennett','tartaglia','sucrose'], starred: ['xiangling'] })
  expect(r.strengthen[0]).toMatchObject({ id: 'kaedehara-kazuha', helps: [{ starId: 'xiangling', replaces: 'sucrose' }] })
})
test('tidak menyarankan karakter yang tidak memperbaiki tim bintang', () => {
  expect(ids(advise({ owned: allExceptIds('kaeya'), starred: ['hu-tao'] }).strengthen)).not.toContain('kaeya')
})
test('membuka tim baru: hanya tim asli yang kurang tepat satu', () => {
  const r = advise({ owned: ['hu-tao','xingqiu','zhongli'], starred: [] })
  const albedo = r.unlock.find(a => a.id === 'albedo')!
  expect(albedo.count).toBe(1)
  expect(albedo.examples[0].members).toContain('hu-tao')
})
test('variasi slot Flex dihitung sekali', () => {
  // Xiangling — Bennett — Yelan — Flex, dengan dua pengisi Flex dimiliki
  expect(advise({ owned: ['xiangling','bennett','sucrose','kaedehara-kazuha'] }).unlock.find(a => a.id === 'yelan')!.count).toBe(1)
})
test('tim berkategori kurang tidak dihitung', () => {
  expect(advise({ mode: 'so', owned: onlyResistedTeams }).unlock).toEqual([])
})
test('karakter nongacha dan yang dimiliki tidak disarankan', () => {
  const r = advise({ owned: ['ganyu','shenhe'], starred: ['ganyu'] })
  for (const a of [...r.strengthen, ...r.unlock]) {
    expect(data.characters.get(a.id)!.gacha).toBe(true)
    expect(['ganyu','shenhe']).not.toContain(a.id)
  }
})
test('tanpa bintang, daftar pertama kosong', () => {
  expect(advise({ starred: [] }).strengthen).toEqual([])
})
```

- [ ] **Step 2:** Run `npm test -- gacha`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.**
  - Keduanya memakai `PureTeam` yang kurang tepat satu karakter, jadi tidak menghitung ulang rekomendasi untuk setiap karakter.
  - `strengthen`: tim memuat bintang dan setelah dilengkapi menang atas tim terbaik bintang itu sekarang menurut `compareTeams`. Urut: jumlah bintang terbantu, lalu tim hasil terbaik, lalu ID.
  - `replaces`: anggota pengganti pada tim terbaik sekarang jika tim itu menggantikan karakter yang disarankan; selain itu `null`.
  - `unlock`: hanya tingkat 1 dan 2. Pada SO, pakai tingkat terbaik di antara tiga bos. Tim dari templat sama yang hanya berbeda di slot `Flex` dihitung sekali, dikenali lewat `templateId`. Urut: `count`, lalu tim terbaik, lalu ID.
- [ ] **Step 4: Tambah kasus `adviseGacha` ke `performance.test.ts`** dengan roster separuh karakter: `recommend` dan `adviseGacha` bersama di bawah 50 ms.
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** `git add -A && git commit -m "feat: advise which characters to pull"`

---

### Task 9: Roster dan penyimpanan

**Files:**
- Create: `index.html`, `src/main.tsx`, `src/ui/App.tsx`, `src/ui/RosterPanel.tsx`, `src/ui/CharacterTile.tsx`, `src/ui/useRoster.ts`, `src/ui/rosterStore.ts`, `src/ui/styles.css`
- Test: `tests/ui/rosterStore.test.ts`, `tests/ui/RosterPanel.test.tsx`

**Interfaces — Produces:**

```ts
type Saved = { version: 1; owned: string[]; starred: string[]; mode: Mode }
const STORAGE_KEY = 'party-builder:roster'
loadRoster(storage: Storage | null): Saved          // tidak pernah melempar
saveRoster(storage: Storage | null, s: Saved): boolean
defaultRoster(): Saved                               // tujuh Traveler dimiliki, mode 'sa'
useRoster(): { saved: Saved; canSave: boolean; toggleOwned(id: string): void; toggleStar(id: string): void;
               setMode(m: Mode): void; clear(): void }
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('roster bertahan setelah dimuat ulang', () => {
  saveRoster(localStorage, { ...defaultRoster(), owned: ['hu-tao'], starred: ['hu-tao'], mode: 'so' })
  expect(loadRoster(localStorage)).toMatchObject({ owned: ['hu-tao'], starred: ['hu-tao'], mode: 'so' })
})
test.each(['bukan json', '{}', '{"version":99}'])('simpanan rusak %s memakai bawaan', raw => {
  localStorage.setItem(STORAGE_KEY, raw)
  expect(loadRoster(localStorage)).toEqual(defaultRoster())
})
test('penyimpanan diblokir tidak merusak web', () => {
  expect(loadRoster(null)).toEqual(defaultRoster())
  expect(saveRoster(throwingStorage, defaultRoster())).toBe(false)
})
// RosterPanel.test.tsx, merender <App />
test('ID yang tidak ada di data tetap tersimpan', async () => {
  seed({ owned: ['karakter-hilang', 'hu-tao'] }); render(<App />)
  await user.click(owned('Xingqiu'))
  expect(stored().owned).toEqual(expect.arrayContaining(['karakter-hilang', 'hu-tao', 'xingqiu']))
})
test('perubahan dari tab lain ikut terbaca', async () => {
  render(<App />); seed({ owned: ['hu-tao'] })
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY })))
  await user.click(owned('Xingqiu'))
  expect(stored().owned).toEqual(expect.arrayContaining(['hu-tao', 'xingqiu']))
})
test('bintang ikut mencentang, hapus centang ikut menghapus bintang', async () => {
  render(<App />)
  await user.click(star('Hu Tao')); expect(owned('Hu Tao')).toBeChecked()
  await user.click(owned('Hu Tao')); expect(star('Hu Tao')).toHaveAttribute('aria-pressed', 'false')
})
test('cari dan filter elemen', async () => {
  render(<App />)
  await user.type(screen.getByRole('searchbox', { name: 'Cari karakter' }), 'hu t')
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
})
test('hapus data meminta konfirmasi', async () => {
  seed({ owned: ['hu-tao'] }); render(<App />)
  await user.click(screen.getByRole('button', { name: 'Hapus data' }))
  expect(stored().owned).toContain('hu-tao')
  await user.click(screen.getByRole('button', { name: 'Ya, hapus' }))
  expect(stored()).toEqual(defaultRoster())
})
```
`owned(nama)` mengambil checkbox bernama karakter itu; `star(nama)` mengambil tombol `Prioritaskan {nama}`. `seed` dan `stored` menulis dan membaca `STORAGE_KEY`.

- [ ] **Step 2:** Run `npm test -- ui`. Expected: FAIL.
- [ ] **Step 3: Implementasikan.** Petak karakter memuat inisial berwarna elemen, nama, teks elemen untuk pembaca layar, checkbox asli, dan tombol bintang. Tampilkan `{n} dimiliki · {m} ★`. Jika `canSave` false: "Browser memblokir penyimpanan, jadi roster tidak akan tersimpan." Di bawah 900px, roster menjadi `<details>` di atas hasil. Tulis data dan perbarui state dalam satu langkah, tanpa jeda.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** `git add -A && git commit -m "feat: add roster with automatic browser storage"`

---

### Task 10: Hasil tim dan saran gacha di layar

**Files:**
- Create: `src/ui/ModeTabs.tsx`, `src/ui/Results.tsx`, `src/ui/TeamCard.tsx`, `src/ui/GachaAdvice.tsx`, `src/ui/Footer.tsx`
- Modify: `src/ui/App.tsx`, `src/ui/styles.css`
- Test: `tests/ui/App.test.tsx`

**Interfaces**
- Consumes: `createEngine`, `adviseGacha`, `useRoster`, `loadGameData`.
- Produces: `<App data?: GameData; today?: string />`; bawaan memakai data sungguhan dan tanggal lokal.

- [ ] **Step 1: Tulis tes yang gagal** dengan `makeData()` dan tanggal tetap:

```ts
test('kartu tim menampilkan asal, versi, dan tautan', () => {
  show(['hu-tao','xingqiu','zhongli','albedo'])
  const c = card('Tim 1')
  expect(c.getByText('Dari KQM')).toBeVisible()
  expect(c.getByRole('link', { name: /Buka panduan KQM/ })).toHaveAttribute('href', expect.stringContaining('keqingmains.com/q/'))
})
test('pengganti disebutkan', () => {
  show(['xiangling','bennett','tartaglia','sucrose'])
  expect(card('Tim 1').getByText('Kaedehara Kazuha belum ada, diganti Sucrose')).toBeVisible()
})
test('syarat constellation dan panduan lama ditampilkan', () => {
  show(candaceC6Roster); expect(screen.getByText('Candace perlu C6')).toBeVisible()
  show(xianglingRoster); expect(screen.getAllByText('v4.5 · panduan lama')[0]).toBeVisible()
})
test('roster kurang dari empat', () => {
  show(['hu-tao']); expect(screen.getByText('Centang minimal 4 karakter untuk membuat tim.')).toBeVisible()
})
test('slot kosong diberi keterangan', () => {
  show(['hu-tao','xingqiu','zhongli','albedo'])
  expect(card('Tim 2').getByText('Karakter yang tersisa belum cukup untuk tim ini.')).toBeVisible()
})
test('musim kedaluwarsa', () => {
  show(all, { mode: 'so', today: '2030-01-01' })
  expect(screen.getByText('Data musim ini belum diperbarui')).toBeVisible()
})
test('IT menampilkan jumlah yang memenuhi syarat', () => {
  show(all, { mode: 'it' }); expect(screen.getByText(/dari 22 karakter untuk Visionary Mode/)).toBeVisible()
})
test('dua daftar gacha', () => {
  show(['hu-tao','xingqiu','zhongli'], { starred: [] })
  expect(screen.getByText('Beri bintang pada karakter andalanmu untuk melihat saran ini.')).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Membuka tim baru' })).toBeVisible()
})
test('mode terakhir diingat', async () => {
  show(all); await user.click(screen.getByRole('tab', { name: 'Stygian Onslaught' }))
  expect(stored().mode).toBe('so')
})
```

- [ ] **Step 2:** Run `npm test -- App`. Expected: FAIL.
- [ ] **Step 3: Implementasikan** sesuai sketsa bab 2 spec. Teks tetap lain:
  - Slot umum yang diisi pengganti: `Slot {label} diisi {nama}`. Asal: `Dari KQM`, `Pengganti`, `Susunan otomatis`.
  - Hampir jadi: judul `Hampir jadi`, keterangan `Kurang {nama}`.
  - IT: `{n} dari 22 karakter untuk Visionary Mode. Level 70 tidak diperiksa.` Opening characters dan special guests tampil di baris terpisah.
  - SA: `Diurutkan dari pemakaian tiap karakter, bukan data tim.`
  - Gacha: `Melengkapi {tim} untuk {bintang}` dan `+{n} tim`; catatan `Web ini tidak tahu banner yang sedang berjalan.`
  - Footer: tanggal data KQM dan SA, tautan kedua sumber, dan `Tidak berafiliasi dengan HoYoverse atau KQM.`
- [ ] **Step 4:** Run `npm test && npm run typecheck && npm run build`. Expected: PASS.
- [ ] **Step 5: Periksa di browser** pada lebar 1280px dan 375px dengan data sungguhan: centang 15 karakter, beri dua bintang, coba empat mode, muat ulang, lalu selesaikan alur yang sama hanya dengan keyboard. Tidak boleh ada gulir horizontal atau error konsol.
- [ ] **Step 6:** `git add -A && git commit -m "feat: show teams and pull advice"`

---

### Task 11: Pembaruan otomatis dan cara menjalankan

**Files:**
- Create: `.github/workflows/sync.yml`, `.github/workflows/check.yml`, `.github/workflows/deploy.yml`, `scripts/season-reminder.ts`, `scripts/start.ts`, `README.md`
- Modify: `package.json`, `vite.config.ts`
- Test: `tests/season-reminder.test.ts`

**Interfaces — Produces:** `seasonReminders(season: Season, today: string): string[]`; `npm start`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('mengingatkan mulai tiga hari sebelum musim berakhir', () => {
  // SO berakhir 2027-01-26, IT berakhir 2027-01-31
  expect(seasonReminders(season, '2027-01-22')).toEqual([])
  expect(seasonReminders(season, '2027-01-23')).toEqual(['Perbarui data Stygian Onslaught (berakhir 2027-01-26)'])
  expect(seasonReminders(season, '2027-02-01')).toHaveLength(2)
})
```

- [ ] **Step 2:** Run `npm test -- season-reminder`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `seasonReminders`,** lalu run tes. Expected: PASS.
- [ ] **Step 4: Tulis workflow.**
  - `sync.yml`: cron `17 3 * * *` dan `workflow_dispatch`; izin `contents: write`, `issues: write`. Urutan: `npm ci`, `npm run characters`, `npm run sync`, `npm test`, lalu commit `src/data/generated` hanya jika berubah. Tes yang gagal mencegah commit.
  - Isi `sync-report.md`, kegagalan tes, dan setiap pengingat musim menjadi issue lewat `gh`. Jika issue terbuka dengan judul sama sudah ada, tambahkan komentar hanya bila isinya berbeda.
  - Sebelum sync, perbarui `genshin-db` ke versi 5.x terbaru dan ikutkan `package-lock.json` pada commit, supaya karakter baru dikenal.
  - `check.yml`: test, typecheck, dan build pada setiap push.
  - `deploy.yml`: hanya `workflow_dispatch` dan push ke `main`, dengan syarat `vars.PUBLIC_RELEASE == 'true'`. Variabel ini tidak dibuat sekarang.
- [ ] **Step 5: Tulis `npm start`:** `git pull --ff-only`; jika gagal, tulis "Tidak bisa mengambil data terbaru, memakai data terakhir." dan lanjutkan; lalu build dan buka preview.
- [ ] **Step 6: Tulis README** berbahasa Indonesia: menjalankan web, mengisi `season.json`, mengoreksi `roles.json`, arti issue otomatis, dan syarat sebelum rilis (izin KQM yang menyebut rotasi dan build, izin YShelper, repo publik, `PUBLIC_RELEASE`).
- [ ] **Step 7:** Run `npm test && npm run typecheck && npm run build && npm start`. Expected: PASS dan web terbuka, termasuk saat belum ada remote Git.
- [ ] **Step 8:** `git add -A && git commit -m "feat: update data daily and document usage"`
- [ ] **Step 9: Minta persetujuan pemilik** sebelum membuat repo GitHub privat dan push. Setelah disetujui, jalankan `sync.yml` sekali secara manual. Expected: workflow hijau; jika data tidak berubah, tidak ada commit baru.

## Selesai jika

- Semua tes, typecheck, dan build lolos.
- Pemilik sudah mencoba roster aslinya di empat mode dan memeriksa isi `roles.json` lewat hasilnya.
- Workflow harian pernah berjalan sukses, atau pemilik memilih menunda GitHub.
