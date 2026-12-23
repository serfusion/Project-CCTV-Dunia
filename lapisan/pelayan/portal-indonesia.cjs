'use strict';
/**
 * portal-indonesia.cjs: daftar kamera dari portal resmi pemerintah daerah di Indonesia (Dishub, Diskominfo, Polres, Bina Marga).
 *
 * Satu butir satu portal. `ambil(alat)` membaca daftar yang dipakai halaman portal itu sendiri dan mengembalikan
 * { nama, lat, lng, url, gambar?, padam? }; memeriksa siaran mana yang benar-benar hidup dikerjakan indonesia.cjs. Yang diambil
 * hanya siaran yang memang dibuka portalnya untuk umum. Portal yang membatasi pemutarannya ke halamannya sendiri tidak diakali:
 * ia masuk ke TAUTAN (hanya diantar ke halaman resminya).
 *
 *   sumber  nama pemilik kamera, tampil di penampil
 *   situs   halaman resminya
 *   letak   true bila daftarnya tanpa koordinat; letaknya di posisi-indonesia.json
 *   tanpaSalin  true bila pemiliknya melarang mengunduh atau menyalin gambarnya: di sini hanya diputar langsung
 */

const ENTITAS = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', apos: "'" };
const urai = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|([a-z]+));/gi, (a, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENTITAS[n.toLowerCase()] ?? a));
/** HTML yang isinya JSON di dalam JavaScript: garis miring dan tanda kutip yang disamarkan dikembalikan. */
const lurus = s => urai(s).replace(/\\u0022/gi, '"').replace(/\\u0026/gi, '&').replace(/\\u0027/gi, "'").replace(/\\\//g, '/');
const teksSaja = s => urai(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const titik = s => { const m = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(s || ''); return m ? [+m[1], +m[2]] : [NaN, NaN]; };
const yt = s => /(?:embed\/|watch\?v=|youtu\.be\/|live\/)([\w-]{11})/.exec(s || '')?.[1];
const semua = (s, pola) => [...s.matchAll(pola)];
/** Daftar JSON yang tertanam di halaman, mulai dari kurung siku pertama sesudah `awal`. */
function tertanam(s, awal) {
  let i = s.indexOf(awal); if (i < 0) return [];
  i = s.indexOf('[', i + awal.length - 1); if (i < 0) return [];
  let dalam = 0, kutip = false;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (kutip) { if (c === '\\') j++; else if (c === '"') kutip = false; continue; }
    if (c === '"') kutip = true; else if (c === '[' || c === '{') dalam++; else if (c === ']' || c === '}') { if (!--dalam) return JSON.parse(s.slice(i, j + 1)); }
  }
  return [];
}

const PORTAL = [
  {
    kode: 'kbb', kota: 'Lembang & Bandung Barat', sumber: 'Dishub Kabupaten Bandung Barat (CC BY 4.0)', situs: 'https://atcs.bandungbaratkab.go.id/',
    async ambil({ json }) {
      return (await json('https://atcs.bandungbaratkab.go.id/get-cctv')).data.map(k => {
        const [lat, lng] = titik(k.koordinat), id = /([\da-f-]{36})\.html/.exec(k.link)?.[1], pangkal = `https://atcs-dishubkbb.urbanaccess.net/memfs/${id}`;
        return id && { nama: k.nama_cctv, lat, lng, url: `${pangkal}.m3u8`, gambar: `${pangkal}.jpg` };
      });
    },
  },
  {
    kode: 'bandungkab', kota: 'Kabupaten Bandung', sumber: 'Dishub Kabupaten Bandung', situs: 'https://dishub.bandungkab.go.id/cctv',
    async ambil({ teks }) {
      return semua(lurus(await teks('https://dishub.bandungkab.go.id/cctv')), /name:\s*"([^"]+)"[^{}]*?coordinates:\s*\[([^\]]+)\][^{}]*?streamUrl:\s*"([^"]+)"/g)
        .map(([, nama, k, url]) => ({ nama, lat: titik(k)[0], lng: titik(k)[1], url }));
    },
  },
  {
    kode: 'indramayu', kota: 'Indramayu', sumber: 'Diskominfo Indramayu', situs: 'https://cctv.indramayukab.go.id/',
    // Daftarnya juga memuat alamat kamera di jaringan dalam mereka; yang diambil hanya alamat siaran umumnya.
    async ambil({ teks }) {
      return tertanam(lurus(await teks('https://cctv.indramayukab.go.id/')), 'allStreams = [')
        .map(k => ({ nama: k.location && !/^-?$/.test(k.location) ? `${k.name} (${k.location})` : k.name, lat: +k.latitude, lng: +k.longitude, url: k.hls_url, padam: k.runtime_status === 'offline' }));
    },
  },
  {
    kode: 'tasikmalaya', kota: 'Tasikmalaya', sumber: 'Dishub Kota Tasikmalaya', situs: 'https://atcs.tasikmalayakota.go.id/',
    async ambil({ teks }) {
      return semua(lurus(await teks('https://atcs.tasikmalayakota.go.id/')), /"nama":"([^"]+)"[^{}]*?"link":"([^"]+)"[^{}]*?"lokasi_lat":"([^"]*)","lokasi_lng":"([^"]*)"/g)
        .map(([, nama, url, lat, lng]) => ({ nama, lat: +lat, lng: +lng, url }));
    },
  },
  {
    kode: 'kuningan', kota: 'Kuningan', sumber: 'Diskominfo Kuningan', situs: 'https://cctv.kuningankab.go.id/',
    async ambil({ teks, json }) {
      const h = lurus(await teks('https://cctv.kuningankab.go.id/'));
      const padam = new Set((await json('https://cctv.kuningankab.go.id/dashboard/cameras/status').catch(() => ({ cameras: [] }))).cameras.filter(k => k.status !== 'online').map(k => k.slug));
      return semua(h, /addCameraMarker\(\s*(-?\d[\d.]*)\s*,\s*(\d[\d.]*)\s*,\s*["']([^"']+)["']\s*,\s*["']([^"']+)["']/g)
        .map(([, lat, lng, nama, slug]) => ({ nama, lat: +lat, lng: +lng, url: `https://cctv.kuningankab.go.id/stream/${slug}/playlist.m3u8`, padam: padam.has(slug) }));
    },
  },
  {
    kode: 'cirebon', kota: 'Cirebon', sumber: 'Pemkot Cirebon', situs: 'https://cctv.cirebonkota.go.id/',
    async ambil({ json }) {
      return (await json('https://cctv.cirebonkota.go.id/api/status')).map(k => ({ nama: k.name, lat: k.lat, lng: k.lon, url: `https://cctv.cirebonkota.go.id/hls/${k.slug}/index.m3u8`, padam: !k.online }));
    },
  },
  {
    kode: 'cianjur', kota: 'Cianjur', sumber: 'Dishub Kabupaten Cianjur', situs: 'https://atcs.cianjurkab.go.id/',
    async ambil({ json }) {
      return (await json('https://atcs.cianjurkab.go.id/get-maps')).map(k => ({ nama: k.name, lat: titik(k.latlong)[0], lng: titik(k.latlong)[1], url: k.url }));
    },
  },
  {
    kode: 'ciamis', kota: 'Ciamis', sumber: 'Dishub Kabupaten Ciamis', situs: 'https://atcs.ciamiskab.go.id/', letak: true,
    async ambil({ teks }) {
      return (await teks('https://atcs.ciamiskab.go.id/')).split('data-video-url="').slice(1)
        .map(b => ({ url: urai(b.slice(0, b.indexOf('"'))), nama: teksSaja(/<h4[^>]*>([\s\S]*?)<\/h4>/.exec(b)?.[1] ?? '').replace(/\s*Live \d+$/i, '') }));
    },
  },
  {
    kode: 'bandung', kota: 'Bandung', sumber: 'Dishub Kota Bandung', situs: 'https://atcs-dishub.bandung.go.id/',
    async ambil({ teks, json }) {
      const minta = (apa, id) => ['https://atcs-dishub.bandung.go.id/ajax/' + apa, { method: 'POST', body: id ? `id=${id}` : '', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-requested-with': 'XMLHttpRequest' } }];
      const hasil = [];
      for (const l of (await json(...minta('lokasi'))).slice(0, 40)) {
        const kamera = semua(await teks(...minta('cctv-list', l.id_lokasi)), /showStreamingModal\((\d+)\)/g).slice(0, 8);
        for (const [i, [, id]] of kamera.entries()) {
          const k = await json(...minta('cctv-info', id)).catch(() => null);
          const arah = /\(\s*((?:dari )?arah [^)]+)\)/i.exec(k?.name ?? '')?.[1];
          if (k?.src) hasil.push({ nama: `${l.nama_lokasi}${arah ? ` (${arah.toLowerCase()})` : kamera.length > 1 ? ` ${i + 1}` : ''}`, lat: +l.lat_lokasi, lng: +l.lon_lokasi, url: k.src });
        }
      }
      return hasil;
    },
  },
  {
    kode: 'sukabumi', kota: 'Sukabumi', sumber: 'Dishub Kabupaten Sukabumi', situs: 'https://cctv-dishub.sukabumikab.go.id/', letak: true,
    async ambil({ teks }) {
      const NAMA = {
        cicurug: 'Cicurug, jalur Bogor–Sukabumi', parungkuda: 'Parungkuda, jalur Bogor–Sukabumi', exittol: 'Exit tol Bocimi', exittol_ai: 'Exit tol Bocimi 2', pasarcibadak: 'Pasar Cibadak', masjidcibadak: 'Masjid Cibadak', cibolang: 'Cibolang, Cisaat',
        cisaat: 'Cisaat', cikembang: 'Cikembang', kadudampit: 'Kadudampit', karanghawu: 'Pantai Karang Hawu', lpmratu: 'Pelabuhanratu', pasarikan: 'Pasar Ikan Pelabuhanratu', batusapi: 'Batu Sapi, Pelabuhanratu',
        pangleseran: 'Pangleseran', sukalarang: 'Sukalarang', sukaraja: 'Sukaraja', tenjoayu: 'Tenjoayu, Cicurug', pedes: 'Pedes',
      };
      return [...new Set(semua(lurus(await teks('https://cctv-dishub.sukabumikab.go.id/')), /\/hls\/([\w-]+)\/stream\.m3u8/g).map(m => m[1]))]
        .map(s => ({ nama: NAMA[s] ?? s, url: `https://cctv-dishub.sukabumikab.go.id/hls/${s}/stream.m3u8` }));
    },
  },
  {
    kode: 'lebak', kota: 'Rangkasbitung', sumber: 'Diskominfo Lebak', situs: 'https://cctv.lebakkab.go.id/',
    async ambil({ json }) {
      return (await json('https://cctv.lebakkab.go.id/api/public/cameras')).data.map(k => ({ nama: k.name, lat: k.lat, lng: k.lng, url: k.subStreamUrl || k.mainStreamUrl, padam: k.status === 'OFFLINE' }));
    },
  },
  {
    kode: 'serang', kota: 'Serang', sumber: 'Diskominfo Kota Serang', situs: 'https://cctv.serangkota.go.id/', bingkai: true,
    async ambil({ json }) {
      return (await json('https://cctv.serangkota.go.id/api/cctv')).features.map(({ properties: p, geometry: g }) => ({ nama: p.place_name, lat: +g.coordinates[1], lng: +g.coordinates[0], url: (p.rtsp_ip || '').replace('.go.id:/', '.go.id/') }));
    },
  },
  {
    kode: 'magelang', kota: 'Magelang', sumber: 'Dishub Kota Magelang', situs: 'https://cctv.magelangkota.go.id/', letak: true,
    async ambil({ teks }) {
      return semua(lurus(await teks('https://cctv.magelangkota.go.id/')), /"name":"([^"]+)","hls_link":"([^"]+)"/g).map(([, nama, url]) => ({ nama, url, gambar: url.replace(/\.m3u8$/, '.jpg') }));
    },
  },
  {
    kode: 'klaten', kota: 'Klaten', sumber: 'Diskominfo Klaten', situs: 'https://cctv.klaten.go.id/', letak: true,
    async ambil({ json }) {
      return (await json('https://cctv-api.rpd.my.id/api/cameras/home?page=1&size=100&camera_group_id=&domainId=5', { headers: { origin: 'https://cctv.klaten.go.id', referer: 'https://cctv.klaten.go.id/' } })).data
        .map(k => ({ nama: k.name.replace(/\s*:\s*/, ' '), url: k.url_stream }));
    },
  },
  {
    kode: 'boyolali', kota: 'Boyolali', sumber: 'Diskominfo Boyolali', situs: 'https://pantau.boyolali.go.id/',
    async ambil({ json }) { return (await json('https://pantau.boyolali.go.id/page/device_list')).map(k => ({ nama: k.device, lat: +k.latitude, lng: +k.longitude, url: k.url })); },
  },
  {
    kode: 'sukoharjo', kota: 'Sukoharjo', sumber: 'Dishub Sukoharjo', situs: 'https://cctv-dishub.sukoharjokab.go.id/',
    async ambil({ teks }) {
      return semua(lurus(await teks('https://cctv-dishub.sukoharjokab.go.id/')), /"nama":"([^"]+)","slug":"[^"]*","lat":(-?[\d.]+),"lng":([\d.]+),"youtube":"([^"]+)"/g)
        .map(([, nama, lat, lng, url]) => ({ nama, lat: +lat, lng: +lng, url: yt(url) && `https://www.youtube.com/embed/${yt(url)}` }));
    },
  },
  {
    kode: 'banyumas', kota: 'Purwokerto', sumber: 'Dishub Banyumas', situs: 'https://atcs.banyumaskab.go.id/', tanpaSalin: true,
    async ambil({ teks }) {
      return semua(lurus(await teks('https://atcs.banyumaskab.go.id/')), /url:\s*"([^"]+\.m3u8)",\s*name:\s*"([^"]+)"[\s\S]{0,160}?lat:\s*(-?[\d.]+),\s*lng:\s*([\d.]+)/g)
        .map(([, url, nama, lat, lng]) => ({ nama, lat: +lat, lng: +lng, url }));
    },
  },
  {
    kode: 'pekalongan', kota: 'Pekalongan', sumber: 'Diskominfo Kabupaten Pekalongan', situs: 'https://cctv.pekalongankab.go.id/',
    async ambil({ json }) {
      return (await json('https://cctv.pekalongankab.go.id/cctv-json')).map(k => ({ nama: k.nama, lat: +k.latitude, lng: +k.longitude, url: `${k.stream_url}/index.m3u8`, padam: k.status !== 'aktif' }));
    },
  },
  {
    kode: 'rembang', kota: 'Rembang', sumber: 'Dinkominfo Rembang', situs: 'https://cctv.rembangkab.go.id/',
    async ambil({ json }) {
      return (await json('https://smartcity.rembangkab.go.id/api/v1/cctv')).data.map(k => {
        const id = k.youtube_broadcast_id || yt(k.endpoint_streaming), [lat, lng] = titik(k.coordinate);
        return { nama: k.name.replace(/^CCTV\s*\d*\s*/i, ''), lat, lng, url: id ? `https://www.youtube.com/embed/${id}` : k.endpoint_streaming, padam: !k.is_online || !k.is_active };
      });
    },
  },
  {
    kode: 'malang', kota: 'Malang', sumber: 'Pemkot Malang', situs: 'https://cctv.malangkota.go.id/',
    async ambil({ json }) {
      return (await json('https://cctv.malangkota.go.id/api/v2/get-cameras', { method: 'POST', body: 'm_kecamatan_id=99', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).msg_detail.list_data
        .map(k => ({ nama: k.name, lat: +k.latitude, lng: +k.longitude, url: `https://cctv.malangkota.go.id/cctv-stream/streams/${k.stream_id}.m3u8`, padam: String(k.is_active ?? k.status ?? '1') === '0' }));
    },
  },
  {
    kode: 'jembrana', kota: 'Negara, Bali', sumber: 'Diskominfo Jembrana', situs: 'https://cctv.jembranakab.go.id/', bingkai: true,
    async ambil({ json }) {
      return (await json('https://cctv.jembranakab.go.id/api/cctvs')).map(k => ({ nama: k.name, lat: +k.latitude, lng: +k.longitude, url: `https://api-cctv.jembranakab.go.id/stream.html?src=${encodeURIComponent(k.stream_key)}` }));
    },
  },
  {
    kode: 'bukittinggi', kota: 'Bukittinggi', sumber: 'Diskominfo Bukittinggi', situs: 'https://cctv.bukittinggikota.go.id/',
    async ambil({ json }) {
      return (await json('https://hls.bukittinggikota.go.id/api/get-list-camera')).flatMap(l => l.listCamera.map(k => ({
        nama: `${l.nama_lokasi} ${k.nama_kamera}`.replace(/\s*\[\w+\]\s*$/, l.listCamera.length > 1 ? ` ${k.nama_kamera.replace(/[[\]]/g, '')}` : ''), lat: +l.latitude, lng: +l.longitude, url: k.stream_url,
      })));
    },
  },
  {
    kode: 'pekanbaru', kota: 'Pekanbaru', sumber: 'Diskominfo Pekanbaru', situs: 'https://cctv.pekanbaru.go.id/', letak: true,
    async ambil({ teks }) {
      return semua(await teks('https://cctv.pekanbaru.go.id/'), /data-name="([^"]+)"\s+data-manifest="([^"]+)"/g)
        .map(([, nama, url]) => ({ nama: urai(nama), url: urai(url), gambar: urai(url).replace(/\/hls\/(cam-[\d.]+)\/index\.m3u8$/, '/ss/$1.jpg') }));
    },
  },
  {
    kode: 'asahan', kota: 'Kisaran', sumber: 'Diskominfo Asahan', situs: 'https://cctv.asahankab.go.id/', letak: true,
    async ambil({ teks }) {
      const h = lurus(await teks('https://cctv.asahankab.go.id/'));
      const nama = new Map(semua(h, /cctv-title[^>]*>([^<]+)<[\s\S]{0,500}?id="([\w-]+)"/g).map(m => [m[2], m[1].trim()])), url = new Map(semua(h, /playStream\(\s*'([\w-]+)'\s*,\s*'([^']+\.m3u8)'/g).map(m => [m[1], m[2]]));
      return [...url].map(([id, u]) => ({ nama: nama.get(id) || id, url: new URL(u, 'https://cctv.asahankab.go.id/x/').href }));
    },
  },
  {
    kode: 'sibolga', kota: 'Sibolga', sumber: 'Pemkot Sibolga', situs: 'https://cctv.sibolgakota.go.id/',
    async ambil({ json }) {
      const nyala = (await json('https://cctv.sibolgakota.go.id/site/status')).cameras;
      return [['cam02', 'Simpang Barus'], ['cam03', 'Simpang PLN'], ['cam05', 'Sibolga, kamera 5'], ['cam07', 'Sibolga, kamera 7']]
        .map(([id, nama]) => ({ nama, lat: 1.7403, lng: 98.7812, url: `https://mediamtx.sibolgakota.go.id/${id}/index.m3u8`, padam: nyala[id]?.online === false }));
    },
  },
  {
    kode: 'belitung', kota: 'Tanjung Pandan', sumber: 'Pemkab Belitung', situs: 'https://cctv.belitung.go.id/',
    async ambil({ teks }) {
      return JSON.parse(/<script[^>]*id="cameraData"[^>]*>([\s\S]*?)<\/script>/.exec(await teks('https://cctv.belitung.go.id/'))[1])
        .map(k => ({ nama: k.lokasi && !k.nama.includes(k.lokasi) ? `${k.nama} (${k.lokasi})` : k.nama, lat: k.latitude, lng: k.longitude, url: k.stream_url, gambar: k.preview_image, padam: !k.is_active }));
    },
  },
  {
    kode: 'balangan', kota: 'Paringin', sumber: 'Diskominfo Balangan', situs: 'https://cctv.balangankab.go.id/',
    async ambil({ teks }) {
      return semua(lurus(await teks('https://cctv.balangankab.go.id/')).replace(/\\+\//g, '/'), /"nama_lokasi":"([^"]+)"[^{}]*?"latitude":"?(-?[\d.]+)"?,"longitude":"?([\d.]+)"?[^{}]*?"status":"(\w+)"[^{}]*?"hls_url":"([^"]+)"/g)
        .map(([, nama, lat, lng, status, url]) => ({ nama, lat: +lat, lng: +lng, url, padam: status !== 'online' }));
    },
  },
  {
    kode: 'tapin', kota: 'Rantau', sumber: 'Diskominfo Tapin', situs: 'https://cctv.tapinkab.go.id/',
    async ambil({ teks }) {
      return semua(lurus((await teks('https://cctv.tapinkab.go.id/')).replace(/\\"/g, '"')), /"lokasi":"([^"]+)","lat_lon":"([^"]+)","cctv":"([^"]+)","status":(\d)/g)
        .map(([, nama, k, url]) => ({ nama, lat: titik(k)[0], lng: titik(k)[1], url: new URL(url.replace(/\\u0026/g, '&'), 'https://cctv.tapinkab.go.id/').href }));
    },
  },
  {
    kode: 'lamandau', kota: 'Nanga Bulik', sumber: 'Diskominfo Lamandau', situs: 'https://cctv.lamandaukab.go.id/',
    async ambil({ json }) {
      return (await json('https://cctv.lamandaukab.go.id/api/cctv/map')).data.map(k => ({ nama: k.location_name, lat: +k.latitude, lng: +k.longitude, url: k.stream_url, padam: !k.is_active }));
    },
  },
  {
    // Alamat halaman sematan yang dibagikan Bali Tower bersama Pemprov DKI; portalnya sendiri hanya bisa dibuka dari Indonesia.
    kode: 'jakarta', kota: 'Jakarta', sumber: 'Bali Tower & Pemprov DKI Jakarta', situs: 'https://cctv.balitower.co.id/', bingkai: true,
    async ambil() {
      return [
        ['Monas Barat', 'Monas-Barat-010-506633_3', -6.17540, 106.82350], ['Gambir', 'Gambir-018-700457_5', -6.17680, 106.83060],
        ['Senayan (kamera 1)', 'Senayan-004-705087_1', -6.22560, 106.80010], ['Senayan (kamera 2)', 'Senayan-004-705087_2', -6.22570, 106.80030],
        ['Senayan (kamera 3)', 'Senayan-004-705087_3', -6.22580, 106.80050], ['Senayan (kamera 4)', 'Senayan-004-705087_4', -6.22590, 106.80070],
        ['Bendungan Hilir (kamera 1)', 'Bendungan-Hilir-003-700014_1', -6.21170, 106.81460], ['Bendungan Hilir (kamera 2)', 'Bendungan-Hilir-003-700014_2', -6.21180, 106.81480],
        ['Bendungan Hilir (kamera 3)', 'Bendungan-Hilir-003-700014_3', -6.21190, 106.81500], ['Bendungan Hilir (kamera 4)', 'Bendungan-Hilir-003-700014_4', -6.21200, 106.81520],
        ['Tomang (kamera 1)', 'Tomang-004-702108_2', -6.17250, 106.79860], ['Tomang (kamera 2)', 'Tomang-004-702108_3', -6.17260, 106.79880],
        ['Tanjung Duren Utara (kamera 1)', 'Tanjung-Duren-Utara-005-702471_2', -6.17380, 106.78670], ['Tanjung Duren Utara (kamera 2)', 'Tanjung-Duren-Utara-005-702471_3', -6.17390, 106.78690],
        ['Jati Pulo', 'Jati-Pulo-001-702017_2', -6.17900, 106.80310],
      ].map(([nama, id, lat, lng]) => ({ nama, lat, lng, url: `https://cctv.balitower.co.id/${id}/embed.html` }));
    },
  },
  {
    // Open data Pemprov Bali. Server siarannya sedang tidak menjawab; begitu hidup lagi kameranya muncul sendiri.
    kode: 'bali', kota: 'Bali', sumber: 'Satu Data Bali', situs: 'https://balisatudata.baliprov.go.id/',
    async ambil({ json }) {
      return Object.values((await json('https://balisatudata.baliprov.go.id/api/v1/report-cctv')).data).filter(k => k?.ch_id)
        .map(k => ({ nama: k.ch_name, lat: +k.lat, lng: +k.lng, url: `https://transcode.baliprov.go.id/cctv/${encodeURIComponent(k.ch_id)}/index.m3u8` }));
    },
  },
];

/**
 * Kanal YouTube pemda, polres, dan pengelola tempat yang menyiarkan kameranya langsung. Nomor siarannya berganti tiap kali
 * dinyalakan ulang, jadi yang disimpan di sini kanalnya. Letaknya menurut nama, di posisi-indonesia.json. Kamera di ruang bermain
 * anak, sekolah, dan puskesmas sengaja dilewati. Kanal "puncak" adalah yang dipakai cekpuncak.id milik Polres Bogor.
 * Kanal kota Yogyakarta tidak perlu: kamera yang sama sudah diambil OSIRIS dari portal kotanya, dan bisa diputar di sini.
 */
const KANAL = [
  ['puncak', 'Puncak', 'Cek Puncak, Polres Bogor / Pakuan Network', ['UC0fVOHCQqw3S8DWHE7OdCMA']],
  ['garut', 'Garut', 'Polres Garut', ['UC61uHICXi5mS6sVOExFmclg']],
  ['jitv', 'Yogyakarta', 'Jogja Istimewa TV, Pemda DIY', ['UCrWSGmkE4HciRa7VmSdnxZQ']],
  ['gunungkidul', 'Gunungkidul', 'Diskominfo Gunungkidul', ['UC_grpPMhqYUOL-a7aM1AIeQ', 'UC3Myp2mse4W65savDTs2LQw', 'UCkEiJMkX7n3rZpZ2PDVc3Ow', 'UCNigz_rL3KW-0KxsPnmnkVQ', 'UCrOAQV2zH-jhrI8ypIDEiyA']],
  ['bantul', 'Bantul', 'Pemkab Bantul', ['UCtlo6u2OierMgKSMrboSS8w', 'UCdkc9vAwtyoI9N0oAdsNB3g', 'UCFCoIkiISgT8YJGP_JtbJTQ']],
  ['karanganyar', 'Karanganyar', 'Pemkab Karanganyar', ['UC0WBh2ZMPO-XOE9bum8UTsw']],
  ['temanggung', 'Temanggung', 'Pemkab Temanggung', ['UC7REbVhdVrYjriu2o5amYuA', 'UC0G3QbSeHU7xFYh8-jjdtHg']],
  ['demak', 'Demak', 'Dishub Demak', ['UCq98H_F-q68aUmEGxaVAJ7A', 'UCKOfl5YTDgc4YQJYnzbJgBw']],
  ['malangyt', 'Malang', 'Diskominfo Kota Malang', ['UCUNJbMH_OWH2gaowC3Mf5Kg', 'UC2vRnBlSL7x_EiRHwtf98kA']],
  ['nganjuk', 'Nganjuk', 'Pemkab Nganjuk', ['UCvOvYKeIkL7uAeGORM8xrOw', 'UCGGm0X4WDFBZxLYN87O7ldg', 'UCmXvu_C-R4TS8afPFCkQOcQ', 'UCfPHlNdIITNfC31pNU43xWA']],
  ['pacitan', 'Pacitan', 'Pemkab Pacitan', ['UCevVhK9hNjJrATUz4L_NEDQ']],
  ['gunungapi', 'Gunung api', 'Badan Geologi', ['UC1btI5t8Ad6dkEjULQvZj5A']],
  ['semeru', 'Lumajang', 'BPBD, CCTV Semeru', ['UCkQg3xe6aQG7Koq4DWILwgA']],
  ['bali', 'Bali', 'Polda Bali', ['UCC1680KuQq1yvvVC5CIYkxA']],
  ['bedugul', 'Bedugul, Bali', 'Live CCTV Bedugul', ['UCTl649OL5aCQGYmkuDUJ2CA']],
  ['jimbaran', 'Jimbaran, Bali', 'Bali Weather Live', ['UCjc3XanPPTV1Ar1ec6ElXTg']],
  ['pasarlama', 'Tangerang', 'Manggala CCTV', ['UCMV7veFjkEo6nqcx6TjWm5Q']],
  ['bengkalis', 'Bengkalis', 'Dishub Bengkalis', ['UCRJRcwvzUKSgiTL3YhISBpQ']],
  ['tanjungpandan', 'Tanjung Pandan', 'Kominfo Belitung', ['UCf4UarcBkJ9xFnmKeFLgTHw']],
  ['pontianak', 'Pontianak', 'Dishub Kota Pontianak', ['UCzCU5y8MsI7tgXEmV2ZpUBw', 'UCfttljxVEVxuVtNcZY_iahw', 'UCngf8edrUDXR0t-hOYJkilg', 'UCNosyXCkUAHGZunFA63rU6A', 'UCOpY-IDhP-hHCzLSa5MDP9w']],
  ['samarinda', 'Samarinda', 'CCTV Samarinda', ['UCnHBvU8haQXiQhouEYg6iuA']],
  ['makassar', 'Makassar', 'Lalu Lintas Kota Makassar', ['UCCi1rwi8NLEQC3PsDFNGM0Q']],
];
const LEWATI = /ruang bermain|\bsd\b|\bsmpn?\b|\bsma\b|sekolah|puskesmas|kalurahan|kelurahan|penghitungan|nonstop|televisi|\btv\b|wow indahnya/i;

/** Judul siaran menjadi nama tempat: "🔴[LIVE CCTV] SIMPANG TERBAN V. UTARA" menjadi "SIMPANG TERBAN (arah utara)". */
function namaSiaran(j) {
  const arah = /\b(?:v\.|view)\s*(utara|selatan|timur laut|timur|barat daya|barat|tenggara)(?:\s+(utara|selatan))?/i.exec(j);
  let n = j.replace(arah?.[0] ?? '\0', ' ').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ').replace(/#\w+/g, ' ')
    .replace(/\d{1,2}\/\d{1,2}\/\d{4}.*$/, ' ').replace(/\s[-–—|]*\s*by\s.*$/i, ' ').replace(/\|?\s*cemerlang.*$/i, ' ').replace(/ - (?:malioboro yogyakarta|badan geologi).*$/i, ' ').replace(/\bdishub kota pontianak\b/gi, ' ')
    .replace(/\[?\s*(?<!\p{L})live(?:\s*(?:cctv|stream))?(?!\p{L})\s*\]?/giu, ' ').replace(/\b(?:pemantauan|pantauan)\s+(?:cctv)?/gi, ' ').replace(/\bcctv\b/gi, ' ').replace(/\blalu ?lintas\b/gi, ' ')
    .replace(/\bjogja\s+24 jam\b|\b24 jam\b|\breal[ -]?time\b|\bpantau\b.*$/gi, ' ').replace(/\b(?:kab\.?|kabupaten)\s+(?:nganjuk|karanganyar|pacitan)\b/gi, ' ').replace(/\b(?:ptz|fix|high mast|ip dome|anpr|webcam|panorama 4k|agrowisata|manggala|cuaca)\b/gi, ' ')
    .replace(/[[\]()|]+/g, ' ').replace(/_/g, ' ').replace(/^\W+|[^\p{L}\p{N}]+$/gu, '').replace(/\s*[-–]\s*[-–]\s*/g, ' - ').replace(/\s+/g, ' ').trim();
  if (arah) n += ` (arah ${[arah[1], arah[2]].filter(Boolean).join(' ').toLowerCase()})`;
  return n;
}
/** Siaran yang sedang langsung di tab "Live" satu kanal. */
function siaranKanal(h) {
  const i = h.indexOf('{', h.search(/ytInitialData"?\]?\s*=\s*\{/)), akhir = h.indexOf('};</script>', i);
  if (i < 0 || akhir < 0) throw new Error('halaman kanal tidak dikenali');
  const hasil = [];
  (function jalan(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(jalan);
    const v = o.lockupViewModel ?? o.videoRenderer ?? o.gridVideoRenderer;
    if (v) {
      const id = v.contentId ?? v.videoId, judul = v.metadata?.lockupMetadataViewModel?.title?.content ?? v.title?.runs?.map(r => r.text).join('') ?? v.title?.simpleText;
      if (id && judul && /"LIVE"|STYLE_LIVE|TYPE_LIVE_NOW|BADGE_STYLE_LIVE/.test(JSON.stringify(v))) hasil.push({ id, judul });
      return;
    }
    Object.values(o).forEach(jalan);
  })(JSON.parse(h.slice(i, akhir + 1)));
  return hasil;
}
for (const [kode, kota, sumber, kanal] of KANAL) {
  PORTAL.push({
    kode: `yt-${kode}`, kota, sumber, situs: `https://www.youtube.com/channel/${kanal[0]}/streams`, letak: true, kanal: true,
    async ambil({ teks }) {
      const hasil = []; let gagal = 0, sebab;
      for (const k of kanal) {
        try { hasil.push(...siaranKanal(await teks(`https://www.youtube.com/channel/${k}/streams?hl=id&gl=ID`, { headers: { 'accept-language': 'id', cookie: 'CONSENT=YES+1' } }))); } catch (g) { gagal++; sebab = g; }
      }
      // Satu kanal yang gagal dibaca tidak boleh menghapus kameranya: daftar lama tetap dipakai.
      if (gagal) throw sebab;
      return hasil.filter(s => !LEWATI.test(s.judul)).map(s => ({ nama: namaSiaran(s.judul), url: `https://www.youtube.com/embed/${s.id}` })).filter(k => k.nama.length > 2);
    },
  });
}

/** Portal resmi yang siarannya hanya boleh diputar di halamannya sendiri: satu penanda per kota, mengantar ke sana. */
const TAUTAN = [
  ['jakcctv', 'Jakarta', 0, -6.1814, 106.8283, 'https://jakcctv.jakarta.go.id/publik'],
  ['banjarbaru', 'Banjarbaru', 85, -3.4425, 114.8325, 'https://cctv.banjarbarukota.go.id/'], ['banjarmasin', 'Banjarmasin', 28, -3.3194, 114.5925, 'https://cctv.banjarmasinkota.go.id/'],
  ['martapura', 'Martapura', 68, -3.4110, 114.8640, 'https://cctv.banjarkab.go.id/'], ['tuban', 'Tuban', 72, -6.8976, 112.0649, 'https://cctv.tubankab.go.id/'],
  ['salatiga', 'Salatiga', 35, -7.3305, 110.5084, 'https://cctv.salatiga.go.id/'], ['tangerangkab', 'Kabupaten Tangerang', 30, -6.2640, 106.4720, 'https://cctv-dishub.tangerangkab.go.id/'],
  ['palembang', 'Palembang', 30, -2.9909, 104.7566, 'https://cctv.palembang.go.id/'], ['sumedang', 'Sumedang', 39, -6.8585, 107.9195, 'https://atcs.sumedangkab.go.id/cctv'],
  ['mempawah', 'Mempawah', 18, 0.3652, 108.9611, 'https://cctv.mempawahkab.go.id/'],
  ['gianyar', 'Gianyar', 0, -8.5440, 115.3250, 'https://cctv.gianyarkab.go.id/'], ['mataram', 'Mataram', 0, -8.5833, 116.1167, 'https://cctv.mataramkota.go.id/'],
  ['medan', 'Medan', 0, 3.5897, 98.6738, 'https://cctv.medan.go.id/'], ['wonosobo', 'Wonosobo', 0, -7.3610, 109.9010, 'https://cctv.wonosobokab.go.id/'],
  ['jambi', 'Jambi', 19, -1.6101, 103.6131, 'https://cctv.jambikota.go.id/'], ['magelangkab', 'Mungkid (Kabupaten Magelang)', 18, -7.5920, 110.2190, 'https://cctv.dishub.magelangkab.go.id/'],
  ['karanganyar', 'Karanganyar', 0, -7.5980, 110.9430, 'https://cctv.karanganyarkab.go.id/'], ['kebumen', 'Kebumen', 36, -7.6707, 109.6560, 'https://cctv.kebumenkab.go.id/'],
].map(([kode, kota, jumlah, lat, lng, situs]) => ({ kode, kota, jumlah, lat, lng, situs }));

module.exports = { PORTAL, TAUTAN, namaSiaran };
