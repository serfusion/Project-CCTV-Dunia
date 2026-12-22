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
  // Recon: tombol dan pintasannya hanya hidup bila server menyalakannya (CCTV_RECON=1).
  { berkas: HALAMAN, nama: 'tombol recon', cari: /<div (className="relative group">\s*<button onClick=\{\(\) => \{ setShowIntel\(!showIntel\))/, ganti: '<div data-cd="recon" $1' },
  { berkas: HALAMAN, nama: 'pintasan recon', cari: "if (e.key === 'i') setShowIntel", ganti: "if (e.key === 'i' && document.documentElement.hasAttribute('data-cd-recon')) setShowIntel" },

  // ── Peta ──
  impor(PETA, 'impor peta', "import { daftarkanPeta } from '@/cctv-dunia/peta';"),
  {
    berkas: PETA, nama: 'sambungan peta', wajib: true,
    cari: [/if \(process\.env\.NODE_ENV === 'development'\) \(window as any\)\.__osirisMap = map;/, /(\n\s*)(mapRef\.current = map;)/],
    ganti: (...a) => (a[0].includes('__osirisMap') ? 'daftarkanPeta(map);' : `${a[1]}${a[2]}${a[1]}daftarkanPeta(map);`),
  },

  // ── Penampil dan dinding kamera ──
  namai('Tactical Grid Overlay on background', 'kisi'), namai('Top Meta Bar', 'meta'), namai('Main Title Bar', 'judul'), namai('Camera Feed', 'gambar'),
  namai('Tactical CRT Overlay', 'crt'), namai('Tactical Crosshairs', 'bidik'), namai('Advanced Tactical Footer', 'kaki'), namai('Animated data stream bar', 'alir'),
  // Segmen diputar sambil diunduh: kamera Yogyakarta mulai dalam 3 detik, bukan 19 (diuji di 20 host, tidak ada macet tambahan).
  { berkas: PENAMPIL, nama: 'siaran bertahap', cari: 'new Hls({ enableWorker: false })', ganti: 'new Hls({ enableWorker: false, progressive: true })' },

  // Huruf dari server sendiri, bukan Google Fonts.
  { berkas: 'src/app/globals.css', nama: 'huruf Google', cari: /^@import url\(['"]https:\/\/fonts\.googleapis\.com[^\n]*\n/, ganti: '' },
];

/** Sidik jari berkas OSIRIS yang kita ganti utuh (lapisan/ganti/). Bila hulunya berubah, perakitan memberi tahu untuk ditinjau. */
export const DITINJAU = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./ditinjau.json', import.meta.url), 'utf8'));

export const CSS = { ke: 'src/app/globals.css', dari: ['src/cctv-dunia/gaya.css'] };
