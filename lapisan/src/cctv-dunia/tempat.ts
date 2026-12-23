/**
 * Mencari daerah di Indonesia tanpa menunggu internet: 10 ribu nama daerah (daerah-id.json, dibuat alat/daerah.mjs dari GeoNames)
 * dan titik ramai (titik.ts). Salah satu huruf, singkatan, dan ejaan lain tetap ketemu, dan tiap hasil tahu berapa kamera di
 * dekatnya. Desa, kampung, jalan, mal, stasiun, pantai, dan gunung selebihnya dicari server sendiri (kampung.ts). Nama lain (luar
 * negeri, toko, alamat) tetap lewat pencarian daring OSIRIS.
 */
import { jarak, polos, terdekat, type Dekat, type Indeks, type Tujuan } from './kamera';
import { daftarTitik, radiusTitik, type Kategori } from './titik';

type JenisServer = 'kelurahan' | 'kampung' | 'alam' | 'jalan' | 'simpang' | 'belanja' | 'stasiun' | 'wisata' | 'gedung';
export type JenisTempat = 'titik' | 'provinsi' | 'kota' | 'kabupaten' | 'ibukota' | 'kecamatan' | JenisServer;
/** Golongan di kampung-id.gz (GeoNames) dan tempat-id.gz (OpenStreetMap). */
const GOLONGAN = { d: 'kelurahan', k: 'kampung', a: 'alam', s: 'gedung', r: 'kampung', j: 'jalan', n: 'jalan', x: 'simpang', m: 'belanja', t: 'stasiun', w: 'wisata', g: 'gedung' } as const satisfies Record<string, JenisServer>;
/** Satu jawaban /api/cd/daerah. */
export interface KampungMentah { nama: string; bawah: string; lat: number; lng: number; gol: keyof typeof GOLONGAN; nilai: number; persis?: true; kira?: true }
interface Catatan { nama: string; bawah: string; lat: number; lng: number; jenis: JenisTempat; zoom?: number; kat?: Kategori; sebutan: string[] }
export interface Tempat extends Omit<Catatan, 'sebutan' | 'zoom'> { zoom: number; /** Kamera di dalam daerahnya. */ jumlah: number; /** Jarak ke kamera terdekat. */ km: number; /** Ketemu lewat ejaan yang mirip, bukan yang sama. */ kira: boolean; /** Namanya sama persis dengan yang dicari. */ persis: boolean }

/** Bobot saat namanya sama kuat, zoom saat mendarat, dan jangkauan daerahnya dalam kilometer. */
const JENIS: Record<JenisTempat, { bobot: number; zoom: number; radius: number }> = {
  titik: { bobot: 10, zoom: 15, radius: 1.5 }, kota: { bobot: 9, zoom: 12, radius: 10 }, ibukota: { bobot: 8, zoom: 13, radius: 6 }, kabupaten: { bobot: 4, zoom: 10.8, radius: 20 },
  provinsi: { bobot: 6, zoom: 8.2, radius: 90 }, kecamatan: { bobot: 5, zoom: 13, radius: 5 }, kelurahan: { bobot: 2, zoom: 14.2, radius: 2.5 },
  kampung: { bobot: 0, zoom: 14.4, radius: 2 }, alam: { bobot: 0, zoom: 13.2, radius: 4 }, wisata: { bobot: 0, zoom: 14.4, radius: 2.5 },
  jalan: { bobot: 0, zoom: 14.6, radius: 1.5 }, simpang: { bobot: 0, zoom: 15.4, radius: 1 }, belanja: { bobot: 0, zoom: 15.2, radius: 1.2 }, stasiun: { bobot: 0, zoom: 15, radius: 1.2 }, gedung: { bobot: 0, zoom: 15, radius: 1.2 },
};
const HURUF: Record<string, JenisTempat> = { p: 'provinsi', k: 'kota', b: 'kabupaten', i: 'ibukota', c: 'kecamatan', l: 'kelurahan' };

/* ── Ejaan ── */

