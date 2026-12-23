#!/usr/bin/env node
/**
 * daerah.mjs: menyusun daftar daerah Indonesia untuk pencarian, supaya daerah langsung ketemu tanpa menunggu layanan peta.
 *
 *   lapisan/public/cctv-dunia/daerah-id.json  diunduh peramban: provinsi, kabupaten, kota, semua kecamatan, dan kelurahan di
 *                                             kota-kota besar dan daerah wisata
 *   lapisan/pelayan/kampung-id.gz             tetap di server (src/cctv-dunia/kampung.ts): semua desa, kampung, pantai, gunung,
 *                                             danau, air terjun, stasiun, dan bandara
 *
 *   curl -O https://download.geonames.org/export/dump/ID.zip && unzip ID.zip ID.txt
 *   node alat/daerah.mjs ID.txt kabupaten.txt
 *
 * kabupaten.txt dari alat/tempat-osm.py: GeoNames sering tidak menyebut kabupaten satu desa, atau salah. Datanya dari GeoNames
 * (CC BY 4.0) dan batas kabupaten OpenStreetMap (ODbL), disebut di panel Tentang. Cukup diulang bila ada pemekaran daerah.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..'), KE = join(AKAR, 'lapisan/public/cctv-dunia/daerah-id.json'), KAMPUNG = join(AKAR, 'lapisan/pelayan/kampung-id.gz');
const [dari, pembetulan] = process.argv.slice(2);
if (!pembetulan) { console.error('Pakai: node alat/daerah.mjs <ID.txt dari GeoNames> <kabupaten.txt dari alat/tempat-osm.py>'); process.exit(1); }

const PROVINSI = {
  '01': 'Aceh', 26: 'Sumatera Utara', 24: 'Sumatera Barat', 37: 'Riau', '05': 'Jambi', 32: 'Sumatera Selatan', '03': 'Bengkulu', 15: 'Lampung', 35: 'Bangka Belitung', 40: 'Kepulauan Riau',
  '04': 'Jakarta', 30: 'Jawa Barat', '07': 'Jawa Tengah', 10: 'DI Yogyakarta', '08': 'Jawa Timur', 33: 'Banten', '02': 'Bali', 17: 'Nusa Tenggara Barat', 18: 'Nusa Tenggara Timur',
  11: 'Kalimantan Barat', 13: 'Kalimantan Tengah', 12: 'Kalimantan Selatan', 14: 'Kalimantan Timur', 42: 'Kalimantan Utara', 31: 'Sulawesi Utara', 21: 'Sulawesi Tengah', 38: 'Sulawesi Selatan',
  22: 'Sulawesi Tenggara', 34: 'Gorontalo', 41: 'Sulawesi Barat', 28: 'Maluku', 29: 'Maluku Utara', 36: 'Papua', 39: 'Papua Barat', PD: 'Papua Barat Daya', PT: 'Papua Tengah', PE: 'Papua Pegunungan', PS: 'Papua Selatan',
};
/** Kelurahannya ikut didaftar: di kota-kota ini orang mencari dengan nama kelurahan (Kemang, Menteng, Dago). */
const KOTA_BESAR = /Jakarta (?!.*Seribu)|^Kota (?:Bandung|Surabaya|Semarang|Yogyakarta|Surakarta|Bogor|Depok|Bekasi|Tangerang|Tangerang Selatan|Malang|Denpasar|Medan|Makassar|Palembang)$|^Kabupaten (?:Badung|Gianyar|Sleman|Bantul|Bogor|Bandung Barat)$/;

const baris = readFileSync(dari, 'utf8').split('\n').map(l => l.split('\t')).filter(c => c.length > 14)
  .map(c => ({ id: c[0], nama: c[1].replace(/\s+/g, ' ').trim(), lat: +c[4], lng: +c[5], jenis: c[7], prov: c[10], kab: c[11], jiwa: +c[14] || 0, lain: c[3].split(',') }));
const betul = new Map(readFileSync(pembetulan, 'utf8').split('\n').filter(Boolean).map(l => l.split(' ')).map(([id, prov, kab]) => [id, { prov, kab }]));
for (const b of baris) { const k = betul.get(b.id); if (k) Object.assign(b, k); }
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lng - b.lng) * 111.2 * Math.cos((a.lat * Math.PI) / 180));

