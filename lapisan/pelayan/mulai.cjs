'use strict';
/**
 * mulai.cjs: menyalakan CCTV Dunia (server.js) bersama pendampingnya, semuanya di proses ini: server pindai untuk panel RECON
 * (pindai.cjs), salinan daftar kamera untuk semua pengunjung (bersama.cjs), dan pemeriksa kamera Indonesia (indonesia.cjs).
 *
 * Pendamping yang terganggu tidak ikut mematikan situs. Bila server.js berhenti, kontainernya ikut berhenti dan dinyalakan ulang
 * Docker. Server pindai lain bisa ditunjuk lewat SCANNER_URL + SCANNER_KEY.
 */
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');

const env = { ...process.env };
process.env.UV_THREADPOOL_SIZE = '8'; // yang banyak hanya untuk situsnya
// Satu jawaban aneh dari situs yang dipindai tidak boleh menjatuhkan semuanya.
process.on('uncaughtException', g => console.error('[mulai]', g?.stack || g));
process.on('unhandledRejection', g => console.error('[mulai]', g?.stack || g));

if (!env.SCANNER_URL) {
  env.SCANNER_URL = 'http://127.0.0.1:7700';
  env.SCANNER_KEY = randomBytes(24).toString('hex');
  require('./pindai.cjs').nyalakan({ port: 7700, kunci: env.SCANNER_KEY });
}

// Daftar kamera Indonesia ditulis lebih dulu, supaya sudah ada saat situsnya menyala.
require('./indonesia.cjs').nyalakan().catch(g => console.error('[mulai] indonesia:', g?.message || g));

/* ── Situs ── */
let situs = null;
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { if (situs) situs.kill(s); else process.exit(0); });
const kunci = randomBytes(24).toString('hex'), alamat = `http://127.0.0.1:${env.PORT || 3000}`;
require('./bersama.cjs').nyalakan({ port: 7701, situs: alamat, kunci })
  .then(() => { env.CD_BERSAMA = 'http://127.0.0.1:7701'; env.CD_KUNCI = kunci; }, g => console.error('[mulai] bersama:', g.message))
  .then(() => {
    situs = spawn(process.execPath, [`--max-old-space-size=${Number(env.CD_HEAP) || 700}`, 'server.js'], { env, stdio: 'inherit' });
    situs.on('error', g => { console.error('[mulai] server.js:', g.message); process.exit(1); });
    situs.on('exit', kode => process.exit(kode ?? 1));
  });
