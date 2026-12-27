# Detail Tim (Tahap 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap kartu tim bisa dibuka untuk melihat rotasi tim dan build keempat anggotanya: artefak, senjata, main stat, substat, dan target ER.

**Architecture:** Pembaca kedua mengubah halaman KQM yang sama menjadi `kqm-details.json`, terpisah dari `kqm.json`, sehingga kegagalan membaca build tidak menahan data tim. Fungsi murni di `src/engine/details.ts` mencocokkan tim dengan rotasi dan build. Antarmuka memuat data detail hanya saat kartu pertama dibuka.

**Tech Stack:** Sama seperti tahap 1. Tidak ada paket baru.

**Spec:** `docs/superpowers/specs/2026-12-26-genshin-party-builder-design.md`, terutama "Detail tim" di bab 2 dan "Data dan pembaruan otomatis" di bab 5.

## Global Constraints

- Semua batasan rencana tahap 1 tetap berlaku.
- Simpan hanya fakta singkat: nama, main stat, urutan substat, tabel ER, dan urutan aksi rotasi. Catatan dan paragraf KQM tidak disimpan, termasuk di fixture.
- Label dari KQM paling panjang 60 huruf. Yang lebih panjang adalah kalimat dan dibuang.
- Tidak ada data yang dikarang. Bagian yang kosong ditulis "Tidak ditulis KQM", atau "Rotasi belum tersedia" untuk rotasi.
- Data detail tidak ikut di bundel utama.
- Commit tidak memuat baris atribusi Claude dan memakai alamat noreply GitHub.

## Review Focus

1. Tim memakai pengganti: rotasi asli tetap tampil dengan "Rotasi ini untuk tim asli dengan [nama]". (Task 5)
2. Karakter tanpa panduan, misalnya Anastasya: kolomnya tampil dengan "Tidak ditulis KQM", bukan kosong atau error. (Task 5, 6)
3. File detail gagal dimuat saat koneksi putus: kartu tim tetap berfungsi dan detail bisa dicoba lagi. (Task 6)
4. KQM mengubah format satu bagian: bagian itu memakai versi terakhir yang terbaca, bagian lain tetap diperbarui. (Task 4)
5. Karakter dengan beberapa build, misalnya Kokomi: pemain bisa pindah build, dan build Bloom tidak tampil seolah-olah build umum. (Task 5, 6)

## Fakta yang sudah diverifikasi (27 Desember 2026, 121 halaman)

| Bagian | Halaman yang memuatnya |
|---|---|
| Main stat (tabel berisi Sands, Goblet, Circlet) | 121 |
| Set artefak (tabel di bawah `Artifact Sets`) | 117 |
| Senjata (tabel di bawah `Weapons`) | 110 |
| Target ER (tabel di bawah `ER Requirements`) | 108 |
| Rotasi (`p.rot`) | 94, berisi 1.548 blok; 1.545 memuat urutan dengan `>` |

- Rotasi selalu berada setelah baris tim (`<figcaption>`) miliknya. Judulnya di `<strong>` pertama, misalnya `Sample Rotation (Xilonen)`. Urutannya di baris setelah `<br>`, dan catatan ada di baris lain. Total urutannya sekitar 155 ribu huruf.
- Substat ada di `p` dengan kelas `substats` atau `substats-2`, diawali `Stat Priority:`, `Substats:`, atau `Substat priorities:`. Kelas yang sama juga dipakai `Talent Priority`, yang harus dilewati.
- Nama di tabel memuat tambahan: `5★ `, `R5 `, `4pc `, singkatan dalam kurung, dan tanda kutip (`4★ “The Catch”`). Sebagian `<strong>` bersarang sehingga teksnya terbaca dua kali.
- 34 halaman memuat lebih dari satu tabel main stat atau substat. Ada dua susunan: satu `h1` per build yang memuat semua bagiannya (Kokomi, Raiden), dan judul `h4` di dalam satu bagian (Bennett).
- Tabel Hu Tao punya baris judul (`Artifact Set ¦ Notes`, `Weapon ¦ Notes`).
- Senjata Tartaglia dikelompokkan dan disusun menurut abjad.
- Lisa tidak punya baris tim, tetapi build-nya bisa dibaca.
- `genshin-db` 5.2.18 memuat 259 senjata dan 65 set artefak, termasuk senjata dan set 7.3.

## Struktur File

