/**
 * Semua desa, kampung, jalan, perumahan, simpang, mal, pasar, stasiun, pantai, dan gunung di Indonesia: 342 ribu nama dari GeoNames
 * (kampung-id.gz, dibuat alat/daerah.mjs) dan 167 ribu dari OpenStreetMap (tempat-id.gz, dibuat alat/tempat-osm.py). Terlalu besar
 * untuk diunduh peramban, jadi dicari di server sendiri: satu teks panjang yang dipindai, beberapa milidetik tiap pencarian, tanpa
 * bertanya ke layanan peta mana pun.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { bacaIndonesia, type HasilIndonesia } from './indonesia-server';
import { ejaanLain, inti, kotaBesar, mauJalan, mirip, rapi, type KampungMentah } from './tempat';

const FOLDER = process.env.CCTV_KAMPUNG_FOLDER || process.cwd();
const himpun = (s: string) => new Set(s.split(' '));
/** Kata jenis: boleh diketik walau tidak ada di namanya ("pantai parangtritis" tercatat sebagai Parangtritis), dan sebaliknya. */
const UMUM = himpun('raya gang lorong mal mall plaza pasar perumahan perum komplek kompleks apartemen hotel stasiun terminal halte universitas kampus rumah sakit rs rsud rsup rsu klinik kantor gedung masjid gereja pura vihara klenteng museum monumen tugu patung stadion gor lapangan bandara pelabuhan dermaga tol gerbang exit pintu rest area jembatan flyover underpass simpang bundaran desa kampung dusun air terjun curug coban grojogan waduk bendungan embung danau situ telaga pantai gunung bukit pulau candi goa gua taman hutan kebun alun');
/** Gelar di nama jalan: sering tidak ditulis, atau ditulis berbeda. */
const GELAR = himpun('jenderal letjen letjend mayjen mayjend brigjen brigjend kolonel kol letkol mayor kapten letnan letda lettu sersan serma laksamana laksda marsekal marsda komodor panglima haji hajah kyai kiai nyi nyai prof raden sultan pangeran hos');

interface Daftar { n: number; asli: string; /** Huruf kecil tanpa tanda baca, sama panjang dengan `asli`. */ teks: string; /** Huruf pertama tiap nama. */ mulai: Uint32Array; lat: Uint16Array; lng: Uint16Array; induk: Uint16Array; gol: string; /** 0 sampai 9: jalan besar yang panjang, atau tempat yang dikenal luas. */ bobot: string; di: string[]; diRapi: string[] }
let daftar: Promise<Daftar[]> | null = null;

async function muat(nama: string): Promise<Daftar> {
  const b = await promisify(gunzip)(await readFile(/* turbopackIgnore: true */ join(FOLDER, nama)));
  let p = b.indexOf(10) + 1;
  const { n, induk: di } = JSON.parse(b.toString('utf8', 0, p)) as { n: number; induk: string[] };
  const kolom = () => { const k = new Uint16Array(n); new Uint8Array(k.buffer).set(b.subarray(p, p + 2 * n)); p += 2 * n; return k; };
  const awal = p, mulai = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) { mulai[i] = p - awal + 1; p = b.indexOf(10, p) + 1; }
  mulai[n] = p - awal + 1;
  const asli = `\n${b.toString('latin1', awal, p)}`;
  return { n, asli, teks: asli.toLowerCase().replace(/[^a-z0-9\n]/g, ' '), mulai, lat: kolom(), lng: kolom(), induk: kolom(), gol: b.toString('latin1', p, p + n), bobot: b.toString('latin1', p + n, p + 2 * n), di, diRapi: di.map(d => ` ${rapi(d)} `) };
}
/** Yang satu tetap dipakai bila yang lain tidak ada. */
const muatSemua = async () => {
  const ada = (await Promise.allSettled(['kampung-id.gz', 'tempat-id.gz'].map(muat))).flatMap(h => (h.status === 'fulfilled' ? [h.value] : []));
  if (!ada.length) { daftar = null; throw new Error('daftar kampung tidak terbaca'); }
  return ada;
};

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

