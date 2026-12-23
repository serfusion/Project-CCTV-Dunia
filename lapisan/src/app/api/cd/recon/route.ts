/**
 * Pintu RECON. GET menjawab apakah pintunya bisa dibuka, POST { sandi } memeriksa passwordnya dan memberi tanda masuk.
 *
 * Tebakan dibatasi dua kali: delapan salah per pengunjung tiap sepuluh menit, dan semua pemeriksaan antre satu per satu, jadi
 * menebak dari ribuan alamat sekaligus pun tetap lambat.
 */
import { scrypt, timingSafeEqual } from 'node:crypto';
import { getClientIp } from '@/lib/ssrf-guard';
import { bacaHash, buatTanda, dimatikan } from '@/cctv-dunia/tanda';

export const dynamic = 'force-dynamic';

const BATAS = 8, JENDELA = 10 * 60_000, ANTREAN = 8;
/** Waktu tiap tebakan yang salah: per pengunjung, dan seluruhnya dalam satu jam terakhir. */
const salah = new Map<string, number[]>();
let salahSemua: number[] = [];
let antre = 0, giliran: Promise<unknown> = Promise.resolve();

const jawab = (isi: object, status = 200) => Response.json(isi, { status, headers: { 'Cache-Control': 'no-store' } });
const jeda = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Satu langganan IPv6 memegang satu rentang /64 penuh, jadi dihitung sebagai satu pengunjung. */
function pengunjung(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [awal = '', akhir = ''] = ip.toLowerCase().replace(/[[\]]/g, '').split('::'), a = awal.split(':').filter(Boolean), b = akhir.split(':').filter(Boolean);
  return [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':');
}

function cocok(sandi: string, [, n, r, p, garam, hash]: RegExpExecArray): Promise<boolean> {
  const benar = Buffer.from(hash, 'base64url');
  return new Promise((ya, tidak) => scrypt(sandi, Buffer.from(garam, 'base64url'), benar.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 128 * 1024 * 1024 },
    (galat, ini) => (galat ? tidak(galat) : ya(timingSafeEqual(ini, benar)))));
}

/** Dibaca paling banyak 2.000 bita. Panjang yang dikirim di kepala permintaan tidak bisa dipegang, dan boleh tidak disebut sama sekali. */
async function sandiDari(request: Request): Promise<unknown> {
  const potongan: Uint8Array[] = [];
  let bita = 0;
  try {
    for await (const p of request.body as unknown as AsyncIterable<Uint8Array>) {
      if ((bita += p.length) > 2000) return null;
      potongan.push(p);
    }
    return (JSON.parse(Buffer.concat(potongan).toString('utf8')) as { sandi?: unknown } | null)?.sandi;
  } catch { return null; }
}

export const GET = () => jawab({ siap: !!bacaHash() && !dimatikan(), mati: dimatikan() });

export async function POST(request: Request) {
  const hash = bacaHash();
  if (dimatikan()) return jawab({ sebab: 'mati' }, 403);
  if (!hash) return jawab({ sebab: 'belum' }, 503);
  const sandi = await sandiDari(request);

  // Mulai di sini sampai dicatat tidak boleh ada `await`: tebakan yang dikirim bersamaan pun harus terhitung satu per satu.
  const kini = Date.now(), siapa = pengunjung(getClientIp(request)), milik = (salah.get(siapa) ?? []).filter(w => kini - w < JENDELA);
  if (milik.length >= BATAS) return jawab({ sebab: 'sering', menit: Math.ceil((milik[0] + JENDELA - kini) / 60_000) }, 429);
  if (typeof sandi !== 'string' || !sandi || sandi.length > 200) return jawab({ sebab: 'salah', sisa: BATAS - milik.length }, 401);
  if (antre >= ANTREAN) return jawab({ sebab: 'ramai' }, 429);
  milik.push(kini); salah.set(siapa, milik); salahSemua = [...salahSemua.filter(w => kini - w < 3600_000), kini].slice(-1000);
  if (salah.size > 5000) for (const [k, w] of salah) if (kini - w[w.length - 1] >= JENDELA) salah.delete(k);
  antre++;
  try {
    const periksa = giliran.then(() => Promise.all([cocok(sandi, hash), jeda(salahSemua.length > 100 ? 3000 : 300)]));
    giliran = periksa.catch(() => {});
    if (!(await periksa)[0]) return jawab({ sebab: 'salah', sisa: BATAS - milik.length }, 401);
    salah.delete(siapa); salahSemua = salahSemua.filter(w => w !== kini);
    return jawab({ tanda: await buatTanda() });
  } finally { antre--; }
}
