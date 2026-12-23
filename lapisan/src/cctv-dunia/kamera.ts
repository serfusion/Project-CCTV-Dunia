/** Katalog kamera untuk tampilan: jarak, kota, negara, pencarian, dan sumber gambarnya. Tanpa React, supaya mudah diuji. */
import { isHostedOffPlatform, localEmbed } from '@/lib/camera-feed';
import { parseYouTubeUrl } from '@/lib/youtube';
import { kodeNegara } from './negara';

/** Satu kamera seperti dikirim /api/cctv. */
export interface Kamera {
  id: string; lat: number; lng: number; name: string;
  city?: string; country?: string; source?: string;
  feed_url?: string; stream_url?: string; stream_type?: string; external_url?: string;
  /** Siaran HLS tanpa izin CORS: hanya pemutar bawaan peramban yang bisa memutarnya (pemutar.ts). */
  asli?: 1;
  /** Pemiliknya melarang gambarnya disalin: kartunya tanpa gambar diam, siarannya hanya diputar langsung. */
  tanpaSalin?: 1;
  /** Gambar YouTube-nya foto sampul unggahan pemiliknya, bukan keadaan sekarang. */
  sampul?: 1;
}

export type Jenis = 'video' | 'foto' | 'tautan';
export const jenisKamera = (k: Kamera): Jenis =>
  isHostedOffPlatform(k) ? (localEmbed(k) ? 'video' : 'tautan')
    : k.stream_url && ['hls', 'mp4', 'mjpeg', 'iframe'].includes((k.stream_type ?? '').toLowerCase()) ? 'video' : 'foto';

/** OSIRIS kadang menambah kota yang sudah ada di daftar kita (Magelang). Siaran yang sama cukup sekali: yang di daftar kita, karena ada gambar kecilnya. */
export function tanpaKembar<T extends { id: string | number; stream_url?: unknown }>(semua: T[]): T[] {
  const kita = (k: T) => String(k.id).startsWith('idn-'), siaran = new Set(semua.filter(k => k.stream_url && kita(k)).map(k => k.stream_url));
  return siaran.size ? semua.filter(k => !siaran.has(k.stream_url) || kita(k)) : semua;
}

export interface Kota { nama: string; jumlah: number; video: number; lat: number; lng: number; zoom: number }
export interface Negara { kode: string | null; label: string; jumlah: number; video: number }
export interface Indeks {
  semua: Kamera[];
  lat: Float32Array; lng: Float32Array;
  /** 0 foto, 1 video, 2 tautan. */
  jenis: Uint8Array;
  negara: Negara[];
  /** Banyaknya negara dan wilayah yang punya kode sendiri (label seperti "Middle East" tidak dihitung). */
  jumlahNegara: number;
  /** Nomor kamera per negara. */
  perNegara: Map<string, number[]>;
}

const RAD = Math.PI / 180;
/** Jarak dua titik dalam kilometer. */
export function jarak(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lng2 - lng1) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

const tengah = (n: number[]) => { const s = [...n].sort((a, b) => a - b); return s[s.length >> 1]; };
export const kunciNegara = (k: Kamera) => kodeNegara(k.country) ?? k.country ?? '?';

export function buatIndeks(kamera: Kamera[]): Indeks {
  const semua = kamera.filter(k => Number.isFinite(k.lat) && Number.isFinite(k.lng) && (k.lat || k.lng));
  const lat = new Float32Array(semua.length), lng = new Float32Array(semua.length), jenis = new Uint8Array(semua.length);
  const perNegara = new Map<string, number[]>();
  semua.forEach((k, i) => {
    lat[i] = k.lat; lng[i] = k.lng;
    const j = jenisKamera(k);
    jenis[i] = j === 'video' ? 1 : j === 'foto' ? 0 : 2;
    const kunci = kunciNegara(k);
    const daftar = perNegara.get(kunci);
    if (daftar) daftar.push(i); else perNegara.set(kunci, [i]);
  });
  const negara = [...perNegara].map(([kunci, daftar]) => ({
    kode: kodeNegara(semua[daftar[0]].country), label: kunci, jumlah: daftar.length, video: daftar.reduce((n, i) => n + (jenis[i] === 1 ? 1 : 0), 0),
  })).sort((a, b) => b.jumlah - a.jumlah);
  return { semua, lat, lng, jenis, negara, jumlahNegara: negara.filter(n => n.kode).length, perNegara };
}

