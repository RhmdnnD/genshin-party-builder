# Desain: Tampilan buku, dua bahasa, dan beberapa akun

Tanggal: 27 Desember 2026
Status: disetujui 27 Desember 2026

Melengkapi [desain utama](2026-12-26-genshin-party-builder-design.md). Aturan pemilihan tim, saran gacha, dan data di dokumen itu tetap berlaku. Dokumen ini menggantikan bagian 2 tentang susunan layar dan bahasa antarmuka.

Penanda: **[Pemilik]** diminta atau dipilih pemilik; **[Usulan]** keputusan penulis, boleh dikoreksi.

## 1. Tujuan

Tampilan sekarang berantakan: semua bagian bertumpuk di satu halaman, detail tim mendorong tim lain ke bawah, dan di HP perlu menggulir sangat jauh sebelum tim pertama terlihat. **[Pemilik: "sangat berantakan"]**

### Berhasil jika
- Web terasa seperti buku Adventurer Handbook di Genshin, hampir 100% mirip. **[Pemilik]**
- Tidak ada scroll bar yang terlihat. **[Pemilik]**
- Semua tulisan antarmuka tersedia dalam bahasa Indonesia dan Inggris. **[Pemilik]**
- Pemain dengan dua akun atau lebih bisa menyimpan semuanya tanpa saling menimpa. **[Pemilik]**
- Semua informasi di web sekarang tetap bisa ditemukan.

### Gagal walaupun berfungsi, jika
- Ada isi yang terpotong tanpa tanda bahwa masih ada lanjutannya.
- Peringatan penting hilang demi tampilan, misalnya "Rotasi ini untuk tim asli dengan …".
- Karakter satu akun hilang atau tercampur dengan akun lain.
- Tulisan terlalu kecil untuk dibaca di laptop 1366×768.

### Tidak dikerjakan sekarang
- Impor karakter lewat UID (lihat bagian 9).
- Mode gelap. Buku hanya punya satu tampilan; mode gelap yang sekarang dihapus. **[Usulan]**
- Animasi membalik halaman seperti di game. Hanya transisi pudar singkat, dan mati jika pengguna memilih gerakan minimal. **[Usulan]**
- Terjemahan nama karakter, senjata, artefak, nama tim, langkah rotasi, dan teks lain dari KQM. Semua itu tetap Inggris di kedua bahasa. **[Usulan]**

## 2. Pendekatan tampilan yang dipertimbangkan

| Contoh | Kelebihan | Kekurangan |
|---|---|---|
| A. Layar Party | Potret karakter besar | Sedikit tim terlihat sekaligus |
| **B. Buku Petualang (dipilih)** | Paling terasa Genshin; tab memisahkan setiap bagian | Perlu banyak gambar buatan sendiri; ruang per halaman terbatas |
| C. Konstelasi | Unik | Paling jauh dari tampilan game |

**[Pemilik]** memilih B, lalu menyetujui contoh akhirnya pada 27 Desember 2026. Contoh itu menjadi acuan untuk warna, ukuran, sudut logam, tab, pita, dan pena.

## 3. Susunan buku

```
  latar patch (tajam di atas, makin buram ke bawah)          [ID|EN]
        +--------------------------------------------------+
 [SA  ]=| o-o-o-o                        <  Daftar tim  >  |=> pita
 [SO  ] | +-----------+ +--------------------------------+ |
 [IT  ] | | panel     | | baris tim / rotasi / build     | |
 [Expl] | | kiri      | |                                | |  pena
 [Kar.] | |           | |                                | |
 [Gacha]| +-----------+ +--------------------------------+ |
        +--------------------------------------------------+
  sumber data · tidak berafiliasi
```

**Tab:** Spiral Abyss, Stygian Onslaught, Imaginarium Theater, Exploration, Karakter, Gacha. **[contoh disetujui]** Halaman pertama yang terbuka adalah Karakter jika roster belum diisi; selain itu mode terakhir. **[Usulan]**

