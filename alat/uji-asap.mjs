#!/usr/bin/env node
/**
 * uji-asap.mjs: membuka aplikasi yang sudah jadi di peramban sungguhan, sebelum dirilis.
 *
 *   node alat/uji-asap.mjs <url> [--versi <id>] [--foto <folder>] [--hasil <berkas.json>] [--tandai]
 *
 * Yang gagal menghentikan rilis (kode keluar 1), situs tetap memakai versi lama. Yang diberi "catatan" tidak menghentikan,
 * tetapi ikut ditulis di keterangan rilis supaya bisa dirapikan.
 *
 * Pegangan gaya: gaya.css memegang elemen OSIRIS lewat kelasnya. Yang terakhir kali ketemu dicatat di lapisan/jangkar.json;
 * bila sebagian hilang sesudah OSIRIS berubah diberi catatan, dan bila banyak yang hilang rilisnya dihentikan (tampilannya pasti
 * berantakan). Sesudah mengubah gaya.css atau menyesuaikannya, jalankan sekali dengan --tandai.
 *
 * Butuh playwright (atau playwright-core dengan Google Chrome terpasang; atur PERAMBAN=chrome).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const butuh = createRequire(import.meta.url);
const { chromium } = (() => { try { return butuh('playwright'); } catch { return butuh('playwright-core'); } })();
const url = (process.argv[2] ?? '').replace(/\/$/, '');
const opsi = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : ''; };
if (!url) { console.error('Pakai: node alat/uji-asap.mjs <url>'); process.exit(1); }
const foto = opsi('foto'); if (foto) mkdirSync(foto, { recursive: true });

const lulus = [], gagal = [], catatan = [];
const cek = (nama, benar, rinci = '') => { (benar ? lulus : gagal).push(rinci ? `${nama}: ${rinci}` : nama); console.log(`${benar ? 'v' : 'X'} ${nama}${rinci ? ` (${rinci})` : ''}`); return benar; };
const catat = t => { catatan.push(t); console.log(`~ ${t}`); };
const ambil = async (jalur, opsiAmbil) => fetch(`${url}${jalur}`, { signal: AbortSignal.timeout(20_000), ...opsiAmbil });
const tanya = (jalur, opsiAmbil) => ambil(jalur, opsiAmbil).then(async r => ({ kode: r.status, isi: await r.text() }), e => ({ kode: 0, isi: String(e.message ?? e) }));

/* ── Server ── */
const sehat = await ambil('/api/health').then(r => r.json()).catch(e => ({ status: String(e) }));
cek('server sehat', sehat.status === 'serving', sehat.status);
const cd = await ambil('/api/cd').then(r => r.json()).catch(() => null);
cek('versi yang benar', cd && (!opsi('versi') || cd.versi?.id === opsi('versi')), cd?.versi?.id ?? 'tidak menjawab');
const depan = await ambil('/').then(r => r.text()).catch(() => '');
cek('judul halaman milik CCTV Dunia', /<title>[^<]*CCTV Dunia/.test(depan));

