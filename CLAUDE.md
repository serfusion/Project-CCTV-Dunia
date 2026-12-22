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
- Untuk umum: RECON (pindai port, cari data orang) tetap mati, tidak ada pencatatan pengunjung, tidak ada promosi koin atau donasi
  (`lapisan/ganti/src/middleware.ts` dan berkas di `lapisan/ganti/src/components/`).

## Mengubah tampilan
1. Ubah `lapisan/`:
   - `src/cctv-dunia/gaya.css`: bagian A mendandani elemen OSIRIS (lewat kelasnya), bagian B milik komponen kita. Urutan tumpukan dan
     variabel `--cd-*` diterangkan di awal berkas.
   - `src/cctv-dunia/*.tsx`: `CctvDunia` (induk), `Baki` (deretan kamera), `Pulau` (Dynamic Island), `Jelajah` (cari), `Morf` (kartu
     mekar jadi penampil), `Gambar`, `BilahHp`, `Tentang`. Gerak selalu lewat `gerak.ts`, jangan menulis angka pegas sendiri.
   - `bahasa.ts` (teks kita, ID/EN), `terjemah.ts` (kamus untuk teks milik OSIRIS).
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
4. Sesudah menyentuh `tambalan.mjs`: `node alat/uji-tambalan.mjs <klon OSIRIS> 150` memutar ulang tambalan pada 150 commit OSIRIS
   terakhir. Yang wajib harus lolos di semuanya.

Aturan tampilan (dari serfusion/bang-motion): satu benda berubah bentuk, bukan dua yang bertukar; isi lama keluar 0,16 detik, isi
baru masuk berurutan 45 ms; pantulan hanya untuk benda fisik; blur paling banyak 10 px; hijau dan merah hanya untuk status; warna
aksen biru `#7aa2ff`. Tiap ketukan harus terasa langsung dijawab.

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
katalog itu, supaya pengumpul yang rusak tetap ketahuan.

## Sisi VPS
Di repo `serfusion/portofolio`, `deploy/superfal/cctv-dunia/` (`pasang.sh`, `pembaruan.sh`, Caddy). Batasan kontainernya harus sama
dengan `alat/jalankan.sh` di sini. Image Node.js dikunci digest di `sinkron.json` (`node`) dan ikut di `versi.json`, jadi menaikkannya
cukup di sini; versi mayornya samakan dengan `node-version` di `sinkron.yml`.
