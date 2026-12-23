/**
 * Siaran HLS yang servernya tidak memberi izin CORS: hls.js tidak boleh membacanya, tetapi pemutar bawaan peramban (Safari, Chrome
 * di Android, dan Chrome komputer sejak versi 142) boleh memutarnya. Dipakai penampil OSIRIS (lapisan/tambalan.mjs) dan kartu kita.
 */
import type { Kamera } from './kamera';

const HLS = 'application/vnd.apple.mpegurl';
let bisa: boolean | undefined;
export const bisaAsli = () => (bisa ??= typeof document !== 'undefined' && document.createElement('video').canPlayType(HLS) !== '');

/** Memindahkan video dari hls.js ke pemutar bawaan, sekali untuk tiap siaran. `false`: tidak bisa, jadi galatnya memang galat. */
export function putarAsli(hls: { detachMedia: () => void; stopLoad: () => void }, video: HTMLVideoElement | null, url: string | undefined, siap: () => void, gagal: () => void): boolean {
  if (!video || !url || !bisaAsli() || video.dataset.cdAsli === url) return false;
  hls.stopLoad(); hls.detachMedia();
  video.dataset.cdAsli = url;
  video.addEventListener('loadedmetadata', () => { siap(); video.play().catch(() => {}); }, { once: true });
  video.addEventListener('error', () => { if (video.dataset.cdAsli === url && video.src === url) gagal(); }, { once: true });
  video.src = url;
  return true;
}

/** Siaran YouTube yang pemiliknya melarang pemutaran di situs lain: yang ada di sini hanya gambar terakhirnya. */
export const siaranLuar = (k: Pick<Kamera, 'feed_url' | 'stream_url' | 'external_url'> | null | undefined): string | null =>
  (k?.feed_url && !k.stream_url && /^https:\/\/www\.youtube\.com\/watch\?v=/.test(k.external_url ?? '') ? k.external_url! : null);
