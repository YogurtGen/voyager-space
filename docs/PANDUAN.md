# Voyager Space

## Instalasi Windows x64

Unduh [installer terbaru dari GitHub](https://github.com/YogurtGen/voyager-space/releases/latest). Kalau versi lama sudah terpasang, tutup Voyager dan jalankan installer versi 0.1.2 atau lebih baru. Installer akan memakai folder yang terdaftar tanpa perlu menghapus instalasi lama. Untuk instalasi pertama, jalankan **Voyager-Space-Setup-…-x64.exe** dan pilih folder kosong melalui **Browse**. Pilih folder khusus aplikasi yang bisa kamu tulis. Klik **Install** dan buka **Voyager Space** dari menu Start. Installer versi ini belum ditandatangani secara digital.

Mulai 0.1.2, Voyager memeriksa rilis stabil di GitHub saat dibuka. Pilih **Nanti**, **Ingatkan 7 hari lagi**, atau **Perbarui**. Cek manual tersedia di **Pengaturan → Cek pembaruan**. Setelah ukuran dan SHA-256 installer cocok dengan data GitHub, Voyager akan menutup aplikasi dan membuka installer. Ikuti langkah instalasi sampai selesai.

Folder aplikasi terpisah dari koleksi media. Untuk menghapus aplikasi, tutup Voyager dan pilih **Settings → Apps → Installed apps → Voyager Space → Uninstall** di Windows. Koleksi, profil dan Vault tetap tersimpan.

## Cadangan playlist

Mulai versi 0.1.3, Voyager menyalin playlist lama dari penyimpanan Chromium ke `%APPDATA%\Voyager Space\Playlists` saat pertama dibuka. Buka **Pengaturan → Cadangan playlist → Buka folder cadangan**. File `library.json` berisi daftar terbaru. Setelah ada perubahan, `previous.json` menyimpan versi sebelumnya.

Salin `library.json` ke lokasi terpisah sebelum membersihkan profil Windows. Untuk memulihkan playlist yang hilang, tutup Voyager, letakkan salinan cadangan bernama `restore.json` di folder cadangan, lalu buka Voyager. Playlist yang nama atau ID-nya sudah ada akan dilewati. File ini menyimpan urutan dan referensi lagu. Simpan juga file musik di lokasi aslinya.

## Mulai dari lobi

Arahkan kursor ke ikon di tengah untuk melihat namanya. Tekan **Esc** untuk kembali satu tingkat. Dari detail album, **Esc** kembali ke daftar album. Tekan lagi untuk kembali ke lobi. Dari halaman media, klik **Voyager** di kiri atas atau tekan **M** untuk langsung ke lobi. **Ctrl+K** membuka pencarian. **F11** menyalakan atau mematikan layar penuh dari seluruh halaman di jendela utama, termasuk lobi.

- Folder bawaan **Documents → Voyager Space** berisi **Music**, **Video**, dan **Photo**. Klik **Go to folder** di Settings atau ikon folder di samping lokasi koleksi untuk membukanya di File Explorer. Pilih **Settings → Change location** untuk mengganti induk dan tujuan unduhan baru. Berkas lama tetap di lokasi semula. Nonaktifkan **Show indexing progress** atau klik × di indikator agar pemindaian berjalan di latar belakang.
- **Settings → Audio output** memilih perangkat keluaran. Jika perangkat terputus, Voyager kembali ke pilihan bawaan sistem.
- **Audio studio** menyediakan equalizer 12 band ±12 dB. Klik dua kali satu band untuk menetralkannya atau pilih **Reset audio** untuk memulihkan semua pengaturan suara. Pilih **Spatial sound → 3D** untuk melihat pergerakan Orbit dan Swing.
- **Add folder** memasukkan folder lokal. Selama Voyager berjalan, file media baru di folder terdaftar dan subfoldernya otomatis muncul di koleksi sesuai jenis yang dicentang. Perubahan diproses setelah aktivitas penyalinan mereda. Untuk memeriksa ulang secara manual, klik **Refresh library** di samping **Add folder** pada halaman Videos, Music, Photos, atau Space, atau pilih **Settings → Rescan**. Installer tidak menyertakan media contoh.
- **Sleep timer** (ikon bulan di sebelah kanan Repeat atau di kanan atas) menghentikan pemutaran saat lagu atau video selesai, setelah 30 menit, atau setelah 1–1.440 menit sesuai pilihanmu. Klik lagi untuk melihat sisa waktu, mengganti durasi, atau membatalkan timer. Hitung mundur tetap berjalan saat dijeda atau berganti lagu. Opsi akhir lagu mengikuti lagu yang sedang diputar, mematikan loop A–B, dan berhenti sebelum Repeat atau Shuffle. Timer berlaku sekali dan hilang saat aplikasi ditutup.
- **Foto** → **Daftar/Kisi** membuka koleksi yang bisa digulir. Pilih tahun untuk memfilter, lalu gunakan pembatas bulan. Tombol acak pada Kenangan menampilkan foto lain. Tanggal diambil dari metadata foto atau waktu terakhir file diubah. Nama tempat atau perkiraan koordinat hanya ditampilkan jika tersedia di file dan diproses secara lokal.
- **Space** menampilkan bola kartu. Seret, gulir, atau gunakan tombol panah. Klik kartu **Spin** di tengah atau **Spin random** di atas. Tekan lagi kapan saja untuk mengulang. Hasil tetap di tengah sampai diklik. Klik kartu lagu di tengah untuk memutar lagu dan membuka **Catalogue**, termasuk setelah spin. Klik hasil album atau playlist untuk membuka daftar lagunya di **Catalogue**. Klik foto atau video untuk membuka koleksi dan menyorot file yang dipilih. Gunakan **T** atau klik dua kali untuk mengubah latar Space.
- Saat Voyager baru dijalankan, ikon **Music** di lobi membuka beranda **Catalogue**. Selama aplikasi masih terbuka, ikon ini membawamu kembali ke tab musik terakhir. Jika kamu kembali ke lobi lewat tombol Voyager atau tombol **M**, playlist, filter, pencarian, dan posisi gulir panel Catalogue akan dipulihkan saat kamu membuka Music lagi. Pilih tab **Songs** untuk melihat cakram. Klik cakram di **Songs** untuk membuka halaman artis di **Catalogue** dengan lagu pilihan di urutan pertama. Klik sampul di **Album** untuk membuka daftar lagu album di **Catalogue**. Tekan **Play** atau pilih baris lagu. Musik yang sedang diputar tetap berjalan saat kamu membuka halaman artis lain. Tombol kembali dan **Esc** mengembalikanmu ke cakram, album, atau Space.
- **Now playing** dan panel melayang menyesuaikan warna latar dengan sampul. Saat panel mengecil, warna sampul terlihat pada not musik di dalam cakram putih dan pada cincin progres. Klik lingkaran untuk membuka panel lagi. Di **Settings → Floating panel**, aktifkan **Always on top** dan **Collapse when idle** agar lingkaran tetap terlihat di sudut pilihan. Tombol pin di panel menahan panel tetap terbuka. Lirik LRC berjalan otomatis di sisi kanan. Klik baris untuk melompat ke waktu terkait. Teks tanpa penanda waktu bisa digulir manual. Jika tidak ada lirik, sampul berada di tengah. Di **Spectrum** dan **Stars**, sampul dan cincin berdenyut mengikuti bass. Bintang mengorbit lebih cepat saat hentakan makin rapat atau musik makin kuat. Keduanya memakai warna latar yang sama dengan lirik.
- Arahkan kursor ke ikon headphone di kiri bawah untuk membuka kontrol pemutaran, lirik, efek audio dan panel mengambang.
- **Videos** menyediakan mode Casual dan Slide. Buka video untuk mengatur kecepatan, loop A–B atau mode panorama 360° untuk video equirectangular. Isi kolom Artist dan tag lain melalui editor video. Tombol dua panah diagonal menyesuaikan video dengan jendela. Gunakan ikon empat panah paling kanan, klik dua kali video, atau tekan **F** atau **F11** untuk layar penuh. Di layar penuh, menu disembunyikan. Arahkan kursor ke tepi bawah untuk melihat kontrol pemutaran dan tombol keluar. **Esc** menutup dialog yang aktif terlebih dahulu, lalu keluar dari layar penuh. Lompat ±5 detik melewati batas A–B akan mematikan pengulangan. Lirik video dapat dibaca dari file LRC yang namanya sama.
- **Photos** membuka galeri. Beralih ke tampilan kisi untuk memilih foto, mengedit atau membuat PDF. Klik **Back to gallery** atau tekan **Esc** dari kisi untuk kembali ke galeri. Konversi PDF ke PNG dibatasi hingga 40 halaman.
- **Settings → Language** mengubah bahasa dari English ke Bahasa Indonesia.

## Floating Lyric

1. Putar lagu yang memiliki lirik dengan penanda waktu. Gunakan **Lyrics → Edit & sync** untuk memberi waktu pada teks biasa.
2. Klik **Floating Lyric** di panel lirik Catalogue atau ikon teks di sebelah mikrofon pada player. Pilih jendela yang terbuka.
3. Geser lirik di atas pratinjau jendela. Klik **Segarkan pratinjau** untuk memperbaruinya. Voyager memproses gambar jendela pilihan secara lokal tanpa menyimpannya ke disk. Beberapa aplikasi membatasi pratinjau. Buka **Ukuran, rotasi dan kemiringan 3D** untuk menyesuaikan teks.
4. Klik **Enable overlay**, lalu aktifkan jendela pilihan. Klik mouse tetap diteruskan ke aplikasi itu. Untuk mematikan overlay, kembali ke **Floating Lyric** dan pilih **Turn off**.

**Invert** menampilkan satu kata dalam huruf kapital. Pilih ungu, monokrom atau klik kode warna untuk memilih warna sendiri. Bagian huruf di atas latar terang menjadi gelap, dan sebaliknya. Selama lirik terlihat dan jendela pilihan aktif, Voyager membaca tampilan jendela tersebut secara berkala di memori lokal. Jika aplikasi memblokir pengambilan gambar, huruf memakai gradasi warna pilihan.

Buka **Posisi, kemiringan dan transparansi** untuk mengatur seberapa jelas latar terlihat di dalam huruf. Pada transparansi 100%, hanya garis tepi huruf yang terlihat. Voyager menyimpan pengaturan Invert terpisah dari gaya lainnya.

**Drift** menampilkan tulisan tangan. Setiap kata bergerak dari bawah sambil berputar kecil. Susunannya ikut bergeser ketika kata baru muncul. Baris panjang dibagi menjadi beberapa kelompok agar tetap terbaca.

**Paper Style** menambahkan potongan kertas satu per satu hingga membentuk satu baris. Drift, Paper Style dan Invert mengikuti penanda waktu per kata di Enhanced LRC. Untuk LRC biasa, kata pertama muncul saat baris dimulai dan waktu kata berikutnya diperkirakan.

**Classic** menggeser baris aktif ke tengah, memperbesar dan mencerahkannya seperti lirik Now Playing. Baris di atas dan di bawahnya memudar di tepi. **Glass** dan **Neon** menampilkan satu baris penuh. Jika belum ada lirik sinkron, pilih Drift atau Classic di pengaturan Floating Lyric untuk melihat contoh animasinya.

Gunakan mode jendela atau layar penuh tanpa bingkai jika overlay tidak terlihat di game. Overlay disembunyikan saat lagu dijeda, saat jendela diminimalkan, atau saat beralih ke aplikasi lain. Jika jendela ditutup, pilih lagi setelah membukanya kembali.

## Catalogue dan playlist

Buka **Music → Catalogue**. Pilih playlist di kiri, jelajahi artis, genre, atau album di tengah, dan klik baris lirik di kanan untuk melompat ke bagian lagu itu. Tekan **Ctrl+K** untuk mencari di Catalogue. Ikon rumah mengembalikan tampilan awal.

- Titik hijau di bawah ikon **Shuffle** menandakan mode acak aktif. Tekan ikon di Catalogue atau di pemutar bawah untuk mengubahnya.
- Klik **Repeat** sekali untuk mengulang semua lagu, dua kali untuk mengulang satu lagu, dan tiga kali untuk mematikannya. Saat aktif, ikon dan titik di bawahnya berubah hijau. Angka **1** menandai mode ulang satu lagu.
- Klik ikon tempat sampah pada playlist buatanmu untuk meninjau nama dan jumlah lagu sebelum menghapusnya. **Cancel** atau **Esc** membatalkan penghapusan. File lagu tetap tersimpan.
- Seret pegangan di samping lagu atau fokuskan pegangan lalu tekan ↑ atau ↓. Pilih **Name & details** untuk mengganti sampul dan nama playlist.
- Klik **Add** untuk memilih lagu. Tanda centang menunjukkan lagu yang sudah masuk. Klik kanan lagu atau buka **⋯** untuk menambahkan ke antrean atau playlist lain. **Remove from this playlist** hanya menghapus lagu dari daftar tersebut.
- Buka **Edit details** pada lagu, ikon tag pada video, atau **⋯** di kisi foto untuk mengubah informasi dan sampul. Voyager menyimpan perubahan di profil lokal. File asli tetap utuh, termasuk foto yang gambar pratinjaunya diganti.

## Unduh musik dan lirik

1. Buka **Music → Download music** melalui ikon unduh di atas. Tempel tautan HTTPS lagu, album, playlist, atau profil publik. Untuk beberapa tautan gunakan satu per baris, maksimal 50 tautan. Klik **Check links**.
2. Centang playlist yang kamu inginkan. Beberapa layanan hanya memperlihatkan sebagian daftar publik. Jika playlist belum terlihat, tempel tautan playlist langsung. Konten privat atau yang meminta login bisa gagal. Daftar YouTube dan SoundCloud dibaca hingga 2.000 entri per tautan.
3. Untuk YouTube, YouTube Music dan SoundCloud, Voyager mengambil audio yang tersedia dari tautan. Untuk Spotify dan Apple Music, Voyager membaca metadata publik. Centang persetujuan pencarian YouTube jika kamu ingin mencari rekaman yang sesuai. Voyager mencari audio resmi di YouTube Music terlebih dahulu, lalu memeriksa hasil YouTube jika perlu. Pencocokan mempertimbangkan sumber, judul, artis, versi dan durasi. Jika durasi asal tersedia, selisih maksimal 2,5 detik. Pencocokan metadata tidak menjamin rekamannya identik. Aktifkan SoundCloud untuk mencari alternatif jika YouTube gagal, atau pilih SoundCloud saja. Di **Perlu ditinjau**, klik nama sumber untuk membuka tautan rekaman dan periksa pengunggah serta durasinya. Klik **Tinjau otomatis** untuk menandai hasil yang cocok berdasarkan artis, judul, versi, dan durasi. Periksa tab **Terpilih** dan **Belum dipilih**. Klik **Bandingkan & cari** untuk mengganti versi atau mencari lagi. Klik **Unduh pilihan** untuk menyetujui unduhan. Lagu yang tidak dicentang tetap dilewati. Unduhan lagu lain tetap berjalan. File lama tidak diganti. Unduh hanya konten yang boleh kamu simpan.
4. Klik **Change** untuk memilih folder. Lokasi awal adalah Documents → Voyager Space → Music. Pilihan diingat dan folder tujuan masuk ke koleksi musik. Klik **Download MP3**. Voyager memproses hingga tiga lagu bersamaan dalam satu playlist. Panel menampilkan jumlah lagu yang sudah diproses dan tahap setiap lagu aktif. Urutan playlist tetap sama meski lagu selesai pada waktu berbeda. Kamu bisa menutup panel selama aplikasi berjalan. Buka lagi lewat ikon yang berputar untuk melihat progres atau membatalkan. Lagu yang sudah selesai tetap ada. Playlist lokal berisi lagu yang berhasil disimpan.

Voyager menyimpan nama artis, album, genre dan sampul yang tersedia ke MP3 baru. Opsi **Album, artwork and genre** aktif secara default. Pencarian ini mengirim judul dan artis atau ID lagu ke iTunes untuk melengkapi metadata. Sampul playlist disimpan di profil lokal jika tersedia. Jika tidak ada, Voyager memakai sampul lagu pertama. Saat tautan diimpor ulang dan MP3 yang sama dikenali, Voyager melengkapi informasi dalam profil tanpa menimpa MP3.

Opsi **Include lyrics** aktif secara default. Voyager mencocokkan judul, artis, dan durasi dengan hasil [LRCLIB](https://lrclib.net/docs). Voyager mengutamakan Enhanced LRC per kata, kemudian LRC per baris, lalu teks biasa. Hasilnya disimpan dalam berkas .lrc senama di samping MP3. Berkas lirik yang ada dipertahankan. Jika lirik tidak tersedia, MP3 tetap disimpan. Untuk lagu yang sudah ada gunakan **Lyrics → Find lyrics on LRCLIB**. Hasil pencarian manual disimpan di profil Voyager.

Pemeriksaan tautan, pencarian sumber, pengunduhan dan pencarian lirik memerlukan internet. Tautan dan metadata yang diperlukan dikirim ke layanan terkait. Media lokal dan lirik tersimpan dapat diputar tanpa internet. Tautan dapat berhenti berfungsi bila layanan berubah.

## Batas versi awal

Playlist juga dapat diimpor dari file lokal M3U atau CSV. Pengaturan vokal menggunakan estimasi dari sinyal stereo. Pemisahan instrumen dengan AI dan interpolasi frame untuk slow motion belum tersedia. Untuk koleksi besar, tampilan kipas playlist menampilkan hingga 250 entri. Gunakan tampilan daftar untuk sisanya. Galeri foto memuat pratinjau sesuai posisi gulir.

**Voyager Vault** masih eksperimental. Ikon kunci di **Videos** membuka ruang privat. Klik kunci yang sama untuk mengunci dan keluar. Video terenkripsi disimpan dalam profil pengguna Windows. Menghapus folder program tidak menghapus profil.

- Buka **From library** lalu centang video atau klik **Select all**. Saat mencari, **Select results** memilih hasil pencarian tanpa membatalkan pilihan sebelumnya. Klik **Move to Vault** untuk memindahkan atau **Copy** untuk menyimpan salinan. Kamu juga bisa memilih beberapa file dari komputer lewat **Move to Vault** atau **Encrypt a copy**. Saat memindahkan, setiap file asli masuk ke Recycle Bin setelah salinan terenkripsinya diverifikasi.
- Centang video dalam Vault lalu klik **Move out of Vault**. Pilih nama file untuk satu video atau folder tujuan untuk beberapa video. Voyager memeriksa hasilnya sebelum menghapus salinan di Vault. Jika nama file sudah dipakai, video itu tetap di Vault dan bisa dicoba lagi dengan tujuan lain.
- Simpan kunci pemulihan secara terpisah. Gunakan **Forgot password?** untuk mengganti kata sandi dengan kunci tersebut. Jika keduanya hilang, **Lost both? Reset Vault** meminta kamu mengetik **RESET** dan mengonfirmasi penghapusan permanen semua video dalam Vault. Reset tidak mengembalikan video lama. Belum ada PIN, pola, atau pertanyaan pemulihan.