const SINONIM: Record<string, string> = {
  persimpangan: 'simpang', perempatan: 'simpang', prapatan: 'simpang', pertigaan: 'simpang', simpangan: 'simpang', simp: 'simpang', sp: 'simpang', bunderan: 'bundaran',
  mall: 'mal', plasa: 'plaza', station: 'stasiun', airport: 'bandara', beach: 'pantai', temple: 'candi', gn: 'gunung', gng: 'gunung', pel: 'pelabuhan', alunalun: 'alun alun', alun2: 'alun alun',
  jogja: 'yogyakarta', jogjakarta: 'yogyakarta', yogya: 'yogyakarta', djogja: 'yogyakarta', diy: 'yogyakarta', solo: 'surakarta', dki: 'jakarta',
  jkt: 'jakarta', bdg: 'bandung', sby: 'surabaya', smg: 'semarang', mlg: 'malang', bks: 'bekasi', tng: 'tangerang', dps: 'denpasar', mdn: 'medan', mks: 'makassar', plg: 'palembang', ujungpandang: 'makassar',
  jaksel: 'jakarta selatan', jakbar: 'jakarta barat', jaktim: 'jakarta timur', jakut: 'jakarta utara', jakpus: 'jakarta pusat', tangsel: 'tangerang selatan',
  jabar: 'jawa barat', jateng: 'jawa tengah', jatim: 'jawa timur', sumut: 'sumatera utara', sumbar: 'sumatera barat', sumsel: 'sumatera selatan', kalbar: 'kalimantan barat', kalsel: 'kalimantan selatan', kaltim: 'kalimantan timur',
  kalteng: 'kalimantan tengah', sulsel: 'sulawesi selatan', sulut: 'sulawesi utara', sulteng: 'sulawesi tengah', ntb: 'nusa tenggara barat', ntt: 'nusa tenggara timur', palabuhanratu: 'pelabuhanratu', perahu: 'parahu',
  jakal: 'jalan kaliurang', suhat: 'soekarno hatta', soehat: 'soekarno hatta',
};
/** Kata yang boleh tidak ada di namanya: "cctv macet di puncak" sama dengan "puncak". */
const ISIAN = new Set('cctv kamera cam webcam macet kemacetan lalu lintas lalin arus kondisi keadaan pantau cek lihat di ke dari arah dan yang ada jalan jl jln live langsung sekitar dekat depan daerah kota kabupaten kab kecamatan kec kelurahan kel desa provinsi prov wisata tempat lokasi area kawasan wilayah hari ini sekarang indonesia'.split(' '));

/** Ejaan baku satu kata beserta ejaan lainnya, untuk dicocokkan dengan nama yang ditulis apa adanya. */
export const ejaanLain = (k: string): string[] => [k, ...Object.keys(SINONIM).filter(x => SINONIM[x] === k)];

