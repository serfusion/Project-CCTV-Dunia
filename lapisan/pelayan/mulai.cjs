'use strict';
/**
 * mulai.cjs: menyalakan CCTV Dunia (server.js) bersama pendampingnya:
 *
 *   - server pindai untuk panel RECON (pindai.cjs) dan salinan daftar kamera untuk semua pengunjung (bersama.cjs), di proses ini;
 *   - mesin entitas OSIRIS untuk /api/entity/expand (intel/server.js), yang di OSIRIS juga server terpisah.
 *
 * Pendamping yang mati dinyalakan lagi dan tidak ikut mematikan situs. Bila server.js berhenti, kontainernya ikut berhenti
 * dan dinyalakan ulang Docker. Alamat pendamping lain bisa ditunjuk lewat SCANNER_URL + SCANNER_KEY dan INTEL_URL.
 */
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { existsSync } = require('node:fs');

const env = { ...process.env };
process.env.UV_THREADPOOL_SIZE = '8'; // yang banyak hanya untuk situsnya
let berhenti = false;
// Satu jawaban aneh dari situs yang dipindai tidak boleh menjatuhkan semuanya.
process.on('uncaughtException', g => console.error('[mulai]', g?.stack || g));
process.on('unhandledRejection', g => console.error('[mulai]', g?.stack || g));

if (!env.SCANNER_URL) {
  env.SCANNER_URL = 'http://127.0.0.1:7700';
  env.SCANNER_KEY = randomBytes(24).toString('hex');
  require('./pindai.cjs').nyalakan({ port: 7700, kunci: env.SCANNER_KEY });
}

/* ── Mesin entitas ── */
let intel = null;
function nyalakanIntel(jeda = 5000) {
  if (berhenti) return;
  const mulai = Date.now();
  // Hanya setelan yang ia perlukan: kunci API milik situs tidak ikut.
  const milik = Object.fromEntries(Object.entries(env).filter(([k]) => /^(PATH|HOME|TZ|NODE_EXTRA_CA_CERTS|NODE_USE_ENV_PROXY|HTTPS?_PROXY|NO_PROXY)$/i.test(k)));
  intel = spawn(process.execPath, ['--max-old-space-size=192', 'intel/server.js'], { env: { ...milik, NODE_ENV: 'production', INTEL_PORT: '4000' }, stdio: ['ignore', 'ignore', 'inherit'] });
  intel.on('error', g => console.error('[mulai] intel:', g.message));
  intel.on('exit', () => {
    intel = null;
    const lagi = Date.now() - mulai > 600_000 ? 5000 : Math.min(jeda * 2, 600_000);
    if (!berhenti) setTimeout(nyalakanIntel, lagi, lagi).unref();
  });
}
/** OSIRIS memuat daftar sanksinya sekali sehari. Bila saat menyala daftarnya gagal diambil, diulang tiap sepuluh menit. */
async function periksaIntel() {
  try {
    const r = await (await fetch('http://127.0.0.1:4000/health', { signal: AbortSignal.timeout(5000) })).json();
    if (r.sanctions_entries === 0) intel?.kill();
  } catch { /* belum siap, atau sedang dinyalakan ulang */ }
}
if (!env.INTEL_URL && existsSync('intel/server.js')) {
  env.INTEL_URL = 'http://127.0.0.1:4000';
  // Situsnya lebih dulu; mesin entitas menyusul sesudah halaman pertama bisa dibuka.
  setTimeout(nyalakanIntel, 8000).unref();
  setInterval(periksaIntel, 600_000).unref();
}

/* ── Situs ── */
let situs = null;
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { berhenti = true; if (situs) situs.kill(s); else process.exit(0); });
const kunci = randomBytes(24).toString('hex'), alamat = `http://127.0.0.1:${env.PORT || 3000}`;
require('./bersama.cjs').nyalakan({ port: 7701, situs: alamat, kunci })
  .then(() => { env.CD_BERSAMA = 'http://127.0.0.1:7701'; env.CD_KUNCI = kunci; }, g => console.error('[mulai] bersama:', g.message))
  .then(() => {
    situs = spawn(process.execPath, [`--max-old-space-size=${Number(env.CD_HEAP) || 700}`, 'server.js'], { env, stdio: 'inherit' });
    situs.on('error', g => { console.error('[mulai] server.js:', g.message); process.exit(1); });
    situs.on('exit', kode => { berhenti = true; intel?.kill(); process.exit(kode ?? 1); });
  });
