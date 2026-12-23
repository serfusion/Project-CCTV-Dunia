#!/usr/bin/env node
/**
 * kumpul-indonesia.mjs: daftar bawaan kamera Indonesia (lapisan/pelayan/indonesia-awal.json), dari pemeriksa yang sama dengan
 * yang berjalan di VPS (lapisan/pelayan/indonesia.cjs).
 *
 *   node alat/kumpul-indonesia.mjs [kode portal ...]     tanpa kode: semua portal
 *
 * Jalankan sesudah menambah portal atau letak kamera. Di belakang proxy: awali dengan NODE_USE_ENV_PROXY=1.
 * Siaran yang membeku baru ketahuan bila gambarnya tetap sama, jadi jalankan dua kali berselang 20 menit. Yang ketahuan beku ikut
 * disimpan (tidak tampil), supaya server yang baru menyala langsung mengenalinya.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const butuh = createRequire(import.meta.url);
const { putaran, hasil } = butuh('../lapisan/pelayan/indonesia.cjs'), { PORTAL } = butuh('../lapisan/pelayan/portal-indonesia.cjs');
const berkas = fileURLToPath(new URL('../lapisan/pelayan/indonesia-awal.json', import.meta.url)), pilih = process.argv.slice(2);
const data = existsSync(berkas) ? JSON.parse(readFileSync(berkas, 'utf8')) : { portal: {} };
for (const kode of Object.keys(data.portal)) if (!PORTAL.some(p => p.kode === kode)) delete data.portal[kode];
for (const p of PORTAL) { const d = data.portal[p.kode]; if (d) d.pada = !pilih.length || pilih.includes(p.kode) ? 0 : Date.now(); else if (pilih.length && !pilih.includes(p.kode)) data.portal[p.kode] = { pada: Date.now(), kamera: [] }; }
await putaran(data, { catat: console.log, tegas: true });
for (const d of Object.values(data.portal)) delete d.pada;
// Yang mati tidak ikut (pemeriksanya menemukannya lagi begitu hidup), kecuali yang beku.
const ringkas = { pada: Date.now(), portal: Object.fromEntries(Object.entries(data.portal).filter(([, d]) => d.kamera.length).map(([kode, d]) => [kode, { ...(d.galat && { galat: d.galat }), kamera: d.kamera.filter(k => k.st !== 'mati' || k.sidik) }])) };
writeFileSync(berkas, `${JSON.stringify(ringkas)}\n`);
const h = hasil(data);
console.log(`\n${h.kamera.length} kamera hidup, ${h.calon.length} perlu dicoba peramban, ${h.portal.filter(p => p.hidup).length} dari ${h.portal.length} portal menjawab.`);
process.exit(0);
