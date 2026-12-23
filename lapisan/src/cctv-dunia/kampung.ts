/**
 * Semua desa, kampung, pantai, gunung, danau, dan stasiun di Indonesia: 342 ribu nama dari GeoNames (kampung-id.gz, dibuat
 * alat/daerah.mjs). Terlalu besar untuk diunduh peramban, jadi dicari di server sendiri: satu teks panjang yang dipindai, beberapa
 * milidetik tiap pencarian, tanpa bertanya ke layanan peta mana pun.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { bacaIndonesia, type HasilIndonesia } from './indonesia-server';
import { inti, mirip, rapi, type KampungMentah } from './tempat';

const BERKAS = process.env.CCTV_KAMPUNG_BERKAS || join(process.cwd(), 'kampung-id.gz');
/** Kerap tidak ditulis di namanya: "pantai parangtritis" tercatat sebagai Parangtritis. */
const JENIS = new Set('pantai gunung danau situ telaga waduk curug pulau candi goa gua bukit kampung simpang pasar alun taman terminal stasiun pelabuhan bandara jembatan tol gerbang'.split(' '));
interface Daftar { n: number; asli: string; /** Huruf kecil tanpa tanda baca, sama panjang dengan `asli`. */ teks: string; /** Huruf pertama tiap nama. */ mulai: Uint32Array; lat: Uint16Array; lng: Uint16Array; induk: Uint16Array; gol: string; di: string[]; diRapi: string[] }
let daftar: Promise<Daftar> | null = null;

async function muat(): Promise<Daftar> {
  const b = await promisify(gunzip)(await readFile(/* turbopackIgnore: true */ BERKAS));
  let p = b.indexOf(10) + 1;
  const { n, induk: di } = JSON.parse(b.toString('utf8', 0, p)) as { n: number; induk: string[] };
  const kolom = () => { const k = new Uint16Array(n); new Uint8Array(k.buffer).set(b.subarray(p, p + 2 * n)); p += 2 * n; return k; };
  const awal = p, mulai = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) { mulai[i] = p - awal + 1; p = b.indexOf(10, p) + 1; }
  mulai[n] = p - awal + 1;
  const asli = `\n${b.toString('latin1', awal, p)}`;
  return { n, asli, teks: asli.toLowerCase().replace(/[^a-z0-9\n]/g, ' '), mulai, lat: kolom(), lng: kolom(), induk: kolom(), gol: b.toString('latin1', p, p + n), di, diRapi: di.map(d => ` ${rapi(d)} `) };
}

/** Petak 0,05 derajat (±5,5 km) yang ada kameranya, beserta petak di sebelahnya. */
let petak: { dari: HasilIndonesia; isi: Set<number> } | null = null;
const nomorPetak = (lat: number, lng: number) => Math.floor((lat + 12) * 20) * 1000 + Math.floor((lng - 94) * 20);
async function berkamera(): Promise<Set<number>> {
  const h = await bacaIndonesia();
  if (!h) return new Set();
  if (petak?.dari !== h) {
    const isi = new Set<number>();
    for (const k of [...h.kamera, ...h.calon]) for (const i of [-0.05, 0, 0.05]) for (const j of [-0.05, 0, 0.05]) isi.add(nomorPetak(k.lat + i, k.lng + j));
    petak = { dari: h, isi };
  }
  return petak.isi;
}

/** Nama yang paling cocok lebih dulu; yang senama diurutkan menurut kamera di sekitarnya dan jaraknya dari `dekat`. */
export async function cariKampung(q: string, dekat: { lat: number; lng: number } | null, banyak = 24): Promise<KampungMentah[]> {
  const kata = inti(q).split(' ').filter(Boolean);
  if (kata.join('').length < 3) return [];
  const [d, kamera] = await Promise.all([daftar ??= muat().catch(e => { daftar = null; throw e; }), berkamera()]);
  const temu = new Map<number, number>();
  const nomor = (di: number) => { let a = 0, b = d.n; while (b - a > 1) { const t = (a + b) >> 1; if (d.mulai[t] <= di) a = t; else b = t; } return a; };
  // "seturan sleman": kata belakangnya boleh nama kabupaten atau provinsinya.
  for (let potong = kata.length; potong > 0 && !temu.size; potong--) {
    const frasa = kata.slice(0, potong).join(' '), sisa = kata.slice(potong), sah = sisa.length ? d.diRapi.map(x => sisa.every(k => x.includes(` ${k}`))) : null;
    if (frasa.length < 3 || (sah && !sah.includes(true))) continue;
    for (const [awal, utuh, separuh] of [['\n', 30, 15], [' ', 10, 6]] as const) for (let p = d.teks.indexOf(awal + frasa); p >= 0 && temu.size < 30_000; p = d.teks.indexOf(awal + frasa, p + 1)) {
      const i = nomor(p + 1), habis = d.teks[p + 1 + frasa.length];
      if (temu.has(i) || (sah && !sah[d.induk[i]])) continue;
      temu.set(i, habis === '\n' ? (awal === '\n' ? 40 : 12) : habis === ' ' ? utuh - 8 : separuh);
    }
  }
  if (!temu.size && kata.length > 1 && JENIS.has(kata[0])) return (await cariKampung(kata.slice(1).join(' '), dekat, banyak)).map(({ persis: _, ...k }) => ({ ...k, kira: true }));
  // Salah satu huruf.
  const satu = kata.join(' '), kira = !temu.size && satu.length > 4;
  if (kira) for (let i = 0; i < d.n; i++) {
    const a = d.mulai[i], b = d.mulai[i + 1] - 1;
    if (d.teks[a] === satu[0] && Math.abs(b - a - satu.length) < 2 && mirip(satu, d.teks.slice(a, b))) temu.set(i, 20);
  }
  return [...temu].map(([i, nilai]) => {
    const lat = d.lat[i] / 1000 - 12, lng = d.lng[i] / 1000 + 94, jauh = dekat ? Math.hypot(lat - dekat.lat, lng - dekat.lng) * 111 : 0;
    return { i, lat, lng, nilai: nilai + (kamera.has(nomorPetak(lat, lng)) ? 7 : 0) + (d.gol[i] === 'k' ? 0 : 1.5) + (dekat ? Math.max(0, 8 - jauh / 12) : 0) - (d.mulai[i + 1] - d.mulai[i]) * 0.05 };
  }).sort((a, b) => b.nilai - a.nilai).slice(0, banyak).map(({ i, lat, lng, nilai }) => ({
    nama: d.asli.slice(d.mulai[i], d.mulai[i + 1] - 1), bawah: d.di[d.induk[i]], lat: +lat.toFixed(3), lng: +lng.toFixed(3), gol: d.gol[i] as KampungMentah['gol'], nilai: +nilai.toFixed(1), ...(temu.get(i) === 40 && { persis: true as const }), ...(kira && { kira: true as const }),
  }));
}