**Panah ‹ ›** membalik halaman dan **rantai lingkaran** menunjukkan posisinya. **Pita biru** kembali dari detail ke daftar tim; tombol Back browser melakukan hal yang sama. **[Usulan]**

### Isi setiap tab [Usulan, berdasarkan contoh]

| Tab | Panel kiri | Panel kanan |
|---|---|---|
| Empat mode | Nama akun, jumlah karakter dimiliki, karakter Andalan (★), ringkasan musim | Tim utama dan alternatif, 5 baris per halaman; sesudahnya halaman "Hampir jadi" |
| Karakter | Nama akun, jumlah, filter elemen, pencarian, "Kosongkan karakter" | Karakter, 8×5 per halaman; klik untuk memiliki, ★ untuk andalan |
| Gacha | Pilihan mode, karena saran berbeda per mode | Halaman "Memperkuat ★", lalu "Membuka tim baru" |

**Ringkasan musim**
- SA: catatan bahwa urutan berasal dari pemakaian tiap karakter, bukan data tim.
- SO: tanggal akhir musim. Nama bos menjadi label baris tim, dengan elemen yang disarankan dan ditahan di bawahnya.
- IT: "X dari 22", tanggal, dan elemen. Tombol "Info musim" membuka halaman berisi potret opening characters dan special guests, serta catatan bahwa level 70 tidak diperiksa.
- Musim yang belum mulai atau sudah lewat memakai pesan yang sama seperti sekarang.

### Detail satu tim
Panel kiri memuat empat anggota dan tombol "Rotasi". Panel kanan:

1. **Rotasi:** maksimal 10 langkah per halaman; langkah berikutnya, rotasi lanjutan, dan downtime ada di halaman sesudahnya. Peringatan rotasi selalu berada di halaman pertama, di atas langkahnya.
2. **Tentang tim ini** (halaman terakhir rotasi): Dari KQM / Pengganti / Susunan otomatis, tingkat kecocokan, siapa menggantikan siapa, syarat constellation, "Pilihan kami", semua panduan dengan versi dan tanda panduan lama, serta arti singkatan rotasi.
3. **Build anggota** (klik anggota): Senjata, Artefak, Stat utama, dan Substat. Jika KQM punya beberapa build, pilihannya ada di atas halaman. Halaman berikutnya memuat target ER dan tabelnya. Tautan dan versi panduan ada di setiap build.

Baris tim di daftar sudah menandai "Dengan pengganti", supaya tim pengganti tidak terlihat seperti rekomendasi asli KQM.

Ikon ketujuh elemen memakai gambar asli dari HoYoverse, bukan gambar buatan sendiri. **[Pemilik]** Gambarnya disimpan di web sendiri, dan nama elemennya tetap terbaca oleh pembaca layar.

Senjata dan artefak tampil dengan gambarnya. Gambar yang tidak ada di server HoYoverse (122 dari 322, umumnya item sejak versi 4.0) dimuat dari Enka.Network; jika itu pun gagal, item memakai simbol ✦ dan namanya tetap tertulis.

Ujung kanan setiap baris rotasi memuat kartu nama karakter dari persahabatan level 10, seperti kartu pemain di Mode Co-Op tetapi bersudut kotak. **[Pemilik]** Traveler tidak punya kartu itu dan memakai lambang elemennya.

### Pilihan lain **[Pemilik]**
Dua tim yang tampil bersama tidak boleh memakai karakter yang sama, jadi satu karakter bisa jatuh ke tim yang tidak diinginkan pemain. Contohnya Sucrose masuk tim Sandrone, padahal pemain ingin Sucrose di tim Flins. Tiga cara dipertimbangkan:

| Cara | Untung rugi |
|---|---|
| **Pilih versi tim (dipilih)** | Rotasi dan build tetap ada karena timnya dikenal alat; pilihannya terbatas pada tim itu |
| Tukar karakter bebas | Paling bebas, tetapi timnya bisa tanpa panduan |
| Aturan pasangan | Sekali atur untuk semua mode, tetapi sulit dipahami |

