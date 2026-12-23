#!/usr/bin/env node
/**
 * katalog.mjs: katalog kamera yang ikut dirilis, supaya VPS yang baru dipasang langsung punya semua kamera.
 *
 *   node alat/katalog.mjs <url> <cctv-catalog.json milik server itu> <katalog rilis lalu.json.gz> <keluaran.json.gz>
 *
 * Server yang baru menyala harus bertanya ke ±150 sumber; sebagian lambat, dan sebagian menolak alamat pusat data. Letak kamera
 * berubah dalam hitungan minggu, jadi wilayah yang kali ini tidak menjawab diambil dari katalog rilis sebelumnya (atau dari
 * katalog-awal.json.br di folder ini bila rilis sebelumnya belum punya). Wilayah "indonesia" tidak ikut: ia punya daftar bawaan
 * sendiri yang lebih baru (lapisan/pelayan/indonesia-awal.json).
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';

const [url, segar, lama, keluaran] = process.argv.slice(2);
if (!keluaran) { console.error('Pakai: node alat/katalog.mjs <url> <segar.json> <lama.json.gz> <keluaran.json.gz>'); process.exit(1); }
const jeda = ms => new Promise(r => setTimeout(r, ms));
const buka = (f, urai = x => x) => { try { return existsSync(f) ? JSON.parse(urai(readFileSync(f)).toString('utf8')).regions ?? {} : {}; } catch { return {}; } };

try {
  // Ditunggu sampai pengisiannya berhenti bertambah; server menyimpan katalognya sendiri selama ditanya. Tambahan `&asli` membuat
  // yang menjawab situsnya sendiri, bukan salinan untuk pengunjung (bersama.cjs) yang bisa berumur semenit.
  let wilayah = [], sisa = -1, diam = 0, bisu = 0;
  for (let i = 0; i < 22 && diam < 6; i++) {
    const d = await fetch(`${url}/api/cctv?region=all&asli`, { signal: AbortSignal.timeout(20_000) }).then(r => r.json()).catch(() => null);
    if (!d && ++bisu >= 3) break;
    if (d?.regions?.length) { wilayah = d.regions; diam = d.pendingRegions.length === sisa ? diam + 1 : 0; sisa = d.pendingRegions.length; if (!sisa) break; }
    await jeda(5000);
  }
  if (!wilayah.length) throw new Error('daftar wilayah tidak terbaca');
  const baru = buka(segar), dulu = { ...buka(new URL('katalog-awal.json.br', import.meta.url), brotliDecompressSync), ...buka(lama, gunzipSync) }, regions = {};
  let darilama = 0;
  for (const w of wilayah.filter(w => w !== 'indonesia')) { if (baru[w]?.length) regions[w] = baru[w]; else if (dulu[w]?.length) { regions[w] = dulu[w]; darilama++; } }
  const jumlah = Object.values(regions).reduce((n, x) => n + x.length, 0);
  if (jumlah < 10_000) throw new Error(`hanya ${jumlah} kamera`);
  writeFileSync(keluaran, gzipSync(JSON.stringify({ version: 2, builtAt: Date.now(), regions }), { level: 9 }));
  console.log(`Katalog: ${jumlah} kamera dari ${Object.keys(regions).length} wilayah (${darilama} dari rilis lalu); kosong: ${wilayah.filter(w => !regions[w]).join(', ') || 'tidak ada'}.`);
} catch (e) {
  // Katalog hanya pelengkap: rilisnya tetap jalan dengan yang lama.
  console.log(`Katalog tidak diperbarui (${e.message}).`);
  if (existsSync(lama)) copyFileSync(lama, keluaran);
}
