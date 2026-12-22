'use strict';
/**
 * pindai.cjs: server pindai untuk panel RECON (tab VULN, SSL, SUBDOMAINS, HEADERS, TECH, dan API /api/scanner).
 *
 * OSIRIS memanggilnya "scanner backend" dan tidak menyertakan kodenya. Alamat, kunci, dan bentuk jawaban di sini mengikuti
 * osiris/src/app/api/scanner/route.ts serta versi lama yang pernah ada di riwayat repo OSIRIS. Tanpa paket npm.
 *
 * Tidak ada port orang lain yang diketuk dari server ini: port terbuka dan CVE dibaca dari catatan Shodan; SSL, HEADERS, dan
 * TECH hanya membuka situsnya satu kali seperti peramban. Jadi alamat IP VPS tidak tercatat sebagai pemindai.
 */
const crypto = require('node:crypto');
const dns = require('node:dns');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const tls = require('node:tls');

const AGEN = 'Mozilla/5.0 (compatible; Osiris-OSINT/3.0)';
const SERENTAK = 12, SIMPAN_MS = 10 * 60_000, SIMPAN_MAKS = 300;

/* ── Alamat yang boleh dituju ── */

const TERLARANG = new net.BlockList();
for (const x of ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4']) {
  const [a, b] = x.split('/'); TERLARANG.addSubnet(a, Number(b), 'ipv4');
}
// Alamat IPv4 yang ditulis sebagai IPv6 (::ffff:127.0.0.1) dicocokkan Node dengan daftar IPv4 di atas.
for (const x of ['::/127', '64:ff9b::/96', '64:ff9b:1::/48', '100::/64', '2001:db8::/32', '2002::/16', 'fc00::/7', 'fe80::/10', 'fec0::/10', 'ff00::/8']) {
  const [a, b] = x.split('/'); TERLARANG.addSubnet(a, Number(b), 'ipv6');
}
const umum = ip => { const v = net.isIP(ip); return v > 0 && !TERLARANG.check(ip, v === 6 ? 'ipv6' : 'ipv4'); };

/** Kesalahan yang pesannya boleh dibaca pengunjung. */
class Gagal extends Error { constructor(pesan, kode = 502) { super(pesan); this.kode = kode; } }
const TERTUTUP = 'This address is private or reserved';

/** Pengganti dns.lookup: tiap sambungan memakai alamat yang baru saja diperiksa, termasuk sesudah dialihkan ke situs lain. */
function cariAlamat(nama, opsi, balas) {
  dns.lookup(nama, { all: true, family: opsi.family || 0 }, (galat, semua) => {
    if (galat) return balas(galat);
    if (!semua.length || !semua.every(a => umum(a.address))) return balas(new Gagal(TERTUTUP, 403));
    if (opsi.all) balas(null, semua); else balas(null, semua[0].address, semua[0].family);
  });
}
const pastikanUmum = host => { if (net.isIP(host) && !umum(host)) throw new Gagal(TERTUTUP, 403); };

async function alamat(target, keluarga = 0) {
  if (net.isIP(target)) { pastikanUmum(target); return [target]; }
  return new Promise((beres, tolak) => cariAlamat(target, { all: true, family: keluarga }, (g, s) => (g ? tolak(g instanceof Gagal ? g : new Gagal(`${target} has no address`, 404)) : beres(s.map(a => a.address)))));
}

const bersihkan = t => String(t ?? '').trim().toLowerCase().replace(/\.$/, '');
const NAMA = /^(?=.{4,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const sah = t => net.isIP(t) > 0 || NAMA.test(t);
const perluNama = t => { if (net.isIP(t)) throw new Gagal('Enter a domain name, not an IP address', 400); };

/* ── Pengambil data ── */

async function ambil(url, ms, { json = true, maks = 8e6 } = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': AGEN, Accept: json ? 'application/json' : '*/*' } });
  if (r.status === 404) { await r.body?.cancel(); return null; }
  if (!r.ok) { await r.body?.cancel(); throw new Error(`HTTP ${r.status}`); }
  const potong = []; let n = 0;
  for await (const p of r.body) { n += p.length; if (n > maks) throw new Error('too large'); potong.push(p); }
  const isi = Buffer.concat(potong).toString('utf8');
  return json ? JSON.parse(isi) : isi;
}

/** Menjalankan `kerja` untuk tiap isi `daftar`, paling banyak `n` sekaligus. */
async function berkelompok(daftar, n, kerja) {
  const hasil = new Array(daftar.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, daftar.length) }, async () => { while (i < daftar.length) { const k = i++; hasil[k] = await kerja(daftar[k]); } }));
  return hasil;
}