- Tombol "Pilihan lain" di detail tim membuka tim lain yang memuat karakter utamanya, terbaik lebih dulu, maksimal 12, dengan tim yang sedang dibuka di baris pertama. Daftar "Harus ada" menyaringnya menurut satu karakter.
- Setiap baris menyebut karakter yang diambil dari tim lain. Memilih baris mengunci tim itu, lalu slot sisanya disusun ulang tanpa karakternya. "Lepas pilihan" mengembalikan susunan otomatis.
- Pilihan disimpan per akun dan per mode; untuk SO juga per bos, sehingga tidak terbawa ke musim berikutnya.
- Jika anggotanya tidak dicentang lagi atau timnya tidak tersedia, pilihan itu tidak dipakai dan panel kiri memberi tahu alasannya. Pilihan aktif lagi jika karakternya dicentang kembali, kecuali pemain menghapusnya.
- Saran gacha tidak terpengaruh.

### Tanpa scroll bar
- Di layar lebar, buku selalu pas satu layar dan isinya dibagi ke halaman.
- Jika satu halaman tetap terlalu panjang, misalnya tabel ER besar, bagian itu masih bisa digulir dengan roda mouse, sentuhan, atau keyboard. Scroll bar tidak terlihat, dan tepi yang memudar menandakan masih ada lanjutannya. Isi tidak pernah dipotong.
- Tampilan mengikuti bentuk layar. **[Pemilik]** memilih A dan B sekaligus dari tiga contoh; C (merapikan satu kolom yang lama) tidak dipakai karena tetap tidak terasa seperti buku.
  - **A, layar tegak (HP dan tablet): satu halaman buku setinggi layar.** Sampul, sudut logam, dan enam penanda tegak di kiri tetap ada; panel kiri menjadi ringkasan di atas isi. Halaman dibalik dengan menggeser jari atau panah di bawah. Isinya 4 tim atau 20 karakter per halaman. Di HP yang pendek, isi halaman bisa digulir sedikit.
  - **B, HP dan tablet yang dimiringkan: buku terbuka penuh** seperti di komputer, dibesarkan sampai tepi layar.
  - Tablet besar yang dimiringkan (lebar 1200 px ke atas) memakai tampilan komputer. Jendela komputer yang sempit, pendek, atau diperbesar memakai satu halaman (A).
- Setiap kali web dibuka di smartphone yang tegak, muncul layar muat selama 3 detik yang menyarankan tampilan landscape: stiker Paimon, lalu tujuh elemen abu-abu yang terisi dari kiri ke kanan seperti di Genshin. **[Pemilik]** memilihnya dari tiga contoh; dialog Paimon dan halaman buku tidak dipakai. Layar ini hilang sendiri tanpa tombol, atau langsung saat HP diputar. Tidak muncul di tablet, HP lipat yang terbuka, atau komputer. Dua stiker dari HoYoLAB muncul bergantian.
  - Penanda yang aktif menyatu dengan kertas, dan sudut logam tidak menimpa penanda. **[Pemilik]**

### Keadaan khusus
- Roster kurang dari empat karakter: ajakan mencentang dan tombol ke tab Karakter.
- Tidak ada tim lengkap, tidak ada hasil pencarian, atau tidak ada saran gacha: pesan yang sama seperti sekarang.
- Detail sedang dimuat atau gagal: pesan di halaman kanan, dengan tombol "Coba lagi".
- Penyimpanan browser diblokir: peringatan di tab Karakter.
- "Kosongkan karakter" menggantikan "Hapus data" dan hanya mengosongkan akun yang sedang dipakai, setelah konfirmasi yang menyebut nama akunnya.

## 4. Dua bahasa

- Tombol **ID | EN** selalu terlihat di kanan atas. **[Usulan]**
- Kunjungan pertama mengikuti bahasa browser: Indonesia untuk browser berbahasa Indonesia, Inggris untuk yang lain, karena web ini terbuka untuk pemain mana pun. Pilihan pengguna kemudian diingat. **[Usulan]**
- Berganti bahasa tidak mengubah roster, tab, atau tim yang sedang dibuka.
- Yang diterjemahkan: tab dan tombol, judul, pesan, peringatan, alasan saran gacha, arti singkatan rotasi, tanggal, judul halaman, dan teks untuk pembaca layar.
- README mendapat versi Inggris. Dokumen desain dan komentar kode tetap Indonesia. **[Usulan]**

