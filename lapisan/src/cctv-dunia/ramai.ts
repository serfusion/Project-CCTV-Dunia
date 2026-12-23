/**
 * Isi deretan untuk satu pilihan (titik macet, alun-alun, dan seterusnya): titik dari titik.ts beserta kamera terdekatnya, lalu
 * kamera lain yang namanya menyebut jenis tempat itu. Titik yang belum punya kamera tetap tampil dan membuka peta lalu lintasnya.
 */
import { jarak, type Indeks, type Kamera } from './kamera';
import { rapi } from './tempat';
import { POLA, daftarTitik, radiusTitik, type Kategori, type Titik } from './titik';

/** Satu kartu di deretan: satu kamera, atau satu titik dengan kamera terbaiknya (bila ada). */
export interface Butir {
  kunci: string; kamera: Kamera | null;
  /** Jarak dari tengah peta. */
  km: number;
  titik?: Pick<Titik, 'nama' | 'kota' | 'lat' | 'lng' | 'zoom'>;
  /** Banyaknya kamera di sekitar titiknya. */
  n?: number;
}

/** Kata yang ada di banyak nama, jadi tidak menandakan titik tertentu. */
const UMUM = new Set('simpang pasar jalan alun mal plaza pantai stasiun terminal bandara pelabuhan candi gunung taman kota kampung bundaran bunderan jembatan danau lapangan tugu masjid raya pusat pura kawah gerbang tol lama baru besar'.split(' '));

interface Calon { i: number; km: number; nilai: number; sebut: boolean }
const simpanan = new WeakMap<Indeks, Map<string, Calon[]>>();
/** Kamera di sekitar satu titik; yang namanya menyebut titik itu lebih dulu, lalu yang paling dekat. */
function calonDi(ix: Indeks, t: Titik): Calon[] {
  let peta = simpanan.get(ix);
  if (!peta) simpanan.set(ix, (peta = new Map()));
  const kunci = `${t.nama}|${t.kota}`, ada = peta.get(kunci);
  if (ada) return ada;
  const r = radiusTitik(t.zoom), kota = new Set(rapi(t.kota).split(' ')), sebutan = [t.nama, ...t.lain].map(rapi);
  const khas = [...new Set(sebutan.flatMap(s => s.split(' ')))].filter(k => k.length > 3 && !UMUM.has(k) && !kota.has(k)), alun = sebutan.some(s => s.startsWith('alun alun'));
  const hasil: Calon[] = [];
  for (const i of ix.perNegara.get('ID') ?? []) {
    if (ix.jenis[i] === 2 || Math.abs(ix.lat[i] - t.lat) > r / 110) continue;
    const km = jarak(t.lat, t.lng, ix.lat[i], ix.lng[i]);
    if (km > r) continue;
    const nama = ` ${rapi(ix.semua[i].name)} `, sebut = khas.some(k => nama.includes(` ${k} `)) || (alun && nama.includes(' alun alun '));
    hasil.push({ i, km, sebut, nilai: km / r - (sebut ? 1 : 0) - (ix.jenis[i] === 1 ? 0.15 : 0) + (ix.semua[i].sampul ? 0.3 : 0) });
  }
  hasil.sort((a, b) => a.nilai - b.nilai);
  peta.set(kunci, hasil);
  return hasil;
}

/** Tiap titik mendapat kameranya sendiri selama masih ada. Yang disebut di nama kameranya memilih lebih dulu, dan yang sempit sebelum yang luas. */
function pasangkan(ix: Indeks, daftar: Titik[], buruk: (id: string) => boolean): { titik: Titik; i: number | null; n: number }[] {
  const calon = daftar.map(t => calonDi(ix, t).filter(c => !buruk(String(ix.semua[c.i].id)))), dapat: (number | undefined)[] = [], pakai = new Set<number>();
  const giliran = daftar.map((_, u) => u).sort((a, b) => daftar[b].zoom - daftar[a].zoom);
  for (const sebut of [true, false]) for (const u of giliran) {
    const c = dapat[u] === undefined ? calon[u].find(x => !pakai.has(x.i) && (!sebut || x.sebut)) : undefined;
    if (c) { dapat[u] = c.i; pakai.add(c.i); }
  }
  return daftar.map((titik, u) => ({ titik, i: dapat[u] ?? calon[u][0]?.i ?? null, n: calon[u].length }));
}

const PALING = 40;

/** Titik ketiga dan seterusnya di satu daerah mundur ke belakang, supaya kartu-kartu pertama berasal dari banyak kota. */
function sebar(daftar: Butir[]): Butir[] {
  const depan: Butir[] = [], belakang: Butir[] = [];
  for (const b of daftar) (depan.filter(d => jarak(d.titik!.lat, d.titik!.lng, b.titik!.lat, b.titik!.lng) < 15).length < 2 ? depan : belakang).push(b);
  return [...depan, ...belakang];
}

/**
 * `dekat`: tengah peta bila pengunjung sudah berada di satu daerah; deretannya lalu diurutkan dari yang terdekat. Tanpa itu yang
 * tampil seluruh Indonesia: titik yang punya kamera lebih dulu, lalu satu kamera sejenis dari tiap kota, lalu titik lainnya.
 */
export function ramai(ix: Indeks, kat: Kategori, { dekat, buruk, semua = false }: { dekat: { lat: number; lng: number } | null; buruk: (id: string) => boolean; /** Semua titik pilihannya, untuk peta. */ semua?: boolean }): Butir[] {
  const titik = pasangkan(ix, daftarTitik().filter(t => t.kat.includes(kat)), buruk).map(({ titik: t, i, n }): Butir => ({
    kunci: `t:${t.nama}`, kamera: i === null ? null : ix.semua[i], km: dekat ? jarak(dekat.lat, dekat.lng, t.lat, t.lng) : 0, titik: t, n,
  }));
  if (semua) return [...titik.filter(b => b.kamera), ...titik.filter(b => !b.kamera)];
  const pakai = new Set(titik.map(b => b.kamera)), sejenis = (ix.perNegara.get('ID') ?? []).filter(i => ix.jenis[i] !== 2 && POLA[kat].test(ix.semua[i].name) && !pakai.has(ix.semua[i]) && !buruk(String(ix.semua[i].id)));
  const kartu = (i: number): Butir => ({ kunci: String(ix.semua[i].id), kamera: ix.semua[i], km: dekat ? jarak(dekat.lat, dekat.lng, ix.lat[i], ix.lng[i]) : 0 });
  if (dekat) return [...titik, ...sejenis.map(kartu).filter(b => b.km < 80)].sort((a, b) => a.km - b.km).slice(0, PALING);

  const punya = titik.filter(b => b.kamera), kota = new Map<string, number[]>();
  for (const i of sejenis) {
    if (punya.some(b => jarak(b.titik!.lat, b.titik!.lng, ix.lat[i], ix.lng[i]) < 12)) continue;
    const k = ix.semua[i].city ?? '', d = kota.get(k);
    if (d) d.push(i); else kota.set(k, [i]);
  }
  const lain = [...kota.values()].sort((a, b) => b.length - a.length).map(d => kartu(d.find(i => ix.jenis[i] === 1) ?? d[0]));
  return [...sebar(punya), ...lain.slice(0, Math.max(6, PALING - 12 - punya.length)), ...titik.filter(b => !b.kamera)].slice(0, PALING);
}
