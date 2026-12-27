# Genshin Party Builder

[English](README.en.md)

Centang karakter yang kamu miliki, beri ★ pada andalanmu, lalu web ini menyusun tim untuk Spiral Abyss, Stygian Onslaught, Imaginarium Theater, dan Exploration. Timnya berasal dari panduan singkat [KQM](https://keqingmains.com/). Setiap tim bisa dibuka untuk melihat rotasi, artefak, senjata, dan stat yang disarankan. Jika karakter jatuh ke tim yang tidak kamu inginkan, buka "Pilihan lain" di tim itu untuk memilih versi lain; tim lainnya disusun ulang. Web ini juga menyarankan karakter yang layak digacha.

Tampilannya meniru Buku Panduan Petualang (Adventurer Handbook) dan tersedia dalam bahasa Indonesia dan Inggris. Satu browser bisa menyimpan beberapa akun, masing-masing dengan karakter dan paling banyak tiga ★ sendiri.

**Buka webnya: https://rhmdnnd.github.io/genshin-party-builder/**

Tidak berafiliasi dengan HoYoverse atau KQM.

## Menjalankan

Perlu [Node.js](https://nodejs.org/) 24 atau lebih baru.

```
npm install
npm start
```

`npm start` mengambil data terbaru dari Git bila bisa, lalu membuka web di http://localhost:4173/. Semua akun tersimpan di browser untuk alamat itu saja, jadi browser atau alamat lain punya simpanan sendiri.

## Memperbarui data

| Data | File | Cara |
|---|---|---|
| Tim, rotasi, dan build KQM | `src/data/generated/` | Otomatis setiap hari dari komputer pemilik, atau `npm run sync` (sekitar 5 menit) |
| Pemakaian Abyss, daftar karakter | `src/data/generated/` | Otomatis setiap hari di GitHub, atau `npm run sync` |
| Musim Stygian Onslaught dan Imaginarium Theater | `src/data/manual/season.json` | Diisi manual setiap musim |
| Nama senjata dan artefak | `src/data/generated/gear.json` | `npm run gear` setelah memperbarui paket `genshin-db` |
| Koreksi build | `src/data/manual/corrections.json` | Diisi manual bila stat utama salah terbaca |
| Gambar latar patch | `src/assets/latar.webp` | Diganti manual setiap patch, lihat [CONTRIBUTING.md](CONTRIBUTING.md#mengganti-gambar-latar) |
| Peran dan nilai exploration karakter | `src/data/manual/roles.json` | Diisi manual saat ada karakter baru |

File di `src/data/generated/` jangan diubah dengan tangan, karena akan ditimpa.

### Mengisi `season.json`

- `start` dan `end`: tanggal pertama dan terakhir, ditulis `YYYY-MM-DD`.
- `so.bosses`: tepat tiga bos, sesuai urutan di game. `favoredElements` dan `favoredReactions` berisi yang disarankan game, `resistedElements` berisi yang ditahan bos. Biarkan `[]` jika tidak ada.
- `it.elements`: elemen musim itu. `opening` dan `guests` memakai ID karakter seperti di `characters.json`, misalnya `yae-miko`.

Jika musimnya sudah lewat dan belum diisi, web tetap menyusun tim tetapi menandai bahwa data musimnya belum diperbarui.

### Mengoreksi `roles.json`

- `roles`: `dps`, `subdps`, `support`, `healer`, `shielder`. Dipakai untuk mengisi slot seperti "Pyro DPS" dan mencari pengganti.
- `exploration`: nilai 0 sampai 3 untuk `mobility`, `sustain`, dan `ease`.

### Mengisi `corrections.json`

Dipakai jika Sands, Goblet, atau Circlet di web berbeda dari halaman KQM. Contoh:

```json
[
  { "slug": "xiangling-quickguide", "build": 0, "field": "goblet", "expected": null, "value": "Pyro DMG Bonus" }
]
```

- `slug`: nama panduan, seperti di `kqm-details.json`.
- `build`: urutan build di panduan itu, mulai dari 0.
- `field`: `sands`, `goblet`, atau `circlet`.
- `expected`: isi yang terbaca sekarang, atau `null` jika kosong. Jika bacaannya berubah, koreksi tidak dipakai dan muncul di laporan.
- `value`: isi yang benar menurut halaman KQM.

Koreksi berlaku saat data KQM diperbarui berikutnya.

Setelah mengubah data manual, jalankan `npm test`. Untuk melihat apa yang masih perlu diisi, jalankan `npm run reminders`.

### Pembaruan KQM

KQM menolak permintaan dari server GitHub, jadi datanya diambil dari komputer pemilik. `scripts/update-kqm.ps1` mengambil versi terbaru repo, membaca KQM, menjalankan tes, lalu mengirim data yang berubah.

Skrip itu membuang perubahan lokal, jadi hanya berjalan di salinan repo khusus:

```
git clone https://github.com/RhmdnnD/genshin-party-builder.git genshin-party-builder-sync
cd genshin-party-builder-sync
git config genshin.sync true
git config user.name "<nama>"
git config user.email "<alamat noreply GitHub>"
```

## Issue otomatis

Workflow **Perbarui data** berjalan setiap hari di branch utama. Jika ada yang perlu dilihat, ia membuat issue **Data perlu dicek**, atau menambah komentar bila isinya berubah.

| Isi | Artinya |
|---|---|
| `unknown-name` | KQM memakai nama atau istilah yang belum dikenal. Tim itu dilewati. Nama lain bisa ditambahkan di `src/shared/names.ts`. |
| `build-unknown` | Nama senjata atau artefak tidak dikenali, jadi dilewati. Senjata baru mungkin perlu `npm run gear`. |
| `... tidak terbaca lagi, memakai ... versi ...` | Satu bagian dari satu panduan tidak terbaca, jadi data lamanya dipakai. |
| `jumlah rotasi turun ... periksa panduannya` | Banyak rotasi hilang dari satu panduan. Bandingkan dengan halaman KQM. |
| `... rotasi dibuang karena baris timnya sudah tidak ada` | KQM mengubah susunan timnya, jadi rotasi lama itu tidak dipakai lagi. |
| `koreksi ... tidak dipakai` | Bacaan dari KQM sudah berubah. Periksa lagi koreksi itu di `corrections.json`. |
| `Detail KQM: jumlah ... turun dari ...` | Bagian itu terlihat rusak di banyak panduan, jadi data lamanya dipertahankan. Bagian lain tetap diperbarui. |
| `bad-slot-count` | Baris tim tidak berisi empat slot, jadi dilewati. |
| `no-teams`, `not-a-guide`, `fetch-failed` | Satu panduan tidak terbaca. Data lamanya dipakai, bila ada. |
| `KQM: ... turun dari ... menjadi ...` | Hasilnya terlihat rusak, jadi seluruh data KQM lama dipertahankan. |
| `Perbarui data ...` | Musim akan atau sudah berakhir. |
| `Isi peran di roles.json: ...` | Ada karakter baru tanpa peran. |
| `Tes gagal` | Data baru tidak disimpan. |

## Menerbitkan web

Workflow **Terbitkan** memasang web di GitHub Pages setiap `main` berubah. Agar berjalan, repo perlu dua pengaturan:

1. **Settings → Pages → Source** diisi **GitHub Actions**.
2. Variabel repo `PUBLIC_RELEASE` diisi `true`. Hapus variabel ini untuk menghentikan penerbitan berikutnya.

## Sumber data

Susunan tim, rotasi, dan build berasal dari panduan [KQM](https://keqingmains.com/), dan angka pemakaian Spiral Abyss dari [YShelper](https://www.yshelper.com/). Gambar karakter, senjata, dan artefak milik HoYoverse dan dimuat langsung dari server mereka, tidak disimpan di repo ini. Gambar senjata dan artefak yang tidak ada di sana, umumnya yang rilis sejak versi 4.0, dimuat dari [Enka.Network](https://enka.network/), begitu juga kartu nama karakter di ujung baris rotasi. Jika tetap tidak ada, web menampilkan inisial atau ✦. Gambar latar (`src/assets/latar.webp`) dan ikon elemen (`src/assets/elements/`) juga milik HoYoverse, tetapi disimpan di repo ini.

Jika kamu mewakili salah satunya dan ingin datanya diubah atau dihapus, silakan buka issue.

## Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Kode di repo ini memakai [lisensi MIT](LICENSE). Lisensi itu tidak mencakup data dari KQM dan YShelper, atau nama dan materi Genshin Impact milik HoYoverse, termasuk `src/assets/latar.webp`, `src/assets/paimon-*.webp`, dan `src/assets/elements/`. Font Proza Libre memakai SIL Open Font License.

## Pengembangan

```
npm run dev        # web dengan muat ulang otomatis
npm test
npm run typecheck
npm run build
```

`src/engine/` memilih tim dan tidak menyentuh jaringan atau halaman. `scripts/` mengambil dan memeriksa data. `src/ui/` adalah tampilannya: `book/` untuk bukunya, `pages/` untuk isi setiap halaman. Kalimatnya ada di `src/i18n/messages.ts`.
