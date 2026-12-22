'use strict';
/**
 * bersama.cjs: satu salinan padat dari jawaban besar yang isinya sama untuk semua pengunjung.
 *
 * OSIRIS menyalin seluruh daftar kamera (±28 MB) dan memadatkannya lagi untuk tiap permintaan. Beberapa puluh pengunjung yang
 * mengunduh bersamaan sudah menghabiskan memori kontainernya. Di sini daftar itu diminta ke situsnya paling sering sekali
 * semenit, disimpan dalam bentuk padat (±2,6 MB), dan salinan yang sama dikirim ke semua orang. Yang mengarahkan alamatnya ke
 * sini lapisan/ganti/src/middleware.ts; bila server ini tidak menyala, situsnya menjawab sendiri seperti aslinya.
 */
const http = require('node:http');
const { createGunzip } = require('node:zlib');

/**
 * Alamat yang dibagi. Selama `segar` salinannya dipakai begitu saja; sesudahnya masih dikirim sambil disegarkan di belakang layar,
 * sampai umurnya `basi`. Yang lebih tua dari itu ditunggu penggantinya. Satelit bergerak 7 km per detik, jadi umurnya pendek.
 */
const DIBAGI = {
  '/api/cctv?region=all': { segar: 60_000, basi: 15 * 60_000 },
  '/api/satellites': { segar: 10_000, basi: 30_000 },
};
/** Sesudah menyala, OSIRIS mengisi katalognya sedikit demi sedikit. Selama isinya masih bertambah, salinannya hanya berumur segini. */
const MASIH_DIISI = 5_000;

function nyalakan({ port = 7701, situs, kunci }) {
  const simpanan = new Map(), berjalan = new Map();

  const minta = jalur => new Promise((jadi, gagal) => {
    const m = http.get(situs + jalur, { headers: { 'accept-encoding': 'gzip', 'x-cd-asli': kunci }, timeout: 60_000 }, r => {
      const potongan = [];
      r.on('data', d => potongan.push(d));
      r.on('error', gagal);
      r.on('end', () => {
        if (r.statusCode !== 200 || !r.complete) return gagal(new Error(`HTTP ${r.statusCode}`));
        jadi({ isi: Buffer.concat(potongan), padat: r.headers['content-encoding'] === 'gzip', etag: r.headers.etag, jenis: r.headers['content-type'], simpan: r.headers['cache-control'] || '', pada: Date.now() });
      });
    });
    m.on('timeout', () => m.destroy(new Error('situsnya tidak menjawab')));
    m.on('error', gagal);
  });
  /** Begitu ukurannya tidak berubah lagi, jedanya digandakan sampai batas biasanya. Sebagian sumber memang tidak pernah menjawab. */
  const simpankan = (jalur, s) => {
    const lama = simpanan.get(jalur), batas = DIBAGI[jalur];
    const tetap = lama && !/no-store/.test(s.simpan) && Math.abs(s.isi.length - lama.isi.length) <= lama.isi.length * 0.005;
    s.segar = Math.min(tetap ? lama.segar * 2 : MASIH_DIISI, batas.segar);
    s.basi = s.segar < batas.segar ? s.segar : batas.basi;
    simpanan.set(jalur, s);
    return s;
  };
  /** Satu pengambilan untuk semua yang menunggu. */
  const segarkan = jalur => {
    if (!berjalan.has(jalur)) berjalan.set(jalur, minta(jalur).then(s => simpankan(jalur, s)).finally(() => berjalan.delete(jalur)));
    return berjalan.get(jalur);
  };
  async function salinan(jalur) {
    const s = simpanan.get(jalur), usia = s ? Date.now() - s.pada : Infinity;
    if (s && usia < s.segar) return s;
    const baru = segarkan(jalur);
    if (s && usia < s.basi) { baru.catch(() => {}); return s; }
    return baru.catch(g => { if (s) return s; throw g; });
  }

  const server = http.createServer(async (q, r) => {
    if (!Object.hasOwn(DIBAGI, q.url) || !/^(GET|HEAD)$/.test(q.method)) return r.writeHead(404).end();
    try {
      const s = await salinan(q.url);
      const kepala = { 'Content-Type': s.jenis || 'application/json; charset=utf-8', 'Cache-Control': s.simpan || 'no-store', Vary: 'Accept-Encoding', ...(s.etag && { ETag: s.etag }) };
      if (s.etag && (q.headers['if-none-match'] || '').includes(s.etag)) return r.writeHead(304, kepala).end();
      if (s.padat && !/\bgzip\b/.test(q.headers['accept-encoding'] || '')) {
        r.writeHead(200, kepala);
        if (q.method === 'HEAD') return r.end();
        const urai = createGunzip(); r.on('close', () => urai.destroy());
        urai.pipe(r); return urai.end(s.isi);
      }
      r.writeHead(200, { ...kepala, ...(s.padat && { 'Content-Encoding': 'gzip' }), 'Content-Length': s.isi.length });
      r.end(q.method === 'HEAD' ? undefined : s.isi);
    } catch (g) {
      console.error('[bersama]', q.url, g?.message || g);
      if (!r.headersSent) r.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      r.end('{"error":"Not ready yet"}');
    }
  });
  return new Promise((jadi, gagal) => { server.once('error', gagal); server.listen(port, '127.0.0.1', () => { server.on('error', g => console.error('[bersama]', g.message)); jadi(server); }); });
}

module.exports = { nyalakan };
