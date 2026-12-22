#!/usr/bin/env node
/**
 * uji-tambalan.mjs: seberapa tahan jangkar tambalan terhadap perubahan OSIRIS.
 *
 * Memutar ulang lapisan/tambalan.mjs pada tiap commit OSIRIS yang sudah lewat, tanpa merakit atau membangun. Jangkar yang
 * bertahan lama ke belakang biasanya juga bertahan ke depan; yang sering meleset sebaiknya diganti jangkarnya.
 *
 * Pakai:  node alat/uji-tambalan.mjs <klon git OSIRIS> [jumlah commit, bawaan 150]
 */
import { execFileSync } from 'node:child_process';
import { TAMBALAN } from '../lapisan/tambalan.mjs';
import { tambal } from './rakit.mjs';

const [, , repo, jumlah = '150'] = process.argv;
if (!repo) { console.error('Pakai: node alat/uji-tambalan.mjs <klon git OSIRIS> [jumlah commit]'); process.exit(1); }
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });

const versi = git('log', '--first-parent', '--format=%h %cs %s', '-n', jumlah).trim().split('\n');
const berkas = [...new Set(TAMBALAN.map(t => t.berkas))];
const isi = new Map(), hasil = new Map();
const luput = new Map(TAMBALAN.map(t => [t, []]));

for (const v of versi) {
  const h = v.slice(0, v.indexOf(' '));
  const pohon = new Map(git('ls-tree', h, '--', ...berkas).trim().split('\n').filter(Boolean).map(b => { const [kiri, nama] = b.split('\t'); return [nama, kiri.split(' ')[2]]; }));
  // Tambalan di berkas yang sama dipasang berurutan, jadi diuji sebagai satu rangkaian per isi berkas.
  for (const f of berkas) {
    const blob = pohon.get(f), kunci = `${f}@${blob}`;
    if (!hasil.has(kunci)) {
      if (blob && !isi.has(blob)) isi.set(blob, git('cat-file', 'blob', blob));
      let teks = blob ? isi.get(blob) : null;
      const gagal = [];
      for (const t of TAMBALAN.filter(x => x.berkas === f)) {
        const jadi = teks == null ? null : tambal(teks, t);
        if (jadi == null) gagal.push(t); else teks = jadi;
      }
      hasil.set(kunci, gagal);
    }
    for (const t of hasil.get(kunci)) luput.get(t).push(v);
  }
}

console.log(`${versi.length} versi OSIRIS, dari ${versi.at(-1).split(' ')[1]} sampai ${versi[0].split(' ')[1]}\n`);
for (const [t, daftar] of luput) {
  // Versi terbaru yang meleset: sesudah itu jangkarnya selalu ketemu.
  console.log(`${daftar.length ? '-' : 'v'} ${t.wajib ? 'wajib   ' : 'opsional'} ${t.nama.padEnd(20)} ${daftar.length ? `meleset di ${daftar.length} versi, terakhir ${daftar[0].slice(0, 60)}` : 'selalu ketemu'}`);
}
const wajib = versi.filter(v => [...luput].some(([t, d]) => t.wajib && d.includes(v))).length;
console.log(`\nPerakitan akan berhasil di ${versi.length - wajib} dari ${versi.length} versi.`);