/** Zoom supaya sekumpulan titik muat di layar selebar ±900 px (HP: ±360 px). */
function zoomMuat(lats: number[], lngs: number[], lebar = 640): number {
  const urut = (n: number[]) => [...n].sort((a, b) => a - b);
  const s = (n: number[]) => { const u = urut(n); const buang = Math.floor(u.length * 0.08); return Math.max(0.004, u[u.length - 1 - buang] - u[buang]); };
  const derajat = Math.max(s(lngs), (s(lats) / Math.max(0.2, Math.cos(tengah(lats) * RAD))) * 1.4);
  return Math.min(13.5, Math.max(4.5, Math.log2((lebar * 360) / (512 * derajat))));
}

/** Titik tengah dan zoom sekumpulan kamera; yang jauh dari kerumunannya (nama kota kembar) diabaikan. */
export function kerumunan(ix: Indeks, nomor: number[], radius = 60): { lat: number; lng: number; zoom: number; jumlah: number } {
  const a = tengah(nomor.map(i => ix.lat[i]));
  const jangkar = nomor.reduce((b, i) => (Math.abs(ix.lat[i] - a) < Math.abs(ix.lat[b] - a) ? i : b), nomor[0]);
  const dekat = nomor.filter(i => jarak(ix.lat[jangkar], ix.lng[jangkar], ix.lat[i], ix.lng[i]) <= radius);
  const lats = dekat.map(i => ix.lat[i]), lngs = dekat.map(i => ix.lng[i]);
  return { lat: tengah(lats), lng: tengah(lngs), zoom: zoomMuat(lats, lngs), jumlah: dekat.length };
}

const simpanKota = new WeakMap<Indeks, Map<string, Kota[]>>();
/** Kota di satu negara, yang kameranya paling banyak lebih dulu. */
export function kotaDi(ix: Indeks, kunci: string): Kota[] {
  let peta = simpanKota.get(ix);
  if (!peta) simpanKota.set(ix, (peta = new Map()));
  const ada = peta.get(kunci);
  if (ada) return ada;
  const kota = new Map<string, number[]>();
  for (const i of ix.perNegara.get(kunci) ?? []) {
    const nama = rapikan(ix.semua[i].city || '');
    if (!nama) continue;
    const d = kota.get(nama);
    if (d) d.push(i); else kota.set(nama, [i]);
  }
  const hasil = [...kota].map(([nama, daftar]) => ({ nama, video: daftar.filter(i => ix.jenis[i] === 1).length, ...kerumunan(ix, daftar), jumlah: daftar.length }))
    .sort((a, b) => b.jumlah - a.jumlah);
  peta.set(kunci, hasil);
  return hasil;
}

export interface Bingkai { west: number; south: number; east: number; north: number }
export interface Dekat { kamera: Kamera; km: number }

const didalam = (b: Bingkai, lat: number, lng: number) =>
  lat >= b.south && lat <= b.north && (b.east - b.west >= 360 || (b.west <= b.east ? lng >= b.west && lng <= b.east : lng >= b.west || lng <= b.east)
    // Peta yang digeser melewati garis tanggal melaporkan bujur di luar ±180.
    || (b.east > 180 && lng + 360 <= b.east) || (b.west < -180 && lng - 360 >= b.west));

export function hitungDalam(ix: Indeks, b: Bingkai): number {
  let n = 0;
  for (let i = 0; i < ix.lat.length; i++) if (didalam(b, ix.lat[i], ix.lng[i])) n++;
  return n;
}

