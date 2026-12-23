/**
 * Tempat lapisan CCTV Dunia menyentuh kode OSIRIS. Dibaca alat/rakit.mjs.
 *
 * Tiap tambalan mencari satu jangkar (teks atau pola) yang harus ketemu tepat sekali. Yang `wajib` menggagalkan perakitan
 * bila jangkarnya hilang; sisanya dilewati dengan peringatan, dan bagian itu tampil seperti aslinya. Pilih jangkar yang
 * jarang berubah di hulu: impor, nama state, dan komentar bagian. Uji dengan `node alat/uji-tambalan.mjs`.
 */

const HALAMAN = 'src/app/page.tsx';
const PETA = 'src/components/OsirisMap.tsx';
const PENAMPIL = 'src/components/CameraViewer.tsx';
const PRATINJAU = 'src/components/CctvPreviews.tsx';
const RECON = 'src/components/OsintPanel.tsx';
const DAFTAR_KAMERA = 'src/app/api/cctv/route.ts';

/** Memberi nama (data-cd) pada elemen pertama sesudah satu komentar, supaya gaya.css bisa memegangnya. */
const namai = (komentar, nama) => ({
  berkas: PENAMPIL, nama: `penanda ${nama}`,
  cari: new RegExp(`(\\{/\\* ${komentar} \\*/\\}\\s*(?:\\{[^<>{}]*&&\\s*)?<div )`), ganti: `$1data-cd="${nama}" `,
});

/** Menyisipkan impor tepat sebelum impor pertama berkasnya, apa pun yang ada di atasnya ('use client', komentar). */
const impor = (berkas, nama, baris) => ({ berkas, nama, wajib: true, cari: /^((?:(?!import\b)[^\n]*\n)*)(?=import\b)/, ganti: `$1${baris}\n` });

