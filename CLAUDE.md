# Catatan untuk Claude: repo CCTV Dunia

Pemilik berbahasa Indonesia. Jawab singkat dan jelas. Situsnya https://cctv.superfal-dev.com/ (Innovation, daftar umum paling atas
di superfal-dev.com). Komentar, nama fungsi, dan commit di repo ini berbahasa Indonesia; ikuti gayanya.

## Yang harus dijaga
- **`osiris/` tidak pernah diedit**, sekecil apa pun: isinya ditimpa saat sinkron, dan `alat/sinkron.sh` memeriksa pohon git-nya sama
  persis dengan aslinya. Jangan pakai `git add osiris` (`.gitignore` miliknya mengabaikan berkas yang sebenarnya ikut); pakai
  `alat/sinkron.sh`. Semua perubahan tampilan dan perilaku masuk ke `lapisan/`.
- Dorongan ke cabang utama langsung dibangun, diuji, dirilis, dan dipasang VPS sendiri (±15 menit). Uji dulu di sini.
- Repo ini **publik**: jangan menulis kunci, alamat IP VPS, atau data pribadi. Kunci API tambahan hanya di VPS
  (`/etc/superfal/cctv-dunia.env`).
- **Fitur OSIRIS dipasang untuk seluruh dunia** (permintaan pemilik, 22 Des 2026; haknya sudah ada), dengan dua pengecualian dari
  pemilik (23 Des 2026):
  - **RECON hanya dengan password**, yang hanya diketahui pemilik dan **ditanyakan di tiap kunjungan**. Jangan dibuat diingat
    peramban. Passwordnya tidak pernah ditulis di repo, commit, uji, atau pesan (lihat "Kunci RECON").
  - **Tidak dipasang**: donasi, grafik $OSIRIS, tautan komunitas, serta dokumentasi dan API pengembang milik OSIRIS.

  Bagian lain jangan dimatikan atau disembunyikan atas pertimbangan sendiri; pasang, lalu sebutkan risikonya di laporan. Fitur baru
  dari OSIRIS ikut tampil. Selain itu yang dibuang hanya pengiriman IP pengunjung ke server statistik milik OSIRIS.
- Halaman terbuka pada seluruh bumi, bukan pada tempat pengunjungnya. Foto dan contoh untuk pemilik juga memperlihatkan dunia.
- **Pencarian, titik macet, dan tempat ramai: Indonesia dulu** (pemilik, 23 Des 2026). Nama daerah apa pun yang diketik harus langsung
  memperlihatkan kameranya; yang belum punya kamera tetap dibuka, dengan kamera terdekat dan keadaan lalu lintasnya.

## Mengubah tampilan
1. Ubah `lapisan/`:
   - `src/cctv-dunia/gaya.css`: bagian A mendandani elemen OSIRIS (lewat kelasnya), bagian B milik komponen kita. Urutan tumpukan dan
     variabel `--cd-*` diterangkan di awal berkas.
   - `src/cctv-dunia/*.tsx`: `CctvDunia` (induk), `Baki` (deretan kamera dan pilihannya), `Pulau` (Dynamic Island), `Jelajah` (cari), `Morf`
     (kartu mekar jadi penampil), `Gambar`, `Macet` (peta Waze), `Udara` (foto udara), `BilahHp`, `Tentang`, `Recon` (pintu
     berpassword yang membesar jadi panelnya). Gerak selalu lewat `gerak.ts`, jangan menulis angka pegas sendiri.
   - `bahasa.ts` (teks kita, ID/EN), `terjemah.ts` dan `terjemah-recon.ts` (kamus untuk teks milik OSIRIS). `recon.ts` menggulung
     panel RECON kembali ke kotak isiannya; susunan panelnya di `gaya.css`.
   - `tambalan.mjs`: titik sambung ke kode OSIRIS. Tambah seperlunya saja; tiap tambalan adalah tempat sinkron bisa gagal. Yang bisa
     dikerjakan dengan CSS atau dari komponen kita, jangan jadi tambalan.
2. Rakit dan jalankan: `node alat/rakit.mjs`, lalu `cd .rakit/app && npm ci --ignore-scripts && npm run build` (galat TypeScript
   menghentikan build).
3. Kemas dan jalankan di kontainer yang sama seperti di VPS (perlu Docker), lalu uji di peramban:
   ```bash
   bash alat/kemas.sh uji-lokal && bash alat/jalankan.sh .rakit/rilis/cctv-dunia.tar.gz 4310
   ```
   ```bash
   node alat/uji-asap.mjs http://127.0.0.1:4310 --foto .rakit/foto
   ```
   Lihat fotonya. Bila `gaya.css` berubah, jalankan sekali lagi dengan `--tandai` (memperbarui `lapisan/jangkar.json`).
   Di Claude Code versi web kontainernya perlu sertifikat jaringan di sana; tanpa itu hampir semua sumber kamera gagal dan uji
   katalognya tidak lolos. Awali `alat/jalankan.sh` dengan
   `UJI_DOCKER_ARGS="-v /root/.ccr/ca-bundle.crt:/ca.crt:ro -e NODE_EXTRA_CA_CERTS=/ca.crt"`.