/** Kamera terdekat dari satu titik; kamera yang hanya berupa tautan disisihkan ke belakang. */
export function terdekat(ix: Indeks, lat: number, lng: number, n: number, opsi: { bingkai?: Bingkai; video?: boolean } = {}): Dekat[] {
  const kx = Math.cos(lat * RAD);
  const calon: { i: number; d: number }[] = [];
  let batas = Infinity;
  for (let i = 0; i < ix.lat.length; i++) {
    if (opsi.video && ix.jenis[i] !== 1) continue;
    if (opsi.bingkai && !didalam(opsi.bingkai, ix.lat[i], ix.lng[i])) continue;
    let dl = Math.abs(ix.lng[i] - lng) % 360; if (dl > 180) dl = 360 - dl;
    const dy = ix.lat[i] - lat, dx = dl * kx;
    const d = (dx * dx + dy * dy) * (ix.jenis[i] === 2 ? 4 : 1);
    if (d >= batas && calon.length >= n) continue;
    calon.push({ i, d });
    if (calon.length > n * 4) { calon.sort((a, b) => a.d - b.d); calon.length = n; batas = calon[n - 1].d; }
  }
  return calon.sort((a, b) => a.d - b.d).slice(0, n).map(({ i }) => ({ kamera: ix.semua[i], km: jarak(lat, lng, ix.lat[i], ix.lng[i]) }));
}

export interface Tujuan { lat: number; lng: number; zoom: number; nama: string }

