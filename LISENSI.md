# Lisensi pihak lain

| Bagian | Pemilik | Lisensi |
|---|---|---|
| `osiris/` (mesin, data, dan sebagian tampilan) | [OSIRIS](https://github.com/simplifaisoul/osiris) | MIT, teksnya di [`osiris/LICENSE`](osiris/LICENSE); ikut di tiap paket rilis sebagai `LICENSE-OSIRIS` |
| Angka dan pola gerak di `lapisan/src/cctv-dunia/gerak.ts` | [bang-motion](https://github.com/serfusion/bang-motion), © 2026 Bang Tutorial | MIT |
| Huruf Inter (`lapisan/src/cctv-dunia/font/`) | The Inter Project Authors | SIL Open Font License 1.1, teksnya di [`LISENSI-Inter.txt`](lapisan/src/cctv-dunia/font/LISENSI-Inter.txt) |
| Bendera bulat (`lapisan/public/cctv-dunia/bendera/`) | [circle-flags](https://github.com/HatScripts/circle-flags) | MIT, teksnya di [`LISENSI-circle-flags.md`](lapisan/public/cctv-dunia/bendera/LISENSI-circle-flags.md) |
| Nama daerah dan letaknya (`lapisan/public/cctv-dunia/daerah-id.json`, `lapisan/pelayan/kampung-id.gz`) | [GeoNames](https://www.geonames.org/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), disusun ulang oleh `alat/daerah.mjs`; kabupatennya dibetulkan dengan batas wilayah OpenStreetMap (ODbL 1.0) |
| Jalan, perumahan, mal, pasar, stasiun, dan tempat wisata untuk pencarian (`lapisan/pelayan/tempat-id.gz`) | [kontributor OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL 1.0, disusun oleh `alat/tempat-osm.py` |
| Letak titik ramai (`lapisan/src/cctv-dunia/titik.ts`, `lapisan/pelayan/posisi-indonesia.json`) | [kontributor OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL 1.0 |

Paket npm yang dipakai OSIRIS mengikuti lisensinya masing-masing (daftarnya di `osiris/package.json`). Peta dasar, data cuaca,
gempa, pesawat, dan gambar kamera milik penyedianya; sumbernya disebut di dalam aplikasi.