4. Sesudah menyentuh `tambalan.mjs`: `node alat/uji-tambalan.mjs <klon OSIRIS> 150` memutar ulang tambalan pada 150 commit OSIRIS
   terakhir. Yang wajib harus lolos di semuanya.

Aturan tampilan (dari serfusion/bang-motion): satu benda berubah bentuk, bukan dua yang bertukar; isi lama keluar 0,16 detik, isi
baru masuk berurutan 45 ms; pantulan hanya untuk benda fisik; blur paling banyak 10 px; hijau dan merah hanya untuk status; warna
aksen biru `#7aa2ff`. Tiap ketukan harus terasa langsung dijawab.

## Kunci RECON
- `app/api/cd/recon` mencocokkan password dengan hash scrypt di `CCTV_RECON_SANDI`, lalu memberi tanda masuk 12 jam (`tanda.ts`,
  segelnya memakai hash itu, jadi mati begitu passwordnya diganti). Tanpa hash yang sah RECON tertutup untuk semua orang. Delapan
  kali salah = pengunjung itu ditahan 10 menit; pemeriksaannya satu per satu dan melambat bila banyak yang menebak.
- `middleware.ts` menolak `/api/osint`, `/api/scanner`, dan `/api/chain` tanpa tanda itu. Alat RECON baru dari OSIRIS yang memakai
  alamat lain harus ditambahkan ke `matcher` di sana dan `DIJAGA` di `kunci.ts`; uji peramban mencatatnya bila luput.
- `kunci.ts` menyimpan tandanya hanya di memori halaman: hilang saat halaman dimuat ulang atau ditutup, dan sesudah ditinggal 5 menit.
  Di situ juga alamat lengkap yang ditempel dipangkas menjadi nama situsnya; dari `middleware.ts` perubahannya tidak sampai ke alatnya.
- Di VPS password diketik pemilik lewat `deploy/superfal/cctv-dunia/sandi-recon.sh` (repo `serfusion/portofolio`). Di kontainer uji
  (`alat/jalankan.sh`) passwordnya `sandi-uji`.

## Indonesia: kamera kota, titik ramai, cari daerah
OSIRIS hanya membawa kamera tol, beberapa kota, dan wisata yang disusun orang. Selebihnya milik kita, dari portal resmi dan kanal pemilik
kameranya sendiri:
- **Kamera** (`lapisan/pelayan/`): `portal-indonesia.cjs` membaca daftar 53 portal (Dishub, Diskominfo, Polres, dan kanal
  YouTube); portal baru = satu butir di sana, dan bila daftarnya tanpa koordinat, letaknya di `posisi-indonesia.json`. `indonesia.cjs`
  memeriksanya di VPS tiap 50 sampai 150 menit dan menulis `.cache/indonesia.json`, yang masuk ke katalog sebagai wilayah
  `indonesia`. Yang tidak terjangkau dari server dicoba peramban pengunjung (`src/cctv-dunia/indonesia.ts`). Keadaan tiap portal:
  `/api/cd/indonesia?portal`.
- Daftar bawaannya `indonesia-awal.json`. Sesudah menambah portal: `node alat/kumpul-indonesia.mjs [kode]`, lalu sekali lagi 20
  menit kemudian supaya siaran yang membeku ketahuan. Banyak pemda membiarkan rekaman lama tertulis LIVE.
- **YouTube**: ETag gambar `hqdefault_live.jpg` menghitung gambar yang diambil dari siarannya (naik tiap ±5 menit). Di atas 1e9
  berarti pemiliknya memasang foto sampul (semua kamera Puncak): kartunya diberi tanda putar karena gambarnya bukan keadaan sekarang.
  Pemutarnya jangan ditaruh di kartu kecil (aturan YouTube: paling kecil 200×200, satu yang berputar).
- **Titik macet, alun-alun, mal, wisata, stasiun**: satu baris per titik di `titik.ts`; kameranya dicari sendiri dari yang terdekat
  (`ramai.ts`).
- **Cari daerah**: provinsi sampai kecamatan di peramban (`tempat.ts`, `daerah-id.json`); 342 ribu desa, kampung, pantai, dan gunung
  (`kampung-id.gz`, GeoNames, `alat/daerah.mjs`) serta 160 ribu jalan, perumahan, simpang, mal, dan stasiun (`tempat-id.gz`,
  OpenStreetMap, `alat/tempat-osm.py`) di server sendiri (`kampung.ts`, `/api/cd/daerah`). Pencarian daring OSIRIS
  (`/api/geosearch`) menjawab 503 dari VPS (23 Des 2026), jadi jangan diandalkan untuk Indonesia.
- **Kamera yang sama** di daftar OSIRIS dan di daftar kita cukup tampil sekali (`tanpaKembar` di `kamera.ts`): OSIRIS mulai menambah
  kota di Indonesia (Magelang).
