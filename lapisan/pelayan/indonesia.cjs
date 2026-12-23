'use strict';
/**
 * indonesia.cjs: kamera kota, jalur macet, dan tempat wisata di Indonesia dari portal resminya (portal-indonesia.cjs).
 *
 * Berkala membaca daftar tiap portal, memeriksa siarannya satu per satu, lalu menulis hasilnya ke .cache/indonesia.json. Situsnya
 * membaca berkas itu sebagai wilayah "indonesia" (src/cctv-dunia/indonesia-server.ts). Daftar bawaan (indonesia-awal.json) dibuat
 * alat/kumpul-indonesia.mjs, supaya kameranya sudah ada sejak detik pertama.
 *
 *   hidup  siarannya menjawab dan gambarnya baru: tampil untuk semua orang
 *   ragu   servernya tidak bisa dijangkau dari sini (jaringan ditolak, port ditutup): dicoba peramban pengunjung
 *   mati   servernya menjawab, tetapi siarannya tidak ada, membeku, atau sudah berakhir: tidak tampil
 *   tunggu kamera baru yang belum terlihat bergerak: bisa saja rekaman lama, jadi dilihat sekali lagi 20 menit kemudian
 *
 * Satu portal yang rusak tidak mengganggu yang lain, dan daftar yang gagal dibaca tetap memakai yang lama. Tiap server hanya
 * dibuka tiga sambungan sekaligus.
 */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { PORTAL, TAUTAN } = require('./portal-indonesia.cjs');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const MENIT = 60_000, SERENTAK_PORTAL = 4, SERENTAK_HOST = 3, BATAS_ISI = 8_000_000;
/** Siaran yang berhenti memperbarui diri selama ini dianggap rekaman basi. Gambar langsung YouTube berganti tiap ±5 menit. */
const BASI = 15 * MENIT, BASI_YOUTUBE = 18 * MENIT;

const jeda = ms => new Promise(r => setTimeout(r, ms));
const baca = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const polos = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sidik = b => createHash('sha1').update(b).digest('base64url').slice(0, 16);

async function minta(url, opsi = {}, batas = BATAS_ISI, waktu = 20_000) {
  const r = await fetch(url, { redirect: 'follow', ...opsi, headers: { 'user-agent': UA, accept: '*/*', ...opsi.headers }, signal: AbortSignal.timeout(waktu) });
  const potongan = []; let n = 0;
  if (r.body) for await (const p of r.body) { potongan.push(p); if ((n += p.length) >= batas) break; }
  return { status: r.status, ok: r.ok, url: r.url, kepala: r.headers, isi: Buffer.concat(potongan) };
}
const alat = {
  teks: async (u, o) => { const r = await minta(u, o); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.isi.toString('utf8'); },
  json: async (u, o) => JSON.parse(await alat.teks(u, o)),
};
/** Mengerjakan daftar dengan batas banyaknya yang bersamaan. */
async function bersamaan(daftar, n, kerja) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, daftar.length) }, async () => { while (i < daftar.length) await kerja(daftar[i++]); }));
}

/* ── Nama dan letak ── */

const TETAP = /^(?:CCTV|PTZ|BLK|PUPR|JL\.?|KM|RS|RSUD|SD|SMP|SMA|SMK|SMPN\d*|SMAN\d*|BRI|BNI|BCA|BPN|DPRD|PLN|PDAM|POM|SPBU|GOR|UNS|UMS|UMY|UGM|UNTAN|UNDIP|BPP|TPR|JJLS|JPO|MPP|RTH|SKA|MTQ|MOG|PKK|KH|HI|II|III|IV|VI|TNI|POLRI|POLDA|KOMINFO|GT|KB|BI|LW)[.,)]*$/;
/** "SIMPANG 4 PASAR (arah utara)" menjadi "Simpang 4 Pasar (arah utara)"; singkatan dibiarkan. */
function nama(n) {
  n = n.replace(/_/g, ' ').replace(/^(?:cctv|kamera|atcs)\s*[-:.]?\s+(?=\p{L})/iu, '').replace(/\b(?:sp|simp|spg)(?:\.\s*|\s+|(?=\d))(?=[\p{L}\d])/iu, 'Simpang ').replace(/\s+/g, ' ').replace(/\s+([,)])/g, '$1').trim();
  const teriak = n.split(' ').filter(k => /\p{L}{3}/u.test(k));
  if (!teriak.some(k => k === k.toUpperCase())) return n.replace(/^\p{Ll}/u, a => a.toUpperCase());
  return n.split(' ').map(k => (TETAP.test(k.replace(/^\(/, '')) || /\d/.test(k) || k !== k.toUpperCase() ? k : k.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))).join(' ');
}