```
src/shared/schema.ts                  + skema gear dan detail
src/data/generated/gear.json          nama dan kelangkaan senjata, nama artefak
src/data/generated/kqm-details.json   rotasi dan build per panduan
src/data/manual/corrections.json      koreksi yang kita rawat
src/data/details.ts                   memuat detail lewat import()
src/engine/details.ts                 tim -> rotasi dan build
src/ui/TeamDetails.tsx                tampilan detail
scripts/build-gear.ts                 genshin-db -> gear.json
scripts/gear-names.ts                 teks tabel KQM -> ID
scripts/details-parse.ts              HTML -> GuideDetails
scripts/details-merge.ts              gabung, periksa, terapkan koreksi
```

---

### Task 1: Data senjata dan artefak

**Files:**
- Create: `scripts/build-gear.ts`, `scripts/gear-names.ts`, `src/data/generated/gear.json`
- Modify: `src/shared/schema.ts`, `package.json` (skrip `gear`), `.github/workflows/sync.yml` (jalankan `gear` setelah `characters`)
- Test: `tests/gear-names.test.ts`

**Interfaces:**
- Produces:
```ts
type Gear = { weapons: { id: string; name: string; rarity: 1|2|3|4|5 }[]; artifacts: { id: string; name: string }[] }
resolveWeapon(text: string, gear: Gear): { id: string; refinement?: string } | null
resolveSet(text: string, gear: Gear): SetChoice | null
type SetChoice = { label: string; ids: string[] }   // label "4pc Golden Troupe" atau "2pc EM + 2pc EM"; ids kosong jika bukan nama set
```

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test.each([
  ['4★ Favonius Lance', 'favonius-lance', undefined],
  ['R5 The Catch', 'the-catch', 'R5'],
  ['4★ “The Catch”', 'the-catch', undefined],
  ['4★ Lion’s Roar', 'lion-s-roar', undefined],
  ['4★ The Widsith4★ The Widsith', 'the-widsith', undefined],
])('senjata %s', (text, id, refinement) => expect(resolveWeapon(text, gear)).toEqual(refinement ? { id, refinement } : { id }))

test('kelompok senjata bukan satu senjata', () => expect(resolveWeapon('5★ CRIT Swords', gear)).toBeNull())