/** Nama kota yang paling sering di antara kamera-kamera ini; bila sama banyak, yang disebut lebih dulu. */
function kotaTerbanyak(ix: Indeks, nomor: number[]): string {
  const n = new Map<string, number>();
  for (const i of nomor) { const kota = rapikan(ix.semua[i].city || ''); if (kota) n.set(kota, (n.get(kota) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/**
 * Tempat mendarat di sekitar satu titik: di titik itu sendiri bila sudah ada cukup kamera dalam 60 km, selain itu kota
 * terdekat yang punya paling sedikit tiga kamera bergambar. Tanpa ini pengunjung mendarat di peta kosong.
 */
export function pendaratan(ix: Indeks, lat: number, lng: number): Tujuan | null {
  const urut: { i: number; km: number }[] = [];
  for (let i = 0; i < ix.lat.length; i++) {
    if (ix.jenis[i] === 2 || Math.abs(ix.lat[i] - lat) > 30) continue;
    urut.push({ i, km: jarak(lat, lng, ix.lat[i], ix.lng[i]) });
  }
  if (!urut.length) return null;
  urut.sort((a, b) => a.km - b.km);
  const dekat = urut.filter(u => u.km <= 60).slice(0, 60);
  if (dekat.length >= 6) {
    const nomor = dekat.map(u => u.i), k = kerumunan(ix, nomor);
    return { ...k, zoom: Math.min(11.5, Math.max(8.5, k.zoom)), nama: kotaTerbanyak(ix, nomor) };
  }
  const hitung = new Map<string, number[]>();
  for (const { i } of urut.slice(0, 6000)) {
    const kunci = `${kunciNegara(ix.semua[i])}|${ix.semua[i].city ?? ''}`;
    const d = hitung.get(kunci) ?? [];
    d.push(i); hitung.set(kunci, d);
    if (d.length === 3) {
      const semua = ix.perNegara.get(kunciNegara(ix.semua[i]))!.filter(j => ix.semua[j].city === ix.semua[i].city);
      const k = kerumunan(ix, semua);
      return { ...k, zoom: Math.min(12, Math.max(9, k.zoom)), nama: rapikan(ix.semua[i].city || '') };
    }
  }
  const a = urut[0].i;
  return { lat: ix.lat[a], lng: ix.lng[a], zoom: 10, nama: rapikan(ix.semua[a].city || ix.semua[a].name) };
}

/** Kamera acak yang bervideo: negaranya diundi dulu, supaya tidak selalu jatuh di negara dengan kamera terbanyak. */
export function acak(ix: Indeks, r: () => number = Math.random): Kamera | null {
  const negara = ix.negara.filter(n => n.video > 0);
  if (!negara.length) return null;
  const n = negara[Math.floor(r() * negara.length)];
  const nomor = ix.perNegara.get(n.label)!.filter(i => ix.jenis[i] === 1);
  return ix.semua[nomor[Math.floor(r() * nomor.length)]];
}

/** Angka acak yang tetap untuk satu benih (mulberry32). */
export function dadu(benih: number): () => number {
  let a = benih >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const simpanPilihan = new WeakMap<Indeks, Map<string, Dekat[]>>();
/** Pilihan untuk tampilan seluruh bumi: satu siaran video per negara, berganti tiap hari, tempat yang ramai lebih dulu. */
export function pilihanHari(ix: Indeks, n: number, benih = Math.floor(Date.now() / 864e5)): Dekat[] {
  let peta = simpanPilihan.get(ix);
  if (!peta) simpanPilihan.set(ix, (peta = new Map()));
  const kunci = `${n}|${benih}`, ada = peta.get(kunci);
  if (ada) return ada;
  const r = dadu(benih);
  const calon: { i: number; v: number }[] = [];
  for (const ng of ix.negara) {
    let satu = -1, v1 = -1, dua = -1, v2 = -1;
    for (const i of ix.perNegara.get(ng.label)!) {
      if (ix.jenis[i] !== 1) continue;
      const k = ix.semua[i], v = (idYouTube(k) ? 3 : k.feed_url ? 2 : 1) + r() * 0.9;
      if (v > v1) { dua = satu; v2 = v1; satu = i; v1 = v; } else if (v > v2) { dua = i; v2 = v; }
    }
    if (satu >= 0) calon.push({ i: satu, v: v1 });
    if (dua >= 0) calon.push({ i: dua, v: v2 - 4 });
  }
  const hasil = calon.sort((x, y) => y.v - x.v).slice(0, n).map(({ i }) => ({ kamera: ix.semua[i], km: 0 }));
  peta.set(kunci, hasil);
  return hasil;
}

/* ── Gambar ── */

export function idYouTube(k: Kamera): string | null {
  for (const u of [k.stream_url, isHostedOffPlatform(k) ? k.external_url : undefined]) {
    // Mengurai alamat itu mahal untuk 80 ribu kamera: yang jelas bukan YouTube dilewati.
    const y = u && /youtu/i.test(u) ? parseYouTubeUrl(u) : null;
    if (y?.kind === 'video') return y.videoId;
  }
  return null;
}

export interface Sumber {
  /** Gambar diam. */
  foto?: string;
  /** Gambar diam yang selalu baru di alamat yang sama, jadi perlu diambil ulang. */
  segar?: boolean;
  /** Selang pembaruannya (ms), bila bukan yang biasa. */
  jeda?: number;
  /** Hanya foto sampul siarannya. */
  sampul?: boolean;
  video?: { jenis: 'hls' | 'mp4'; url: string; asli?: boolean };
}
export function sumberGambar(k: Kamera): Sumber {
  const yt = idYouTube(k);
  // YouTube memperbarui gambar langsungnya tiap ±5 menit.
  if (yt) return { foto: `https://i.ytimg.com/vi/${yt}/mqdefault_live.jpg`, ...(k.sampul ? { sampul: true } : { segar: true, jeda: 150_000 }) };
  const tipe = (k.stream_type ?? '').toLowerCase();
  const video = (tipe === 'hls' || tipe === 'mp4') && k.stream_url ? { jenis: tipe, url: k.stream_url, asli: Boolean(k.asli) } as const : undefined;
  if (k.feed_url) return { foto: k.feed_url, segar: true, video };
  if (tipe === 'mjpeg' && k.stream_url) return { foto: k.stream_url };
  if (tipe === 'jpg' && k.stream_url) return { foto: k.stream_url, segar: true };
  return { video };
}

/* ── Nama ── */

const TETAP = /^(?:[IVX]+|[NSEW]{1,2}|[NSEW]B|CCTV|PTZ|US|UK|USA|SR|FM|IH|SH|HWY|TV|JL|KM|RS|SD|SMP|SMA|SMK|BRT|TOL|\S*\d\S*)$/;
/** NAMA YANG BERTERIAK menjadi Nama Biasa; singkatan jalan dan yang berangka dibiarkan. "TV316 -- I-80 : 6th" menjadi "TV316 · I-80: 6th". */
export function rapikan(nama: string): string {
  // Satu-satunya kota di Indonesia yang ditulis sumbernya dalam bahasa Inggris.
  const n = nama.replace(/\s+/g, ' ').replace(/ -{2,} /g, ' · ').replace(/ : /g, ': ').replace(/\bSouth Tangerang\b/g, 'Tangerang Selatan').trim();
  if (n.length < 4 || /\p{Ll}/u.test(n) || !/\p{Lu}{3}/u.test(n)) return n;
  return n.split(' ').map(k => (TETAP.test(k) ? k : k.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()))).join(' ');
}

/** Nama kota tanpa mengulang nama kameranya. */
export const judul = (k: Kamera) => rapikan(k.name || k.city || '');

/* ── Pencarian ── */

export const polos = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const simpanTeks = new WeakMap<Indeks, string[]>();
export function siapkanCari(ix: Indeks): string[] {
  let t = simpanTeks.get(ix);
  if (!t) simpanTeks.set(ix, (t = ix.semua.map(k => polos(`${k.name ?? ''} ${k.city ?? ''}`))));
  return t;
}

/** `utama`: negara yang kameranya didahulukan. */
export function cariKamera(ix: Indeks, q: string, n: number, video = false, utama?: string): Kamera[] {
  const kata = polos(q).split(/\s+/).filter(Boolean);
  if (!kata.length) return [];
  const teks = siapkanCari(ix), milik = new Set(utama ? ix.perNegara.get(utama) : undefined);
  const hasil: { i: number; v: number }[] = [];
  for (let i = 0; i < teks.length; i++) {
    if (video && ix.jenis[i] !== 1) continue;
    const s = teks[i];
    if (!kata.every(k => s.includes(k))) continue;
    hasil.push({ i, v: (s.startsWith(kata[0]) ? 3 : s.includes(` ${kata[0]}`) ? 1.5 : 0) + (ix.jenis[i] === 1 ? 1 : ix.jenis[i] === 2 ? -1 : 0) + (milik.has(i) ? 3 : 0) - s.length / 200 });
  }
  return hasil.sort((a, b) => b.v - a.v).slice(0, n).map(h => ix.semua[h.i]);
}

export interface HasilKota extends Kota { kunci: string }
/** Kota luar negeri yang ejaan Indonesianya lain dari yang tertulis di kameranya dan di peta dunia. */
export const EJAAN: Record<string, string> = { mekah: 'mecca', mekkah: 'mecca', madinah: 'medina', roma: 'rome', wina: 'vienna', praha: 'prague', venesia: 'venice', napoli: 'naples', florensia: 'florence', athena: 'athens', lisboa: 'lisbon', moskow: 'moscow', moskwa: 'moscow', kairo: 'cairo', yerusalem: 'jerusalem', jenewa: 'geneva', kopenhagen: 'copenhagen', warsawa: 'warsaw', brussel: 'brussels', singapura: 'singapore', filadelfia: 'philadelphia' };
export function cariKota(ix: Indeks, q: string, n: number): HasilKota[] {
  const p = EJAAN[polos(q).trim()] ?? polos(q).trim();
  if (p.length < 2) return [];
  const temu = new Map<string, { kunci: string; nomor: number[] }>();
  for (let i = 0; i < ix.semua.length; i++) {
    const kota = ix.semua[i].city;
    if (!kota || !polos(kota).startsWith(p)) continue;
    const kunci = kunciNegara(ix.semua[i]), id = `${kunci}|${rapikan(kota)}`;
    const d = temu.get(id);
    if (d) d.nomor.push(i); else temu.set(id, { kunci, nomor: [i] });
  }
  return [...temu].map(([id, { kunci, nomor }]) => ({ kunci, nama: id.slice(kunci.length + 1), video: nomor.filter(i => ix.jenis[i] === 1).length, ...kerumunan(ix, nomor), jumlah: nomor.length }))
    // "Paris" di Texas punya lebih banyak kamera, tetapi yang dimaksud orang yang di Prancis: kota Amerika Utara memakai nama kota lama.
    .sort((a, b) => asalNama(b, p) - asalNama(a, p) || b.jumlah - a.jumlah).slice(0, n);
}
const asalNama = (k: HasilKota, p: string) => Number(polos(k.nama) === p && k.kunci !== 'US' && k.kunci !== 'CA');