/** Ejaan yang disamakan: huruf kecil, tanpa tanda baca, singkatan dan nama lain diganti. */
export const rapi = (s: string) => polos(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(k => SINONIM[k] ?? k).join(' ');

/** Yang dicari jelas nama jalan: "jl kaliurang", "jalan sudirman", "jakal". */
export const mauJalan = (s: string) => /(?:^| )(?:jalan|jln|jl) \S/.test(rapi(s));

/** Tanpa kata pengisi: "cctv macet di puncak" menjadi "puncak". */
export const inti = (s: string) => { const k = rapi(s).split(' '), p = k.filter(x => !ISIAN.has(x)); return (p.length ? p : k).join(' '); };

/** Dari yang senama, yang di kota besar biasanya yang dicari ("cawang", "jalan thamrin"), walau di sana kameranya sedikit. */
export const kotaBesar = (bawah: string) => (/\bJakarta\b/.test(bawah) ? 10 : /^Kota (?:Surabaya|Bandung|Medan|Semarang|Makassar|Yogyakarta|Denpasar)\b/.test(bawah) ? 4 : 0);

/** Sama kecuali satu huruf: tertukar, lebih, kurang, atau dua huruf yang terbalik. */
export function mirip(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const sisa = (x: number, y: number) => a.slice(x) === b.slice(y);
  return sisa(i + 1, i + 1) || sisa(i + 1, i) || sisa(i, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && sisa(i + 2, i + 2));
}

/* ── Daftar ── */

interface Daftar { isi: Catatan[]; induk: Map<string, string>; kata: Map<string, number[]>; urut: string[] }
let daftar: Daftar | null = null, unduhan: Promise<void> | null = null;

function susun(isi: Catatan[]): Daftar {
  const kata = new Map<string, number[]>(), induk = new Map<string, string>();
  isi.forEach((c, i) => {
    if (!induk.has(c.bawah)) induk.set(c.bawah, ` ${rapi(c.bawah)}`);
    for (const k of new Set(c.sebutan.flatMap(s => s.split(' ')))) { const d = kata.get(k); if (d) d.push(i); else kata.set(k, [i]); }
  });
  return { isi, induk, kata, urut: [...kata.keys()].sort() };
}
const dariTitik = (): Catatan[] => daftarTitik().map(t => ({ nama: t.nama, bawah: t.kota, lat: t.lat, lng: t.lng, jenis: 'titik', zoom: t.zoom, kat: t.kat[0], sebutan: [t.nama, ...t.lain].map(rapi) }));

/** Mengunduh dan menyusun daftarnya, sekali. Dipanggil saat pencarian dibuka atau peramban sedang senggang. */
export function siapkanTempat(): Promise<void> {
  daftar ??= susun(dariTitik());
  return (unduhan ??= fetch('/cctv-dunia/daerah-id.json').then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<{ induk: string[]; isi: string }>; }).then(({ induk, isi }) => {
    const daerah = isi.split(';').filter(Boolean).map((b): Catatan => {
      const [nama, n, lat, lng, j] = b.split('|');
      // Nama wilayahnya ditulis lengkap: "Kota Bogor" dan "Kabupaten Bogor" adalah dua tempat.
      const jenis = HURUF[j], lengkap = jenis === 'kabupaten' && !/^Kabupaten/.test(nama) ? `Kabupaten ${nama}` : nama;
      return { nama: lengkap === 'Kota Surakarta' ? 'Kota Surakarta (Solo)' : lengkap, bawah: induk[+n] ?? '', lat: +lat / 1000, lng: +lng / 1000, jenis, sebutan: [rapi(nama.replace(/^(?:Kota|Kabupaten) (?=\S)/, '')), ...(/^Kota /.test(nama) ? [rapi(nama)] : [])] };
    });
    daftar = susun([...dariTitik(), ...daerah]);
  }).catch(e => { unduhan = null; throw e; }));
}

/** Nomor pertama di daftar terurut yang tidak lebih kecil dari `k`. */
function mulaiDari(urut: string[], k: string): number {
  let a = 0, b = urut.length;
  while (a < b) { const t = (a + b) >> 1; if (urut[t] < k) a = t + 1; else b = t; }
  return a;
}

/** Seberapa cocok satu kata dengan nama tiap tempat: 1 persis, 0,6–1 awalannya, 0,5 salah satu huruf. */
function cocok(d: Daftar, k: string): Map<number, number> {
  const hasil = new Map<number, number>();
  const catat = (kata: string, nilai: number) => { for (const i of d.kata.get(kata)!) if ((hasil.get(i) ?? 0) < nilai) hasil.set(i, nilai); };
  for (let i = mulaiDari(d.urut, k); i < d.urut.length && d.urut[i].startsWith(k); i++) catat(d.urut[i], d.urut[i] === k ? 1 : 0.6 + 0.35 * (k.length / d.urut[i].length));
  if (!hasil.size && k.length >= 5) for (const w of d.urut) if (w[0] === k[0] && (mirip(k, w) || (k.length > 5 && mirip(k, w.slice(0, k.length))))) catat(w, 0.5);
  return hasil;
}

/** Kategori yang dimaksud bila yang diketik hanya jenis tempatnya: "macet", "alun-alun", "mall". */
export function kategoriDari(q: string): Kategori | null {
  const k = rapi(q);
  return /^(?:titik |daerah |cek |info )?(?:macet|kemacetan|lalu lintas|lalin)$/.test(k) ? 'macet' : /^alun(?: alun)?$/.test(k) ? 'alun' : /^(?:mal|pasar|pusat perbelanjaan)$/.test(k) ? 'belanja'
    : /^(?:tempat )?(?:wisata|liburan|pantai)$/.test(k) ? 'wisata' : /^(?:stasiun|terminal|pelabuhan|bandara)$/.test(k) ? 'stasiun' : null;
}