/** Satu permintaan GET. Sertifikat tidak wajib sah: yang dibaca hanya halaman umumnya, dan keabsahannya dilaporkan tab SSL. */
function buka(url, ms, maks) {
  return new Promise((beres, tolak) => {
    const u = new URL(url), aman = u.protocol === 'https:';
    const host = u.hostname.replace(/^\[|\]$/g, '');
    try { pastikanUmum(host); } catch (g) { return tolak(g); }
    const minta = (aman ? https : http).request(u, {
      method: 'GET', lookup: cariAlamat, agent: false, rejectUnauthorized: false, servername: net.isIP(host) ? '' : host, signal: AbortSignal.timeout(Math.round(ms)),
      headers: { 'User-Agent': AGEN, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Language': 'en', 'Accept-Encoding': 'identity' },
    }, balasan => {
      const potong = []; let n = 0, selesai = false;
      const akhiri = () => { if (selesai) return; selesai = true; beres({ url: u.href, status: balasan.statusCode, pesan: balasan.statusMessage, kepala: balasan.headers, mentah: balasan.rawHeaders, isi: Buffer.concat(potong).toString('utf8') }); balasan.destroy(); };
      if (!maks) return akhiri();
      balasan.on('data', p => { potong.push(p); n += p.length; if (n >= maks) akhiri(); });
      balasan.on('end', akhiri); balasan.on('error', akhiri);
    });
    minta.on('error', tolak); minta.end();
  });
}

const PORT_WEB = new Set(['', '80', '443', '8080', '8443']);
/** Membuka situs seperti peramban: HTTPS dulu, lalu HTTP bila HTTPS tidak menjawab, mengikuti paling banyak lima pengalihan. */
async function kunjungi(target, ms, maks = 0) {
  const batas = Date.now() + ms, sisa = () => Math.max(500, batas - Date.now());
  const host = net.isIPv6(target) ? `[${target}]` : target;
  let r, terakhir;
  for (const awal of [`https://${host}/`, `http://${host}/`]) {
    try { r = await buka(awal, Math.min(sisa(), ms * 0.55), maks); break; } catch (g) { if (g instanceof Gagal) throw g; terakhir = g; }
  }
  if (!r) throw new Gagal(`${target} did not answer (${terakhir?.code || 'timeout'})`);
  const lompat = [r.url];
  for (let i = 0; i < 5 && r.status >= 300 && r.status < 400 && r.kepala.location; i++) {
    let ke; try { ke = new URL(r.kepala.location, r.url); } catch { break; }
    if (!/^https?:$/.test(ke.protocol) || !PORT_WEB.has(ke.port) || lompat.includes(ke.href)) break;
    r = await buka(ke.href, sisa(), maks); lompat.push(ke.href);
  }
  return { ...r, lompat };
}

/* ── SSL ── */

const bacaNama = n => { const satu = v => (Array.isArray(v) ? v[0] : v); return n ? [satu(n.CN), satu(n.O)].filter((v, i, a) => v && a.indexOf(v) === i).join(', ') : ''; };
const tanggal = t => { const d = new Date(t); return Number.isNaN(+d) ? '' : d.toISOString().slice(0, 10); };

function jabat(target, ms, versi) {
  return new Promise((beres, tolak) => {
    try { pastikanUmum(target); } catch (g) { return tolak(g); }
    const s = tls.connect({
      host: target, port: 443, lookup: cariAlamat, servername: net.isIP(target) ? '' : target, rejectUnauthorized: false, ALPNProtocols: ['h2', 'http/1.1'],
      // Versi lama hanya bisa dicoba bila tingkat keamanan OpenSSL diturunkan; tidak ada data yang dikirim.
      ...(versi ? { minVersion: versi, maxVersion: versi, ciphers: 'DEFAULT:@SECLEVEL=0' } : {}),
    });
    const lepas = g => { clearTimeout(tenggat); s.destroy(); tolak(g); };
    const tenggat = setTimeout(() => lepas(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })), ms);
    s.on('error', lepas);
    s.once('secureConnect', () => {
      clearTimeout(tenggat);
      const c = s.getPeerCertificate(true);
      beres({ protokol: s.getProtocol(), sandi: s.getCipher(), alpn: s.alpnProtocol || '', sah: s.authorized, sebab: s.authorizationError ? String(s.authorizationError.message || s.authorizationError) : '', c });
      s.destroy();
    });
  });
}

