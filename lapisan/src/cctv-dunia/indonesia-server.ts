/**
 * Kamera kota, jalur macet, dan tempat wisata di Indonesia, dari portal resminya. Daftarnya disusun dan diperiksa berkala oleh
 * lapisan/pelayan/indonesia.cjs, yang menuliskannya ke berkas di bawah; di sini hanya dibaca.
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Kamera } from './kamera';

export interface HasilIndonesia {
  pada?: number;
  /** Siarannya sudah dipastikan hidup. */
  kamera: Kamera[];
  /** Servernya tidak terjangkau dari VPS; peramban pengunjung yang mencobanya (indonesia.ts). */
  calon: Kamera[];
  portal: { kode: string; kota: string; sumber: string; situs: string; hidup: number; ragu: number; mati: number; pada?: number; galat?: string }[];
}

const BERKAS = process.env.CCTV_INDONESIA_BERKAS || join(process.cwd(), '.cache', 'indonesia.json');
let simpanan: { ubah: number; isi: HasilIndonesia } | null = null;

export async function bacaIndonesia(): Promise<HasilIndonesia | null> {
  try {
    const { mtimeMs } = await stat(/* turbopackIgnore: true */ BERKAS);
    if (simpanan?.ubah !== mtimeMs) simpanan = { ubah: mtimeMs, isi: JSON.parse(await readFile(/* turbopackIgnore: true */ BERKAS, 'utf8')) as HasilIndonesia };
    return simpanan.isi;
  } catch { return simpanan?.isi ?? null; }
}

/** Wilayah "indonesia" di katalog OSIRIS (lapisan/tambalan.mjs). */
export const kameraIndonesia = async (): Promise<Kamera[]> => (await bacaIndonesia())?.kamera ?? [];
