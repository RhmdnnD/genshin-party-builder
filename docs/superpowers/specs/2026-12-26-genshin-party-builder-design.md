# Desain: Genshin Party Builder

Tanggal: 26 Desember 2026
Status: disetujui 26 Desember 2026

Penanda di dokumen ini:
- **[Pemilik]**: diminta atau dipilih pemilik proyek.
- **[Usulan]**: keputusan penulis desain, boleh dikoreksi.

## 1. Tujuan dan alasan

Pemain Genshin Impact kesulitan menyusun tim dari karakter yang sudah dimiliki. Panduan [KQM](https://keqingmains.com/) bagus, tetapi harus dibuka satu per satu, dan tim yang disarankan sering memuat 1-2 karakter yang belum dimiliki. **[Pemilik]**

Web ini menjawab tiga pertanyaan, untuk pemilik proyek dan pemain lain: **[Pemilik]**
1. Tim apa yang bisa saya buat dari karakter saya, untuk mode yang ingin saya mainkan?
2. Bagaimana memainkan tim itu: rotasi, artefak, senjata, dan stats setiap anggotanya?
3. Karakter mana yang worth it digacha, melihat karakter saya sekarang?

### Berhasil jika
- Setelah roster terisi, pengguna mendapat tim untuk satu mode tanpa membuka panduan KQM.
- Setiap tim hanya berisi karakter yang dimiliki. Tim yang belum lengkap tampil terpisah dan ditandai jelas.
- Dari kartu tim, pengguna bisa melihat rotasi dan build keempat anggota di satu tempat.
- Saat web dibuka lagi, roster masih ada.
- Saat KQM mengubah susunan tim, rotasi, atau build, web ikut berubah tanpa pekerjaan manual.

### Tidak dikerjakan di versi pertama [Usulan]
- Akun, sinkronisasi antarperangkat, atau impor roster lewat UID.
- Input constellation, senjata, artefak, atau level yang dimiliki. Untuk senjata, pemilik memilih daftar rekomendasi umum. **[Pemilik]** Bintang menjadi satu-satunya penanda build bagus.
- Hitungan damage, kalkulator ER, dan rotasi buatan sendiri.
- Informasi banner yang sedang berjalan.

### Gagal walaupun berfungsi, jika
- Tim pengganti tampil seolah-olah rekomendasi asli KQM.
- Rotasi tim asli tampil pada tim pengganti tanpa peringatan.
- Rotasi, build, atau stats dikarang ketika KQM tidak menulisnya.
- Data lama tampil tanpa tanda.
- Paragraf penjelasan KQM disalin. Web hanya memuat data ringkas dan mengarahkan ke KQM untuk alasannya.

## 2. Pengalaman pengguna

Satu layar: roster di kiri, hasil di kanan. **[Pemilik]** Di HP, roster menjadi panel lipat di atas hasil. **[Usulan]**

```
+----------------------------------------------------------------+
| Genshin Party Builder      [SA] [SO] [IT] [Exploration]        |
+----------------------+-----------------------------------------+
| Karakter saya        | Tim 1: Hu Tao Vaporize                  |
| [cari] [elemen]      | [Hu Tao ★][Xingqiu][Zhongli][Albedo]    |
|                      | Dari KQM · v5.7 · Buka panduan          |
| [Hu Tao ★][Xingqiu ] |                                         |
| [Zhongli ][Yelan  -] | Tim 2: Xiangling Reverse Vape           |
| [Bennett ][Kazuha -] | [Xiangling ★][Bennett][Tartaglia][Sucr.]|
|                      | Kazuha belum ada, diganti Sucrose       |
| 9 dimiliki · 2 ★     |-----------------------------------------|
| [Hapus data]         | Worth it digacha                        |
|                      | Memperkuat ★    | Membuka tim baru      |
|                      | Yelan           | Columbina: +5 tim     |
+----------------------+-----------------------------------------+
| Data KQM: 26 Des 2026 · Data SA: 18 Des 2026                   |
+----------------------------------------------------------------+
```
Tim dan angka pada sketsa hanya contoh.

### Roster
- Klik karakter untuk menandai dimiliki. **[Pemilik]**
- Klik bintang untuk karakter dengan build bagus atau yang ingin masuk tim utama. **[Pemilik]** Memberi bintang pada karakter yang belum dicentang juga mencentangnya. Menghapus centang juga menghapus bintang. **[Usulan]**
- Ada pencarian nama dan filter elemen. **[Usulan]**
- Traveler dianggap dimiliki sejak awal. Setiap elemennya bisa dipilih terpisah, tetapi satu tim atau satu set tim hanya boleh memakai satu Traveler. **[Usulan]**

### Penyimpanan
- Roster tersimpan di browser setiap pengguna. **[Pemilik]**
- Penyimpanan otomatis pada setiap perubahan, termasuk bintang dan mode terakhir, tanpa akun. Data tidak dikirim ke mana pun. **[Usulan]**
- "Hapus data" meminta konfirmasi. **[Usulan]**
- Karakter disimpan dengan ID tetap, bukan nama tampilan, supaya roster lama tetap terbaca setelah pembaruan. Data simpanan diberi nomor versi. **[Usulan]**
- Jika penyimpanan browser diblokir, web tetap berfungsi dan memberi tahu bahwa roster tidak akan tersimpan. **[Usulan]**

### Hasil tim
Setiap kartu tim memuat:
- empat karakter dan nama tim, bila ada;
- asalnya: **Dari KQM** atau **Pengganti**, dengan keterangan siapa menggantikan siapa;
- versi panduan dan tautan ke panduan KQM;
- syarat constellation bila KQM menulisnya, misalnya "Candace perlu C6".

Jika tidak ada tim lengkap, tampilkan "Hampir jadi": tim yang kurang satu karakter, dengan karakter yang kurang ditandai. Roster dengan kurang dari empat karakter mendapat ajakan untuk mencentang lebih banyak.

### Detail tim
Klik kartu tim untuk membuka detailnya. Isinya diminta oleh pemilik **[Pemilik]**; susunan dan aturannya **[Usulan]**.

```
+----------------------------------------------------------------+
| Xiangling Reverse Vape    Dari KQM · v4.5 lama · Buka panduan  |
| Rotasi: Tartaglia E > Bennett Q > Kazuha Q tE > Xiangling Q E  |
|         > Tartaglia Q E serang              [Lihat lengkap]    |
+---------------+---------------+---------------+----------------+
| Xiangling ★   | Bennett       | Tartaglia     | Kazuha         |
| Peran         | ...           | ...           | ...            |
| Artefak       |               |               |                |
| Senjata       |               |               |                |
| Main stat     |               |               |                |
| Target ER     |               |               |                |
| Prioritas stat|               |               |                |
+---------------+---------------+---------------+----------------+
```
Di HP, keempat kolom menjadi satu kolom.

**Rotasi**
- Tampilkan urutan karakter dan aksinya, dengan arti notasi (E = Skill, Q = Burst, dan seterusnya).
- Rotasi pertama tampil langsung. Rotasi lanjutan dan downtime dibuka lewat "Lihat lengkap".
- Rotasi dianggap cocok hanya jika keempat anggota sama dengan tim KQM asalnya. Jika ada anggota yang berbeda, tampilkan "Rotasi ini untuk tim asli dengan [nama]".
- Jika KQM tidak menulis rotasi, tampilkan "Rotasi belum tersedia" dan tautan ke panduan.
- Tim **Susunan otomatis** tidak memiliki rotasi.

**Build setiap karakter**
- **Artefak:** set utama dan maksimal dua alternatif.
- **Senjata:** daftar umum menurut urutan KQM, tanpa mengecek yang dimiliki pengguna. **[Pemilik]** Tampilkan maksimal lima, dengan kelangkaan. Jika KQM menulis opsi 4★ atau yang mudah didapat, minimal satu harus masuk daftar dan ditandai. Jika KQM menyatakan daftarnya tidak berurutan, tulis "Tidak berurutan".
- **Stats:** main stat Sands, Goblet, dan Circlet; prioritas substat; target ER.
- **Target ER:** tulis "untuk tim ini" hanya jika KQM memberi angka yang sesuai dengan tim itu. Selain itu tulis "umum" dengan syaratnya. Angka diambil dari panduan karakter tersebut, bukan panduan pemilik tim.
- **Lebih dari satu build:** pakai build yang sesuai dengan peran karakter di tim itu. Jika tidak bisa dipastikan, pakai build pertama di panduan dan sediakan pilihan build lainnya.
- Build selalu berasal dari panduan karakter itu sendiri dan menampilkan versi panduannya, karena versinya bisa berbeda dengan panduan tim.
- Bagian yang tidak ada di KQM ditulis "Tidak ditulis KQM".

Bahasa antarmuka Indonesia; nama karakter, senjata, artefak, dan istilah game tetap Inggris. **[Usulan]**

## 3. Cara tim dipilih

### Menyusun kandidat
Sumbernya baris tim KQM, misalnya `Bennett — Xiangling — Childe — Kazuha`. Setiap slot adalah salah satu dari:
- karakter tertentu;
- beberapa pilihan, misalnya `Kazuha / Xilonen`;
- peran atau elemen, misalnya `Hydro` atau `Flex`.

Slot dengan beberapa pilihan memakai pilihan yang dimiliki. Untuk slot peran, elemen, atau karakter yang belum dimiliki, urutannya:
1. rekan sejenis yang disebut KQM pada panduan karakter utama tim;
2. karakter yang menempati slot sama pada tim KQM lain dengan inti yang sama;
3. karakter dengan elemen dan peran yang sama menurut data peran kita.

Karakter utama tim tidak pernah diganti. Karakter utama adalah pemilik panduan asal, kecuali data peran menandai karakter lain sebagai pemberi damage utama tim itu. Maksimal dua slot bernama boleh diganti; selebihnya tim dianggap tidak bisa dibuat. **[Usulan]**

Tim dengan empat karakter sama digabung menjadi satu, dengan tautan ke semua panduan asal.

### Mengurutkan
Urutan prioritas: **[Usulan, kecuali bintang]**
1. Tim teratas memuat karakter berbintang. **[Pemilik]** Jika bintangnya banyak, mereka dibagi ke beberapa tim, bukan dipaksakan ke satu tim.
2. Kecocokan dengan mode, dalam tiga tingkat kasar: **cocok**, **cukup**, **kurang** (lihat "Tingkat kecocokan").
3. Tim asli KQM sebelum tim pengganti; makin sedikit pengganti makin baik.
4. Di dalam kelompok yang sama, panduan yang lebih baru sebelum yang lama. Panduan dianggap **lama** jika tertinggal lebih dari 8 patch, dan diberi label.
5. Jika masih seri, angka kecocokan mode yang lebih rinci menentukan urutan.

Tingkat kasar ini disengaja: selisih kecil angka pemakaian tidak boleh membuat tim dengan dua pengganti mengalahkan tim asli KQM.

Untuk mode dengan beberapa tim, yang dinilai adalah gabungan set tim, bukan tim terbaik satu per satu. Memakai Bennett di tim pertama tidak boleh membuat tim kedua mustahil jika ada pembagian yang lebih baik.

### Per mode **[mode: Pemilik; aturan: Usulan]**

| Mode | Hasil | Dasar "meta" |
|---|---|---|
| Spiral Abyss (SA) | 2 tim tanpa karakter yang sama, ditambah alternatif | Persentase pemakaian karakter dari YShelper |
| Stygian Onslaught (SO) | 3 tim tanpa karakter yang sama, satu per bos | Data musim: elemen atau reaksi yang disarankan dan yang ditahan tiap bos |
| Imaginarium Theater (IT) | Sampai 4 tim tanpa karakter yang sama, ditambah jumlah karakter yang memenuhi syarat | Data musim: elemen, opening characters, special guests |
| Exploration | 1 tim utama dan 2 alternatif | Skor mobilitas, heal/shield, dan kemudahan pakai |

Catatan:
- YShelper hanya memberi angka per karakter, bukan per tim. Nilai tim adalah perkiraan dari anggotanya dan tidak boleh ditampilkan sebagai "win rate" atau "usage tim".
- SO: sumber berbeda pendapat apakah larangan memakai ulang karakter berlaku sejak awal atau mulai Menacing. Web selalu memakai aturan ketat.
- IT: Visionary Mode memerlukan 22 karakter Lv. 70. Web menampilkan "X dari 22" dan mengingatkan bahwa level tidak diperiksa.
- IT: karakter pinjaman dari game tidak dihitung sebagai milik pengguna dan tidak mengisi tim. Opening characters dan special guests musim itu ditampilkan sebagai info terpisah. Special guest yang dimiliki pengguna tetap memenuhi syarat walaupun elemennya berbeda.
- Exploration tidak wajib mengikuti tim KQM. Tim dari aturan sendiri diberi label **Susunan otomatis**.

### Tingkat kecocokan [Usulan]

| Mode | Cocok | Cukup | Kurang |
|---|---|---|---|
| SA | Rata-rata pemakaian anggota masuk 25% teratas dari semua tim KQM | 50% di tengah | 25% terbawah |
| SO | Memenuhi elemen atau reaksi yang disarankan bos, dan pemberi damage utama tidak ditahan | Tidak disarankan, tetapi juga tidak ditahan | Pemberi damage utama ditahan |
| IT | Keempat anggota memenuhi syarat musim | Tidak dipakai | Ada anggota yang tidak memenuhi syarat; tim tidak ditampilkan |
| Exploration | Skor di sepertiga teratas | Sepertiga tengah | Sepertiga terbawah |

Jika data suatu mode tidak tersedia atau kedaluwarsa, semua tim dianggap "cukup".

## 4. Saran gacha

Dua daftar terpisah, masing-masing maksimal lima karakter. **[Pemilik meminta keduanya; jumlah: Usulan]**

- **Memperkuat karakter ★:** karakter belum dimiliki yang membuat tim terbaik salah satu karakter berbintang naik urutan, melengkapi tim asli KQM, atau menghapus kebutuhan pengganti. Tampilkan karakter ★ dan tim yang terbantu.
- **Membuka tim baru:** karakter belum dimiliki yang menambah paling banyak tim KQM lengkap dari roster sekarang. Hanya tim tanpa pengganti yang dihitung, dan tim yang hanya berbeda di slot `Flex` dihitung sekali. Yang dihitung hanya tim dengan tingkat "cocok" atau "cukup" untuk mode yang dipilih, sehingga angkanya bisa berbeda antar-mode. Tampilkan jumlah dan contoh timnya.

Aturan bersama:
- Setiap saran punya alasan yang bisa dibaca, bukan hanya skor.
- Saran mengikuti mode yang sedang dipilih.
- Karakter yang tidak bisa didapat dari gacha tidak disarankan.
- Tanpa karakter berbintang, daftar pertama mengajak pengguna memberi bintang.
- Ada catatan singkat bahwa web tidak tahu banner yang sedang berjalan.

## 5. Data dan pembaruan otomatis

Pembaruan otomatis dari rekomendasi tim KQM adalah syarat. **[Pemilik]**

### Sumber

| Data | Sumber | Pembaruan |
|---|---|---|
| Tim, rekan yang disarankan, rotasi, artefak, senjata, stats, versi panduan | Panduan singkat KQM; daftarnya dari `wp-sitemap-posts-quick-guides-1.xml` | Harian, otomatis |
| Pemakaian karakter SA | `https://api.yshelper.com/ys/getAbyssRank.php` | Harian, otomatis |
| Nama, elemen, dan kelangkaan karakter; nama dan kelangkaan senjata; nama artefak | Data game sumber terbuka, misalnya `genshin-db` (MIT) atau Enka | Otomatis bila sumbernya diperbarui |
| Bos SO dan elemen IT | File musim yang diisi manual | Tiap musim |
| Koreksi build dan rotasi yang tidak bisa dibaca otomatis | File koreksi yang kita rawat sendiri | Saat pemeriksaan menandainya |
| Peran dan nilai exploration | File yang kita rawat sendiri | Saat karakter baru rilis |

Fakta yang sudah dicek pada 26 Desember 2026:
- Sitemap memuat 123 alamat, termasuk setidaknya satu yang bukan panduan (`sample-guide`).
- 19 dari 19 panduan yang dicek memuat baris tim yang terbaca. Pola yang sama juga menangkap baris templat, dan ada nama panggilan (`Childe` = Tartaglia) serta syarat seperti `(C6)` dan `(C5-)`.
- 15 dari 19 panduan memiliki blok rotasi dengan penanda yang sama (`class="rot"`). Aloy, Heizou, Sayu, dan Hu Tao tidak.
- 16 dari 19 panduan memakai judul bagian yang sama untuk senjata, set artefak, dan artifact stats, tetapi panduan yang menyimpang tidak selalu sama. Isi di dalam bagian itu lebih beragam daripada baris tim.
- Target ER bisa berupa tabel per tim, per constellation, atau per senjata.
- Panduan Hu Tao menyatakan daftar timnya tidak berurutan. Posisi tim di panduan tidak boleh dianggap peringkat.
- Versi panduan ditulis dalam dua gaya: `7.1` dan `"Luna VI"`. Semua 19 panduan yang dicek menulis versinya. Jika versi tidak ditemukan di panduan lain, pakai tanggal perubahan halaman sebagai cadangan.
- Sitemap tidak memuat tanggal perubahan, tetapi halaman panduan memuat `article:modified_time`.
- YShelper memberi nama Inggris (`ename`), `use_rate`, dan `own_rate`.

`genshin-db` 5.2.18 sudah memuat semua karakter 7.3 yang ada di YShelper. Belum dicek: senjata dan artefak 7.3. Pembuat perlu memastikannya lebih dulu.

### Alur harian
1. Ambil data dengan jeda minimal dua detik antarhalaman dan identitas klien generik tanpa data pribadi.
2. Ubah menjadi data terstruktur: susunan tim, notasi rotasi, nama artefak dan senjata, stats, dan tautan. Jangan simpan paragraf penjelasan.
3. Periksa: semua nama karakter, senjata, dan artefak dikenal, setiap tim punya empat slot, rotasi hanya menyebut anggota timnya, dan jumlah panduan serta tim tidak turun lebih dari 10% dari data terakhir.
4. Jika lolos, terbitkan data dan catat tanggalnya.
5. Jika gagal, pertahankan data lama dan buka GitHub issue berisi penyebabnya.

Setiap sumber diperiksa sendiri. Kegagalan YShelper tidak menahan pembaruan KQM. Satu nama baru yang belum dikenal hanya menahan tim yang memuatnya dan memicu issue, bukan seluruh pembaruan. Build atau rotasi yang gagal dibaca juga tidak menahan timnya: versi terakhir yang lolos tetap dipakai dengan versi panduannya, atau bagian itu ditulis belum tersedia.

File koreksi mencatat isi panduan yang dikoreksi. Jika KQM kemudian mengubah bagian itu, koreksi tidak dipakai diam-diam: issue dibuka supaya koreksinya diperiksa lagi.

### Jika data musim lewat waktu
File musim memiliki tanggal mulai dan akhir. Setelah berakhir, mode itu tetap menampilkan tim berdasarkan urutan umum dengan pesan "Data musim ini belum diperbarui". Issue pengingat dibuka tiga hari sebelum berakhir.

## 6. Batasan

- **Izin:** belum ditemukan aturan yang mengizinkan pengambilan data massal dari KQM atau YShelper. Salah satu panduan KQM meminta tautan bila dijadikan referensi. Web tidak dibuka untuk umum sebelum pemilik proyek meminta izin kepada keduanya. Permintaan ke KQM harus menyebut rotasi dan build, bukan hanya susunan tim. Jika KQM hanya mengizinkan susunan tim, detail tim diganti tautan ke panduan. Jika YShelper menolak, SA memakai urutan umum. Jika KQM menolak, sumber data utama harus dirancang ulang.
- **Tahap pribadi:** pada 27 Desember 2026 pemilik memutuskan repo dibuat publik dengan lisensi MIT, termasuk data tim KQM dan data YShelper, supaya pemain lain bisa berkontribusi. KQM dan YShelper diberi tahu. Web belum diterbitkan, dan rotasi serta build KQM baru dimasukkan setelah KQM mengizinkan. GitHub Pages gratis memerlukan repo publik, jadi hosting baru diaktifkan saat rilis. Perintah untuk menjalankan web di komputer sendiri mengambil data terbaru dari repo lebih dulu, sehingga tidak perlu diperbarui manual; jika offline, data terakhir dipakai. **[Usulan]**
- **Cakupan versi pertama:** semua fitur di dokumen ini, termasuk pengaturan hosting yang sudah siap tetapi belum aktif. Membuka web untuk umum adalah langkah terpisah setelah izin didapat. **[Usulan]**
- **Urutan pengerjaan:** dua tahap, keduanya bagian dari versi pertama. **[Usulan]**
  1. Party builder: data tim, roster, mode, hasil tim, dan saran gacha.
  2. Detail tim: data build dan rotasi, file koreksi, dan tampilannya.

  Tahap 1 harus bisa dipakai sendiri sebelum tahap 2 dimulai.
- **Atribusi:** setiap tim dan setiap build menautkan panduan KQM asalnya. Halaman memuat sumber data dan keterangan bahwa web ini tidak berafiliasi dengan HoYoverse atau KQM.
- **Kecepatan:** hasil diperbarui kurang dari 200 ms setelah klik di HP kelas menengah dengan roster penuh. **[Usulan]**
- **Aksesibilitas:** bisa dipakai dengan keyboard; status dimiliki, bintang, dan elemen tidak hanya dibedakan lewat warna. **[Usulan]**

## 7. Pendekatan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **1. Web statis + pembaruan terjadwal (dipilih)** | Tanpa server; roster tetap di browser; data rusak tertahan di pemeriksaan | Data SO dan IT tetap diisi tiap musim |
| 2. Server dan database | Pembaruan paling fleksibel | Ada server yang harus dirawat tanpa manfaat tambahan untuk kebutuhan ini |
| 3. Mesin aturan tanpa KQM | Roster apa pun menghasilkan tim | Menjauh dari KQM; kualitas bergantung pada aturan sendiri |

Pemilik memilih pendekatan 1 pada 26 Desember 2026, setelah pembaruan harian ditambahkan. Aturan dari pendekatan 3 hanya dipakai untuk mengisi slot, mencari pengganti, dan exploration.

## 8. Teknologi [Usulan]

- TypeScript untuk web, mesin tim, dan skrip pengambil data, supaya bentuk datanya sama.
- Vite untuk web; GitHub Actions untuk jadwal; GitHub Pages untuk hosting saat rilis.
- Tiga bagian terpisah: pengambil data, mesin tim (tanpa akses jaringan atau tampilan), dan antarmuka. Mereka hanya bertemu pada file data yang punya skema.

### Yang wajib diuji
- Pembaca KQM, memakai salinan kecil halaman dengan susunan berbeda: Xiangling, Hu Tao, Flins, Escoffier, Aloy, Candace, Wriothesley.
- Mesin tim: karakter tidak terpakai dua kali dalam set, bintang diprioritaskan, pengganti diberi label, dan hasil selalu sama untuk masukan yang sama.
- Detail tim: rotasi ditandai saat ada anggota pengganti, bagian yang kosong tidak diisi karangan, dan target ER dibedakan antara "untuk tim ini" dan "umum".
- Pemeriksaan data: data rusak tidak menggantikan data lama.
- Roster bertahan setelah halaman dimuat ulang.

## 9. Diserahkan kepada pembuat

- Gaya visual, ikon, dan animasi. Mockup hanya menetapkan susunan. Jika ikon karakter gagal dimuat, tampilkan inisial.
- Bobot angka penilaian, selama urutan prioritas di bagian 3 dipatuhi.
- Cara mencari set tim terbaik, struktur folder, pustaka antarmuka, dan alat uji.
- Isi awal data peran dan nilai exploration; pemilik akan memeriksa hasilnya di web.