const SEBAB = {
  CERT_HAS_EXPIRED: 'The certificate has expired', DEPTH_ZERO_SELF_SIGNED_CERT: 'The certificate is self-signed', SELF_SIGNED_CERT_IN_CHAIN: 'The chain ends in an unknown root',
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'An intermediate certificate is missing', UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'The issuer is not trusted', ERR_TLS_CERT_ALTNAME_INVALID: 'The certificate is for another name', CERT_NOT_YET_VALID: 'The certificate is not valid yet',
};
async function ssl(target) {
  let j;
  try { j = await jabat(target, 5500); } catch (g) { if (g instanceof Gagal) throw g; throw new Gagal(`No TLS answer on port 443 (${g.code || g.message})`); }
  const versi = ['TLSv1.3', 'TLSv1.2', 'TLSv1.1', 'TLSv1'];
  const bisa = await Promise.all(versi.map(v => (v === j.protokol ? true : jabat(target, 3000, v).then(() => true, () => false))));
  const terima = versi.filter((_, i) => bisa[i]).map(v => v.replace('TLSv', 'TLS ').replace(/ 1$/, ' 1.0'));
  const c = j.c || {}, akhir = +new Date(c.valid_to), hari = Math.floor((akhir - Date.now()) / 864e5);
  const lama = terima.filter(v => /1\.[01]$/.test(v));
  return {
    protocol: j.protokol.replace('TLSv', 'TLS '), cipher: `${j.sandi.standardName || j.sandi.name}`, valid: j.sah,
    issuer: bacaNama(c.issuer), subject: bacaNama(c.subject), not_before: tanggal(c.valid_from), expires: tanggal(c.valid_to), days_left: Number.isFinite(hari) ? hari : null,
    sans: String(c.subjectaltname || '').split(',').map(s => s.trim().replace(/^(DNS|IP Address):/, '')).filter(Boolean).slice(0, 100),
    problem: j.sah ? '' : SEBAB[j.sebab] || j.sebab, accepted_versions: terima.join(', '), outdated_versions: lama.join(', '),
    key: c.bits ? `${c.asn1Curve ? 'EC' : c.modulus ? 'RSA' : 'Key'} ${c.bits} bit` : '', http2: j.alpn === 'h2', serial: c.serialNumber || '', fingerprint_sha256: c.fingerprint256 || '',
  };
}

/* ── Kepala keamanan ── */

const WAJIB = [
  ['strict-transport-security', 'Strict-Transport-Security'], ['content-security-policy', 'Content-Security-Policy'], ['x-frame-options', 'X-Frame-Options'],
  ['x-content-type-options', 'X-Content-Type-Options'], ['referrer-policy', 'Referrer-Policy'], ['permissions-policy', 'Permissions-Policy'],
];
async function kepala(target) {
  const r = await kunjungi(target, 9000);
  const punya = k => Boolean(r.kepala[k]) || (k === 'x-frame-options' && /frame-ancestors/i.test(r.kepala['content-security-policy'] || ''));
  const ada = WAJIB.filter(([k]) => punya(k)), kurang = WAJIB.filter(([k]) => !punya(k));
  const aman = r.url.startsWith('https:');
  return {
    url: r.url, http_status: `${r.status} ${r.pesan || ''}`.trim(), grade: aman ? ['F', 'E', 'D', 'C', 'B', 'A', 'A+'][ada.length] : 'F',
    present: ada.map(a => a[1]).join(', ') || 'None', missing: kurang.map(a => a[1]).join(', ') || 'None', encrypted: aman,
    ...(r.lompat.length > 1 ? { redirects: r.lompat.join(' → ') } : {}), headers: r.kepala,
  };
}