/** Banyaknya kamera dalam `radius` kilometer, dan jarak ke yang terdekat. */
function hitungKamera(ix: Indeks | null, lat: number, lng: number, radius: number): { jumlah: number; km: number } {
  const kx = Math.cos((lat * Math.PI) / 180), r2 = (radius / 111.2) ** 2;
  let jumlah = 0, dekat2 = Infinity;
  for (const i of ix?.perNegara.get('ID') ?? []) {
    if (ix!.jenis[i] === 2) continue;
    const dy = ix!.lat[i] - lat, dx = (ix!.lng[i] - lng) * kx, d2 = dx * dx + dy * dy;
    if (d2 < r2) jumlah++;
    if (d2 < dekat2) dekat2 = d2;
  }
  return { jumlah, km: Math.sqrt(dekat2) * 111.2 };
}

/** Tempat yang paling cocok lebih dulu. `dekat`: pusat peta bila pengunjung sedang melihat satu daerah. */
export function cariTempat(ix: Indeks | null, q: string, n: number, dekat?: { lat: number; lng: number } | null): Tempat[] {
  const d = daftar ?? (daftar = susun(dariTitik()));
  const tanya = rapi(q), semua = [...new Set(tanya.split(' ').filter(Boolean))];
  if (tanya.length < 2) return [];
  const pokok = semua.filter(k => !ISIAN.has(k)), wajib = pokok.length ? pokok : semua;
  // "macet" saja bukan nama tempat: yang dimaksud pilihannya (kategoriDari).
  if (!pokok.length && kategoriDari(q)) return [];
  const perKata = new Map(semua.map(k => [k, cocok(d, k)]));
  const diInduk = new Map<string, boolean>();
  const cocokInduk = (k: string, bawah: string) => { const kunci = `${k}|${bawah}`; let ya = diInduk.get(kunci); if (ya === undefined) diInduk.set(kunci, (ya = d.induk.get(bawah)!.includes(` ${k}`))); return ya; };

  const calon = new Map<number, number>(), pas = new Set<number>(), pokoknya = wajib.join(' ');
  for (const k of wajib) for (const i of perKata.get(k)!.keys()) {
    if (calon.has(i)) continue;
    const c = d.isi[i];
    let jumlah = 0, sah = true, dariNama = 0;
    const milik: string[] = [];
    for (const w of wajib) {
      const v = perKata.get(w)!.get(i);
      if (v !== undefined) { jumlah += v; dariNama++; milik.push(w); } else if (cocokInduk(w, c.bawah)) jumlah += 0.45; else { sah = false; break; }
    }
    if (!sah) { calon.set(i, -1); continue; }
    // "cibodas tangerang": yang bernama Cibodas, di Tangerang.
    const persis = c.sebutan.some(s => s === tanya || s === pokoknya || s === milik.join(' ')), awal = c.sebutan.some(s => s.startsWith(tanya) || s.startsWith(pokoknya));
    if (persis) pas.add(i);
    const bonus = semua.filter(w => !wajib.includes(w) && perKata.get(w)!.get(i) === 1).length * 6;
    calon.set(i, (jumlah / wajib.length) * 40 + (persis ? 34 : awal ? 14 : 0) + bonus + (dariNama === wajib.length ? 4 : 0) - (c.sebutan[0].split(' ').length - 1) * 0.8 + JENIS[c.jenis].bobot);
  }

  const kira = wajib.some(k => Math.max(0, ...perKata.get(k)!.values()) === 0.5);
  const teratas = [...calon].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([i, v]) => ({ c: d.isi[i], v, persis: pas.has(i) }));
  const lengkap = teratas.map(({ c, v, persis }) => {
    const { zoom } = JENIS[c.jenis], { jumlah, km } = hitungKamera(ix, c.lat, c.lng, c.jenis === 'titik' ? radiusTitik(c.zoom ?? 15) : JENIS[c.jenis].radius);
    const sini = dekat ? Math.max(0, 8 - jarak(dekat.lat, dekat.lng, c.lat, c.lng) / 15) : 0;
    const { sebutan: _, ...isi } = c;
    return { v: v + Math.min(14, 2.2 * Math.log2(1 + jumlah)) + sini + (/^(?:Kota|Jakarta) /.test(c.bawah) ? 2 : 0), t: { ...isi, zoom: c.zoom ?? zoom, jumlah, km, kira, persis } satisfies Tempat };
  }).sort((a, b) => b.v - a.v);

  const hasil: Tempat[] = [], kunci: { nama: string; t: Tempat }[] = [];
  for (const { t } of lengkap) {
    const nama = rapi(t.nama.replace(/^(?:Kota|Kabupaten) (?=\S)/, ''));
    // Ibu kota kabupaten dan kecamatannya sering bernama sama di tempat yang sama: cukup satu.
    if (kunci.some(k => k.nama === nama && jarak(k.t.lat, k.t.lng, t.lat, t.lng) < 9 && (t.jenis !== 'kabupaten' && t.jenis !== 'kota' || k.t.jenis === t.jenis))) continue;
    kunci.push({ nama, t }); hasil.push(t);
    if (hasil.length >= n) break;
  }
  return hasil;
}

