# Genshin Party Builder

Centang karakter yang kamu miliki, beri ★ pada andalanmu, lalu web ini menyusun tim untuk Spiral Abyss, Stygian Onslaught, Imaginarium Theater, dan Exploration. Timnya berasal dari panduan singkat [KQM](https://keqingmains.com/). Web ini juga menyarankan karakter yang layak digacha.

Tidak berafiliasi dengan HoYoverse atau KQM.

## Menjalankan

Perlu [Node.js](https://nodejs.org/) 24 atau lebih baru.

```
npm install
npm start
```

`npm start` mengambil data terbaru dari Git bila bisa, lalu membuka web di http://localhost:4173/. Roster tersimpan di browser untuk alamat itu saja, jadi browser atau alamat lain punya roster sendiri.

## Memperbarui data

| Data | File | Cara |
|---|---|---|
| Tim KQM, pemakaian Abyss, daftar karakter | `src/data/generated/` | Otomatis setiap hari di GitHub, atau `npm run sync` (sekitar 5 menit) |
| Musim Stygian Onslaught dan Imaginarium Theater | `src/data/manual/season.json` | Diisi manual setiap musim |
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

Setelah mengubah data manual, jalankan `npm test`. Untuk melihat apa yang masih perlu diisi, jalankan `npm run reminders`.

## Issue otomatis

Workflow **Perbarui data** berjalan setiap hari di branch utama. Jika ada yang perlu dilihat, ia membuat issue **Data perlu dicek**, atau menambah komentar bila isinya berubah.

| Isi | Artinya |
|---|---|
| `unknown-name` | KQM memakai nama atau istilah yang belum dikenal. Tim itu dilewati. Nama lain bisa ditambahkan di `scripts/names.ts`. |
| `bad-slot-count` | Baris tim tidak berisi empat slot, jadi dilewati. |
| `no-teams`, `not-a-guide`, `fetch-failed` | Satu panduan tidak terbaca. Data lamanya dipakai, bila ada. |
| `KQM: ... turun dari ... menjadi ...` | Hasilnya terlihat rusak, jadi seluruh data KQM lama dipertahankan. |
| `Perbarui data ...` | Musim akan atau sudah berakhir. |
| `Isi peran di roles.json: ...` | Ada karakter baru tanpa peran. |
| `Tes gagal` | Data baru tidak disimpan. |

## Sebelum web diterbitkan

Repo ini publik, tetapi webnya belum diterbitkan.

Workflow **Terbitkan** tidak berjalan sampai semua ini selesai:

1. KQM mengizinkan daftar timnya ditampilkan. Rotasi dan build dari KQM juga baru dimasukkan ke repo setelah ada izin.
2. YShelper mengizinkan datanya dipakai.
3. GitHub Pages diatur memakai GitHub Actions.
4. Variabel repo `PUBLIC_RELEASE` diisi `true`.

## Sumber data

Susunan tim berasal dari panduan [KQM](https://keqingmains.com/), dan angka pemakaian Spiral Abyss dari [YShelper](https://www.yshelper.com/). Gambar karakter milik HoYoverse dan dimuat langsung dari server mereka, tidak disimpan di repo ini. Tanpa internet, web menampilkan inisial.

Jika kamu mewakili salah satunya dan ingin datanya diubah atau dihapus, silakan buka issue.

## Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Kode di repo ini memakai [lisensi MIT](LICENSE). Lisensi itu tidak mencakup data dari KQM dan YShelper, atau nama dan materi Genshin Impact milik HoYoverse.

## Pengembangan

```
npm run dev        # web dengan muat ulang otomatis
npm test
npm run typecheck
npm run build
```

`src/engine/` memilih tim dan tidak menyentuh jaringan atau halaman. `scripts/` mengambil dan memeriksa data. `src/ui/` adalah tampilannya.
