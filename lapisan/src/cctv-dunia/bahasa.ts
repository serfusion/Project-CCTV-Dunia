/** Teks tampilan CCTV Dunia dalam dua bahasa. Teks milik OSIRIS sendiri diterjemahkan di terjemah.ts. */
import { useCallback, useSyncExternalStore } from 'react';

export type Bahasa = 'id' | 'en';

const TEKS = {
  tagline: { id: 'Kamera langsung dari seluruh dunia', en: 'Live cameras from around the world' },
  oleh: { id: 'dengan mesin OSIRIS', en: 'powered by OSIRIS' },

  memuat: { id: 'Memuat kamera', en: 'Loading cameras' },
  kamera: { id: 'kamera', en: 'cameras' },
  negaraN: { id: 'negara', en: 'countries' },
  menuju: { id: 'Menuju {x}', en: 'Going to {x}' },
  penuh: { id: 'Maksimal {n} kamera', en: '{n} cameras at most' },
  lokasiDitolak: { id: 'Lokasi tidak diizinkan', en: 'Location not allowed' },
  mencariLokasi: { id: 'Mencari lokasi Anda', en: 'Finding you' },
  gagalMuat: { id: 'Kamera belum termuat', en: 'Cameras not loaded yet' },
  laut: { id: 'Laut lepas', en: 'Open sea' },

  jelajah: { id: 'Jelajah', en: 'Explore' },
  cari: { id: 'Cari kamera, kota, atau tempat', en: 'Search cameras, cities, or places' },
  bersihkan: { id: 'Kosongkan pencarian', en: 'Clear search' },
  dekatSaya: { id: 'Dekat saya', en: 'Near me' },
  seluruhDunia: { id: 'Seluruh dunia', en: 'Whole world' },
  acak: { id: 'Acak', en: 'Surprise me' },
  negara: { id: 'Negara', en: 'Countries' },
  kota: { id: 'Kota', en: 'Cities' },
  tempat: { id: 'Tempat', en: 'Places' },
  hasilKamera: { id: 'Kamera', en: 'Cameras' },
  tidakAda: { id: 'Tidak ada yang cocok dengan “{x}”.', en: 'Nothing matches “{x}”.' },
  tidakAdaSaran: { id: 'Coba nama kota, jalan, atau negara.', en: 'Try a city, street, or country.' },
  kembali: { id: 'Kembali', en: 'Back' },
  tutup: { id: 'Tutup', en: 'Close' },

  disekitar: { id: 'Kamera di sekitar', en: 'Cameras nearby' },
  terdekat: { id: 'Kamera terdekat', en: 'Nearest cameras' },
  pilihan: { id: 'Pilihan dunia hari ini', en: 'World picks of the day' },
  semua: { id: 'Semua', en: 'All' },
  video: { id: 'Video', en: 'Video' },
  langsung: { id: 'Langsung', en: 'Live' },
  foto: { id: 'Foto', en: 'Photo' },
  situsAsal: { id: 'Situs asal', en: 'Source site' },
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
  token: { id: 'Grafik $OSIRIS', en: '$OSIRIS chart' },
  dukung: { id: 'Dukung OSIRIS', en: 'Support OSIRIS' },
  dokumentasi: { id: 'Dokumentasi API', en: 'API docs' },
  privasiOsiris: { id: 'Privasi OSIRIS', en: 'OSIRIS privacy' },
  bahasa: { id: 'Bahasa', en: 'Language' },
  tentang: { id: 'Tentang', en: 'About' },

  tentangJudul: { id: 'Tentang CCTV Dunia', en: 'About CCTV Dunia' },
  tentangIsi: {
    id: 'Jendela ke {n} kamera publik di {m} negara: jalan raya, pantai, gunung, dan alun-alun, di satu globe. Ditambah pesawat, kapal, satelit, gempa, cuaca, berita, dan alat Recon.',
    en: 'A window onto {n} public cameras in {m} countries: roads, beaches, mountains, and squares, on one globe. Plus aircraft, ships, satellites, earthquakes, weather, news, and the Recon tools.',
  },
  mesinJudul: { id: 'Mesin: OSIRIS', en: 'Engine: OSIRIS' },
  mesinIsi: {
    id: 'Data, peta, dan alatnya dikerjakan OSIRIS, proyek sumber terbuka (lisensi MIT) oleh simplifaisoul dan kontributornya. Semua fiturnya terpasang di sini dan ikut diperbarui otomatis; yang diganti hanya tampilannya.',
    en: 'The data, map, and tools come from OSIRIS, an open-source project (MIT licence) by simplifaisoul and contributors. All of its features are here and update automatically; only the interface is different.',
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
    id: 'Tanpa akun dan tanpa pelacak. Untuk tombol Dekat saya, alamat IP dikirim sekali ke layanan lokasi untuk menebak kota. Gambar kamera dimuat langsung dari situs operatornya. Kata di pencarian tempat dikirim ke layanan peta. Yang Anda periksa di Recon dikirim ke layanan yang menjawabnya, misalnya Shodan atau WHOIS.',
    en: 'No account and no trackers. For the Near me button, your IP address is sent once to a location service to guess your city. Camera pictures load directly from their operators. What you type in the place search goes to a map service. What you check in Recon goes to the service that answers it, such as Shodan or WHOIS.',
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