| Cara | Kelebihan | Kekurangan |
|---|---|---|
| **Kamus sendiri dalam TypeScript (dipilih)** | Tanpa pustaka tambahan; kalimat yang belum diterjemahkan langsung ketahuan saat pemeriksaan | Aturan jamak Inggris ditulis sendiri untuk beberapa kalimat |
| Pustaka seperti i18next | Fitur lengkap | Terlalu besar untuk dua bahasa dan sekitar seratus kalimat |
| Terjemahan otomatis browser | Tanpa pekerjaan | Istilah game dan rotasi ikut rusak |

Mesin tim tidak lagi membuat tulisan seperti "Tim 1"; ia hanya memberi nomor atau nama bos, dan antarmuka yang menulis kalimatnya.

## 5. Beberapa akun

Sekarang web hanya punya satu tempat simpan, sehingga pemain dengan dua akun harus menghapus akun pertama untuk mengisi akun kedua. **[Pemilik]** meminta ini dicegah. Rinciannya **[Usulan]**:

- Setiap akun punya nama, karakter, dan ★ sendiri. ★ dibatasi tiga per akun; simpanan lama yang lebih memakai tiga yang pertama. **[Pemilik]** Mode terakhir dan bahasa berlaku untuk semua akun.
- Nama akun selalu terlihat di atas panel kiri. Menekannya membuka halaman "Pilih akun": daftar akun dengan jumlah karakter dan beberapa potretnya, serta "Tambah akun". Panel kirinya memuat "Ganti nama" dan "Hapus akun".
- Akun baru dimulai kosong, hanya dengan Traveler, dan langsung dipakai. Akun lain tidak berubah.
- Karakter yang sudah tersimpan sekarang otomatis menjadi "Akun 1" (Inggris: "Account 1"). Pengguna tidak perlu melakukan apa pun. Simpanan lama tidak dihapus, sebagai cadangan.
- Nama maksimal 20 huruf dan tidak boleh kosong atau sama dengan akun lain. UID tidak diminta. Jumlah akun tidak dibatasi; daftar dibagi ke halaman.
- "Hapus akun" meminta konfirmasi yang menyebut nama dan jumlah karakternya. Akun terakhir tidak bisa dihapus, hanya dikosongkan.
- Setiap akun disimpan terpisah, jadi satu simpanan yang rusak tidak merusak akun lain. Dua tab browser boleh membuka akun yang berbeda tanpa saling menimpa.
- Semua tersimpan di browser itu saja. Membersihkan data browser atau berpindah perangkat berarti mengisi ulang, dan halaman "Pilih akun" menjelaskannya dalam satu kalimat.
- Impor karakter nanti mengisi akun yang sedang dipakai.

| Cara | Kelebihan | Kekurangan |
|---|---|---|
| **Beberapa akun di browser (dipilih)** | Tanpa server dan login; cocok dengan cara simpan sekarang | Tidak ikut ke perangkat lain |
| Simpan dan buka file per akun | Bisa dipindah ke perangkat lain | Pemain harus mengurus file setiap berganti akun |
| Login dan simpan di server | Sama di semua perangkat | Perlu server dan menyimpan data pemain |

## 6. Latar patch

- Gambar resmi versi 7.3 "The World She Loves", tajam di atas dan makin buram ke bawah. **[Pemilik]**
- Gambar diganti sendiri setiap patch, satu file. Selama belum diganti, gambar patch sebelumnya tetap dipakai. **[Pemilik]**
- Cara menggantinya ditulis di CONTRIBUTING.
- Gambar latar, ikon elemen, dan stiker Paimon milik HoYoverse dan tidak termasuk lisensi MIT repo. Hal ini ditulis di README dan di kaki halaman.
- Jika gambar gagal dimuat, latarnya biru tua polos.

