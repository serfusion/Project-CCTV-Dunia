# CCTV Dunia

Peta CCTV langsung dari seluruh dunia: **https://cctv.superfal-dev.com/**

Mesinnya [OSIRIS](https://github.com/simplifaisoul/osiris) (lisensi MIT), yang mengumpulkan puluhan ribu kamera publik dari dinas
perhubungan dan pemerintah kota, ditambah cuaca, gempa, pesawat, kapal, dan satelit. Tampilannya dibuat ulang di repo ini supaya
halus dan mudah dipakai, dan mesinnya ikut diperbarui sendiri setiap kali OSIRIS berubah.

<p>
  <img src="gambar/komputer.jpg" alt="CCTV Dunia di komputer: peta Yogyakarta dengan siaran kamera Malioboro terbuka" width="74%">
  <img src="gambar/hp.jpg" alt="CCTV Dunia di HP" width="21%">
</p>

## Yang berbeda dari OSIRIS

- **Kamera di depan.** Deretan kamera terdekat dari tengah layar selalu tampil; yang disorot memutar siarannya. Pertama dibuka,
  peta mendarat di kamera dekat pengunjung.
- **Satu gerak yang menyambung.** Kartu mekar menjadi penampil dan kembali ke tempatnya, status dan pencarian ada di satu Dynamic
  Island, geraknya pegas dan bisa dipotong kapan saja. Angkanya dari
  [`serfusion/bang-motion`](https://github.com/serfusion/bang-motion) (`references/ui-motion.md`).
- **Lebih ringan.** Siaran diputar sambil diunduh (kamera Yogyakarta mulai ±3 detik, tadinya ±19), tanpa blur berlapis, huruf dari
  server sendiri.
- **Bahasa Indonesia dan Inggris**, navigasi bawah di HP, tombol yang ramah jari, dan animasi yang mati bila perangkat memintanya.
- **Tanpa pencatatan pengunjung.** Kode asli mengirim alamat IP tiap pengunjung ke server analitik; di sini dibuang. Alat pindai
  (RECON), promosi koin, dan menu donasi juga tidak tampil untuk umum.

## Susunan

| Folder | Isi |
|---|---|
| `osiris/` | salinan persis repo OSIRIS. **Tidak pernah diedit**, selalu ditimpa saat sinkron |
| `lapisan/` | tampilan kita: komponen di `src/cctv-dunia/`, berkas pengganti di `ganti/`, dan `tambalan.mjs` (titik sambung ke kode OSIRIS) |
| `alat/` | perakit, penyinkron, pengemas, dan pengujinya |
| `.github/workflows/sinkron.yml` | sinkron otomatis tiap jam |
| `sinkron.json` | versi OSIRIS yang sedang dipakai |

`node alat/rakit.mjs` menyusun `osiris/` + `lapisan/` menjadi aplikasi Next.js biasa di `.rakit/app/`.

## Sinkron otomatis

```
OSIRIS berubah ──► GitHub Actions (tiap jam) ──► rakit ► bangun ► jalankan ► uji di peramban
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

Lalu buka http://localhost:3000. Sesudah mengubah `lapisan/`, jalankan `node alat/rakit.mjs` lagi.

## Lisensi

Lihat [LISENSI.md](LISENSI.md). Gambar kamera milik masing-masing penyelenggaranya; aplikasi ini hanya menampilkan siaran yang
mereka buka untuk umum.