export const TAMBALAN = [
  // ── Halaman utama ──
  impor(HALAMAN, 'impor CCTV Dunia', "import CctvDunia, { cdMendarat, useLapisanCd } from '@/cctv-dunia/CctvDunia';"),
  {
    berkas: HALAMAN, nama: 'pasang CCTV Dunia', wajib: true, cari: /\n( *)<\/main>\s*\);\s*\}\s*$/,
    ganti: `
      <CctvDunia
        kamera={data.cameras} pusat={mapCenter} zoom={mapView.zoom} satelit={mapStyle === 'satellite'} terbangKe={setFlyToLocation}
        dinding={cameraWall} buka={openCameras} tutup={closeCamera} takMuat={wallNotice}
        hp={isMobile} tampil={revealed} panelHp={mobilePanel} setPanelHp={setMobilePanel}
        rute={showDirections} setRute={setShowDirections} navigasi={Boolean(navSession)} cariAsli={showDesktopSearch} setCariAsli={setShowDesktopSearch}
        tambahKamera={k => { dataRef.current = { ...dataRef.current, cameras: mergeCameraCatalog(dataRef.current.cameras ?? [], k) }; setDataVersion(v => v + 1); }}
      />
    </main>
  );
}
`,
  },
  { berkas: HALAMAN, nama: 'lapisan awal', cari: 'const [activeLayers, setActiveLayers] = useState({', ganti: 'const [activeLayers, setActiveLayers] = useLapisanCd({' },
  { berkas: HALAMAN, nama: 'pendaratan', cari: /(setFlyToLocation\(\{ \.\.\.homeLocation,[^;]*\);)/, ganti: 'if (!cdMendarat(homeLocation)) $1' },
  // Pembuka asli paling cepat 2,7 detik; di sini secepat petanya siap.
  { berkas: HALAMAN, nama: 'pembuka 1', cari: /(setSplashStage\(s => Math\.max\(s, 1\)\)), \d+\)/, ganti: '$1, 150)' },
  { berkas: HALAMAN, nama: 'pembuka 2', cari: /(setSplashStage\(s => Math\.max\(s, 2\)\)), \d+\)/, ganti: '$1, 500)' },
  { berkas: HALAMAN, nama: 'pembuka 3', cari: /(setTimeout\(\(\) => setSplashStage\(3\)), \d+\)/, ganti: '$1, 60)' },
  { berkas: HALAMAN, nama: 'pembuka 4', cari: /(\/\/ Long enough to read SYSTEM READY[^\n]*\n\s*const t = setTimeout\(\(\) => setShowSplash\(false\)), \d+\)/, ganti: '$1, 60)' },

  // ── Peta ──
  impor(PETA, 'impor peta', "import { daftarkanPeta } from '@/cctv-dunia/peta';"),
  {
    berkas: PETA, nama: 'sambungan peta', wajib: true,
    cari: [/if \(process\.env\.NODE_ENV === 'development'\) \(window as any\)\.__osirisMap = map;/, /(\n\s*)(mapRef\.current = map;)/],
    ganti: (...a) => (a[0].includes('__osirisMap') ? 'daftarkanPeta(map);' : `${a[1]}${a[2]}${a[1]}daftarkanPeta(map);`),
  },

  // Pratinjau di peta memakai pengaturan kartu (bingkai.ts): mulai dari mutu terendah dan tampil sebelum segmennya selesai diunduh.
  // Aslinya 5 MB per kamera Yogyakarta, dan empat sekaligus menghabiskan jalur yang juga dipakai kartu di bawahnya.
  { berkas: PRATINJAU, nama: 'pratinjau peta ringan', cari: 'new Hls({ enableWorker: false, maxBufferLength: 6 })', ganti: 'new Hls({ enableWorker: false, maxBufferLength: 3, maxMaxBufferLength: 6, startLevel: 0, progressive: true, capLevelToPlayerSize: true })' },
  { berkas: PRATINJAU, nama: 'pratinjau peta di HP', cari: 'const MAX_VIDEO_TILES = 4;', ganti: "const MAX_VIDEO_TILES = typeof window !== 'undefined' && window.innerWidth < 768 ? 2 : 4;" },

  // Belasan ribu satelit menutupi kamera di bawahnya. Titiknya dikecilkan; yang bisa diklik tetap seluas aslinya.
  { berkas: 'src/lib/satellite-layer.ts', nama: 'titik satelit halus', cari: /(clamp\(a_size \* 260\.0 \/ max\(clip\.w, 0\.0001\), )2\.5(, 16\.0\);)(?=\s*\/\/ One satellite)/, ganti: (...a) => `${a[1]}1.5${a[2]}` },

  // ── Penampil dan dinding kamera ──
  namai('Tactical Grid Overlay on background', 'kisi'), namai('Top Meta Bar', 'meta'), namai('Main Title Bar', 'judul'), namai('Camera Feed', 'gambar'),
  namai('Tactical CRT Overlay', 'crt'), namai('Tactical Crosshairs', 'bidik'), namai('Advanced Tactical Footer', 'kaki'), namai('Animated data stream bar', 'alir'),
  // Segmen diputar sambil diunduh: kamera Yogyakarta mulai dalam 3 detik, bukan 19 (diuji di 20 host, tidak ada macet tambahan).
  { berkas: PENAMPIL, nama: 'siaran bertahap', cari: 'new Hls({ enableWorker: false })', ganti: 'new Hls({ enableWorker: false, progressive: true })' },

  // Siaran yang tidak boleh dibaca JavaScript (tanpa CORS) masih bisa diputar pemutar bawaan peramban. Tanpa ini ratusan kamera
  // kota di Indonesia hanya menampilkan galat.
  impor(PENAMPIL, 'impor pemutar', "import { putarAsli, siaranLuar } from '@/cctv-dunia/pemutar';"),
  {
    berkas: PENAMPIL, nama: 'pemutar bawaan bila siarannya tanpa CORS', cari: /(hls\.on\(Hls\.Events\.ERROR, \(\w+, (\w+)\) => \{\s*)if \(\2\.fatal\) setError\(true\);/,
    ganti: '$1if ($2.fatal && !putarAsli(hls, videoRef.current, camera.stream_url, () => setLoading(false), () => setError(true))) setError(true);',
  },
  // Kanal YouTube yang melarang pemutaran di situs lain: gambarnya di sini, siarannya lewat tombol ke YouTube.
  { berkas: PENAMPIL, nama: 'tombol siaran di YouTube', cari: 'const watchLiveUrl = liveFeedAtSource(camera);', ganti: 'const watchLiveUrl = liveFeedAtSource(camera) ?? siaranLuar(camera);' },

  // ── Kamera Indonesia dari portal resminya (indonesia-server.ts). Bila tambalan ini luput, kameranya tetap masuk lewat indonesia.ts. ──
  {
    berkas: DAFTAR_KAMERA, nama: 'wilayah Indonesia', cari: /(const RAW_REGION_FETCHERS: Record<string, RegionFetcher> = \{\r?\n)/,
    ganti: "$1  'indonesia': () => import('@/cctv-dunia/indonesia-server').then(m => m.kameraIndonesia()),\n",
  },

  {
    berkas: 'src/lib/camera-catalog.ts', nama: 'siaran kembar', cari: /^([\s\S]*)return \[\.\.\.merged\.values\(\)\];/,
    ganti: "import { tanpaKembar } from '@/cctv-dunia/kamera';\n$1return tanpaKembar([...merged.values()]);",
  },

  // ── RECON ──
  // Halaman memasang pintunya (Recon.tsx); panelnya sendiri baru diambil sesudah passwordnya dikirim. Kalau tambalan ini hilang panelnya
  // tampil tanpa pintu, dan semua alatnya hanya dijawab "terkunci" oleh middleware.ts.
  { berkas: HALAMAN, nama: 'kunci RECON', wajib: true, cari: "import('@/components/OsintPanel')", ganti: "import('@/cctv-dunia/Recon')" },
  // Asisten OI punya alat RECON yang sama. Satu di antaranya bertanya langsung dari peramban; lewat server kita, ikut terkunci.
  { berkas: 'src/lib/oi/assist/recon.ts', nama: 'kebocoran data lewat pintu RECON', cari: /`https:\/\/api\.xposedornot\.com\/v1\/breach-analytics\?email=\$\{t\}`, external: true/, ganti: '`/api/osint/leaks?email=${t}`' },
  // Di HP, OSIRIS tidak meneruskan letak hasilnya ke peta, jadi "Lokasi IP saya" selalu gagal di sana.
  {
    berkas: HALAMAN, nama: 'letak hasil RECON di HP', cari: /(<OsintPanel isOpen=\{true\}[^\n]*isMobile=\{true\}[^\n]*?) \/>/,
    ganti: `$1 onScanGeolocate={(sasaran, d) => {
                        setScanTargets(lama => [{ id: sasaran, timestamp: Date.now(), ...d }, ...lama.filter(x => x.id !== sasaran)].slice(0, 10));
                        setFlyToLocation({ lat: d.lat, lng: d.lng, ts: Date.now() });
                        if (d.type === 'self_track') setMobilePanel(null);
                      }} />`,
  },
  // rdap.org menolak nama program bawaan Node, jadi data pendaftaran domain selalu kosong. Namanya disamakan dengan rute OSINT lain.
  { berkas: 'src/app/api/osint/whois/route.ts', nama: 'data pendaftaran domain', cari: /(rdap\.org\/domain\/[^;]*?headers: \{ )(?='Accept')/, ganti: "$1'User-Agent': 'Osiris-OSINT/3.0', " },
  // Sejak sumber BGP lama tutup, daftar rentangnya kosong dan pemilik jaringannya ikut tidak tampil.
  { berkas: RECON, nama: 'pemilik jaringan di hasil BGP', cari: 'r.ip.prefixes?.map((p: any, i: number) => (', ganti: '(r.ip.prefixes?.length ? r.ip.prefixes : r.ip.asn ? [r.ip] : []).map((p: any, i: number) => (' },
  // Hasil SSL menulis semua keterangannya dua kali; yang kedua cukup sisanya.
  { berkas: RECON, nama: 'hasil SSL sekali saja', cari: /(<ResultRow label="SANs"[^\n]*\n\s*)\{renderFallback\(\)\}/, ganti: "$1{renderFallbackExcluding(['target', 'protocol', 'tls_version', 'cipher', 'cipher_suite', 'valid', 'issuer', 'subject', 'expires', 'not_after', 'sans', 'timestamp', 'cached'])}" },

  // Dokumentasi API tidak dipasang di sini, jadi kalimat yang mengantar ke sana ikut dilepas (tautannya sendiri disembunyikan gaya.css).
  { berkas: 'src/components/oi/engine.tsx', nama: 'ajakan ke dokumentasi API', cari: /; also on the\{' '\}\s*<a href="\/docs[^>]*>[^<]*<\/a>/, ganti: '' },
  // Huruf dari server sendiri, bukan Google Fonts.
  { berkas: 'src/app/globals.css', nama: 'huruf Google', cari: /^@import url\(['"]https:\/\/fonts\.googleapis\.com[^\n]*\n/, ganti: '' },
];

/** Sidik jari berkas OSIRIS yang kita ganti utuh (lapisan/ganti/). Bila hulunya berubah, perakitan memberi tahu untuk ditinjau. */
export const DITINJAU = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./ditinjau.json', import.meta.url), 'utf8'));

export const CSS = { ke: 'src/app/globals.css', dari: ['src/cctv-dunia/gaya.css'] };
