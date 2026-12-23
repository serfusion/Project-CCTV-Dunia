/** Teks tampilan CCTV Dunia dalam dua bahasa. Teks milik OSIRIS sendiri diterjemahkan di terjemah.ts. */
import { useCallback, useSyncExternalStore } from 'react';

export type Bahasa = 'id' | 'en';

const TEKS = {
  tagline: { id: 'Kamera langsung dari seluruh dunia', en: 'Live cameras from around the world' },
  oleh: { id: 'dengan mesin OSIRIS', en: 'powered by OSIRIS' },

  memuat: { id: 'Memuat kamera', en: 'Loading cameras' },
  kamera: { id: 'kamera', en: 'cameras' },
  menuju: { id: 'Menuju {x}', en: 'Going to {x}' },
  penuh: { id: 'Maksimal {n} kamera', en: '{n} cameras at most' },
  lokasiDitolak: { id: 'Lokasi tidak diizinkan', en: 'Location not allowed' },
  mencariLokasi: { id: 'Mencari lokasi Anda', en: 'Finding you' },
  gagalMuat: { id: 'Kamera belum termuat', en: 'Cameras not loaded yet' },
  laut: { id: 'Laut lepas', en: 'Open sea' },

  jelajah: { id: 'Jelajah', en: 'Explore' },
  cari: { id: 'Cari daerah, tempat, atau kamera', en: 'Search areas, places, or cameras' },
  cariSingkat: { id: 'Cari daerah atau tempat', en: 'Search any place' },
  bersihkan: { id: 'Kosongkan pencarian', en: 'Clear search' },
  dekatSaya: { id: 'Dekat saya', en: 'Near me' },
  seluruhDunia: { id: 'Seluruh dunia', en: 'Whole world' },
  acak: { id: 'Acak', en: 'Surprise me' },
  negara: { id: 'Negara', en: 'Countries' },
  kota: { id: 'Kota', en: 'Cities' },
  tempat: { id: 'Tempat', en: 'Places' },
  hasilKamera: { id: 'Kamera', en: 'Cameras' },
  mencari: { id: 'Mencari “{x}”', en: 'Searching for “{x}”' },
  tidakAda: { id: 'Tidak ada yang cocok dengan “{x}”.', en: 'Nothing matches “{x}”.' },
  tidakAdaSaran: { id: 'Coba nama kota, kecamatan, atau negara.', en: 'Try a city, district, or country.' },
  daerah: { id: 'Daerah dan tempat', en: 'Areas and places' },
  nKamera: { id: '{n} kamera', en: '{n} cameras' },
  terdekatKm: { id: 'terdekat {n} km', en: 'nearest {n} km' },
  belumAdaKamera: { id: 'belum ada kamera', en: 'no cameras yet' },
  ramaiJudul: { id: 'Tempat ramai di Indonesia', en: 'Busy places in Indonesia' },
  sering: { id: 'Sering dicari', en: 'Popular searches' },
  kembali: { id: 'Kembali', en: 'Back' },
  tutup: { id: 'Tutup', en: 'Close' },

  disekitar: { id: 'Di sekitar', en: 'Nearby' },
  terdekat: { id: 'Terdekat', en: 'Nearest' },
  pilihan: { id: 'Pilihan dunia', en: 'World picks' },
  macet: { id: 'Titik macet', en: 'Traffic spots' },
  alun: { id: 'Alun-alun', en: 'Town squares' },
  belanja: { id: 'Mal & pasar', en: 'Malls & markets' },
  wisata: { id: 'Wisata', en: 'Tourist spots' },
  stasiun: { id: 'Stasiun & terminal', en: 'Stations' },
  hanyaVideo: { id: 'Hanya video', en: 'Video only' },
  semua: { id: 'Semua', en: 'All' },
  video: { id: 'Video', en: 'Video' },
  langsung: { id: 'Langsung', en: 'Live' },
  foto: { id: 'Foto', en: 'Photo' },
  situsAsal: { id: 'Situs asal', en: 'Source site' },
  lalin: { id: 'Lalu lintas', en: 'Traffic' },
  lalinDi: { id: 'Lihat lalu lintas di {x}', en: 'See traffic at {x}' },
  lalinSumber: { id: 'Langsung dari Waze', en: 'Live from Waze' },
  lalinMuat: { id: 'Memuat peta Waze', en: 'Loading the Waze map' },
  bukaDi: { id: 'Buka di', en: 'Open in' },
  buka: { id: 'Buka {x}', en: 'Open {x}' },
  tambah: { id: 'Tonton berdampingan', en: 'Watch side by side' },
  sembunyikan: { id: 'Sembunyikan deretan kamera', en: 'Hide the camera strip' },
  tampilkan: { id: 'Tampilkan kamera', en: 'Show cameras' },
  sebelumnya: { id: 'Kamera sebelumnya', en: 'Previous cameras' },
  berikutnya: { id: 'Kamera berikutnya', en: 'More cameras' },
  belumAda: { id: 'Belum ada kamera di sini', en: 'No cameras here yet' },
  tanpaVideo: { id: 'Tidak ada video di sekitar sini', en: 'No video around here' },

  lapisan: { id: 'Lapisan', en: 'Layers' },
  rute: { id: 'Rute', en: 'Route' },
  lainnya: { id: 'Lainnya', en: 'More' },
  berita: { id: 'Berita intel', en: 'Intel feed' },
  pasar: { id: 'Pasar', en: 'Markets' },
  oi: { id: 'Asisten OI', en: 'OI assistant' },
  remote: { id: 'Perangkat Bluetooth', en: 'Bluetooth devices' },
  recon: { id: 'Recon', en: 'Recon' },
  bagikan: { id: 'Bagikan tampilan', en: 'Share this view' },
  bahasa: { id: 'Bahasa', en: 'Language' },
  tentang: { id: 'Tentang', en: 'About' },

  reconTerkunci: { id: 'Recon terkunci', en: 'Recon is locked' },
  reconTerbuka: { id: 'Recon terbuka', en: 'Recon is open' },
  reconMinta: { id: 'Masukkan password untuk membuka.', en: 'Enter the password to open it.' },
  reconSandi: { id: 'Password', en: 'Password' },
  reconBuka: { id: 'Buka', en: 'Open' },
  reconLihat: { id: 'Tampilkan password', en: 'Show password' },
  reconTutupi: { id: 'Sembunyikan password', en: 'Hide password' },
  reconPeriksa: { id: 'Memeriksa password', en: 'Checking the password' },
  reconSiapkan: { id: 'Menyiapkan alatnya', en: 'Getting the tools ready' },
  reconSalah: { id: 'Password salah. Coba lagi.', en: 'Wrong password. Try again.' },
  reconSisa: { id: 'Password salah, sisa {n} kali.', en: 'Wrong password. {n} tries left.' },
  reconSering: { id: 'Terlalu sering, tunggu {n} menit.', en: 'Too many tries, wait {n} min.' },
  reconRamai: { id: 'Sedang ramai. Coba lagi sebentar.', en: 'Busy right now. Try again shortly.' },
  reconBelum: { id: 'Password belum dipasang di server.', en: 'No password is set on the server yet.' },
  reconMati: { id: 'Sedang dimatikan.', en: 'Switched off for now.' },
  reconPutus: { id: 'Tidak tersambung. Coba lagi.', en: 'No connection. Try again.' },
  reconKunci: { id: 'Kunci Recon', en: 'Lock Recon' },

  tentangJudul: { id: 'Tentang CCTV Dunia', en: 'About CCTV Dunia' },
  tentangIsi: {
    id: 'Jendela ke {n} kamera publik di {m} negara: jalan raya, pantai, gunung, dan alun-alun, di satu globe. Ditambah pesawat, kapal, satelit, gempa, cuaca, dan berita.',
    en: 'A window onto {n} public cameras in {m} countries: roads, beaches, mountains, and squares, on one globe. Plus aircraft, ships, satellites, earthquakes, weather, and news.',
  },
  mesinJudul: { id: 'Mesin: OSIRIS', en: 'Engine: OSIRIS' },
  mesinIsi: {
    id: 'Data, peta, dan alatnya dikerjakan OSIRIS, proyek sumber terbuka (lisensi MIT) oleh simplifaisoul dan kontributornya. Kamera, peta, dan datanya ikut diperbarui otomatis; tampilannya milik situs ini.',
    en: 'The data, map, and tools come from OSIRIS, an open-source project (MIT licence) by simplifaisoul and contributors. Its cameras, map, and data update here automatically; the interface is this site’s own.',
  },
  versi: { id: 'Versi OSIRIS {x}', en: 'OSIRIS version {x}' },
  lihatKode: { id: 'Kode OSIRIS', en: 'OSIRIS source' },
  kodeSitus: { id: 'Kode situs ini', en: 'This site’s source' },
  gambarJudul: { id: 'Gambar kamera', en: 'Camera pictures' },
  gambarIsi: {
    id: 'Setiap gambar milik operator kameranya (dinas perhubungan, pemerintah kota, pengelola tempat) dan diputar dari alamat publik mereka. Situs ini tidak merekam atau menyimpannya.',
    en: 'Every picture belongs to its camera operator (transport agencies, city governments, venues) and plays from their public address. This site does not record or keep it.',
  },
  privasiJudul: { id: 'Privasi', en: 'Privacy' },
  privasiIsi: {
    id: 'Tanpa akun dan tanpa pelacak. Untuk tombol Dekat saya, alamat IP dikirim sekali ke layanan lokasi untuk menebak kota. Gambar kamera dimuat langsung dari situs operatornya. Kata di pencarian tempat dikirim ke layanan peta. Peta lalu lintas dimuat dari Waze, hanya saat Anda membukanya.',
    en: 'No account and no trackers. For the Near me button, your IP address is sent once to a location service to guess your city. Camera pictures load directly from their operators. What you type in the place search goes to a map service. The traffic map loads from Waze, only when you open it.',
  },
  indonesiaJudul: { id: 'Kamera Indonesia', en: 'Cameras in Indonesia' },
  indonesiaIsi: {
    id: 'Dari portal resmi pemerintah daerah, kepolisian, pengelola wisata, dan pengamatan gunung api, ditambah kanal YouTube langsung. Nama pemiliknya tertulis di tiap kamera.',
    en: 'From the official portals of local governments, police, tourist sites, and volcano monitoring, plus live YouTube channels. Each camera names its owner.',
  },
  petaJudul: { id: 'Data peta', en: 'Map data' },
  pintasan: { id: 'Tekan / untuk mencari dan ? untuk semua pintasan.', en: 'Press / to search and ? for every shortcut.' },
} as const satisfies Record<string, Record<Bahasa, string>>;