- **Keadaan macet** tempat mana pun: peta langsung Waze (`Macet.tsx`), dengan jalan pintas ke Google Maps.
- Izin pemiliknya dihormati: Banyumas melarang siarannya disalin (`tanpaSalin`: hanya diputar), Kabupaten Magelang, Jambi, dan Salatiga
  hanya boleh ditonton di situsnya (`TAUTAN`). Kunci API dan login yang tercecer di halaman orang jangan dipakai atau disalin.

## Server pendamping (`lapisan/pelayan/`)
Kontainer kita di VPS tidak bisa menjangkau layanan lain, jadi yang dibutuhkan situsnya dinyalakan `mulai.cjs` di kontainer yang sama.
- `pindai.cjs` (127.0.0.1:7700): di balik `/api/scanner` milik RECON. Ditulis sendiri karena server aslinya tidak ada di repo OSIRIS;
  bentuk jawabannya mengikuti yang dibaca `OsintPanel.tsx`. Port dan CVE dari Shodan (VPS tidak memindai siapa pun), header, SSL, dan
  teknologi dengan membuka situsnya sekali. Alamat jaringan lokal ditolak, juga sesudah dialihkan. Batas OSIRIS (5 per menit per
  pengunjung) jangan dilonggarkan.
- `bersama.cjs` (7701): `/api/cctv?region=all` dan `/api/satellites` diambil sekali lalu dibagi ke semua orang; `middleware.ts` yang
  mengarahkannya. Tanpa ini tiap pengunjung menyalin 28 MB dan 40 orang sekaligus mematikan kontainer 1 GB. Tambahkan parameter apa
  pun (mis. `&asli`) untuk melihat jawaban situsnya sendiri.
- Setelan di `/etc/superfal/cctv-dunia.env`: `CCTV_RECON_SANDI` (hash password RECON), dan yang pilihan: `CCTV_RECON=0` (mematikan
  RECON sama sekali), `CLOUDFLARE_API_TOKEN` (lapisan Internet padam dan Asal serangan; tersembunyi tanpa itu), `AIS_API_KEY`
  (kapal langsung), `SHODAN_API_KEY` (rincian port), `ETHERSCAN_API_KEY` dan `HELIUS_API_KEY` (dompet kripto). Daftar lengkap:
  `osiris/.env.example`.

## Sinkron gagal (issue berlabel `sinkron-gagal`)
Situsnya tetap hidup dengan versi lama, jadi tidak perlu tergesa. Buka rincian Actions di issue itu, lalu ulangi di sini:
1. `bash alat/sinkron.sh` (mengambil OSIRIS terbaru ke `osiris/`), lalu `node alat/rakit.mjs`.
2. Menurut yang gagal:
   - **Tambalan wajib tidak ketemu**: buka berkasnya di `osiris/`, cari padanannya, perbaiki jangkar di `lapisan/tambalan.mjs`.
   - **Galat TypeScript**: biasanya nama atau bentuk data di `page.tsx` OSIRIS berubah; sesuaikan tambalan "pasang CCTV Dunia" atau
     komponen kita.
   - **Gaya tidak lagi menempel**: kelas di OSIRIS berubah; sesuaikan pemilihnya di `gaya.css`, lalu `--tandai`.
   - **Uji peramban lain**: lihat artefak `foto-uji` dan log server di Actions.
   - **Berkas yang kita ganti utuh berubah** (hanya catatan): bandingkan dengan `lapisan/ganti/`, lalu `node alat/rakit.mjs --tandai`.
3. Commit dan push ke cabang utama. Bila lolos, rilisnya terbit dan issue-nya ditutup sendiri.

Kembali ke versi sebelumnya: hapus rilis terbaru di GitHub (Releases); VPS memasang rilis sebelumnya dalam ±15 menit. Menghentikan
sinkron sementara: Actions > Sinkron OSIRIS > Disable workflow.

## Katalog kamera
Server yang baru menyala mengumpulkan kamera dari ±150 sumber; sebagian lambat atau menolak alamat pusat data (403). Karena itu tiap
rilis membawa `katalog.json.gz`: hasil pengumpulan di GitHub Actions, ditambal katalog rilis sebelumnya (`alat/katalog.mjs`; cadangan
terakhir `alat/katalog-awal.json.br`). VPS memakainya hanya untuk wilayah yang belum ia punya. Uji peramban sengaja berjalan tanpa
katalog itu, supaya pengumpul yang rusak tetap ketahuan. Wilayah `indonesia` tidak ikut di katalog ini; ia punya daftar bawaan sendiri.

## Sisi VPS
Di repo `serfusion/portofolio`, `deploy/superfal/cctv-dunia/` (`pasang.sh`, `pembaruan.sh`, Caddy). Batasan kontainernya harus sama
dengan `alat/jalankan.sh` di sini. Image Node.js dikunci digest di `sinkron.json` (`node`) dan ikut di `versi.json`, jadi menaikkannya
cukup di sini; versi mayornya samakan dengan `node-version` di `sinkron.yml`. Batas memorinya hasil ukur (Des 2026): puncak 760 MB
dengan 40 pengunjung sekaligus dan semua pendamping menyala; kontainernya 1280 MB, atau 900 MB bila RAM VPS di bawah 3 GB.