// RECON hanya untuk yang tahu passwordnya: panelnya terkunci (Recon.tsx), dan alamat API-nya ditolak tanpa tanda masuk (middleware.ts).
const SANDI = 'sandi-uji'; // dipasang alat/jalankan.sh
const ketuk = sandi => tanya('/api/cd/recon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sandi }) }).then(r => { try { return { kode: r.kode, ...JSON.parse(r.isi) }; } catch { return { kode: r.kode }; } });
for (const j of ['/api/scanner?type=headers&target=example.com', '/api/osint/dns?domain=example.com', '/api/chain/daily?days=1']) { const { kode } = await tanya(j); cek(`RECON terkunci: ${j.split('?')[0]}`, kode === 401, `${kode}`); }
const keliru = await ketuk('bukan-sandinya');
cek('RECON: password salah ditolak', keliru.kode === 401 && !keliru.tanda, `${keliru.kode}`);
const { tanda = '' } = await ketuk(SANDI), kepala = { headers: { 'x-cd-recon': tanda } };
cek('RECON: password benar diterima', !!tanda);
// Alat baru dari OSIRIS yang memakai alamat lain harus ikut dijaga.
const DIJAGA = /^\/api\/(osint|scanner|chain)$/, UMUM = ['/api/geo', '/api/ai/overview'];
const dipanggil = new Set(['OsintPanel', 'FingerprintSearch', 'ChainBrief', 'DonBotScan'].map(f => new URL(`../osiris/src/components/${f}.tsx`, import.meta.url)).filter(existsSync)
  .flatMap(f => readFileSync(f, 'utf8').match(/\/api\/(?:ai\/)?[\w-]+/g) ?? []));
const luput = [...dipanggil].filter(a => !DIJAGA.test(a) && !UMUM.includes(a));
if (luput.length) catat(`alat RECON memakai alamat yang belum dijaga password (matcher di middleware.ts dan DIJAGA di kunci.ts): ${luput.join(', ')}`);

// RECON memakai server pindai kita sendiri (lapisan/pelayan/pindai.cjs). Situs yang ditanya sedang terganggu bukan alasan menahan rilis.
const pindai = await tanya('/api/scanner?type=headers&target=example.com', kepala);
cek('RECON: server pindai menjawab', ![0, 403, 404].includes(pindai.kode) && !/not configured|unreachable/i.test(pindai.isi), `${pindai.kode}`);
if (pindai.kode !== 200) catat(`RECON: pemeriksaan header example.com menjawab ${pindai.kode}: ${pindai.isi.slice(0, 120)}`);
const lokal = await tanya('/api/scanner?type=headers&target=127.0.0.1', kepala);
cek('RECON: alamat jaringan lokal ditolak', lokal.kode === 403, `${lokal.kode}`);
// Bagian OSIRIS untuk pengembang tidak dipasang di sini.
const terpasang = [];
for (const j of ['/docs', '/privacy', '/api/mcp', '/api/sdk/stream', '/api/entity/expand?type=country&id=Indonesia', '/api/ai/briefing']) if ((await tanya(j)).kode !== 404) terpasang.push(j);
cek('dokumentasi dan API pengembang tidak dipasang', !terpasang.length, terpasang.join(', '));

// Kamera kota di Indonesia (lapisan/pelayan/indonesia.cjs), dan pencari kampung, jalan, dan perumahan di server sendiri (kampung.ts).
const indonesia = await ambil('/api/cd/indonesia').then(r => r.json()).catch(() => null);
cek('Indonesia: kamera kota dan tempat wisata', (indonesia?.kamera?.length ?? 0) >= 400, `${indonesia?.kamera?.length ?? 0} kamera`);
const cari = q => ambil(`/api/cd/daerah?q=${encodeURIComponent(q)}`).then(r => r.json()).then(j => j.hasil ?? [], () => []);
for (const [q, daerah] of [['seturan', 'Sleman'], ['sawojajar malang', 'Malang'], ['tebet barat', 'Jakarta Selatan'], ['jl kaliurang', 'Sleman'], ['gading serpong', 'Tangerang']]) { const [h] = await cari(q); cek(`Indonesia: mencari "${q}"`, h?.persis === true && h.bawah.includes(daerah), h ? `${h.nama}, ${h.bawah}` : 'tidak ketemu'); }

/* ── Peramban ── */
const b = await chromium.launch({ channel: process.env.PERAMBAN || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function buka(nama, konteks) {
  const k = await b.newContext({ locale: 'id-ID', ...konteks });
  const p = await k.newPage();
  p.setDefaultTimeout(20_000);
  const galat = [];
  p.on('pageerror', e => galat.push(String(e.message ?? e).split('\n')[0]));
  const daftar = [];
  p.on('response', r => { if (/\/api\/cctv(\?|$)/.test(r.url())) daftar.push(!!r.headers()['x-middleware-rewrite']); });
  await p.goto(`${url}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const siap = await p.waitForSelector('.cd-lapis[data-siap]', { state: 'attached', timeout: 90_000 }).then(() => true, () => false);
  cek(`${nama}: halaman siap`, siap);
  return { p, daftar, tutup: async () => { cek(`${nama}: tanpa galat skrip`, galat.length === 0, galat.slice(0, 3).join(' | ')); await k.close(); } };
}
const potret = async (p, nama) => { await pegangan(p); if (foto) await p.screenshot({ path: join(foto, `${nama}.jpg`), type: 'jpeg', quality: 70 }).catch(() => {}); };

/* ── Pegangan gaya: pemilih di gaya.css yang menyebut elemen OSIRIS, dan yang ketemu di halaman selama uji ini ── */
const GAYA = readFileSync(new URL('../lapisan/src/cctv-dunia/gaya.css', import.meta.url), 'utf8');
const JANGKAR = new URL('../lapisan/jangkar.json', import.meta.url);
const ketemu = new Set(), semua = new Set();
async function pegangan(p) {
  const d = await p.evaluate(css => {
    // Memecah daftar pemilih di koma terluar (koma di dalam kurung dan tanda petik bukan pemisah).
    const pecah = t => {
      const h = ['']; let dalam = 0, petik = '';
      for (const c of t) {
        if (petik) { if (c === petik) petik = ''; } else if (c === '"' || c === "'") petik = c; else if ('(['.includes(c)) dalam++; else if (')]'.includes(c)) dalam--;
        if (c === ',' && !dalam && !petik) h.push(''); else h[h.length - 1] += c;
      }
      return h.map(x => x.trim());
    };
    const lembar = new CSSStyleSheet(); lembar.replaceSync(css);
    const pemilih = new Set();
    (function telusuri(aturan) {
      for (const a of aturan) {
        if (a.selectorText) for (const x of pecah(a.selectorText)) pemilih.add(x.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/:(hover|active|focus(-visible|-within)?|disabled|placeholder-shown)(?![\w-])/g, '').trim());
        else if (a.cssRules) telusuri(a.cssRules);
      }
    })(lembar.cssRules);
    const milikOsiris = [...pemilih].filter(x => /\.(?!cd-)[\w\\-]|\[(?!data-)/.test(x));
    return { semua: milikOsiris, ketemu: milikOsiris.filter(x => { try { return document.querySelector(x); } catch { return false; } }) };
  }, GAYA).catch(() => ({ semua: [], ketemu: [] }));
  d.semua.forEach(x => semua.add(x)); d.ketemu.forEach(x => ketemu.add(x));
}
const tunggu = (p, fn, arg, batas = 60_000) => p.waitForFunction(fn, arg, { timeout: batas, polling: 300 }).then(() => true, () => false);

/** Donasi, koin, dan komunitas OSIRIS tidak ditampilkan. Bila OSIRIS menaruhnya di tempat baru, situsnya tetap diperbarui dan ini dicatat. */
async function promosi(p, nama) {
  // Berita boleh menyebut donasi; yang dicari tombol dan tautannya.
  const ada = await p.evaluate(() => [document.body.innerText.match(/\$OSIRIS|pump\.fun|ko-?fi\b|buy me a/i)?.[0],
    ...[...document.querySelectorAll('a[href], button')].filter(a => a.checkVisibility()).flatMap(a => {
      const nama = `${a.innerText} ${a.title} ${a.ariaLabel ?? ''}`.trim(), ke = a.getAttribute('href') ?? '';
      return /ko-fi|discord|x\.com\/soul|patreon|sponsors|\/docs|\/privacy/.test(ke) ? [ke] : nama.length < 60 && /donat|sponsor|\bmerch|support (us|osiris|the)/i.test(nama) ? [nama] : [];
    })].filter(Boolean));
  if (ada.length) catat(`${nama}: ada donasi, promosi, atau dokumentasi OSIRIS yang ikut tampil: ${[...new Set(ada)].join(', ')}`);
}

/** RECON: terkunci sampai passwordnya benar, lalu hasilnya tampil. Jawaban alatnya dibuat tetap, supaya yang diuji tampilannya, bukan internet. */
async function recon(p, nama, pemilih) {
  const sandi = p.locator('.cd-sandi input');
  await sandi.waitFor().catch(() => {});
  if (!cek(`${nama}: RECON menanyakan password`, await sandi.count() === 1 && await p.locator('.cd-recon .grid button').count() === 0)) return;
  await p.waitForTimeout(600); await potret(p, `${nama.toLowerCase()}-pintu`);
  await sandi.fill(SANDI); await sandi.press('Enter');
  let diminta = '';
  await p.route('**/api/scanner?**', r => {
    diminta = new URL(r.request().url()).searchParams.get('target');
    return r.fulfill({ json: { target: 'example.com', http_status: '200 OK', grade: 'B', present: 'penanda-uji-asap', missing: 'Permissions-Policy' } });
  });
  const panel = p.locator(pemilih).first(), alat = panel.locator('.grid button');
  await alat.first().waitFor().catch(() => {});
  if (!cek(`${nama}: RECON terbuka`, await alat.count() >= 10, `${await alat.count()} alat`)) return;
  const header = alat.filter({ hasText: /^headers?$/i }).first();
  if (!await header.count()) { catat('RECON: alat pemeriksa header tidak ketemu, tampilan hasilnya tidak diuji'); return; }
  await header.click();
  const isian = panel.locator('.flex-col.gap-1\\.5 input').first();
  await isian.fill('https://example.com/halaman'); await isian.press('Enter'); // alamat yang ditempel utuh dipangkas (kunci.ts)
  cek(`${nama}: hasil RECON tampil`, await panel.getByText('penanda-uji-asap').first().waitFor({ timeout: 10_000 }).then(() => true, () => false) && diminta === 'example.com', diminta);
  await p.waitForTimeout(600);
}
const zoom = p => p.evaluate(() => window.__osirisMap?.getZoom?.() ?? 99);

/** Mencari daerah di Indonesia: diketik lalu Enter, kameranya langsung di deretan; pilihan titik macet; keadaan lalu lintasnya. */
async function daerah(p, nama, buka) {
  const kartu = () => p.locator('.cd-kartu[data-kartu]').count();
  for (const [q, tujuan] of [['gafog', 'Simpang Gadog'], ['seturan', 'Seturan']]) {
    await buka(); await p.locator('.cd-pulau[data-terbuka] input').fill(q); await p.keyboard.press('Enter');
    const sampai = await tunggu(p, n => !document.querySelector('.cd-pulau[data-terbuka]') && [...document.querySelectorAll('.cd-pil')].some(e => e.textContent.includes(n)) && window.__osirisMap?.getZoom() > 11, tujuan, 30_000);
    await p.waitForTimeout(700); cek(`${nama}: "${q}" langsung ke ${tujuan}`, sampai && await kartu() >= 2, `${await kartu()} kamera di deretan`);
  }
  await p.locator('.cd-lalin').first().click();
  cek(`${nama}: keadaan lalu lintas terbuka`, await p.locator('.cd-macet iframe').waitFor({ state: 'attached', timeout: 10_000 }).then(() => true, () => false));
  await p.waitForTimeout(500); await potret(p, `${nama.toLowerCase()}-lalu-lintas`);
  await p.keyboard.press('Escape');
  cek(`${nama}: lalu lintas tertutup dengan Esc`, await tunggu(p, () => !document.querySelector('.cd-macet'), null, 8000));
  await p.locator('.cd-keping', { hasText: 'Titik macet' }).first().click();
  cek(`${nama}: pilihan titik macet`, await tunggu(p, () => document.querySelectorAll('.cd-kartu[data-kartu]').length >= 4 && !!document.querySelector('.cd-keping[aria-pressed="true"]:not(.cd-lalin)')?.textContent.includes('Titik macet'), null, 15_000), `${await kartu()} titik`);
  await p.waitForTimeout(900); await potret(p, `${nama.toLowerCase()}-titik-macet`);
}

async function desktop() {
  const { p, tutup, daftar } = await buka('Komputer', { viewport: { width: 1440, height: 900 } });
  try {
    cek('Komputer: kamera di deretan', await tunggu(p, () => document.querySelectorAll('.cd-kartu[data-kartu]').length >= 3));
    cek('Komputer: titik kamera di peta', await tunggu(p, () => Promise.resolve(window.__osirisMap?.getSource?.('cctv')?.getData?.()).then(d => (d?.features?.length ?? 0) > 1000)));
    cek('Komputer: peta tergambar', await p.evaluate(() => { const m = window.__osirisMap, k = m?.getCanvas?.(); return !!m && k.width > 900 && !!m.getStyle()?.layers?.length; }));
    const hilang = await p.evaluate(l => l.filter(x => !window.__osirisMap?.getLayer?.(x)), ['cctv-dots', 'cctv-label', 'cctv-picked-ring']);
    if (hilang.length) catat(`lapisan peta berganti nama di OSIRIS: ${hilang.join(', ')}`);
    if (!daftar.includes(true)) catat('daftar kamera tidak lagi lewat salinan bersama (bersama.cjs, middleware.ts): server bisa kehabisan memori saat ramai');
    cek('Komputer: terbuka pada seluruh dunia', await zoom(p) < 4, `zoom ${(await zoom(p)).toFixed(1)}`);
    await potret(p, 'komputer'); await promosi(p, 'Komputer');

    // Membuka kamera dari deretan, lalu menutupnya dengan Esc.
    await p.locator('.cd-kartu[data-kartu] .cd-kartu-tombol').first().click();
    const dinding = () => document.querySelectorAll("main > [style*='--wall-w']").length > 0;
    cek('Komputer: kamera terbuka', await tunggu(p, dinding, null, 15_000));
    await p.waitForTimeout(1500); await potret(p, 'kamera');
    await p.keyboard.press('Escape');
    cek('Komputer: kamera tertutup dengan Esc', await tunggu(p, () => !document.querySelector("main > [style*='--wall-w']"), null, 10_000));

    // Pencarian.
    await p.keyboard.press('/');
    await p.locator('.cd-pulau[data-terbuka] input').fill('Yogyakarta');
    cek('Komputer: pencarian menemukan Yogyakarta', await tunggu(p, () => /yogyakarta/i.test(document.querySelector('.cd-pulau[data-terbuka]')?.textContent ?? ''), null, 15_000));
    await p.waitForTimeout(600); await potret(p, 'jelajah');
    await p.keyboard.press('Escape');
    await daerah(p, 'Komputer', () => p.keyboard.press('/'));

    await p.locator('main > [data-hud].absolute.right-2 button').first().click();
    await recon(p, 'Komputer', 'main > [data-hud].absolute.right-2 .glass-panel');
    await potret(p, 'recon');

    // Selalu ditanya: sesudah halamannya dimuat ulang, terkunci lagi.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.cd-lapis[data-siap]', { state: 'attached', timeout: 90_000 }).catch(() => {});
    await p.locator('main > [data-hud].absolute.right-2 button').first().click();
    cek('Komputer: password ditanya lagi di kunjungan berikutnya', await p.locator('.cd-sandi input').waitFor().then(() => true, () => false) && await p.locator('.cd-recon .grid button').count() === 0);
  } finally { await tutup(); }
}

async function hp() {
  // Sekaligus menguji pengunjung yang mematikan animasi di perangkatnya.
  const { p, tutup } = await buka('HP', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    cek('HP: kamera di deretan', await tunggu(p, () => document.querySelectorAll('.cd-kartu[data-kartu]').length >= 2));
    const menu = await p.locator('.cd-nav button').count();
    cek('HP: menu bawah', menu >= 4, `${menu} tombol`);
    const lebar = await p.evaluate(() => document.documentElement.scrollWidth);
    cek('HP: tidak bergeser ke samping', lebar <= 391, `${lebar}px`);
    cek('HP: terbuka pada seluruh dunia', await zoom(p) < 4, `zoom ${(await zoom(p)).toFixed(1)}`);
    await potret(p, 'hp');
    await p.locator('.cd-kartu[data-kartu] .cd-kartu-tombol').first().tap();
    cek('HP: kamera terbuka', await tunggu(p, () => !!document.querySelector("main > [style*='--wall-w']"), null, 15_000));
    await p.waitForTimeout(1500); await potret(p, 'hp-kamera');
    await p.keyboard.press('Escape');
    await tunggu(p, () => !document.querySelector("main > [style*='--wall-w']"), null, 10_000);

    await daerah(p, 'HP', () => p.locator('.cd-nav button').first().tap());

    await p.locator('.cd-nav button').last().tap(); await p.locator('.cd-lembar').waitFor(); await promosi(p, 'HP');
    await p.locator('.cd-lembar button', { hasText: /recon/i }).tap();
    await recon(p, 'HP', 'main > .fixed.glass-panel');
    await potret(p, 'hp-recon');
  } finally { await tutup(); }
}

for (const [nama, uji] of [['Komputer', desktop], ['HP', hp]]) await uji().catch(e => cek(`${nama}: uji selesai`, false, String(e.message ?? e).split('\n')[0]));
await b.close();

// Katalog diisi dari ratusan sumber sesudah server menyala; di VPS katalog terakhir tersimpan, jadi langsung penuh.
let jumlah = 0;
for (let i = 0; i < 20 && jumlah < 20_000; i++) {
  if (i) await new Promise(r => setTimeout(r, 4000));
  jumlah = await ambil('/api/cctv?region=all').then(r => r.json()).then(d => d.cameras?.length ?? 0).catch(() => 0);
}
cek('katalog kamera penuh', jumlah >= 20_000, `${jumlah} kamera`);

// Semua orang menerima salinan yang sama (lapisan/pelayan/bersama.cjs). Tanpa itu, sebanyak ini menghabiskan memori kontainernya.
const serentak = await Promise.all(Array.from({ length: 40 }, () => ambil('/api/cctv?region=all').then(async r => { for await (const _ of r.body); return r.status; }).catch(() => 0)));
cek('40 pengunjung sekaligus', serentak.every(k => k === 200) && (await tanya('/api/health')).kode === 200, `${serentak.filter(k => k === 200).length} terlayani`);

/* ── Apakah gaya kita masih menempel pada elemen OSIRIS? ── */
if (process.argv.includes('--tandai')) {
  writeFileSync(JANGKAR, `${JSON.stringify([...ketemu].sort(), null, 2)}\n`);
  console.log(`Pegangan gaya dicatat: ${ketemu.size} dari ${semua.size} pemilih (sisanya hanya muncul di panel yang tidak dibuka uji ini).`);
} else if (existsSync(JANGKAR)) {
  const dulu = JSON.parse(readFileSync(JANGKAR, 'utf8')).filter(x => semua.has(x)), hilang = dulu.filter(x => !ketemu.has(x));
  cek('gaya masih menempel', hilang.length <= dulu.length * 0.25, `${dulu.length - hilang.length} dari ${dulu.length} pegangan`);
  if (hilang.length) catat(`gaya tidak lagi menempel pada ${hilang.length} elemen OSIRIS: ${hilang.slice(0, 12).map(x => `\`${x}\``).join(', ')}${hilang.length > 12 ? ', …' : ''}`);
}

if (opsi('hasil')) writeFileSync(opsi('hasil'), JSON.stringify({ lulus, gagal, catatan }, null, 2));
console.log(`\n${lulus.length} lulus, ${gagal.length} gagal, ${catatan.length} catatan.`);
process.exit(gagal.length ? 1 : 0);