export type KunciTeks = keyof typeof TEKS;

const KUNCI = 'cctv-dunia.bahasa';
let kini: Bahasa = 'id';
let dibaca = false;
const pendengar = new Set<() => void>();

function baca(): Bahasa {
  if (!dibaca && typeof window !== 'undefined') {
    dibaca = true;
    let simpan: string | null = null;
    try { simpan = localStorage.getItem(KUNCI); } catch { /* penyimpanan diblokir */ }
    // Tanpa pilihan tersimpan: Indonesia untuk peramban berbahasa Indonesia atau Melayu, selain itu Inggris.
    kini = simpan === 'id' || simpan === 'en' ? simpan : /^(id|in|ms|jv|su)\b/i.test(navigator.language || 'id') ? 'id' : 'en';
  }
  return kini;
}

export function setBahasa(b: Bahasa) {
  baca();
  kini = b;
  try { localStorage.setItem(KUNCI, b); } catch { /* penyimpanan diblokir */ }
  pendengar.forEach(f => f());
}

export type Terjemah = (k: KunciTeks, isi?: Record<string, string | number>) => string;

export function useBahasa(): { bahasa: Bahasa; t: Terjemah; angka: (n: number) => string } {
  const bahasa = useSyncExternalStore(f => { pendengar.add(f); return () => { pendengar.delete(f); }; }, baca, () => 'id' as Bahasa);
  const t = useCallback<Terjemah>((k, isi) => TEKS[k][bahasa].replace(/\{(\w+)\}/g, (_, x: string) => String(isi?.[x] ?? '')), [bahasa]);
  const angka = useCallback((n: number) => n.toLocaleString(bahasa === 'id' ? 'id-ID' : 'en-US'), [bahasa]);
  return { bahasa, t, angka };
}