test('set artefak', () => {
  expect(resolveSet('4pc Emblem of Severed Fate (ESF)', gear)).toEqual({ label: '4pc Emblem of Severed Fate', ids: ['emblem-of-severed-fate'] })
  expect(resolveSet('2pc EM + 2pc EM', gear)).toEqual({ label: '2pc EM + 2pc EM', ids: [] })
  expect(resolveSet('2pc Mixed Sets2pc Mixed Sets', gear)).toEqual({ label: '2pc Mixed Sets', ids: [] })
  expect(resolveSet('Artifact Set', gear)).toBeNull()
})
```
- [ ] **Step 2:** Run `npx vitest run tests/gear-names.test.ts`. Expected: FAIL, modul belum ada.
- [ ] **Step 3:** Tulis `GearSchema`, `build-gear.ts` (ID dibuat sama seperti ID karakter), dan `gear-names.ts`.
- [ ] **Step 4:** Run `npm run gear`. Expected: 259 senjata, 65 set.
- [ ] **Step 5:** Run tes yang sama. Expected: PASS.
- [ ] **Step 6:** Commit `feat: add weapon and artifact names`.

### Task 2: Membaca rotasi

**Files:**
- Create: `scripts/details-parse.ts`; fixture `tests/fixtures/kqm-details/{furina,xiangling,qiqi}.html`
- Modify: `src/shared/schema.ts`, `scripts/trim-fixture.ts` (opsi `--details`: urutan rotasi dan sel nama saja, tanpa catatan)
- Test: `tests/details-parse.test.ts`

**Interfaces:**
- Consumes: baris tim dari `parseGuide` (tahap 1), `resolveName`.
- Produces:
```ts
type Rotation = {
  team: number          // posisi di guide.teams milik panduan yang sama
  title: string | null  // "Xilonen" dari "Sample Rotation (Xilonen)"
  kind: 'main' | 'extra' // "Following", "Subsequent", dan "Downtime" adalah extra
  steps: string[]       // "Bennett Q", tanpa angka catatan kaki
  actors: string[]      // ID karakter yang disebut di awal langkah
}
parseRotations(html: string, guide: Guide, characters: Character[]): { rotations: Rotation[]; issues: ParseIssue[] }
```
Posisi tim dihitung dengan urutan yang sama seperti `parseGuide`. Pindahkan penelusuran baris tim ke fungsi bersama supaya keduanya tidak bisa berbeda.

- [ ] **Step 1: Tulis tes yang gagal** untuk hal berikut, dengan fixture asli:
  - Xiangling, rotasi pertama: `steps[0] === 'Childe E'`, `actors` memuat `tartaglia`, `bennett`, `kaedehara-kazuha`, dan `xiangling`, `kind === 'main'`; `Downtime` dan `Following Rotation` menjadi `extra` pada tim yang sama.
  - Furina: judul `Xilonen`, dan angka catatan kaki (`¹`, `<sup>1</sup>`) hilang dari langkah.
  - Tidak ada langkah yang memuat teks catatan, misalnya `Repeat this sequence`.
  - Setiap `rotation.team` menunjuk tim yang ada di `guide.teams`.
  - Panduan tanpa `p.rot` menghasilkan daftar kosong tanpa issue.
- [ ] **Step 2:** Run tes. Expected: FAIL.
- [ ] **Step 3:** Tulis `parseRotations`.
- [ ] **Step 4:** Run tes dan `tests/kqm-parse.test.ts`. Expected: PASS semua.
- [ ] **Step 5:** Commit `feat: parse KQM rotations`.

### Task 3: Membaca build

**Files:**
- Modify: `scripts/details-parse.ts`, `src/shared/schema.ts`
- Create: fixture `tests/fixtures/kqm-details/{kokomi,bennett,hu-tao,tartaglia,raiden}.html`
- Test: `tests/details-parse.test.ts`

**Interfaces:**
- Consumes: `resolveWeapon`, `resolveSet` (Task 1).
- Produces:
```ts
type Build = {
  label: string | null   // "Off-Field Support"; null jika panduan hanya punya satu build
  sands: string | null; goblet: string | null; circlet: string | null
  substats: string | null // "ER (until requirement) > CRIT > ATK% (= EM)"
  sets: SetChoice[]       // paling banyak 3: satu utama, dua alternatif
  weapons: { id: string; refinement?: string }[] // paling banyak 5
  weaponsOrdered: boolean
}
type ErTable = { rows: string[][] } // teks sel apa adanya, baris pertama bisa berupa judul
type GuideDetails = {
  slug: string; ownerId: string
  rotations: Section<Rotation[]>; builds: Section<Build[]>; er: Section<ErTable[]>
}
type Section<T> = { version: string | null; modified: string; data: T }
parseDetails(html: string, url: string, guide: Guide | null, characters: Character[], gear: Gear): { details: GuideDetails | null; issues: ParseIssue[] }
```

Aturan membagi build:
1. Jika ada lebih dari satu `h1` yang masing-masing memuat tabel main stat, setiap `h1` menjadi satu build.
2. Jika tidak, dan bagian `Artifact Stats` memuat beberapa judul `h4` dengan tabel sendiri, setiap `h4` menjadi satu build. Set dan senjata yang tidak punya judul serupa dipakai bersama.
3. Selain itu, satu build dengan `label: null`.

Aturan senjata: ambil lima teratas menurut urutan halaman. Jika tidak ada yang 4★ ke bawah tetapi halaman menulisnya, senjata 4★ ke bawah pertama menggantikan yang kelima. `weaponsOrdered` bernilai `false` jika halaman menulis `alphabetically` atau `no particular order` di bagian senjata.

- [ ] **Step 1: Tulis tes yang gagal** untuk hal berikut:
  - Kokomi: tiga build berlabel `On-Field Healer / Enabler`, `Off-Field Support`, `Bloom DPS`; senjata pertama build kedua adalah `thrilling-tales-of-dragon-slayers`.
  - Bennett: dua build, `Healing Support` dan `Invested Support or DPS`, dengan main stat berbeda dan set yang sama.
  - Xiangling: satu build; `goblet === 'Pyro DMG Bonus'`; set pertama Emblem; senjata memuat `the-catch` dengan `R5`; tabel ER punya lebih dari dua baris.
  - Hu Tao: baris judul tabel tidak menjadi senjata; substat terbaca dari kelas `substats-2`.
  - Raiden: `Talent Priority` tidak menjadi substat; build Hyperbloom memakai EM di ketiga main stat.
  - Tartaglia: `weaponsOrdered === false`.
  - Label lebih dari 60 huruf tidak disimpan.
- [ ] **Step 2:** Run tes. Expected: FAIL.
- [ ] **Step 3:** Tulis `parseDetails`. Nama yang tidak dikenal dilaporkan satu baris per panduan (`build-unknown`), supaya issue tidak penuh.
- [ ] **Step 4:** Run tes. Expected: PASS.
- [ ] **Step 5:** Commit `feat: parse KQM builds`.

### Task 4: Pembaruan, pemeriksaan, dan koreksi

**Files:**
- Create: `scripts/details-merge.ts`, `src/data/manual/corrections.json`, `src/data/generated/kqm-details.json`
- Modify: `scripts/sync.ts`
- Test: `tests/details-merge.test.ts`, `tests/generated-details.test.ts`

**Interfaces:**
- Produces:
```ts
mergeDetails(prev: KqmDetails | null, results: DetailsResult[], corrections: Correction[], now: string): { data: KqmDetails; accepted: boolean; issues: string[] }
type KqmDetails = { updatedAt: string; guides: GuideDetails[] }
type Correction = { slug: string; build: number; field: 'sands'|'goblet'|'circlet'|'substats'; expected: string | null; value: string }
```

- [ ] **Step 1: Tulis tes yang gagal:**
  - Bagian yang sebelumnya terisi lalu kosong memakai data lama beserta versi lamanya, dan dilaporkan; bagian lain tetap baru.
  - Total build atau rotasi yang turun lebih dari 10% membuat `accepted: false` dan data lama utuh.
  - Koreksi dipakai jika isi KQM masih sama dengan `expected`. Jika sudah berubah, koreksi tidak dipakai dan dilaporkan.
  - Data tidak berubah: `updatedAt` tetap.
  - Detail yang ditolak tidak menahan `kqm.json`.
- [ ] **Step 2:** Run tes. Expected: FAIL.
- [ ] **Step 3:** Tulis `mergeDetails` dan hubungkan ke `syncKqm`. Halaman diambil sekali untuk kedua pembaca, jadi jumlah permintaan ke KQM tidak bertambah. Laporan masuk ke `kqm-report.md`.
- [ ] **Step 4:** Run `npm run sync -- --source kqm --cache <folder>`.
- [ ] **Step 5:** `tests/generated-details.test.ts` memeriksa data nyata: main stat minimal 118 panduan, set 113, senjata 106, ER 103, rotasi 90 panduan dan 1.450 blok; semua ID dikenal; setiap `rotation.team` ada di `kqm.json`; tidak ada teks di atas batas. Expected: PASS. Jika kurang, perbaiki pembacanya, bukan angkanya.
- [ ] **Step 6:** Bandingkan sepuluh panduan acak dengan halaman aslinya, satu per satu, dan catat hasilnya. Perbaiki kesalahan yang ditemukan.
- [ ] **Step 7:** Commit `feat: sync KQM rotations and builds`.

### Task 5: Mencocokkan detail dengan tim

**Files:**
- Create: `src/engine/details.ts`
- Test: `tests/engine/details.test.ts`

**Interfaces:**
- Consumes: `Team` (tahap 1), `KqmDetails`.
- Produces:
```ts
type TeamRotation = { rotation: Rotation; extras: Rotation[]; source: Source; originalFor: string[]; unmentioned: string[] }
type MemberBuild = {
  id: string; builds: Build[]; selected: number; certain: boolean
  er: { tables: ErTable[]; teamRow: { table: number; row: number } | null }
  source: Source | null
}
teamDetails(team: Team, details: KqmDetails, data: GameData): { rotation: TeamRotation | null; members: MemberBuild[] }
```

Aturan:
- **Rotasi:** cari di panduan asal tim. Baris timnya harus bisa diisi oleh anggota asli, yaitu anggota sebelum diganti. Dahulukan rotasi yang semua `actors`-nya ada di tim, lalu yang paling sedikit selisihnya, lalu panduan terbaru.
- `originalFor` berisi pelaku rotasi yang tidak ada di tim. `unmentioned` berisi anggota tim yang tidak disebut rotasi.
- Tim **Susunan otomatis** selalu `rotation: null`.
- **Build:** pilih build yang labelnya cocok dengan peran karakter di tim: `dps` cocok dengan `on-field` atau `DPS`, selain itu `off-field`, `support`, atau `healer`. Karakter utama tim dianggap `dps` jika perannya memuat `dps`. Build bernama reaksi (Bloom, Hyperbloom, Aggravate) hanya dipilih jika nama tim memuat reaksi itu. Jika tidak ada tepat satu yang cocok, pakai build pertama dengan `certain: false`.
- **ER:** `teamRow` diisi hanya jika judul satu baris menyebut nama karakter dan semuanya ada di tim. Selain itu `null`, dan tabelnya berstatus umum.

- [ ] **Step 1: Tulis tes yang gagal:**
  - Tim asli: `originalFor` kosong dan rotasi `extra` ikut.
  - Kazuha diganti Sucrose: rotasi tetap ada, `originalFor` memuat `kaedehara-kazuha`.
  - Rotasi `(Xilonen)` tidak dipilih untuk tim Zhongli jika rotasi `(Zhongli)` ada.
  - Tim otomatis tidak punya rotasi.
  - Kokomi di tim tanpa Bloom tidak mendapat `Bloom DPS`.
  - Karakter tanpa panduan: `builds: []`, `source: null`.
  - Baris ER `Double Cryo (w/ Cyno)` hanya menjadi `teamRow` jika Cyno ada di tim.
- [ ] **Step 2:** Run tes. Expected: FAIL.
- [ ] **Step 3:** Tulis `teamDetails`.
- [ ] **Step 4:** Run tes. Expected: PASS.
- [ ] **Step 5:** Commit `feat: match rotations and builds to teams`.

### Task 6: Tampilan detail tim

**Files:**
- Create: `src/data/details.ts`, `src/ui/TeamDetails.tsx`
- Modify: `src/ui/TeamCard.tsx`, `src/ui/labels.ts`, `src/ui/styles.css`
- Test: `tests/ui/TeamDetails.test.tsx`

**Interfaces:**
- Consumes: `teamDetails` (Task 5).
- Produces: `loadDetails(): Promise<{ details: KqmDetails; gear: Gear }>` memakai `import()`. Kegagalan tidak disimpan, supaya bisa dicoba lagi.

Perilaku:
- Tombol **Rotasi & build** di setiap kartu tim membuka detail di bawahnya, dengan `aria-expanded`. Detail menutup saat anggota tim berubah.
- Urutannya: rotasi, lalu empat kolom build. Di bawah 900 px menjadi dua kolom, di HP satu kolom.
- Rotasi pertama tampil langsung. Rotasi `extra` dan arti notasi (E, Q, N, C, P, tE, hE, D, J) ada di **Lihat lengkap**.
- Setiap kolom: gambar dan nama, artefak, senjata dengan kelangkaan, Sands, Goblet, Circlet, substat, target ER, versi panduan, dan tautan.
- Lebih dari satu build: ada pilihan build. Jika `certain: false`, tulis "Build bisa berbeda untuk tim ini".
- ER ditulis "untuk tim ini" jika `teamRow` ada. Selain itu "umum", dan tabel kondisinya bisa dibuka.
- `weaponsOrdered: false` ditulis "Tidak berurutan".

- [ ] **Step 1: Tulis tes yang gagal** untuk: buka dan tutup dengan keyboard; tim asli tanpa peringatan; tim pengganti menampilkan "Rotasi ini untuk tim asli dengan Kaedehara Kazuha"; karakter tanpa panduan menampilkan "Tidak ditulis KQM"; pindah build Kokomi; gagal memuat menampilkan "Detail gagal dimuat" dan tombol **Coba lagi** yang berhasil pada percobaan kedua.
- [ ] **Step 2:** Run tes. Expected: FAIL.
- [ ] **Step 3:** Tulis komponennya.
- [ ] **Step 4:** Run tes, `npm run typecheck`, dan `npm run build`. Expected: PASS; `kqm-details` menjadi file terpisah di `dist/assets`, dan bundel utama tidak bertambah lebih dari 20 kB sebelum kompresi.
- [ ] **Step 5:** Periksa di Chrome pada 1280 dan 375 px, terang dan gelap: tidak ada geser ke samping, tidak ada error, dan semua bisa dipakai dengan keyboard.
- [ ] **Step 6:** Commit `feat: show team rotations and builds`.

### Task 7: Dokumentasi dan penerbitan

**Files:**
- Modify: `README.md` (alamat web online, data detail, cara mengisi `corrections.json`, arti laporan baru), `CONTRIBUTING.md` (koreksi build)

- [ ] **Step 1:** Perbarui kedua dokumen.
- [ ] **Step 2:** Run `npm test`, `npm run typecheck`, `npm run build`. Expected: PASS semua.
- [ ] **Step 3:** Commit `docs: describe team details`.
- [ ] **Step 4:** Tinjauan akhir seluruh branch oleh peninjau baru, lalu perbaiki temuan penting.
- [ ] **Step 5:** Minta persetujuan pemilik sebelum menggabungkan ke `main`, karena itu langsung menerbitkan web.
- [ ] **Step 6:** Setelah disetujui: gabungkan, kirim, tunggu workflow, periksa web online, lalu jalankan tugas terjadwal sekali untuk memastikan data detail ikut diperbarui.

## Selesai jika

- Dari kartu tim, rotasi dan build keempat anggota terlihat tanpa membuka KQM.
- Tidak ada rotasi asli yang tampil pada tim pengganti tanpa keterangan.
- Sepuluh panduan yang dibandingkan manual sesuai dengan halaman aslinya.
- Semua tes lolos, dan web online menampilkan detail.