const POSISI = baca(path.join(__dirname, 'posisi-indonesia.json')) ?? {};
/** Letak menurut nama: kunci terpanjang yang ada di dalam namanya; angka ketiga menandai letak perkiraan. */
function dikenal(daerah, n) {
  // "Gunung Mas arah Puncak Pass" berdiri di Gunung Mas.
  const t = ` ${polos(n.replace(/\s\(?arah\s.*$/i, ''))} `;
  let pilih = null;
  for (const [kunci, titik] of Object.entries(daerah.titik ?? {})) if (t.includes(` ${kunci} `) && (!pilih || kunci.length > pilih[0].length)) pilih = [kunci, titik];
  return pilih && { lat: pilih[1][0], lng: pilih[1][1], ...(pilih[1][2] && { kira: true }) };
}
/** Untuk portal tanpa koordinat. Yang namanya tidak dikenal ditaruh di sekitar pusat kotanya. */
function letak(kode, n, urutan) {
  const daerah = POSISI[kode]; if (!daerah) return null;
  const ada = dikenal(daerah, n); if (ada) return ada;
  const sudut = urutan * 2.4, jauh = 0.004 + 0.0016 * Math.sqrt(urutan);
  return { lat: daerah.pusat[0] + Math.sin(sudut) * jauh, lng: daerah.pusat[1] + Math.cos(sudut) * jauh, kira: true };
}
/** Koordinat di luar Indonesia adalah salah ketik (kerap terbalik, atau tanda minusnya hilang). */
function betulkan(lat, lng) {
  const sah = (a, b) => Number.isFinite(a) && Number.isFinite(b) && a > -11.2 && a < 6.3 && b > 94.8 && b < 141.2 && (a || b);
  return sah(lat, lng) ? [lat, lng] : sah(lng, lat) ? [lng, lat] : sah(-lat, lng) ? [-lat, lng] : null;
}

const youtube = u => /youtube\.com\/embed\/([\w-]{11})/.exec(u)?.[1];

