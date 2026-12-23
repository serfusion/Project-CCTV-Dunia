/**
 * Kunci RECON di peramban. Tanda masuknya hanya ada di memori halaman ini, tidak di cookie atau penyimpanan peramban, jadi
 * passwordnya ditanya lagi di setiap kunjungan: sesudah halaman dimuat ulang, ditutup, atau ditinggal lebih dari lima menit.
 */
import { useSyncExternalStore } from 'react';

const DITINGGAL = 5 * 60_000;
/** Sama dengan yang dijaga middleware.ts, dan nama kepala permintaannya (tanda.ts). */
const DIJAGA = /^\/api\/(?:osint|scanner|chain)(?:\/|$)/, KEPALA = 'x-cd-recon';

let tanda: string | null = null, terpasang = false, pergi = 0, nanti: ReturnType<typeof setTimeout> | undefined;
const pendengar = new Set<() => void>();
function ubah(t: string | null) {
  if (tanda === t) return;
  tanda = t;
  document.documentElement.toggleAttribute('data-recon-terbuka', !!t);
  pendengar.forEach(f => f());
}
export const kunciRecon = () => ubah(null);
export const useReconTerbuka = () => useSyncExternalStore(f => { pendengar.add(f); return () => { pendengar.delete(f); }; }, () => tanda !== null, () => false);

/**
 * Alamat yang ditempel utuh ("https://contoh.com/halaman") dipangkas menjadi nama situsnya: itulah yang diminta alat-alatnya.
 * Tidak dikerjakan di middleware.ts, karena perubahan alamat di sana tidak sampai ke alatnya bila server mendengar di 0.0.0.0.
 */
function pangkas(alamat: URL) {
  for (const nama of ['target', 'domain']) {
    const isi = alamat.searchParams.get(nama)?.trim();
    if (!isi || !/^https?:\/\/|^[\w.-]+\.[a-z]{2,}\//i.test(isi)) continue;
    try { alamat.searchParams.set(nama, new URL(isi.includes('://') ? isi : `https://${isi}`).hostname); } catch { /* bukan alamat situs: biar alatnya yang menjawab */ }
  }
}

/** Permintaan RECON berasal dari banyak komponen OSIRIS. Tandanya dititipkan di sini, supaya tidak satu pun perlu ditambal. */
function pasang() {
  if (terpasang) return;
  terpasang = true;
  const asli = window.fetch.bind(window);
  window.fetch = async (apa, opsi) => {
    const alamat = new URL(apa instanceof Request ? apa.url : apa, window.location.href);
    if (!tanda || alamat.origin !== window.location.origin || !DIJAGA.test(alamat.pathname)) return asli(apa, opsi);
    const kepala = new Headers(opsi?.headers ?? (apa instanceof Request ? apa.headers : undefined));
    kepala.set(KEPALA, tanda);
    pangkas(alamat);
    const r = await asli(apa instanceof Request ? new Request(alamat, apa) : alamat, { ...opsi, headers: kepala });
    if (r.headers.get(KEPALA) === 'terkunci') kunciRecon();
    return r;
  };
  document.addEventListener('visibilitychange', () => {
    clearTimeout(nanti);
    if (document.hidden) { pergi = Date.now(); nanti = setTimeout(kunciRecon, DITINGGAL); } else if (Date.now() - pergi > DITINGGAL) kunciRecon();
  });
  // Kembali lewat tombol mundur menghidupkan halaman lama berikut isinya; itu kunjungan baru.
  window.addEventListener('pageshow', e => { if (e.persisted) kunciRecon(); });
}

export type Sebab = 'salah' | 'sering' | 'ramai' | 'belum' | 'mati' | 'putus';
export interface Jawaban { sebab: Sebab | null; sisa?: number; menit?: number }

export async function bukaRecon(sandi: string): Promise<Jawaban> {
  try {
    const r = await fetch('/api/cd/recon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sandi: sandi.trim() }), signal: AbortSignal.timeout(30_000) });
    const d = await r.json() as Partial<Jawaban> & { tanda?: string };
    if (!d.tanda) return { sebab: d.sebab ?? 'putus', sisa: d.sisa, menit: d.menit };
    pasang(); ubah(d.tanda);
    return { sebab: null };
  } catch { return { sebab: 'putus' }; }
}

/** Alasan pintunya belum bisa dibuka siapa pun, bila ada. */
export const keadaanPintu = (): Promise<'belum' | 'mati' | null> => fetch('/api/cd/recon', { cache: 'no-store' }).then(r => r.json()).then(d => (d.mati ? 'mati' : d.siap === false ? 'belum' : null), () => null);