## 7. Huruf, ukuran, dan aksesibilitas [Usulan]

- Huruf Proza Libre, disimpan di web sendiri, jadi browser pengunjung tidak perlu menghubungi Google.
- Pada 1366×648 (area halaman di laptop 1366×768), teks isi minimal 12 px dan nama kecil di bawah ikon minimal 10 px.
- Semua bisa dipakai dengan keyboard: tab, panah halaman, pita, karakter, dan bintang. Fokus terlihat jelas.
- Status dimiliki, bintang, elemen, dan tab aktif tidak hanya dibedakan lewat warna.
- Buku, sudut logam, pena, dan latar disembunyikan dari pembaca layar.

## 8. Pemeriksaan

- Roster yang sudah tersimpan di browser pengguna menjadi "Akun 1" dengan karakter dan ★ yang sama.
- Menambah, mengganti nama, mengosongkan, dan menghapus satu akun tidak mengubah akun lain, termasuk saat dua tab terbuka.
- Setiap kalimat ada di kedua bahasa, dan tidak ada kalimat Indonesia yang tersisa di tampilan Inggris.
- Semua isi web lama punya tempat di buku, termasuk rotasi terpanjang (14 langkah), daftar 15 senjata, dan tabel ER.
- Diperiksa di Chrome pada 1366×648, 1920×950, 768, dan 375 px, dalam dua bahasa: tidak ada scroll bar, tidak ada tulisan terpotong, dan tidak ada error.
- Hasil dibandingkan dengan contoh yang disetujui.
- Batas 200 ms setelah klik tetap berlaku.

## 9. Rencana berikutnya: impor karakter

Pemilik ingin karakter bisa diimpor, dengan UID saja atau dari HoYoLAB. **[Pemilik]** Dikerjakan terpisah setelah buku ini selesai, dengan dokumennya sendiri.

Yang diketahui pada 27 Desember 2026:
- Layanan Enka.Network memberi data dari UID tanpa login, tetapi menurut dokumentasinya hanya karakter di **Character Showcase**. Itu jauh dari seluruh karakter pemain.
- Jawaban percobaan dengan UID tidak valid tidak memuat izin akses dari web lain. Kemungkinan besar browser tidak bisa memanggilnya langsung dan perlu server perantara kecil. Belum diuji dengan UID yang valid.
- Battle Chronicle HoYoLAB mengambil daftar semua karakter lewat `/genshin/api/character/list`. Permintaan itu memakai sesi login pemain di situs HoYoLAB, jadi web kita tidak bisa memanggilnya dengan UID saja.
- Web ini tidak akan meminta cookie atau kata sandi HoYoLAB.

| Cara | Karakter yang terisi | Catatan |
|---|---|---|
| **Tombol bookmark di HoYoLAB (calon utama)** | Semua | Pemain menekan bookmark di halaman Battle Chronicle miliknya sendiri. Bookmark menyalin daftar karakter, lalu pemain menempelkannya di web kita. Cookie tidak dibaca dan tidak dikirim ke kita. Belum diuji; agak merepotkan di HP dan bisa rusak jika HoYoLAB berubah |
| File dari aplikasi pemindai (format GOOD) | Semua | Perlu memasang aplikasi di PC |
| UID lewat Enka.Network | Hanya Character Showcase | Kemungkinan perlu server perantara |
| Login HoYoLAB di web kita | Semua | Ditolak: web kita akan memegang akses ke akun pemain |

Impor harus **menambah** centang, tidak menghapus yang sudah ada. Langkah pertama nanti adalah menguji bookmark dengan akun pemilik, dan memeriksa aturan HoYoLAB tentang hal ini.

Yang disiapkan sekarang hanya tempatnya: panel kiri tab Karakter punya ruang untuk satu tombol impor. Tombol itu tidak ditampilkan sebelum fiturnya ada.

## 10. Diserahkan kepada pembuat

- Pembagian komponen dan file, cara menggambar buku, serta cara membagi isi ke halaman.
- Pilihan kata bahasa Inggris, selama istilah gamenya sesuai dengan yang dipakai di game.
