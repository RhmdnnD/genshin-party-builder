# Berkontribusi

Terima kasih sudah mau membantu. Issue dan pull request boleh ditulis dalam bahasa Indonesia atau Inggris.

## Yang paling membantu

- **Peran karakter** di `src/data/manual/roles.json`, terutama karakter baru.
- **Data musim** Stygian Onslaught dan Imaginarium Theater di `src/data/manual/season.json`. Sertakan tautan sumbernya di pull request.
- **Nama atau istilah KQM yang belum dikenal**, ditambahkan di `scripts/names.ts`.
- **Koreksi build** di `src/data/manual/corrections.json`, jika stat utama di web berbeda dari halaman KQM. Sertakan tautan panduannya.
- **Laporan tim yang terasa salah.** Sebutkan mode, karakter yang dicentang, karakter ★, dan tim yang kamu harapkan.

Arti setiap isian dijelaskan di [README](README.md#memperbarui-data).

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
