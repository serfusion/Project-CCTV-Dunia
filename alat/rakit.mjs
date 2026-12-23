#!/usr/bin/env node
/**
 * rakit.mjs: menyusun aplikasi yang dibangun dan dijalankan.
 *
 *   osiris/   salinan persis repo OSIRIS (tidak pernah diedit tangan)
 * + lapisan/  tampilan CCTV Dunia milik kita
 * = .rakit/app/
 *
 * Pakai:  node alat/rakit.mjs [--osiris <folder>] [--tujuan <folder>] [--ketat]
 *         node alat/rakit.mjs --tandai     sesudah meninjau berkas OSIRIS yang kita ganti utuh (lapisan/ganti/)
 *
 * Tambalan "wajib" yang jangkarnya tidak ketemu menggagalkan perakitan (kode keluar 2): situs yang sedang
 * berjalan tetap memakai versi lama. Tambalan "opsional" dilewati dengan peringatan; bagian itu kembali ke
 * tampilan asli OSIRIS. Dengan --ketat, tambalan opsional yang meleset juga dianggap gagal.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const opsi = (nama, bawaan) => { const i = process.argv.indexOf(`--${nama}`); return i > 0 ? process.argv[i + 1] : bawaan; };
const TUJUAN = resolve(opsi('tujuan', join(AKAR, '.rakit/app')));
const KETAT = process.argv.includes('--ketat');

/** Milik mesin, bukan sumber: tidak dihapus saat merakit ulang. */
const DIBIARKAN = new Set(['node_modules', '.next', '.cache', 'next-env.d.ts', 'tsconfig.tsbuildinfo']);
const sha = isi => createHash('sha256').update(isi).digest('hex');
const teks = buf => buf.toString('utf8');

function* telusuri(folder, dasar = folder) {
  for (const e of readdirSync(folder, { withFileTypes: true })) {
    const p = join(folder, e.name);
    if (e.isDirectory()) yield* telusuri(p, dasar);
    else if (e.isFile()) yield relative(dasar, p);
  }
}

