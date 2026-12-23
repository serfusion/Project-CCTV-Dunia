/**
 * Tanda masuk RECON, sisi server. Dibuat sesudah passwordnya benar (app/api/cd/recon), lalu diperiksa middleware.ts di setiap
 * permintaan RECON. Isinya batas waktu, angka acak, dan segel HMAC.
 *
 * Kunci segelnya hash password di /etc/superfal/cctv-dunia.env. Karena itu tanda yang sedang dipakai tetap berlaku saat situsnya
 * diperbarui, dan langsung mati begitu passwordnya diganti. Tanpa password yang terpasang, tidak ada tanda yang sah: tertutup.
 */
export const KEPALA = 'x-cd-recon';
const BERLAKU = 12 * 3600_000;

/** `scrypt:N:r:p:garam:hash`, garam dan hash dalam base64url. Ditulis deploy/superfal/cctv-dunia/sandi-recon.sh di VPS. */
export const bacaHash = () => /^scrypt:(\d+):(\d+):(\d+):([\w-]{16,}):([\w-]{43,})$/.exec(process.env.CCTV_RECON_SANDI?.trim() ?? '');
/** Saklar darurat: CCTV_RECON=0. */
export const dimatikan = () => process.env.CCTV_RECON?.trim() === '0';

const bait = (x: string) => new TextEncoder().encode(x);
const keTeks = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const dariTeks = (x: string) => Uint8Array.from(atob(x.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const kunci = (hash: string) => crypto.subtle.importKey('raw', bait(`tanda-recon:${hash}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function buatTanda(): Promise<string> {
  const hash = bacaHash();
  if (!hash) throw new Error('password RECON belum dipasang');
  const isi = `${Date.now() + BERLAKU}.${crypto.randomUUID()}`;
  return `${isi}.${keTeks(await crypto.subtle.sign('HMAC', await kunci(hash[0]), bait(isi)))}`;
}

export async function tandaSah(tanda: string | null): Promise<boolean> {
  const hash = bacaHash(), bagian = /^((\d{13})\.[\w-]{36})\.([\w-]{43})$/.exec(tanda ?? '');
  if (!hash || !bagian || Number(bagian[2]) < Date.now()) return false;
  return crypto.subtle.verify('HMAC', await kunci(hash[0]), dariTeks(bagian[3]), bait(bagian[1]));
}
