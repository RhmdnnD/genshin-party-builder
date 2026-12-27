# Berkontribusi

Terima kasih sudah mau membantu. Issue dan pull request boleh ditulis dalam bahasa Indonesia atau Inggris.

## Yang paling membantu

- **Peran karakter** di `src/data/manual/roles.json`, terutama karakter baru.
- **Data musim** Stygian Onslaught dan Imaginarium Theater di `src/data/manual/season.json`. Sertakan tautan sumbernya di pull request.
- **Nama atau istilah KQM yang belum dikenal**, ditambahkan di `src/shared/names.ts`.
- **Koreksi build** di `src/data/manual/corrections.json`, jika stat utama di web berbeda dari halaman KQM. Sertakan tautan panduannya.
- **Laporan tim yang terasa salah.** Sebutkan mode, karakter yang dicentang, karakter ★, dan tim yang kamu harapkan.

Arti setiap isian dijelaskan di [README](README.md#memperbarui-data).

## Mengganti gambar latar

Setiap patch, ganti satu file: `src/assets/latar.webp`.

1. Pakai gambar resmi HoYoverse untuk patch itu, tanpa tulisan atau logo.
2. Ubah menjadi WebP 1920×1080, di bawah 500 kB.
3. Simpan dengan nama yang sama. Bagian atas gambar terlihat tajam dan makin ke bawah makin buram, jadi pilih gambar yang bagian pentingnya di atas.
4. Sebutkan nomor patch dan tautan asal gambarnya di pull request.

## Menambah atau mengubah kalimat

Semua kalimat ada di `src/i18n/messages.ts`, dalam bahasa Indonesia (`id`) dan Inggris (`en`). Isi keduanya; `npm run typecheck` gagal jika salah satunya terlewat. Nama karakter, item, tim, dan langkah rotasi berasal dari data dan tidak diterjemahkan.

## Mengirim perubahan

1. Fork repo ini, lalu buat branch baru.
2. Jalankan `npm install`.
3. Untuk perubahan perilaku, tulis tesnya lebih dulu.
4. Pastikan `npm test`, `npm run typecheck`, dan `npm run build` berhasil.
5. Buka pull request dan jelaskan apa yang berubah bagi pemain.

## Aturan data

- Jangan ubah `src/data/generated/` dengan tangan, karena akan ditimpa.
- Jangan salin paragraf panduan KQM. Simpan hanya susunan tim, langkah rotasi, nama artefak dan senjata, stat, nama rekan, versi, tanggal, dan tautan, termasuk di fixture tes.
- Jangan hapus jeda antarhalaman di `scripts/sync.ts`, supaya situs KQM tidak terbebani.
- `src/engine/` tidak boleh memakai jaringan, DOM, `Date.now()`, atau angka acak.