/** Mengganti tepat satu tempat (atau semua, bila `semua`); null bila jangkar tidak ketemu atau mendua. */
export function tambal(isi, { cari, ganti, semua = false }) {
  for (const jangkar of Array.isArray(cari) ? cari : [cari]) {
    const re = typeof jangkar === 'string'
      ? new RegExp(jangkar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
      : new RegExp(jangkar.source, jangkar.flags.includes('g') ? jangkar.flags : `${jangkar.flags}g`);
    const n = [...isi.matchAll(re)].length;
    if (!n || (n > 1 && !semua)) continue;
    return isi.replace(re, typeof ganti === 'function' ? ganti : (...a) => ganti.replace(/\$(\d)/g, (_, k) => a[k] ?? ''));
  }
  return null;
}

/** Isi akhir tiap berkas, tanpa menulis apa pun: dipakai perakitan dan uji ketahanan jangkar. */
export async function susun({ osiris = join(AKAR, 'osiris'), lapisan = join(AKAR, 'lapisan') } = {}) {
  const berkas = new Map();
  for (const f of telusuri(osiris)) berkas.set(f, readFileSync(join(osiris, f)));

  const laporan = { dilewati: [], gagal: [], tinjau: [], tambalan: 0 };
  const { TAMBALAN, DITINJAU, CSS } = await import(join(lapisan, 'tambalan.mjs'));

  // Berkas OSIRIS yang kita ganti utuh. Bila versi hulunya berubah sejak terakhir ditinjau, diberi tahu.
  for (const f of telusuri(join(lapisan, 'ganti'))) {
    const hulu = berkas.get(f);
    if (!hulu) laporan.tinjau.push(`${f}: sudah tidak ada di OSIRIS`);
    else if (sha(hulu) !== DITINJAU[f]) laporan.tinjau.push(`${f}: berubah di OSIRIS (${sha(hulu).slice(0, 12)})`);
    berkas.set(f, readFileSync(join(lapisan, 'ganti', f)));
  }

  for (const t of TAMBALAN) {
    const awal = berkas.get(t.berkas);
    const hasil = awal && tambal(teks(awal), t);
    if (hasil == null) (t.wajib ? laporan.gagal : laporan.dilewati).push(`${t.berkas}: ${t.nama}`);
    else { berkas.set(t.berkas, Buffer.from(hasil)); laporan.tambalan++; }
  }

  for (const bagian of ['src', 'public']) {
    const dari = join(lapisan, bagian);
    if (!existsSync(dari)) continue;
    for (const f of telusuri(dari)) {
      const ke = join(bagian, f);
      if (berkas.has(ke)) laporan.gagal.push(`${ke}: nama berkas lapisan bentrok dengan OSIRIS`);
      berkas.set(ke, readFileSync(join(dari, f)));
    }
  }

  // Gaya kita di urutan terakhir, di luar @layer: menang atas utilitas Tailwind tanpa !important di mana-mana.
  const css = berkas.get(CSS.ke);
  if (!css) laporan.gagal.push(`${CSS.ke}: tidak ada`);
  else berkas.set(CSS.ke, Buffer.from(`${teks(css)}\n${CSS.dari.map(f => readFileSync(join(lapisan, f), 'utf8')).join('\n')}`));

  const sinkron = existsSync(join(AKAR, 'sinkron.json')) ? JSON.parse(readFileSync(join(AKAR, 'sinkron.json'), 'utf8')) : {};
  berkas.set('src/cctv-dunia/versi.ts', Buffer.from(
    `// Ditulis alat/rakit.mjs; jangan diedit.\nexport const VERSI = ${JSON.stringify({
      osiris: sinkron.commit ?? '', tanggal: sinkron.tanggal ?? '', id: process.env.CD_VERSI ?? 'lokal',
    }, null, 2)} as const;\n`));
  return { berkas, laporan };
}

function tulis(berkas) {
  let ditulis = 0, dihapus = 0;
  if (existsSync(TUJUAN)) {
    for (const f of telusuriBerkasKita(TUJUAN)) if (!berkas.has(f)) { rmSync(join(TUJUAN, f)); dihapus++; }
  }
  for (const [f, isi] of berkas) {
    const p = join(TUJUAN, f);
    // Hanya yang berubah, supaya build bertahap dan `next dev` tetap cepat.
    if (existsSync(p) && readFileSync(p).equals(isi)) continue;
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, isi); ditulis++;
  }
  // Simpanan build Turbopack pernah tertinggal satu perubahan CSS: hasilnya memuat gaya yang lama.
  if (ditulis || dihapus) rmSync(join(TUJUAN, '.next/cache'), { recursive: true, force: true });
  return { ditulis, dihapus };
}
function* telusuriBerkasKita(folder) {
  for (const e of readdirSync(folder, { withFileTypes: true })) {
    if (DIBIARKAN.has(e.name)) continue;
    if (e.isDirectory()) for (const f of telusuri(join(folder, e.name))) yield join(e.name, f);
    else if (e.isFile()) yield e.name;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--tandai')) {
    const sidik = Object.fromEntries([...telusuri(join(AKAR, 'lapisan/ganti'))].sort()
      .filter(f => existsSync(join(AKAR, 'osiris', f))).map(f => [f, sha(readFileSync(join(AKAR, 'osiris', f)))]));
    writeFileSync(join(AKAR, 'lapisan/ditinjau.json'), `${JSON.stringify(sidik, null, 2)}\n`);
    console.log(`Ditandai sudah ditinjau: ${Object.keys(sidik).length} berkas.`);
    process.exit(0);
  }
  const { berkas, laporan } = await susun({ osiris: resolve(opsi('osiris', join(AKAR, 'osiris'))) });
  for (const x of laporan.tinjau) console.log(`~ perlu ditinjau  ${x}`);
  for (const x of laporan.dilewati) console.log(`- dilewati        ${x}`);
  for (const x of laporan.gagal) console.error(`x GAGAL           ${x}`);
  const gagal = laporan.gagal.length || (KETAT && laporan.dilewati.length);
  if (!gagal) {
    const { ditulis, dihapus } = tulis(berkas);
    console.log(`Dirakit di ${relative(process.cwd(), TUJUAN) || '.'}: ${berkas.size} berkas (${ditulis} ditulis, ${dihapus} dihapus), ${laporan.tambalan} tambalan.`);
  }
  const lap = join(dirname(TUJUAN), 'laporan.json');
  mkdirSync(dirname(lap), { recursive: true });
  writeFileSync(lap, JSON.stringify(laporan, null, 2));
  process.exit(gagal ? 2 : 0);
}
