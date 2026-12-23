/**
 * Gambar diam untuk kamera yang hanya punya siaran HLS (CCTV Kota Semarang, misalnya): siarannya dibuka sebentar pada
 * mutu terendah, satu bingkai disalin, lalu ditutup lagi. Paling banyak tiga sekaligus, dan segmennya diurai sambil diunduh:
 * bingkai pertama kamera Yogyakarta cukup 0,4 MB, bukan 5 MB.
 */
const SERENTAK = 3, SIMPAN = 120, UMUR = 90_000, BATAS_WAKTU = 12_000;

/** Pengaturan hls.js bersama kartu dan siarannya. `progressive` memutar segmen yang belum selesai diunduh. */
export const HLS_CEPAT = { enableWorker: false, startLevel: 0, progressive: true } as const;

interface Kerja { janji: Promise<string>; peminta: number; batal: AbortController }
const simpanan = new Map<string, { url: string; pada: number }>();
const berjalan = new Map<string, Kerja>();
const gagal = new Map<string, number>();
const antre: (() => void)[] = [];
let aktif = 0;

const giliran = () => new Promise<void>(r => { if (aktif < SERENTAK) { aktif++; r(); } else antre.push(() => { aktif++; r(); }); });
const selesai = () => { aktif--; antre.shift()?.(); };
const dibatalkan = () => new DOMException('batal', 'AbortError');

export const bingkaiTersimpan = (url: string) => simpanan.get(url)?.url;

/** Kartu yang pergi membatalkan lewat `sinyal`; pengambilannya berhenti di tempat bila tidak ada kartu lain yang menunggu. */
export function ambilBingkai(url: string, sinyal?: AbortSignal): Promise<string> {
  const ada = simpanan.get(url);
  if (ada && Date.now() - ada.pada < UMUR) return Promise.resolve(ada.url);
  if (Date.now() - (gagal.get(url) ?? 0) < UMUR) return Promise.reject(new Error('baru saja gagal'));
  let k = berjalan.get(url);
  if (!k) {
    const batal = new AbortController();
    k = { peminta: 0, batal, janji: kerjakan(url, batal.signal) };
    berjalan.set(url, k);
    const ini = k, bersih = () => { if (berjalan.get(url) === ini) berjalan.delete(url); };
    k.janji.then(bersih, bersih);
  }
  const kerja = k;
  kerja.peminta++;
  sinyal?.addEventListener('abort', () => {
    if (--kerja.peminta > 0) return;
    if (berjalan.get(url) === kerja) berjalan.delete(url);
    kerja.batal.abort();
  }, { once: true });
  return kerja.janji;
}

async function kerjakan(url: string, sinyal: AbortSignal): Promise<string> {
  await giliran();
  try {
    if (sinyal.aborted) throw dibatalkan();
    const gambar = await salin(url, sinyal);
    const lama = simpanan.get(url);
    simpanan.delete(url);
    simpanan.set(url, { url: gambar, pada: Date.now() });
    if (lama) setTimeout(() => URL.revokeObjectURL(lama.url), 4000);
    for (const [k, v] of simpanan) { if (simpanan.size <= SIMPAN) break; simpanan.delete(k); URL.revokeObjectURL(v.url); }
    return gambar;
  } catch (e) {
    if (!sinyal.aborted) gagal.set(url, Date.now());
    throw e;
  } finally { selesai(); }
}