/* ── Kabupaten dan kota ── */
const ARAH = { North: 'Utara', South: 'Selatan', East: 'Timur', West: 'Barat', Central: 'Tengah' };
function namaKab({ nama, lain }) {
  let n = nama;
  if (!/^(?:Kabupaten|Kota) /.test(n) || /North|South|East|West|Central/.test(n)) n = lain.find(x => /^(?:Kabupaten|Kota) /.test(x) && !/North|South|East|West|Central/.test(x)) ?? n;
  n = n.replace(/^(.*) Regency$/, 'Kabupaten $1').replace(/^(.*) City$/, 'Kota $1').replace(/^(Kabupaten|Kota) (North|South|East|West|Central) (.+)$/, (_, j, a, x) => `${j} ${x} ${ARAH[a]}`);
  return n.replace(/^(?:Kota|Kabupaten) Administrasi /, '').replace(/^Kota (Jakarta .+)$/, '$1').trim();
}
const KAB = new Map();
for (const b of baris) if (b.jenis === 'ADM2' && b.kab && !KAB.has(`${b.prov}|${b.kab}`)) KAB.set(`${b.prov}|${b.kab}`, { nama: namaKab(b), lat: b.lat, lng: b.lng, prov: b.prov });
// Letaknya di ibu kotanya, bukan di titik tengah wilayahnya yang sering hutan atau laut.
for (const b of baris) if (['PPLC', 'PPLA', 'PPLA2'].includes(b.jenis) && b.kab) { const k = KAB.get(`${b.prov}|${b.kab}`); if (k && !k.ibu && km(k, b) < 90) Object.assign(k, { ibu: b.nama, lat: b.lat, lng: b.lng }); }

/* ── Kabupaten tiap desa dan kecamatan: tertulis di datanya, atau ditentukan dari permukiman di sekitarnya ── */
const petak = new Map(), P = 20, kunci = (i, j) => i * 100_000 + j;
for (const b of baris) if (b.kab && KAB.has(`${b.prov}|${b.kab}`) && /^(?:PPL|PPLX|PPLA3|PPLA4|ADM4)$/.test(b.jenis)) {
  const k = kunci(Math.floor(b.lat * P), Math.floor(b.lng * P)); const d = petak.get(k); if (d) d.push(b); else petak.set(k, [b]);
}
function induk(b, bebas = false) {
  let suara = new Map();
  for (const r of [1, 2, 4, 8]) {
    let jumlah = 0; suara = new Map();
    for (let i = Math.floor(b.lat * P) - r; i <= Math.floor(b.lat * P) + r; i++) for (let j = Math.floor(b.lng * P) - r; j <= Math.floor(b.lng * P) + r; j++) for (const t of petak.get(kunci(i, j)) ?? []) {
      if (!bebas && t.prov !== b.prov) continue;
      const d = km(b, t); if (d > 5.5 * r) continue;
      const v = 1 / (0.5 + d) ** 1.5; jumlah += v; suara.set(`${t.prov}|${t.kab}`, (suara.get(`${t.prov}|${t.kab}`) ?? 0) + v);
    }
    if (jumlah > 0.6) break;
  }
  return [...suara].sort((x, y) => y[1] - x[1])[0]?.[0] ?? (bebas ? null : induk(b, true));
}
const milik = b => (KAB.has(`${b.prov}|${b.kab}`) ? `${b.prov}|${b.kab}` : induk(b));
const pusat = new Map();
for (const b of baris) if (/^PPLA?[23]?$|^PPLX$/.test(b.jenis)) { const n = b.nama.toLowerCase(); const d = pusat.get(n); if (d) d.push(b); else pusat.set(n, [b]); }
const URUT = { PPLA: 0, PPLA2: 0, PPLA3: 1, PPL: 2, PPLX: 3 };
/** Letak permukiman yang senama di dekat titik tengahnya: di sanalah pasar, simpang, dan kameranya. */
const letak = (b, nama, jauh) => { const d = (pusat.get(nama.toLowerCase()) ?? []).filter(x => km(x, b) < jauh).sort((x, y) => URUT[x.jenis] - URUT[y.jenis] || km(x, b) - km(y, b))[0]; return d ?? b; };