/** Jawaban server dilengkapi kameranya; yang sudah ada di daftar sendiri dilewati, dan yang senama di satu kabupaten cukup sekali. */
export function lengkapiKampung(ix: Indeks | null, mentah: KampungMentah[], ada: Tempat[], n: number): Tempat[] {
  const milik = ada.map(t => ({ nama: rapi(t.nama.replace(/^(?:Kota|Kabupaten) (?=\S)/, '')), t })), pakai = new Set<string>();
  return mentah.map(m => {
    const jenis = GOLONGAN[m.gol], { jumlah, km } = hitungKamera(ix, m.lat, m.lng, JENIS[jenis].radius);
    // Dari sekian Gejayan, yang dicari biasanya yang di kota: di sana kameranya juga paling rapat.
    return { v: m.nilai + Math.min(14, 2 * Math.log2(1 + hitungKamera(ix, m.lat, m.lng, 8).jumlah)) + (km < 15 ? 3 : 0) - (m.kira ? 25 : 0), t: { nama: m.nama, bawah: m.bawah, lat: m.lat, lng: m.lng, jenis, zoom: JENIS[jenis].zoom, jumlah, km, kira: m.kira === true, persis: m.persis === true } satisfies Tempat };
  }).sort((a, b) => b.v - a.v).filter(({ t }) => {
    const nama = rapi(t.nama), kunci = `${nama}|${t.bawah}`;
    if (pakai.has(kunci) || milik.some(k => k.nama === nama && jarak(k.t.lat, k.t.lng, t.lat, t.lng) < 7)) return false;
    pakai.add(kunci); return true;
  }).slice(0, n).map(({ t }) => t);
}

/** Yang bernama persis: tempat besar dan titik ramai dulu, lalu sisanya menurut dekatnya kamera. Jalan paling dulu bila memang jalan yang diketik. */
const BESAR = new Set<JenisTempat>(['titik', 'provinsi', 'kota', 'kabupaten', 'ibukota']);
export const kelasPersis = (t: Tempat, cariJalan = false) => (cariJalan && t.jenis === 'jalan' ? (t.km < 25 ? -2 : -1) : t.jenis === 'kecamatan' ? 1 : BESAR.has(t.jenis) ? 0 : t.km < 8 || kotaBesar(t.bawah) ? 1 : t.km < 25 ? 2 : 3);

/* ── Mendarat ── */

/** Setengah sisi pendek layar yang bebas, dalam kilometer, pada satu zoom. */
const jangkauan = (lat: number, zoom: number, piksel: number) => ((40075 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom)) * piksel;

/** Tujuan yang memperlihatkan kameranya: bila yang terdekat sedikit di luar layar, dilihat dari lebih jauh, paling banyak tiga kali. */
export function tujuanKe(ix: Indeks | null, t: { lat: number; lng: number; zoom: number; nama: string }): Tujuan {
  const { lat, lng, nama } = t;
  const km = ix ? terdekat(ix, lat, lng, 2).at(-1)?.km ?? 0 : 0;
  const piksel = typeof window === 'undefined' ? 180 : Math.min(window.innerWidth, window.innerHeight - 260) * 0.42;
  const muat = jangkauan(lat, t.zoom, piksel);
  return { lat, lng, nama, zoom: km > muat && km < muat * 3.2 ? t.zoom - Math.log2(km / muat) : t.zoom };
}

/** Kamera yang diperlihatkan langsung di bawah hasil pencarian. */
export const kameraDi = (ix: Indeks, t: { lat: number; lng: number }, n: number): Dekat[] => terdekat(ix, t.lat, t.lng, n).filter(d => d.km < 60);
