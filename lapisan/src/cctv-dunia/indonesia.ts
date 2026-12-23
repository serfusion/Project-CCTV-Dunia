/**
 * Kamera Indonesia di peramban pengunjung. Sebagian server kota menolak alamat pusat data atau memakai port yang tertutup dari VPS,
 * jadi dicoba dari sini: paling banyak tiga siaran tiap server, dan bila salah satunya hidup kamera kota itu ikut masuk.
 */
import { useEffect, useRef } from 'react';
import type { Indeks, Kamera } from './kamera';
import { bisaAsli } from './pemutar';

/** `cors`: dibaca hls.js. `asli`: hanya pemutar bawaan peramban. `bingkai`: halaman pemutar milik kotanya. */
type Cara = 'cors' | 'asli' | 'bingkai' | 'tidak';
const KUNCI = 'cctv-dunia.server-id', HARI = 86_400_000, JAM = 3_600_000, WAKTU = 8000;

const ambil = (url: string, opsi: RequestInit = {}) => fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', ...opsi, signal: AbortSignal.timeout(WAKTU) });

function bisaDiputar(url: string): Promise<boolean> {
  return new Promise(jawab => {
    const v = document.createElement('video');
    const beres = (ya: boolean) => { clearTimeout(h); v.removeAttribute('src'); v.load(); jawab(ya); };
    const h = setTimeout(() => beres(false), WAKTU);
    v.muted = true; v.preload = 'metadata';
    v.addEventListener('loadedmetadata', () => beres(true), { once: true }); v.addEventListener('error', () => beres(false), { once: true });
    v.src = url;
  });
}

async function coba(daftar: Kamera[]): Promise<Cara> {
  // Tiga siaran yang berjauhan di daftarnya: satu kamera mati belum berarti seluruh kotanya mati.
  for (const url of new Set([0, 0.4, 0.8].map(p => daftar[Math.floor(p * daftar.length)].stream_url!))) {
    if (daftar[0].stream_type === 'iframe') return ambil(url, { mode: 'no-cors' }).then(() => 'bingkai' as const, () => 'tidak' as const);
    try {
      const r = await ambil(url);
      if (r.ok && (await r.text()).startsWith('#EXTM3U')) return 'cors';
    } catch {
      // Tidak menjawab sama sekali, atau menjawab tanpa izin CORS: yang kedua masih bisa diputar pemutar bawaan.
      if (!bisaAsli() || !await ambil(url, { mode: 'no-cors' }).then(() => true, () => false)) return 'tidak';
      if (await bisaDiputar(url)) return 'asli';
    }
  }
  return 'tidak';
}

/** Hasilnya diingat peramban: yang bisa sehari, yang tidak bisa sejam. */
async function lolos(calon: Kamera[]): Promise<Kamera[]> {
  const server = new Map<string, Kamera[]>();
  for (const k of calon) { const s = new URL(k.stream_url!).host, d = server.get(s); if (d) d.push(k); else server.set(s, [k]); }
  let ingat: Record<string, [Cara, number]> = {};
  try { ingat = JSON.parse(localStorage.getItem(KUNCI) ?? '{}') as typeof ingat; } catch { /* penyimpanan diblokir */ }
  const hasil = await Promise.all([...server].map(async ([s, daftar]) => {
    const [lama, pada] = ingat[s] ?? ['tidak', 0];
    const cara = Date.now() - pada < (lama === 'tidak' ? JAM : HARI) ? lama : await coba(daftar);
    if (cara !== lama || !pada) ingat[s] = [cara, Date.now()];
    return cara === 'tidak' ? [] : cara === 'asli' ? daftar.map(k => ({ ...k, asli: 1 as const })) : daftar;
  }));
  try { localStorage.setItem(KUNCI, JSON.stringify(ingat)); } catch { /* penyimpanan diblokir */ }
  return hasil.flat();
}

/** `perlu`: pengunjung sedang melihat Indonesia. Sampai saat itu tidak ada satu pun server kota yang ditanya. */
export function useIndonesia(ix: Indeks | null, perlu: boolean, tambah: (k: Kamera[]) => void) {
  const mulai = useRef(false), ixRef = useRef(ix), tambahRef = useRef(tambah);
  ixRef.current = ix; tambahRef.current = tambah;
  const siap = ix !== null && perlu;
  useEffect(() => {
    if (!siap || mulai.current) return;
    mulai.current = true;
    void (async () => {
      const r = await fetch('/api/cd/indonesia');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { kamera, calon } = await r.json() as { kamera: Kamera[]; calon: Kamera[] };
      // Biasanya sudah ada di katalog; yang belum (katalognya baru dibangun) masuk sekarang juga. Siaran yang sama bisa berganti nomor.
      const lama = new Map((ixRef.current?.perNegara.get('ID') ?? []).map(i => [String(ixRef.current!.semua[i].id), ixRef.current!.semua[i]])), alamat = new Set([...lama.values()].map(k => k.stream_url).filter(Boolean));
      const belum = (k: Kamera) => !lama.has(k.id) && !alamat.has(k.stream_url);
      // Nomor siaran YouTube berganti tiap dinyalakan ulang; katalognya bisa masih menyimpan yang lama.
      const berubah = (k: Kamera) => { const l = lama.get(k.id); return !!l && (l.stream_url !== k.stream_url || l.lat !== k.lat || l.lng !== k.lng || l.sampul !== k.sampul); };
      const baru = kamera.filter(k => belum(k) || berubah(k));
      if (baru.length) tambahRef.current(baru);
      const l = await lolos(calon.filter(belum));
      if (l.length) tambahRef.current(l);
    })().catch(() => { mulai.current = false; });
  }, [siap]);
}
