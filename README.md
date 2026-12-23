# CCTV Dunia

Peta CCTV langsung dari seluruh dunia: **https://cctv.superfal-dev.com/**

Mesinnya [OSIRIS](https://github.com/simplifaisoul/osiris) (lisensi MIT), yang mengumpulkan lebih dari 80 ribu kamera publik di
seratusan negara dari dinas perhubungan dan pemerintah kota, ditambah cuaca, gempa, pesawat, kapal, satelit, dan alat RECON (dengan
password). Tampilannya dibuat ulang supaya halus dan mudah dipakai, dan mesinnya ikut diperbarui sendiri setiap kali OSIRIS berubah.

<p>
  <img src="gambar/komputer.jpg" alt="CCTV Dunia di komputer: bola dunia dengan 83 ribu kamera di 109 negara" width="73%">
  <img src="gambar/hp.jpg" alt="CCTV Dunia di HP" width="23%">
</p>
<p>
  <img src="gambar/recon.jpg" alt="Recon yang sudah dibuka, di komputer: celah keamanan scanme.nmap.org" width="73%">
  <img src="gambar/hp-recon.jpg" alt="Recon terkunci di HP: menanyakan password" width="23%">
</p>

## Yang berbeda dari OSIRIS

- **Dunia dulu.** Halaman terbuka pada seluruh bumi yang berputar pelan, dengan pilihan kamera dari berbagai negara yang berganti
  tiap hari. Tombol bola dunia (atau `R`) kembali ke sana dari mana saja.
- **Cari daerah, langsung lihat kameranya.** Ketik nama daerah apa pun di Indonesia, sampai desa, kampung, jalan, perumahan, dan mal
  (salah satu huruf pun tidak apa-apa), dan kamera terdekatnya langsung muncul. Tersedia juga pilihan titik macet, alun-alun, mal dan pasar, wisata, dan stasiun:
  Simpang Gadog, Puncak, Malioboro, Simpang Lima, dan 240 lainnya. Kameranya dari puluhan portal resmi pemerintah daerah dan kanal
  YouTube pemiliknya; tempat yang belum punya kamera dibuka dengan peta lalu lintas Waze.
- **Kamera di depan.** Begitu peta didekati, deretan di bawah berisi kamera terdekat dari tengah layar; yang disorot memutar
  siarannya.
- **Satu gerak yang menyambung.** Kartu mekar menjadi penampil dan kembali ke tempatnya, status dan pencarian ada di satu Dynamic
  Island, geraknya pegas dan bisa dipotong kapan saja. Angkanya dari
  [`serfusion/bang-motion`](https://github.com/serfusion/bang-motion) (`references/ui-motion.md`).
- **Lebih ringan.** Siaran diputar sambil diunduh (kamera Yogyakarta mulai ±3 detik, tadinya ±19), tanpa blur berlapis, huruf dari
  server sendiri.
- **RECON berpassword.** Ditanyakan di tiap kunjungan dan tidak diingat peramban; di servernya pun hanya ada hash-nya. Alat pindainya
  tidak butuh server tambahan seperti di OSIRIS. Port dan celah keamanan dibaca dari Shodan, jadi server ini tidak memindai siapa pun.
- **Tahan ramai.** Daftar kamera (28 MB) dipadatkan sekali untuk semua pengunjung, bukan sekali per orang.
- **Bahasa Indonesia dan Inggris**, navigasi bawah di HP, tombol yang ramah jari, dan animasi yang mati bila perangkat memintanya.
- **Tanpa pencatatan pengunjung.** Kode asli mengirim alamat IP tiap pengunjung ke server analitik milik OSIRIS; di sini dibuang.
- **Hanya petanya.** Donasi, grafik $OSIRIS, dan dokumentasi API milik OSIRIS tidak dipasang; semuanya ada di
  [repo OSIRIS](https://github.com/simplifaisoul/osiris).

## Susunan

| Folder | Isi |
|---|---|
| `osiris/` | salinan persis repo OSIRIS. **Tidak pernah diedit**, selalu ditimpa saat sinkron |
| `lapisan/` | tampilan kita: komponen di `src/cctv-dunia/`, berkas pengganti di `ganti/`, dan `tambalan.mjs` (titik sambung ke kode OSIRIS) |
| `lapisan/pelayan/` | server kecil yang berjalan bersama situsnya: pemindai RECON, pemeriksa kamera kota di Indonesia, dan salinan daftar kamera untuk semua pengunjung |
| `alat/` | perakit, penyinkron, pengemas, dan pengujinya |
| `.github/workflows/sinkron.yml` | sinkron otomatis, beberapa kali sehari |
| `sinkron.json` | versi OSIRIS yang sedang dipakai |

`node alat/rakit.mjs` menyusun `osiris/` + `lapisan/` menjadi aplikasi Next.js biasa di `.rakit/app/`.

## Sinkron otomatis

```
OSIRIS berubah ──► GitHub Actions (berkala) ──► rakit ► bangun ► jalankan ► uji di peramban
                                                          │ lolos                    │ gagal
                                                          ▼                          ▼
                              VPS (tiap 15 menit) ◄── rilis baru          issue dibuka, situs tetap
                              pasang tanpa jeda, atau                     memakai versi lama
                              tolak bila tidak sehat
```

Setiap dorongan ke cabang utama repo ini juga dibangun, diuji, dan dirilis dengan jalur yang sama. Sisi VPS ada di
`serfusion/portofolio`, folder `deploy/superfal/cctv-dunia/`.

## Menjalankan di komputer sendiri

Butuh Node.js 22.

```bash
node alat/rakit.mjs
```

```bash
cd .rakit/app && npm ci --ignore-scripts && npm run dev
```

Lalu buka http://localhost:3000. Sesudah mengubah `lapisan/`, jalankan `node alat/rakit.mjs` lagi. Sebagian alat RECON butuh server
pendampingnya, jadi hanya jalan di paket jadi: `npm run build` di folder yang sama, lalu dari akar repo ini (perlu Docker):

```bash
bash alat/kemas.sh uji-lokal && bash alat/jalankan.sh .rakit/rilis/cctv-dunia.tar.gz
```

Password RECON di sana `sandi-uji`. Di server lain, isi `CCTV_RECON_SANDI` dengan hash scrypt passwordnya (bentuknya di
`lapisan/src/cctv-dunia/tanda.ts`); selama kosong, RECON tertutup.

## Lisensi

Lihat [LISENSI.md](LISENSI.md). Gambar kamera milik masing-masing penyelenggaranya; aplikasi ini hanya menampilkan siaran yang
mereka buka untuk umum.