/* ── Tulis ── */
const indukNama = [], nomorInduk = new Map(), isi = [], ada = new Set();
const keInduk = s => { if (!nomorInduk.has(s)) { nomorInduk.set(s, indukNama.length); indukNama.push(s); } return nomorInduk.get(s); };
const tambah = (nama, ind, b, jenis) => {
  const n = nama.replace(/[|;]/g, ' ').trim(), k = `${n}|${ind}|${jenis}`;
  if (n.length < 3 || ada.has(k)) return;
  ada.add(k); isi.push([n, keInduk(ind), Math.round(b.lat * 1000), Math.round(b.lng * 1000), jenis].join('|'));
};
for (const b of baris) if (b.jenis === 'ADM1' && PROVINSI[b.prov]) tambah(PROVINSI[b.prov], 'Indonesia', b, 'p');
for (const k of KAB.values()) tambah(k.nama, PROVINSI[k.prov] ?? 'Indonesia', /^Kota /.test(k.nama) ? letak(k, k.nama.slice(5), 12) : k, /^Kabupaten /.test(k.nama) ? 'b' : 'k');
const bersih = n => n.replace(/^(?:Kecamatan|Kec\.?|Distrik|Kelurahan|Kalurahan|Desa|Kel\.?) (?=\S{3})/i, '').replace(/ (?:Sub-?district|District)$/i, '').replace(/^(North|South|East|West|Central) (.+)$/, (_, a, x) => `${x} ${ARAH[a]}`);
let yatim = 0;
for (const b of baris) if (b.jenis === 'ADM3') {
  const i = milik(b), k = i && KAB.get(i), n = bersih(b.nama); if (!k) { yatim++; continue; }
  tambah(n, `${k.nama}, ${PROVINSI[k.prov]}`, letak(b, n, 9), 'c');
}
// Ibu kota kabupaten yang namanya bukan nama kecamatan.
for (const k of KAB.values()) if (k.ibu && ![...'ck'].some(j => ada.has(`${k.ibu}|${k.nama}, ${PROVINSI[k.prov]}|${j}`)) && !k.nama.endsWith(` ${k.ibu}`)) tambah(k.ibu, `${k.nama}, ${PROVINSI[k.prov]}`, k, 'i');
const besar = [...KAB.values()].filter(k => KOTA_BESAR.test(k.nama));
for (const b of baris) if (b.jenis === 'ADM4' && besar.some(k => km(k, b) < 45)) {
  const k = KAB.get(milik(b)); if (!k || !KOTA_BESAR.test(k.nama)) continue;
  const n = bersih(b.nama), ind = `${k.nama}, ${PROVINSI[k.prov]}`; if (!ada.has(`${n}|${ind}|c`)) tambah(n, ind, b, 'l');
}
const json = JSON.stringify({ v: 1, induk: indukNama, isi: isi.join(';') });
writeFileSync(KE, json);
const hitung = {}; for (const x of isi) { const j = x.at(-1); hitung[j] = (hitung[j] ?? 0) + 1; }
console.log(`${isi.length} daerah (${Object.entries(hitung).map(([j, n]) => `${j} ${n}`).join(', ')}; ${yatim} kecamatan tanpa induk dilewati), ${(json.length / 1024) | 0} KB, padat ${(gzipSync(json).length / 1024) | 0} KB`);

/* ── Kampung: satu berkas biner yang langsung bisa dicari server ── */

/** d desa dan kelurahan, k kampung, a alam, s bangunan dan stasiun. */
const GOLONGAN = { ADM4: 'd', PPLA4: 'd', PPL: 'k', PPLX: 'k', PPLL: 'k', BCH: 'a', VLC: 'a', MT: 'a', PK: 'a', ISL: 'a', LK: 'a', RSV: 'a', FLLS: 'a', AIRP: 's', RSTN: 's', RSTP: 's', PRT: 's', FY: 's', TMPL: 's', HSTS: 's', MNMT: 's', MUS: 's', ZOO: 's', PRK: 's', MALL: 's', MKT: 's', STDM: 's', UNIV: 's' };
const asli = n => n.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
const indukKampung = [], nomorKampung = new Map(), kampung = [], senama = new Map();
for (const b of baris.filter(b => GOLONGAN[b.jenis]).sort((x, y) => (URUT[x.jenis] ?? 4) - (URUT[y.jenis] ?? 4))) {
  const n = asli(bersih(b.nama)), k = KAB.get(milik(b) ?? ''); if (!k || n.length < 3 || n.length > 48) continue;
  // Desa dan kampung yang senama di tempat yang sama cukup satu.
  const d = senama.get(n), dekat = d?.find(x => km(x, b) < (GOLONGAN[b.jenis] === 'd' ? 4 : 1.6));
  if (dekat) { if (GOLONGAN[b.jenis] === 'd') dekat.gol = 'd'; continue; }
  const di = `${k.nama}, ${PROVINSI[k.prov]}`; if (!nomorKampung.has(di)) { nomorKampung.set(di, indukKampung.length); indukKampung.push(di); }
  const x = { n, lat: b.lat, lng: b.lng, gol: GOLONGAN[b.jenis], induk: nomorKampung.get(di) };
  kampung.push(x); if (d) d.push(x); else senama.set(n, [x]);
}
kampung.sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : a.induk - b.induk));
const kepala = Buffer.from(`${JSON.stringify({ v: 1, n: kampung.length, induk: indukKampung })}\n`), nama = Buffer.from(kampung.map(k => `${k.n}\n`).join(''), 'latin1');
const kolom = f => Buffer.from(Uint16Array.from(kampung, f).buffer);
const berkas = gzipSync(Buffer.concat([kepala, nama, kolom(k => Math.round((k.lat + 12) * 1000)), kolom(k => Math.round((k.lng - 94) * 1000)), kolom(k => k.induk), Buffer.from(kampung.map(k => k.gol).join(''), 'latin1')]), { level: 9 });
writeFileSync(KAMPUNG, berkas);
const golongan = {}; for (const k of kampung) golongan[k.gol] = (golongan[k.gol] ?? 0) + 1;
console.log(`${kampung.length} kampung (${Object.entries(golongan).map(([j, n]) => `${j} ${n}`).join(', ')}) di ${indukKampung.length} kabupaten, padat ${(berkas.length / 1024) | 0} KB`);
