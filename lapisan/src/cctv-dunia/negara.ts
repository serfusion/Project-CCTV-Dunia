/** Nama negara dari sumber kamera tidak seragam ("UK" dan "United Kingdom", "TR" dan "Turkey"): disamakan ke kode ISO. */
import type { Bahasa } from './bahasa';

const ALIAS: Record<string, string> = {
  uk: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
  usa: 'US', 'united states of america': 'US', turkey: 'TR', türkiye: 'TR', 'south korea': 'KR', korea: 'KR', 'republic of korea': 'KR',
  'hong kong': 'HK', macau: 'MO', macao: 'MO', 'czech republic': 'CZ', russia: 'RU', vietnam: 'VN', 'viet nam': 'VN', uae: 'AE',
  'north macedonia': 'MK', macedonia: 'MK', bosnia: 'BA', palestine: 'PS', holland: 'NL', 'the netherlands': 'NL', 'ivory coast': 'CI',
  laos: 'LA', brunei: 'BN', syria: 'SY', iran: 'IR', moldova: 'MD', tanzania: 'TZ', venezuela: 'VE', bolivia: 'BO', burma: 'MM', myanmar: 'MM',
  bonaire: 'BQ',
};

const nama = (bahasa: string) => { try { return new Intl.DisplayNames([bahasa], { type: 'region', fallback: 'none' }); } catch { return null; } };
const inggris = nama('en');
let balik: Map<string, string> | null = null;

/** Kode lama (DD, YU, SU) bernama sama dengan penggantinya (DE, RS, RU), tetapi tidak punya bendera. */
const kodeLama = (kode: string) => { try { return Intl.getCanonicalLocales(`und-${kode}`)[0] !== `und-${kode}`; } catch { return false; } };

function kamusBalik(): Map<string, string> {
  if (balik) return balik;
  balik = new Map(Object.entries(ALIAS));
  const A = 65;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
    const kode = String.fromCharCode(A + i, A + j);
    const n = inggris?.of(kode)?.toLowerCase();
    if (n && !balik.has(n) && !kodeLama(kode)) balik.set(n, kode);
  }
  return balik;
}

const hasil = new Map<string, string | null>();
/** Kode ISO dua huruf dari label negara apa pun yang dipakai sumber kamera; null bila bukan negara ("Middle East"). */
export function kodeNegara(label: string | undefined): string | null {
  const l = (label ?? '').trim();
  const ada = hasil.get(l);
  if (ada !== undefined) return ada;
  // Intl menulis "Bosnia & Herzegovina" dan "U.S. Virgin Islands"; sumber kamera menulisnya tanpa tanda itu.
  const kode = kamusBalik().get(l.toLowerCase()) ?? kamusBalik().get(l.toLowerCase().replace(/ and /g, ' & ').replace(/^us /, 'u.s. ')) ?? (/^[A-Z]{2}$/.test(l) && inggris?.of(l) ? l : null);
  hasil.set(l, kode);
  return kode;
}

const penamaan: Partial<Record<Bahasa, Intl.DisplayNames | null>> = {};
/** Nama negara dalam bahasa pengunjung. */
export function namaNegara(kode: string | null, bahasa: Bahasa, cadangan = ''): string {
  if (!kode) return cadangan;
  if (penamaan[bahasa] === undefined) penamaan[bahasa] = nama(bahasa);
  return penamaan[bahasa]?.of(kode) ?? inggris?.of(kode) ?? cadangan;
}

export const bendera = (kode: string | null) => (kode ? `/cctv-dunia/bendera/${kode.toLowerCase()}.svg` : null);