/* Siaran tanpa CORS (pemutar.ts): bingkainya boleh dilukis, tetapi peramban melarang isinya dibaca lagi. Yang disimpan kanvasnya. */
const lukisan = new Map<string, { kanvas: HTMLCanvasElement; pada: number }>();
export async function lukisBingkai(url: string, sinyal: AbortSignal): Promise<HTMLCanvasElement> {
  const segar = () => { const a = lukisan.get(url); return a && Date.now() - a.pada < UMUR ? a.kanvas : null; };
  const ada = segar(); if (ada) return ada;
  if (Date.now() - (gagal.get(url) ?? 0) < UMUR) throw new Error('baru saja gagal');
  await giliran();
  const v = document.createElement('video');
  try {
    if (sinyal.aborted) throw dibatalkan();
    const baru = segar(); if (baru) return baru;
    v.muted = true; v.playsInline = true;
    await new Promise<void>((ok, tidak) => {
      const t = setTimeout(() => tidak(new Error('terlalu lama')), BATAS_WAKTU);
      sinyal.addEventListener('abort', () => { clearTimeout(t); tidak(dibatalkan()); }, { once: true });
      const beres = () => { if (v.videoWidth && v.readyState >= 2) { clearTimeout(t); ok(); } };
      v.addEventListener('loadeddata', beres); v.addEventListener('timeupdate', beres);
      v.addEventListener('error', () => { clearTimeout(t); tidak(new Error('gagal dimuat')); });
      v.src = url; v.play().catch(() => {});
    });
    const kanvas = document.createElement('canvas');
    kanvas.width = 416; kanvas.height = Math.round((416 * v.videoHeight) / v.videoWidth);
    kanvas.getContext('2d')!.drawImage(v, 0, 0, kanvas.width, kanvas.height);
    lukisan.delete(url); lukisan.set(url, { kanvas, pada: Date.now() });
    for (const k of lukisan.keys()) { if (lukisan.size <= 60) break; lukisan.delete(k); }
    return kanvas;
  } catch (e) {
    if (!sinyal.aborted) gagal.set(url, Date.now());
    throw e;
  } finally { selesai(); v.removeAttribute('src'); v.load(); }
}

/** Bingkai yang belum terurai tersalin hitam pekat; malam hari pun masih lebih terang dari ini. */
function hitam(v: HTMLVideoElement): boolean {
  const k = document.createElement('canvas'); k.width = 16; k.height = 9;
  const c = k.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(v, 0, 0, 16, 9);
  const d = c.getImageData(0, 0, 16, 9).data;
  let jumlah = 0;
  for (let i = 0; i < d.length; i += 4) jumlah += d[i] + d[i + 1] + d[i + 2];
  return jumlah / (16 * 9 * 3) < 2;
}

async function salin(url: string, sinyal: AbortSignal): Promise<string> {
  const { default: Hls } = await import('hls.js');
  if (sinyal.aborted) throw dibatalkan();
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.crossOrigin = 'anonymous';
  let hls: InstanceType<typeof Hls> | null = null;
  try {
    await new Promise<void>((ok, tidak) => {
      const t = setTimeout(() => tidak(new Error('terlalu lama')), BATAS_WAKTU);
      sinyal.addEventListener('abort', () => { clearTimeout(t); tidak(dibatalkan()); }, { once: true });
      let pertama = 0;
      const beres = () => {
        if (!v.videoWidth || v.readyState < 2) return;
        pertama ||= performance.now();
        if (hitam(v) && performance.now() - pertama < 2500) return;
        clearTimeout(t); ok();
      };
      v.addEventListener('loadeddata', beres); v.addEventListener('timeupdate', beres);
      v.addEventListener('error', () => { clearTimeout(t); tidak(new Error('gagal dimuat')); });
      if (Hls.isSupported()) {
        hls = new Hls({ ...HLS_CEPAT, maxBufferLength: 2, maxMaxBufferLength: 4 });
        hls.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal) { clearTimeout(t); tidak(new Error(d.details)); } });
        hls.loadSource(url); hls.attachMedia(v);
      } else v.src = url;
      v.play().catch(() => {});
    });
    const k = document.createElement('canvas');
    k.width = 416; k.height = Math.round((416 * v.videoHeight) / v.videoWidth);
    k.getContext('2d')!.drawImage(v, 0, 0, k.width, k.height);
    const b = await new Promise<Blob | null>(r => k.toBlob(r, 'image/webp', 0.82));
    if (!b) throw new Error('kanvas kosong');
    return URL.createObjectURL(b);
  } finally { (hls as InstanceType<typeof Hls> | null)?.destroy(); v.removeAttribute('src'); v.load(); }
}