/** Huruf tunggal yang berurutan dirapatkan: "M.T. Haryono" sama dengan "MT Haryono". */
function kataDari(s: string): string[] {
  const hasil: string[] = []; let singkat = false;
  for (const k of s.split(' ')) { if (!k) continue; const satu = k.length === 1 && k > '9'; if (satu && singkat) hasil[hasil.length - 1] += k; else hasil.push(k); singkat = satu; }
  return hasil;
}

interface Kata { ejaan: string[]; /** Boleh tidak ada di namanya. */ lepas: boolean; gelar: boolean }
interface Temuan { nilai: number; persis?: boolean; kira?: boolean }

/** Ada di nama kabupaten atau provinsinya. Satu dua huruf tidak dihitung: "m" pada "blok m" bukan Malang. */
const diDaerah = (di: string, t: Kata) => t.ejaan.some(v => v.length > 2 && di.includes(` ${v}`));

/** Seberapa cocok satu nama. Kata yang tidak ada di namanya harus ada di nama kabupaten atau provinsinya ("seturan sleman"). */
function cocokkan(nama: string[], di: string, tanya: Kata[]): Temuan | null {
  const pakai = new Set<number>();
  let mutu = 0, n = 0, potong = 0, lalu = -1, hilang = false;
  for (const t of tanya) {
    let terbaik = 0, letak = -1;
    // Hanya kata terakhir yang mungkin belum selesai diketik.
    const awalan = t === tanya.at(-1) ? 0.55 : 0.25;
    for (let i = 0; i < nama.length; i++) if (!pakai.has(i)) for (const v of t.ejaan) {
      const m = nama[i] === v ? 1 : v.length > 1 && nama[i].startsWith(v) ? awalan + (0.4 * v.length) / nama[i].length : 0;
      if (m > terbaik) { terbaik = m; letak = i; }
    }
    if (terbaik) { pakai.add(letak); mutu += terbaik; n++; if (letak < lalu) potong += 1.5; lalu = letak; }
    else if (diDaerah(di, t)) continue;
    else if (t.gelar) potong += 1;
    else if (t.lepas) { potong += 8; hilang = true; }
    else return null;
  }
  if (!n) return null;
  let sisa = 0;
  for (let i = 0; i < nama.length; i++) if (!pakai.has(i)) sisa += UMUM.has(nama[i]) ? 0.4 : GELAR.has(nama[i]) || /^[a-z]{1,2}$/.test(nama[i]) ? 0.1 : 1;
  return { nilai: 40 - (1 - mutu / n) * 30 - Math.min(28, sisa * 9) - potong, persis: mutu === n && sisa < 0.35 && !hilang, kira: hilang };
}

function pindai(d: Daftar, tanya: Kata[], cariJalan: boolean): Map<number, Temuan> {
  const temu = new Map<number, Temuan>(), wajib = tanya.some(t => !t.lepas) ? tanya.filter(t => !t.lepas) : tanya;
  const nomor = (di: number) => { let a = 0, b = d.n; while (b - a > 1) { const t = (a + b) >> 1; if (d.mulai[t] <= di) a = t; else b = t; } return a; };
  // Cukup menelusuri satu kata yang pasti ada di namanya, bukan di nama kabupatennya; bila semuanya bisa keduanya, satu per satu.
  const bebas = wajib.filter(t => !d.diRapi.some(x => diDaerah(x, t))).sort((a, b) => b.ejaan[0].length - a.ejaan[0].length);
  for (const t of bebas.length ? bebas.slice(0, 1) : wajib) for (const v of t.ejaan) {
    // "sum" ada di puluhan ribu nama: kata sependek itu harus di awal namanya, atau utuh.
    const pendek = v.length < 4 && tanya.length === 1;
    for (let p = d.teks.indexOf(v); p >= 0 && temu.size < 20_000; p = d.teks.indexOf(v, p + 1)) {
      const sebelum = d.teks.charCodeAt(p - 1); if (sebelum !== 10 && (sebelum !== 32 || (pendek && d.teks.charCodeAt(p + v.length) > 32))) continue;
      const i = nomor(p); if (temu.has(i)) continue;
      const h = cocokkan(kataDari(d.teks.slice(d.mulai[i], d.mulai[i + 1] - 1)), d.diRapi[d.induk[i]], tanya); if (!h) continue;
      // Nama jalan disimpan tanpa kata "Jalan".
      const jalan = d.gol[i] === 'j';
      temu.set(i, cariJalan === jalan ? { ...h, nilai: h.nilai + (jalan ? 6 : 0) } : { nilai: h.nilai - (jalan ? 4 : 10), kira: h.kira });
    }
  }
  return temu;
}