/* ── Teknologi situs ── */

// [nama, kepala, isi halaman]. Pola kepala diuji pada "nama: isi"; grup pertama, bila ada, dipakai sebagai versinya.
const TEKNOLOGI = [
  ['Nginx', /^server: nginx(?:\/([\d.]+))?/m], ['OpenResty', /^server: openresty(?:\/([\d.]+))?/m], ['Apache', /^server: apache(?:\/([\d.]+))?/m], ['LiteSpeed', /^server: litespeed/m], ['Caddy', /^(?:server|via): .*\bcaddy/m],
  ['Microsoft IIS', /^server: microsoft-iis(?:\/([\d.]+))?/m], ['Envoy', /^server: envoy/m], ['Gunicorn', /^server: gunicorn/m], ['Uvicorn', /^server: uvicorn/m], ['Jetty', /^server: jetty/m], ['Tomcat', /^server: apache-coyote/m], ['Google Frontend', /^server: (?:gws|google frontend|esf|gse)\b/m],
  ['Cloudflare', /^(?:cf-ray:|server: cloudflare)/m], ['Fastly', /^(?:x-fastly|x-served-by: cache-|fastly)/m], ['Akamai', /^(?:server: akamai|x-akamai)/m], ['Amazon CloudFront', /^(?:x-amz-cf-id:|via: .*cloudfront)/m], ['Amazon S3', /^server: amazons3/m], ['AWS Load Balancer', /^(?:server: awselb|set-cookie: .*\bAWSALB)/im],
  ['Vercel', /^(?:x-vercel-id:|server: vercel)/m], ['Netlify', /^(?:x-nf-request-id:|server: netlify)/m], ['GitHub', /^(?:x-github-request-id:|server: github\.com)/m], ['Heroku', /^(?:via: .*vegur|server: heroku)/m], ['Fly.io', /^(?:fly-request-id:|server: fly)/m], ['Render', /^x-render-origin-server:/m], ['Varnish', /^(?:x-varnish:|via: .*varnish)/m],
  ['PHP', /^(?:x-powered-by: php(?:\/([\d.]+))?|set-cookie: .*phpsessid)/m], ['ASP.NET', /^(?:x-aspnet-version: ([\d.]+)|x-powered-by: asp\.net|set-cookie: .*asp\.net)/m], ['Express', /^x-powered-by: express/m], ['Java', /^set-cookie: .*jsessionid/m], ['Ruby on Rails', /^x-runtime:/m, /name="csrf-param" content="authenticity_token"/], ['Laravel', /^set-cookie: .*laravel_session/m], ['Django', /^set-cookie: .*csrftoken/m, /csrfmiddlewaretoken/], ['Phusion Passenger', /^(?:x-powered-by|server): .*passenger/m],
  ['Next.js', /^x-powered-by: next\.js/m, /\/_next\/static\/|__NEXT_DATA__/], ['Nuxt', null, /\/_nuxt\/|__NUXT__/], ['SvelteKit', null, /__sveltekit_/], ['Remix', null, /__remixContext/], ['Astro', null, /<astro-island|content="astro v?([\d.]+)/], ['Gatsby', null, /id="___gatsby"/], ['React', null, /data-reactroot|react(?:-dom)?(?:\.production)?(?:\.min)?\.js/], ['Vue.js', null, /\bdata-v-[0-9a-f]{8}\b|vue(?:\.runtime)?(?:\.global)?(?:\.prod)?(?:\.min)?\.js/], ['Angular', null, /ng-version="([\d.]+)"/], ['Alpine.js', null, /\sx-data=|alpine(?:\.min)?\.js/], ['htmx', null, /\shx-(?:get|post)=|htmx(?:\.min)?\.js/],
  ['jQuery', null, /jquery[-.](\d[\d.]*\d)(?:\.slim)?(?:\.min)?\.js|jquery(?:\.min)?\.js/], ['Bootstrap', null, /bootstrap(?:@|[-/])(\d[\d.]*\d)|bootstrap(?:\.bundle)?(?:\.min)?\.(?:css|js)/], ['Tailwind CSS', null, /cdn\.tailwindcss\.com|--tw-[a-z-]+:|tailwind(?:\.min)?\.css/], ['Font Awesome', null, /font-?awesome/], ['Google Fonts', null, /fonts\.(?:googleapis|gstatic)\.com/],
  ['WordPress', /^link: .*\/wp-json/m, /content="wordpress ?([\d.]+)?|\/wp-(?:content|includes)\//], ['WooCommerce', null, /content="woocommerce ?([\d.]+)?|\/plugins\/woocommerce\//], ['Elementor', null, /\/plugins\/elementor\//], ['Yoast SEO', null, /yoast seo/], ['Drupal', /^x-(?:drupal-cache|generator: drupal ?(\d+)?)/m, /content="drupal ?(\d+)?/], ['Joomla', null, /content="joomla/], ['Shopify', /^x-shopid:|^x-shopify/m, /cdn\.shopify\.com/], ['Wix', /^x-wix-request-id:/m, /static\.wixstatic\.com/], ['Squarespace', /^server: squarespace/m, /static1?\.squarespace\.com/], ['Webflow', null, /content="webflow|data-wf-site=/], ['Blogger', null, /content='?"?blogger/], ['Ghost', null, /content="ghost ?([\d.]+)?/], ['Magento', null, /\/static\/version\d+\/frontend\/|mage\/cookies/], ['PrestaShop', null, /content="prestashop/], ['Moodle', /^set-cookie: .*moodlesession/m, /content="moodle/], ['MediaWiki', null, /content="mediawiki ?([\d.]+)?/], ['Discourse', null, /content="discourse ?([\d.]+)?/], ['Hugo', null, /content="hugo ?([\d.]+)?/], ['Jekyll', null, /content="jekyll v?([\d.]+)?/], ['Docusaurus', null, /content="docusaurus v?([\d.]+)?/], ['Framer', null, /content="framer|framerusercontent\.com/],
  ['Google Analytics', null, /google-analytics\.com|googletagmanager\.com\/gtag/], ['Google Tag Manager', null, /googletagmanager\.com\/(?:gtm|ns)/], ['Google AdSense', null, /pagead2\.googlesyndication\.com/], ['Meta Pixel', null, /connect\.facebook\.net/], ['Microsoft Clarity', null, /clarity\.ms/], ['Hotjar', null, /static\.hotjar\.com/], ['Matomo', null, /matomo\.(?:js|php)/], ['Plausible', null, /plausible\.io\/js/], ['Cloudflare Web Analytics', null, /static\.cloudflareinsights\.com/],
  ['reCAPTCHA', null, /(?:google|recaptcha)\.(?:com|net)\/recaptcha/], ['hCaptcha', null, /hcaptcha\.com/], ['Cloudflare Turnstile', null, /challenges\.cloudflare\.com\/turnstile/], ['Stripe', null, /js\.stripe\.com/], ['Leaflet', null, /leaflet(?:\.min)?\.js/], ['MapLibre', null, /maplibre-gl/], ['Three.js', null, /three(?:\.module)?(?:\.min)?\.js/],
  ['HTTP/3', /^alt-svc: .*\bh3\b/m], ['HSTS', /^strict-transport-security:/m],
];
async function teknologi(target) {
  const r = await kunjungi(target, 13_000, 600_000);
  const k = Object.entries(r.kepala).flatMap(([n, v]) => [v].flat().map(x => `${n}: ${x}`)).join('\n').toLowerCase(), isi = r.isi.toLowerCase();
  const stack = [];
  for (const [nama, diKepala, diIsi] of TEKNOLOGI) { const m = (diKepala && k.match(diKepala)) || (diIsi && isi.match(diIsi)); if (m) stack.push(m[1] ? `${nama} ${m[1]}` : nama); }
  const kata = re => (r.isi.match(re)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return {
    url: r.url, http_status: r.status, title: kata(/<title[^>]*>([\s\S]*?)<\/title>/i), stack,
    generator: kata(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)/i), server: String(r.kepala.server || ''), powered_by: String(r.kepala['x-powered-by'] || ''),
  };
}

/* ── Subdomain ── */

/** crt.sh bisa menjawab puluhan MB: dibaca sepotong-sepotong dan hanya namanya yang disimpan. */
async function namaCrtSh(q, ms) {
  const r = await fetch(`https://crt.sh/?q=%25.${q}&output=json&deduplicate=Y`, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': AGEN, Accept: 'application/json' } });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`HTTP ${r.status}`); }
  const nama = new Set(), huruf = new TextDecoder(); let sisa = '';
  try {
    for await (const p of r.body) {
      sisa += huruf.decode(p, { stream: true });
      let akhir = 0;
      for (const m of sisa.matchAll(/"name_value":"((?:[^"\\]|\\.)*)"/g)) { m[1].split('\\n').forEach(n => nama.add(n)); akhir = m.index + m[0].length; }
      sisa = sisa.slice(Math.max(akhir, sisa.length - 20_000));
      if (nama.size > 20_000) break;
    }
  } catch (g) { if (!nama.size) throw g; }
  return nama;
}

async function subdomain(target) {
  perluNama(target);
  const q = encodeURIComponent(target);
  const sumber = [
    ['crt.sh', () => namaCrtSh(q, 12_500)],
    ['Cert Spotter', async () => ((await ambil(`https://api.certspotter.com/v1/issuances?domain=${q}&include_subdomains=true&expand=dns_names`, 9000)) || []).flatMap(c => c.dns_names || [])],
    ['AnubisDB', async () => (await ambil(`https://anubisdb.com/anubis/subdomains/${q}`, 9000)) || []],
  ];
  const nama = new Set(), jawab = [], diam = [];
  await Promise.all(sumber.map(async ([s, kerja]) => {
    try {
      for (const n of await kerja()) { const b = bersihkan(n).replace(/^\*\./, ''); if (b.endsWith(`.${target}`) && NAMA.test(b)) nama.add(b); }
      jawab.push(s);
    } catch { diam.push(s); }
  }));
  if (!jawab.length) throw new Gagal('No subdomain source answered. Try again in a minute.');
  const semua = [...nama].sort((a, b) => a.split('.').length - b.split('.').length || a.localeCompare(b));
  return { count: semua.length, sources: jawab.join(', '), ...(diam.length ? { not_answering: diam.join(', ') } : {}), subdomains: semua.slice(0, 1000) };
}

/* ── Port terbuka dan kerentanan, dari catatan Shodan ── */

async function catatanShodan(target) {
  const daftar = await alamat(target, 4), ip = daftar.find(a => net.isIPv4(a)) || daftar[0];
  let d; try { d = await ambil(`https://internetdb.shodan.io/${ip}`, 8000); } catch (g) { throw new Gagal(`Shodan did not answer (${g.message})`); }
  return { ip, d };
}
const KOSONG = 'Shodan has no record of this address';
async function port(target) {
  const { ip, d } = await catatanShodan(target), nomor = d?.ports || [];
  return { ip, ports: nomor.map(p => ({ port: p, protocol: 'tcp', state: 'open' })), open_ports: nomor.length, hostnames: d?.hostnames || [], cpes: d?.cpes || [], source: 'Shodan InternetDB', ...(d ? {} : { note: KOSONG }) };
}

const simpanCve = new Map();
async function cve(id) {
  if (simpanCve.has(id)) return simpanCve.get(id);
  try {
    const d = await ambil(`https://cvedb.shodan.io/cve/${id}`, 8000);
    if (!d) return null;
    const isi = { cvss: Number(d.cvss_v4 ?? d.cvss_v3 ?? d.cvss ?? d.cvss_v2) || 0, serang: d.kev === true, peluang: Number(d.epss) || 0, teks: String(d.summary || '').replace(/\s+/g, ' ').trim().slice(0, 400) };
    if (simpanCve.size > 5000) simpanCve.delete(simpanCve.keys().next().value);
    simpanCve.set(id, isi);
    return isi;
  } catch { return null; }
}
const tingkat = n => (n >= 9 ? 'CRITICAL' : n >= 7 ? 'HIGH' : n >= 4 ? 'MEDIUM' : n > 0 ? 'LOW' : 'UNKNOWN');
async function rentan(target) {
  const { ip, d } = await catatanShodan(target);
  // Yang terbaru lebih dulu; sisanya tetap dihitung di total.
  const semua = [...new Set(d?.vulns || [])].filter(v => /^CVE-\d{4}-\d{4,}$/.test(v)).sort((a, b) => { const [, x, y] = a.split('-'), [, p, q] = b.split('-'); return p - x || q - y; });
  const berhenti = Date.now() + 45_000;
  const rinci = await berkelompok(semua.slice(0, 80), 8, async id => ({ id, r: Date.now() < berhenti ? await cve(id) : null }));
  const daftar = [...rinci, ...semua.slice(80).map(id => ({ id, r: null }))].sort((a, b) => (b.r?.serang ? 1 : 0) - (a.r?.serang ? 1 : 0) || (b.r?.cvss ?? -1) - (a.r?.cvss ?? -1));
  const maks = Math.max(0, ...daftar.map(x => x.r?.cvss ?? 0));
  const baris = daftar.map(({ id, r }) => ({ id, type: 'cve', ...(r ? { severity: tingkat(r.cvss), cvss: r.cvss, epss: r.peluang, description: r.teks } : {}) }));
  const dipakai = daftar.filter(x => x.r?.serang).map(({ id, r }) => ({ id, type: 'known exploited (CISA)', cvss: r.cvss, is_exploit: true }));
  return {
    ip, risk_level: semua.length ? tingkat(maks) : d ? 'NONE FOUND' : 'UNKNOWN', ...(semua.length ? { vulnerabilities: [...baris, ...dipakai] } : {}), ports: (d?.ports || []).join(', '), software: (d?.cpes || []).join(', '), source: 'Shodan InternetDB, CVEDB',
    ...(d ? (semua.length ? {} : { note: 'No known vulnerabilities on this address' }) : { note: KOSONG }),
  };
}

/* ── WHOIS, DNS terbalik, lokasi ── */

function tanyaWhois(server, isi, ms) {
  return new Promise((beres, tolak) => {
    const s = net.connect({ host: server, port: 43, lookup: cariAlamat }), potong = []; let n = 0;
    // Yang sudah sempat terkirim tetap dipakai bila servernya lambat menutup sambungan.
    const tenggat = setTimeout(() => s.destroy(n ? undefined : new Error('timeout')), ms);
    s.on('connect', () => s.write(`${isi}\r\n`));
    s.on('data', p => { potong.push(p); n += p.length; if (n > 60_000) s.destroy(); });
    s.on('error', tolak); s.on('close', () => { clearTimeout(tenggat); beres(Buffer.concat(potong).toString('utf8')); });
  });
}
async function whois(target) {
  const batas = Date.now() + 9000, sisa = () => Math.max(400, Math.min(4000, batas - Date.now()));
  let server = 'whois.iana.org', teks = '';
  for (let i = 0; i < 3; i++) {
    let t; try { t = await tanyaWhois(server, server === 'whois.arin.net' ? `n + ${target}` : target, sisa()); } catch { break; }
    if (t.trim()) teks = t;
    const lagi = (t.match(/^(?:refer|whois):\s*(\S+)/im) || t.match(/^\s*Registrar WHOIS Server:\s*(\S+)/im))?.[1]?.replace(/^whois:\/\//, '').replace(/[:/].*$/, '').toLowerCase();
    if (!lagi || lagi === server || !NAMA.test(lagi) || Date.now() > batas) break;
    server = lagi;
  }
  if (!teks) throw new Gagal('No WHOIS server answered');
  return { server, result: teks.replace(/\r/g, '').trim().slice(0, 20_000) };
}
async function terbalik(target) {
  const daftar = (await alamat(target)).slice(0, 8), tanya = new dns.promises.Resolver({ timeout: 2000, tries: 2 });
  const hasil = await Promise.all(daftar.map(async ip => ({ ip, nama: await tanya.reverse(ip).catch(() => []) })));
  return { result: hasil.map(h => `${h.ip}: ${h.nama.join(', ') || 'no name'}`).join('\n'), names: [...new Set(hasil.flatMap(h => h.nama))] };
}
async function lokasi(target) {
  const [ip] = await alamat(target);
  try { return (await ambil(`http://ip-api.com/json/${encodeURIComponent(ip)}`, 7000)) || {}; } catch (g) { throw new Gagal(`Location lookup failed (${g.message})`); }
}

/* ── Server ── */

const PINDAI = {
  quick: port, vuln: rentan, ssl, headers: kepala, tech: teknologi, subdomains: subdomain, whois, rdns: terbalik, geoloc: lokasi,
};
const simpan = new Map();
let berjalan = 0;

async function jawab(jenis, target) {
  const kunci = `${jenis}|${target}`, ada = simpan.get(kunci);
  if (ada && ada.sampai > Date.now()) return { ...ada.isi, cached: true };
  if (berjalan >= SERENTAK) throw new Gagal('Busy right now. Try again in a few seconds.', 503);
  berjalan++;
  try {
    const isi = { target, ...(await PINDAI[jenis](target)), timestamp: new Date().toISOString() };
    // Keterangan yang kosong tidak ikut dikirim: panel menampilkan tiap kunci sebagai satu baris.
    for (const k of Object.keys(isi)) if (isi[k] === '' || isi[k] === null) delete isi[k];
    if (simpan.size >= SIMPAN_MAKS) simpan.delete(simpan.keys().next().value);
    simpan.set(kunci, { isi, sampai: Date.now() + SIMPAN_MS });
    return isi;
  } finally { berjalan--; }
}

/** Menyalakan server di 127.0.0.1. `kunci` harus sama dengan SCANNER_KEY milik aplikasinya. */
function nyalakan({ port: nomor = 7700, kunci }) {
  const sidik = s => crypto.createHash('sha256').update(String(s)).digest(), benar = sidik(kunci);
  const server = http.createServer(async (minta, balas) => {
    const kirim = (kode, isi) => { balas.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); balas.end(JSON.stringify(isi)); };
    try {
      const u = new URL(minta.url, 'http://127.0.0.1');
      if (!kunci || !crypto.timingSafeEqual(sidik(u.searchParams.get('key') || ''), benar)) return kirim(401, { error: 'Unauthorized' });
      if (u.pathname === '/health') return kirim(200, { status: 'ok', running: berjalan });
      const jenis = u.pathname.match(/^\/scan\/([a-z]+)$/)?.[1], target = bersihkan(u.searchParams.get('target'));
      if (minta.method !== 'GET' || !jenis || !Object.hasOwn(PINDAI, jenis)) return kirim(404, { error: 'Unknown scan type' });
      if (!sah(target)) return kirim(400, { error: 'Enter a domain name or an IP address' });
      kirim(200, await jawab(jenis, target));
    } catch (g) {
      if (!(g instanceof Gagal)) console.error('[pindai]', g?.stack || g);
      if (!balas.headersSent) kirim(g instanceof Gagal ? g.kode : 500, { error: g instanceof Gagal ? g.message : 'Scan failed' });
    }
  });
  server.requestTimeout = 100_000;
  server.on('error', g => console.error('[pindai] server:', g.message));
  server.listen(nomor, '127.0.0.1');
  return server;
}

module.exports = { nyalakan, jawab, umum, sah };
