#!/usr/bin/env node
/** catatan.mjs: yang perlu dirapikan sesudah OSIRIS berubah, dari laporan perakitan dan uji asap. Kosong bila tidak ada. */
import { existsSync, readFileSync } from 'node:fs';

const baca = f => { const p = new URL(`../.rakit/${f}`, import.meta.url); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}; };
const { dilewati = [], tinjau = [] } = baca('laporan.json');
const { catatan = [] } = baca('hasil.json');
for (const t of dilewati) console.log(`- Tambalan tidak terpasang, bagian ini kembali ke tampilan asli OSIRIS: \`${t}\``);
for (const t of tinjau) console.log(`- Berkas OSIRIS yang kita ganti utuh berubah, tinjau lalu \`node alat/rakit.mjs --tandai\`: \`${t}\``);
for (const t of catatan) console.log(`- ${t}`);