/** Daftar satu portal, dirapikan: nama, letak, nomor yang tetap sama walau alamat siarannya berganti. */
function rapikan(portal, mentah, lama) {
  const dulu = new Map((lama ?? []).map(k => [k.id, k])), pakai = new Set(), alamat = new Set(), penuh = new Map(), hasil = [];
  let urut = 0;
  for (const m of mentah) {
    if (!m?.url || !m.nama || !/^https:\/\//.test(m.url) || /[<>"'\s@]/.test(m.url) || alamat.has(m.url)) continue;
    alamat.add(m.url);
    const n = nama(m.nama), t = betulkan(Number(m.lat), Number(m.lng));
    // `bawaan`: portal yang menaruh kamera tanpa koordinat di satu titik yang salah. Di sana nama yang dikenal lebih dipercaya.
    const bawaan = POSISI[portal.kode]?.bawaan, salah = t && bawaan && Math.hypot(t[0] - bawaan[0], t[1] - bawaan[1]) < 0.0015;
    const l = (bawaan && dikenal(POSISI[portal.kode], n)) || (t && !salah ? { lat: t[0], lng: t[1] } : letak(portal.kode, n, urut++));
    if (!l) continue;
    // Beberapa kamera di satu tiang: digeser belasan meter supaya semuanya bisa diketuk di peta.
    const tiang = `${l.lat.toFixed(4)},${l.lng.toFixed(4)}`, ke = penuh.get(tiang) ?? 0;
    penuh.set(tiang, ke + 1);
    if (ke) { const sudut = ke * 2.4, jauh = 0.00011 * Math.sqrt(ke); l.lat += Math.sin(sudut) * jauh; l.lng += Math.cos(sudut) * jauh; }
    let id = `idn-${portal.kode}-${polos(n).replace(/ /g, '-').slice(0, 60)}`;
    for (let i = 2; pakai.has(id); i++) id = `${id.replace(/~\d+$/, '')}~${i}`;
    pakai.add(id);
    const d = dulu.get(id), sama = d?.url === m.url;
    hasil.push({
      id, nama: n, lat: +l.lat.toFixed(6), lng: +l.lng.toFixed(6), ...(l.kira && { kira: true }), url: m.url, ...(m.gambar && { gambar: m.gambar }), ...(m.padam && { padam: true }),
      ...(d && { st: d.st, gagal: d.gagal, gerak: d.gerak }), ...(sama && { cors: d.cors, sematan: d.sematan, sampul: d.sampul, besar: d.besar, foto: d.foto, sidik: d.sidik, sejak: d.sejak }),
    });
  }
  return hasil;
}

/* ── Memeriksa siaran ── */

const ditolak = s => s === 401 || s === 403 || s === 429 || s === 451 || s >= 500;
/** Asal netral: yang dilihat hanya apakah servernya mengizinkan halaman lain membaca siarannya. */
const ASAL = 'https://example.com';

/** Isinya masih sama persis dengan yang pertama kali terlihat selama `batas` yang lalu. `gerak`: pernah terlihat berganti. */
function beku(k, s, batas) {
  if (k.sidik !== s) { if (k.sidik) k.gerak = true; k.sidik = s; k.sejak = Date.now(); }
  return Date.now() - (k.sejak ??= Date.now()) > batas;
}

async function periksaHls(k) {
  const kepala = { origin: ASAL, referer: `${ASAL}/` };
  let r = await minta(k.url, { headers: kepala }, 262_144, 14_000);
  const cors = r.kepala.get('access-control-allow-origin');
  if (!r.ok) return ditolak(r.status) ? 'ragu' : 'mati';
  let t = r.isi.toString('utf8');
  if (!t.startsWith('#EXTM3U')) return 'mati';
  if (!/#EXTINF/.test(t)) {
    const anak = t.split('\n').map(b => b.trim()).find(b => b && !b.startsWith('#'));
    if (!anak) return 'mati';
    r = await minta(new URL(anak, r.url).href, { headers: kepala }, 262_144, 14_000);
    if (!r.ok) return ditolak(r.status) ? 'ragu' : 'mati';
    t = r.isi.toString('utf8');
  }
  if (!/#EXTINF|#EXT-X-PART/.test(t) || /#EXT-X-ENDLIST/.test(t)) return 'mati';
  k.cors = cors === '*' || cors === ASAL;
  const ubah = Date.parse(r.kepala.get('last-modified') ?? ''), kini = Date.parse(r.kepala.get('date') ?? '') || Date.now();
  const jam = [...t.matchAll(/#EXT-X-PROGRAM-DATE-TIME:(\S+)/g)].map(m => Date.parse(m[1])).filter(Number.isFinite).at(-1);
  if (Number.isFinite(ubah) && kini - ubah > BASI) return 'mati';
  if (Number.isFinite(jam) && Math.abs(kini - jam) > BASI && !Number.isFinite(ubah)) return 'mati';
  // Tanpa keterangan waktu: daftar potongan yang sama persis dengan putaran lalu berarti siarannya membeku.
  if (!Number.isFinite(ubah) && !Number.isFinite(jam) && beku(k, sidik(t), MENIT)) return 'beku';
  if (k.gambar && k.foto === undefined) k.foto = await minta(k.gambar, { method: 'HEAD' }, 1, 8000).then(g => g.ok && /^image\//.test(g.kepala.get('content-type') ?? ''), () => false);
  return 'hidup';
}

/** Halaman tontonnya sendiri: true hidup, false sudah berakhir atau belum mulai, null bila YouTube tidak mau menjawab. */
async function sedangTayang(id) {
  const r = await minta(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'accept-language': 'en', cookie: 'CONSENT=YES+1' } }, BATAS_ISI, 20_000), t = r.isi.toString('utf8');
  const kapan = /"dateText":\{"simpleText":"([^"]*)"/.exec(t)?.[1];
  return !r.ok || !kapan ? null : /"isLive":true/.test(t) && /^(?:Started streaming|Streaming)/.test(kapan);
}

/** `terdaftar`: nomornya baru saja terbaca sebagai siaran langsung di kanalnya. */
async function periksaYouTube(k, terdaftar) {
  const id = youtube(k.url);
  // 401: pemiliknya mematikan pemutaran di situs lain. Gambar terakhirnya tetap boleh ditampilkan, dengan tautan ke YouTube.
  if (k.sematan === undefined) {
    const s = (await minta(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`, {}, 65_536, 12_000)).status;
    if (s === 200) k.sematan = true; else if (s === 401 || s === 403) k.sematan = false; else if (s === 400 || s === 404) return 'mati';
  }
  if (k.sematan === false && k.besar === undefined) k.besar = (await minta(`https://i.ytimg.com/vi/${id}/maxresdefault_live.jpg`, { method: 'HEAD' }, 1, 8000)).ok;
  const g = await minta(`https://i.ytimg.com/vi/${id}/hqdefault_live.jpg`, {}, 2_000_000, 12_000);
  if (!g.ok) return g.status === 404 ? 'mati' : k.st ?? 'mati';
  // ETag-nya menghitung gambar yang sudah diambil dari siarannya: naik tiap ±5 menit, 0 bila belum pernah tayang. Bila pemiliknya
  // memasang foto sampul, isinya jam foto itu diunggah, dan gambarnya tidak berkata apa-apa tentang siarannya.
  const hitung = Number(g.kepala.get('etag')?.replace(/\D/g, '') || NaN);
  if (hitung > 1e9) {
    k.sampul = true;
    return terdaftar ? 'hidup' : { true: 'hidup', false: 'beku' }[await sedangTayang(id)] ?? k.st ?? 'mati';
  }
  delete k.sampul;
  // Gambar yang sama terus: siarannya putus, atau hanya papan "CCTV offline".
  return hitung === 0 || beku(k, sidik(g.isi), BASI_YOUTUBE) ? 'beku' : 'hidup';
}

async function periksaBingkai(k) {
  const r = await minta(k.url, { headers: { referer: `${ASAL}/` } }, 262_144, 14_000);
  if (!r.ok) return ditolak(r.status) ? 'ragu' : 'mati';
  const x = r.kepala.get('x-frame-options'), c = /frame-ancestors([^;]*)/i.exec(r.kepala.get('content-security-policy') ?? '')?.[1];
  return x || (c && !/\*(?:\s|$)|https:(?:\s|$)/.test(c)) ? 'mati' : 'hidup';
}

/**
 * Memeriksa semua kamera satu portal. Host yang tidak menjawab satu pun kameranya dianggap tidak terjangkau dari sini.
 * `terbaca`: daftar portalnya baru saja berhasil dibaca. `tegas`: sekali gagal langsung dilepas.
 */
async function periksa(portal, kamera, { terbaca, tegas }) {
  const host = new Map();
  for (const k of kamera) { const h = new URL(k.url).host; if (!host.has(h)) host.set(h, []); host.get(h).push(k); }
  await bersamaan([...host.values()], 8, async daftar => {
    const kerja = youtube(daftar[0].url) ? k => periksaYouTube(k, portal.kanal && terbaca) : portal.bingkai ? periksaBingkai : periksaHls;
    let berturut = 0, menjawab = false;
    await bersamaan(daftar, SERENTAK_HOST, async k => {
      if (k.padam) { k.baru = 'mati'; return; }
      // Enam kali berturut-turut tidak terjangkau: sisanya tidak perlu dicoba.
      if (berturut >= 6 && !menjawab) { k.baru = 'ragu'; return; }
      try { k.baru = await kerja(k); if (k.baru !== 'ragu') { menjawab = true; berturut = 0; } else berturut++; } catch { k.baru = 'ragu'; berturut++; }
    });
    // Servernya jelas terjangkau, jadi yang tidak menjawab memang sedang mati.
    if (menjawab) for (const k of daftar) if (k.baru === 'ragu') k.baru = 'mati';
  });
  for (const k of kamera) {
    // Sekali gagal belum tentu mati: yang tadinya hidup baru dilepas sesudah dua putaran. Yang membeku sudah pasti.
    const pasti = tegas || k.padam || k.baru === 'beku';
    if (k.baru === 'beku') k.baru = 'mati';
    if (k.baru === 'hidup' && k.st !== 'hidup' && k.sidik && !k.gerak) k.baru = k.st === 'ragu' ? 'ragu' : 'tunggu';
    k.gagal = k.baru === 'mati' ? (k.gagal ?? 0) + 1 : 0;
    k.st = k.baru === 'mati' && k.st === 'hidup' && k.gagal < 2 && !pasti ? 'hidup' : k.baru;
    delete k.baru;
  }
}

/* ── Hasil untuk situsnya ── */

/**
 * Bentuk kamera OSIRIS. `asli`: siarannya hanya bisa diputar pemutar bawaan peramban. `tanpaSalin`: tidak boleh diambil gambarnya.
 * `sampul`: gambar YouTube-nya foto unggahan pemilik kanal, bukan keadaan sekarang.
 */
function kamera(portal, k) {
  const id = youtube(k.url), dasar = { id: k.id, lat: k.lat, lng: k.lng, name: k.nama, city: portal.kota, country: 'Indonesia', source: `${portal.sumber}${k.kira ? ' (letak perkiraan)' : ''}` };
  if (id && k.sematan === false) return { ...dasar, ...(!k.sampul && { feed_url: `https://i.ytimg.com/vi/${id}/${k.besar ? 'maxresdefault' : 'hqdefault'}_live.jpg` }), external_url: `https://www.youtube.com/watch?v=${id}` };
  if (id) return { ...dasar, stream_url: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1`, stream_type: 'iframe', ...(k.sampul && { sampul: 1 }) };
  if (portal.bingkai) return { ...dasar, stream_url: k.url, stream_type: 'iframe', external_url: portal.situs };
  return { ...dasar, stream_url: k.url, stream_type: 'hls', external_url: portal.situs, ...(k.gambar && k.foto && { feed_url: k.gambar }), ...(k.st === 'hidup' && k.cors === false && { asli: 1 }), ...(portal.tanpaSalin && { tanpaSalin: 1 }) };
}

/** Portal yang siarannya hanya boleh diputar di halamannya sendiri: satu penanda per kota, mengantar ke sana. */
const penanda = s => ({ id: `idn-situs-${s.kode}`, lat: s.lat, lng: s.lng, name: `CCTV ${s.kota}${s.jumlah ? `, ${s.jumlah} kamera` : ''}`, city: s.kota, country: 'Indonesia', external_url: s.situs, source: 'Portal resmi pemerintah daerah' });

function hasil(data) {
  const alamat = new Set(), bagi = st => PORTAL.flatMap(p => (data.portal[p.kode]?.kamera ?? []).filter(k => k.st === st && !alamat.has(k.url) && alamat.add(k.url)).map(k => kamera(p, k)));
  return {
    v: 1, pada: data.pada, kamera: [...bagi('hidup'), ...TAUTAN.map(penanda)], calon: bagi('ragu'),
    portal: PORTAL.map(p => { const d = data.portal[p.kode], n = st => (d?.kamera ?? []).filter(k => k.st === st).length; return { kode: p.kode, kota: p.kota, sumber: p.sumber, situs: p.situs, hidup: n('hidup'), ragu: n('ragu'), mati: n('mati'), pada: d?.pada, ...(d?.galat && { galat: d.galat }) }; }),
  };
}

/* ── Putaran ── */

async function kerjakan(data, portal, { catat, tegas }) {
  const d = (data.portal[portal.kode] ??= { kamera: [] });
  try {
    // Portal daerah kerap tersandung sesaat: sekali gagal dicoba lagi.
    const mentah = (await portal.ambil(alat).catch(async () => { await jeda(4000); return portal.ambil(alat); })).filter(Boolean);
    // Halaman yang berubah susunannya bisa terbaca separuh; daftar lama lebih baik daripada itu.
    if (!mentah.length || mentah.length < d.kamera.length * 0.3) throw new Error(`hanya ${mentah.length} kamera terbaca`);
    d.kamera = rapikan(portal, mentah, d.kamera);
    delete d.galat;
  } catch (g) { d.galat = String(g?.cause?.code || g?.message || g).slice(0, 120); }
  if (d.kamera.length) await periksa(portal, d.kamera, { terbaca: !d.galat, tegas });
  d.pada = Date.now();
  const n = st => d.kamera.filter(k => k.st === st).length;
  catat?.(`${portal.kode}: ${n('hidup')} hidup, ${n('ragu')} ragu, ${n('mati')} mati${d.galat ? ` (daftar: ${d.galat})` : ''}`);
}

/** Seberapa sering tiap portal dibaca dan diperiksa. Nomor siaran YouTube berganti kapan saja, jadi lebih sering. */
const tiap = (p, d) => (d?.kamera?.some(k => k.st === 'tunggu') ? 20 : p.kanal ? 50 : 150) * MENIT;

async function putaran(data, { semua = false, tegas = false, simpan, catat } = {}) {
  const giliran = PORTAL.filter(p => semua || Date.now() - (data.portal[p.kode]?.pada ?? 0) >= tiap(p, data.portal[p.kode]));
  await bersamaan(giliran, SERENTAK_PORTAL, async p => { await kerjakan(data, p, { catat, tegas }); data.pada = Date.now(); simpan?.(); });
  return giliran.length;
}

/** Dinyalakan mulai.cjs. Kegagalan apa pun di sini tidak menyentuh situsnya. */
async function nyalakan({ folder = path.join(process.cwd(), '.cache') } = {}) {
  const berkas = path.join(folder, 'indonesia.json'), catatan = path.join(folder, 'indonesia-periksa.json');
  const awal = baca(path.join(__dirname, 'indonesia-awal.json')) ?? { portal: {} }, lama = baca(catatan);
  // Portal yang baru ditambahkan di versi ini diambil dari daftar bawaan; selebihnya hasil pemeriksaan di sini sendiri.
  const data = { pada: lama?.pada ?? awal.pada, portal: { ...awal.portal, ...Object.fromEntries(Object.entries(lama?.portal ?? {}).filter(([, d]) => d.kamera?.length)) } };
  for (const [kode, d] of Object.entries(data.portal)) if (!lama?.portal?.[kode]) d.pada = 0;
  const tulis = (f, isi) => { fs.writeFileSync(`${f}.baru`, JSON.stringify(isi)); fs.renameSync(`${f}.baru`, f); };
  const simpan = () => { try { tulis(catatan, data); tulis(berkas, hasil(data)); } catch (g) { console.error('[indonesia]', g.message); } };
  simpan();
  // Di kontainer uji (alat/jalankan.sh) pemeriksaannya ditunda, supaya tiap rilis tidak ikut menanyai semua portal.
  await jeda((Number(process.env.CD_INDONESIA_TUNDA) || 15) * 1000);
  for (;;) {
    const n = await putaran(data, { simpan }).catch(g => { console.error('[indonesia]', g?.message || g); return 0; });
    if (n) { const h = hasil(data); console.log(`[indonesia] ${n} portal diperiksa: ${h.kamera.length} kamera hidup, ${h.calon.length} dicoba lewat peramban.`); }
    await jeda(5 * MENIT);
  }
}

module.exports = { nyalakan, putaran, hasil, nama, letak };