/** Nama yang paling cocok lebih dulu; yang senama diurutkan menurut kamera di sekitarnya dan jaraknya dari `dekat`. */
export async function cariKampung(q: string, dekat: { lat: number; lng: number } | null, banyak = 24): Promise<KampungMentah[]> {
  const jalan = mauJalan(q), kata = kataDari(inti(q.replace(/\b(?:km|no)\.?\s*\d+(?:[.,]\d+)?\b/gi, ' ')));
  if (kata.join('').length < 3) return [];
  const [semua, kamera] = await Promise.all([daftar ??= muatSemua(), berkamera()]);
  const tanya = kata.map((k): Kata => ({ ejaan: ejaanLain(k), gelar: GELAR.has(k), lepas: UMUM.has(k) || GELAR.has(k) || (k.length < 3 && kata.length > 1) }));
  let temuan = semua.map(d => pindai(d, tanya, jalan));
  // Tidak ada yang bernama begitu: mungkin salah satu huruf.
  const satu = kata.join(' '), kira = !temuan.some(t => t.size) && satu.length > 4;
  if (kira) temuan = semua.map(d => {
    const temu = new Map<number, Temuan>();
    for (let i = 0; i < d.n; i++) { const a = d.mulai[i], b = d.mulai[i + 1] - 1; if (d.teks[a] === satu[0] && Math.abs(b - a - satu.length) < 2 && mirip(satu, d.teks.slice(a, b))) temu.set(i, { nilai: 20, kira: true }); }
    return temu;
  });
  const urut = temuan.flatMap((temu, u) => { const d = semua[u]; return [...temu].map(([i, h]) => {
    const lat = d.lat[i] / 1000 - 12, lng = d.lng[i] / 1000 + 94, jauh = dekat ? Math.hypot(lat - dekat.lat, lng - dekat.lng) * 111 : 0;
    const bobot = Number(d.bobot[i] || 0) + ('krjn'.includes(d.gol[i]) ? 0 : 1.5) + (kamera.has(nomorPetak(lat, lng)) ? 7 : 0) + kotaBesar(d.di[d.induk[i]]) + (dekat ? Math.max(0, 8 - jauh / 12) : 0);
    return { d, i, h, lat, lng, nilai: h.nilai + (h.persis ? 20 : 0) + bobot - (d.mulai[i + 1] - d.mulai[i]) * 0.05 };
  }); }).sort((a, b) => b.nilai - a.nilai);
  // Jalan panjang tercatat di beberapa titik, dan satu kabupaten bisa punya belasan Krajan: masing-masing cukup yang teratas.
  const hasil: KampungMentah[] = [], ada = new Set<string>();
  for (const { d, i, h, lat, lng, nilai } of urut) {
    const gol = d.gol[i] as KampungMentah['gol'], nama = `${gol === 'j' ? 'Jalan ' : ''}${d.asli.slice(d.mulai[i], d.mulai[i + 1] - 1)}`, bawah = d.di[d.induk[i]], kunci = `${nama}|${bawah}`.toLowerCase();
    if (ada.has(kunci)) continue;
    ada.add(kunci); hasil.push({ nama, bawah, lat: +lat.toFixed(3), lng: +lng.toFixed(3), gol, nilai: +nilai.toFixed(1), ...(h.persis && { persis: true as const }), ...(h.kira && { kira: true as const }) });
    if (hasil.length >= banyak) break;
  }
  return hasil;
}
