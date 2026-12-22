/**
 * Teks milik OSIRIS diterjemahkan di layar, tanpa mengubah kodenya: teks yang ada di kamus diganti, yang tidak dikenal
 * dibiarkan. Versi OSIRIS yang menambah atau mengganti kalimat paling buruk tampil dalam bahasa aslinya.
 */
import { useEffect } from 'react';
import type { Bahasa } from './bahasa';
import { ARAH_RECON, BARIS_RECON, POLA_RECON, RECON, TABEL_RECON } from './terjemah-recon';

/** Teks asli → [Indonesia, Inggris yang lebih ramah]. Tanpa isian kedua, teks Inggrisnya tetap seperti aslinya. */
const KAMUS: Record<string, readonly [id: string, en?: string]> = {
  ...RECON,
  // Penampil kamera
  'DECRYPTING FEED...': ['Memuat gambar', 'Loading picture'],
  'ACQUIRING UPLINK': ['Menyambungkan', 'Connecting'],
  'Locating a direct feed': ['Mencari siaran langsungnya', 'Looking for the live stream'],
  'CAMERA OFFLINE': ['Kamera sedang mati', 'Camera offline'],
  'CAMERA WITHDRAWN': ['Kamera sudah ditarik', 'Camera removed'],
  'No longer published at source': ['Tidak lagi disiarkan pemiliknya', 'No longer published by its operator'],
  'The operator has this feed off air': ['Pemiliknya sedang mematikan siaran ini', 'The operator has it off air'],
  'SECURE FEED ENCRYPTED': ['Tayang di situs pemiliknya', 'Plays on the operator’s site'],
  'This feed requires external clearance': ['Pemilik kamera tidak mengizinkan siarannya diputar di situs lain', 'The operator does not allow playback on other sites'],
  'ACCESS TERMINAL': ['Buka situsnya', 'Open the site'],
  'FEED UNAVAILABLE': ['Gambar tidak tersedia', 'Picture unavailable'],
  'Camera may be offline or restricted': ['Kamera mungkin sedang mati atau dibatasi', 'It may be offline or restricted'],
  'SECURE UPLINK': ['Tersambung', 'Connected'],
  'LIVE SAT-LINK': ['Foto terbaru', 'Latest photo'],
  'LIVE FEED': ['Langsung', 'Live'],
  SNAPSHOT: ['Foto berkala', 'Snapshot'],
  'WATCH LIVE': ['Tonton langsung', 'Watch live'],
  RETRY: ['Coba lagi', 'Try again'],
  'FEED TYPE': ['Jenis', 'Type'], STATUS: ['Keadaan', 'Status'],
  'ACTIVE / RECORDING': ['Aktif', 'Active'], 'LIVE VIDEO AT SOURCE': ['Video ada di situs asal', 'Video at the source'],
  'HOSTED OFF-PLATFORM': ['Di situs asal', 'At the source'], 'OFF AIR AT SOURCE': ['Dimatikan pemiliknya', 'Off air'], 'REMOVED BY SOURCE': ['Dihapus pemiliknya', 'Removed'],
  'YOUTUBE LIVE': ['YouTube', 'YouTube'], EXTERNAL: ['Situs asal', 'Source site'], OFFLINE: ['Mati', 'Offline'], WITHDRAWN: ['Ditarik', 'Removed'], CONNECTING: ['Menyambung', 'Connecting'], UNAVAILABLE: ['Tidak ada', 'Unavailable'],
  '• SOURCE:': ['· Sumber:', '· Source:'], hls: ['Video langsung', 'Live video'], mp4: ['Video', 'Video'], jpg: ['Foto', 'Photo'], mjpeg: ['Video langsung', 'Live video'], iframe: ['Siaran situs asal', 'Embedded stream'],
  'RAW FEED': ['Sumber', 'Source'], 'MAP TARGET': ['Google Maps', 'Google Maps'],
  'Refresh feed': ['Muat ulang gambar', 'Refresh picture'], 'Fly to location': ['Tunjukkan di peta', 'Show on the map'],
  'Close camera': ['Tutup kamera'], 'Close this camera': ['Tutup kamera ini'], 'Close every camera': ['Tutup semua kamera'],
  'Show this camera large': ['Perbesar kamera ini'], 'Back to the grid': ['Kembali ke susunan'], 'Exit fullscreen': ['Keluar dari layar penuh'], Fullscreen: ['Layar penuh'],
  'Watch live at the source': ['Tonton di situs asalnya'], 'Live video is hosted by the camera operator — opens their page': ['Videonya ada di situs pemilik kamera'],
  // Dinding kamera
  'CAMERA WALL': ['Dinding kamera', 'Camera wall'], CAMERA: ['Kamera', 'Camera'],
  'CLICK MORE CAMERAS ON THE MAP TO ADD THEM': ['Klik kamera lain untuk menambahkannya', 'Click more cameras to add them'],
  'FULL: CLOSE ONE TO ADD ANOTHER': ['Penuh: tutup satu dulu', 'Full: close one first'],
  'ANALYZE ALL': ['Hitung semua', 'Count all'], 'STOP ALL': ['Hentikan', 'Stop'], 'ALL LIVE': ['Kembali langsung', 'Back to live'], 'WATCH ALL': ['Pantau semua', 'Watch all'],
  'Camera view': ['Tampilan kamera'], 'Minimize: keep the cameras playing in a small strip': ['Kecilkan: kamera tetap berputar'], 'Dock: the cameras in a panel beside the map': ['Panel di samping peta'],
  'Stop every look in progress': ['Hentikan semua penghitungan'], 'Back to the live feeds': ['Kembali ke siaran langsung'], 'None of these cameras has a picture that can be read yet': ['Belum ada gambar yang bisa dihitung'],
  // Penghitung kendaraan di gambar
  'AI ANALYZE': ['Hitung kendaraan', 'Count vehicles'], WATCH: ['Pantau', 'Watch'], ANALYSED: ['Hasil', 'Result'], LIVE: ['Langsung', 'Live'],
  'Count what is in view and read the vehicles\' colours: free, on this device': ['Menghitung kendaraan dan orang di gambar, langsung di perangkat Anda'],
  'AI analyze this frame': ['Hitung isi gambar ini'], 'Reading the frame': ['Membaca gambar'], 'Back to the live feed': ['Kembali ke siaran langsung'],
  'NOTHING IN VIEW IT CAN COUNT': ['Tidak ada yang bisa dihitung', 'Nothing to count here'], 'IN VIEW ·': ['Terlihat ·', 'In view ·'], 'MOVING ·': ['Bergerak ·', 'Moving ·'], STANDING: ['Diam', 'Standing'], 'STANDING ·': ['Diam ·', 'Standing ·'],
  'ON THIS DEVICE': ['di perangkat ini', 'on this device'], '· ON THIS DEVICE': ['· di perangkat ini', '· on this device'], COUNTED: ['terhitung', 'counted'], PERSON: ['orang', 'person'], PEOPLE: ['orang', 'people'], BUSIEST: ['Teramai', 'Busiest'],
  IDENTIFY: ['Kenali', 'Identify'], 'IDENTIFYING…': ['Mengenali…', 'Identifying…'], Stop: ['Berhenti'], Dismiss: ['Tutup'],
  // Kendali peta
  '3D Globe': ['Bola dunia 3D'], '2D Map': ['Peta datar'], 'Night Mode': ['Peta gelap', 'Dark map'], 'Satellite View': ['Citra satelit', 'Satellite'], MAP: ['Peta', 'Map'], SAT: ['Satelit', 'Satellite'],
  'Zoom in': ['Perbesar'], 'Zoom out': ['Perkecil'], 'Zoom In': ['Perbesar'], 'Zoom Out': ['Perkecil'],
  // Bilah kanan
  RECON: ['Recon', 'Recon'], SPACE: ['Luar angkasa', 'Space'], MARKETS: ['Pasar', 'Markets'], ALERTS: ['Peringatan', 'Alerts'], DRAW: ['Ukur', 'Measure'], ROUTE: ['Rute', 'Route'], SEARCH: ['Cari', 'Search'],
  ARCGIS: ['ArcGIS', 'ArcGIS'], TERRAIN: ['Kontur', 'Terrain'], REMOTE: ['Bluetooth', 'Bluetooth'], 'OI · ASSIST & FORECAST': ['Asisten OI', 'OI assistant'],
  'Live from Space — 24/7 video downlink from the ISS': ['Langsung dari stasiun luar angkasa ISS'], 'Markets — crypto prices, space weather, global indices': ['Harga pasar, kripto, dan indeks dunia'],
  'Live Alerts — earthquakes, conflicts, breaking news': ['Gempa, konflik, dan berita terbaru'], 'Draw — measure areas of interest on the map': ['Ukur luas dan jarak di peta', 'Measure areas and distances'],
  'OI — talk to it and it works the map for you, or run a forecast, on your own AI key (O)': ['Asisten OI: memakai kunci AI milik Anda sendiri'], 'Directions — turn-by-turn routing': ['Petunjuk arah'], 'Search — find locations, cities, coordinates': ['Cari tempat'],
  'ArcGIS — search & import geospatial intel layers': ['Tambah lapisan peta dari ArcGIS'], 'Terrain — lidar relief, profiles, field drainage, cut / fill, and cut-outs of the map in 3D': ['Kontur tanah dan potongan peta 3D'],
  'World Remote — control nearby Bluetooth devices (TVs, speakers, AC)': ['Perangkat Bluetooth di sekitar'],
  'Live from Space': ['Langsung dari luar angkasa'], Markets: ['Pasar'], 'Live Alerts': ['Peringatan'], Draw: ['Ukur', 'Measure'], Directions: ['Rute'], Search: ['Cari'], Terrain: ['Kontur'], 'World Remote': ['Bluetooth'],
  // Panel lapisan
  'LAYERS & STATS': ['Lapisan peta', 'Map layers'], 'MARKETS & INTEL': ['Pasar', 'Markets'], 'INTEL FEED': ['Berita intel', 'Intel feed'], 'OSIRIS RECON': ['Recon', 'Recon'], 'WORLD REMOTE': ['Perangkat Bluetooth', 'Bluetooth devices'], 'OSIRIS OI': ['Asisten OI', 'OI assistant'],
  AIR: ['Pesawat', 'Aircraft'], CAM: ['Kamera', 'Cameras'], WX: ['Cuaca', 'Weather'], NUC: ['Nuklir', 'Nuclear'],
  WEATHER: ['Cuaca', 'Weather'], AVIATION: ['Pesawat', 'Aircraft'], MARITIME: ['Laut', 'Maritime'], 'GROUND TRANSIT': ['Angkutan darat', 'Ground transit'], 'SPACE TRACKING': ['Satelit', 'Satellites'], SURVEILLANCE: ['Kamera dan siaran', 'Cameras and news'],
  'NATURAL HAZARDS': ['Bencana alam', 'Natural hazards'], 'THREATS & INTEL': ['Ancaman', 'Threats'], 'NETWORK INTEL': ['Jaringan', 'Network'], 'NET & EVENT INTEL': ['Gangguan internet', 'Internet events'], DISPLAY: ['Tampilan', 'Display'],
  ALL: ['Semua', 'All'], NONE: ['Kosongkan', 'None'], Close: ['Tutup'],
  'Live Clouds': ['Awan'], 'NOAA satellites · lit in 3D · hourly': ['Satelit NOAA, tiap jam'], Wind: ['Angin'], 'NOAA GFS · surface wind · 6-hourly': ['NOAA GFS, tiap 6 jam'], 'Time Controls': ['Kendali waktu'], '3 days back · 5 ahead': ['3 hari ke belakang, 5 ke depan'],
  Particles: ['Partikel'], 'The classic look · coloured by speed': ['Diwarnai menurut kecepatan'], Rain: ['Hujan'], 'RainViewer radar · every 10 min': ['Radar RainViewer, tiap 10 menit'], 'Last 2 hours · loop': ['2 jam terakhir, berulang'],
  Commercial: ['Komersial'], Private: ['Pribadi'], 'Private Jets': ['Jet pribadi'], Military: ['Militer'], 'Maritime / Naval': ['Kapal dan pelabuhan', 'Ships and ports'], 'Maritime Lines': ['Jalur laut'],
  'Live Buses & Transit': ['Bus dan kereta langsung'], 'Operator GPS feeds · every 20 s': ['GPS operator, tiap 20 detik'], 'All Satellites': ['Semua satelit'], 'Starlink / Comms': ['Starlink dan komunikasi'], 'Military / Intel': ['Militer dan intelijen'],
  'GPS / Navigation': ['GPS dan navigasi'], 'Earth Observation': ['Pengamat bumi'], 'Stations / Telescopes': ['Stasiun dan teleskop'], 'CCTV Cameras': ['Kamera CCTV'], 'Live Previews': ['Gambar kecil di peta', 'Thumbnails on the map'], 'Live News Feeds': ['Siaran berita'],
  Earthquakes: ['Gempa bumi'], 'Active Fires': ['Kebakaran aktif'], 'Severe Weather': ['Cuaca buruk'], 'Nuclear Facilities': ['Fasilitas nuklir'], 'Global Incidents': ['Kejadian dunia'], 'Live Alert Pins': ['Pin peringatan'], 'GDELT Events': ['Peristiwa GDELT'],
  'Live Malware': ['Malware aktif'], 'C2 servers · arcs join a family': ['Server kendali malware'], 'Botnet C2 Servers': ['Server botnet'], 'Feodo blocklist · researcher reports': ['Daftar Feodo dan laporan peneliti'],
  'Internet Outages': ['Internet padam'], 'Attack Origins': ['Asal serangan'], 'Day / Night Cycle': ['Siang dan malam'], '3D Buildings': ['Gedung 3D'], 'City detail · zoom 14.5+': ['Saat peta didekatkan'], '3D Terrain': ['Pegunungan 3D'], 'Mountains · zoom 10+': ['Saat peta didekatkan'],
  'Style Studio': ['Warna dan huruf', 'Colours and type'], 'Ghost Protocol': ['Tema ungu', 'Violet theme'], 'Turn the layer above on to use this': ['Nyalakan dulu lapisan di atasnya'],
  // Rute
  Drive: ['Mobil'], Walk: ['Jalan kaki'], Bike: ['Sepeda'], 'Your location': ['Lokasi Anda'], 'Use my location': ['Pakai lokasi saya'], Suggestions: ['Saran'], 'Places found': ['Tempat ditemukan'], Recent: ['Terakhir'], 'Recent places': ['Tempat terakhir'],
  'Choose a start': ['Pilih titik awal'], 'Choose a destination': ['Pilih tujuan'], 'Swap start and destination': ['Tukar awal dan tujuan'], 'Add stop': ['Tambah perhentian'], Options: ['Pilihan'], Avoid: ['Hindari'], Toll: ['Tol'], Motorway: ['Jalan bebas hambatan'], Ferry: ['Feri'],
  'Close directions': ['Tutup rute'], 'Track my location live': ['Ikuti lokasi saya'], 'Stop live tracking': ['Berhenti mengikuti'], 'Stop following': ['Berhenti mengikuti'], 'Keep the map centred on me': ['Pusatkan peta pada saya'],
  'Calculating…': ['Menghitung…'], 'Start from my location': ['Mulai dari lokasi saya'], 'Then choose where to go': ['Lalu pilih tujuannya'], 'Try a different point, or another way of travelling.': ['Coba titik lain atau cara bepergian lain.'],
  'Start navigation': ['Mulai navigasi'], Next: ['Berikutnya'], Fastest: ['Tercepat'], Arrive: ['Tiba'], via: ['lewat'], 'Same time': ['Sama lama'], Elevation: ['Ketinggian'], 'Routing by': ['Rute oleh'], Try: ['Coba'],
  'Starting…': ['Memulai…'], 'End navigation': ['Akhiri navigasi'], 'Mute voice guidance': ['Matikan suara'], 'Unmute voice guidance': ['Nyalakan suara'], 'Recalculating route…': ['Menghitung ulang rute…'], 'Off route': ['Keluar rute'], Then: ['Lalu'], 'Recenter on me and resume follow': ['Pusatkan pada saya'],
  // Kotak waktu angin dan hujan
  WIND: ['Angin', 'Wind'], RAIN: ['Hujan', 'Rain'], NOW: ['Sekarang', 'Now'], '· FORECAST': ['· perkiraan', '· forecast'], '· PAST': ['· sudah lewat', '· past'], '· LOOP BACK IN 1 MIN': ['· berulang 1 menit lagi', '· loop back in 1 min'],
  'MAP CENTRE': ['Tengah peta', 'Map centre'], LOADING: ['Memuat', 'Loading'], 'NO RAIN ON RADAR': ['Tidak ada hujan', 'No rain on radar'], FROM: ['dari', 'from'], 'LOADING RADAR…': ['Memuat radar…', 'Loading radar…'], 'LOADING NOAA GFS…': ['Memuat data angin…', 'Loading wind data…'],
  'RADAR UNAVAILABLE — RETRYING': ['Radar belum tersedia, dicoba lagi', 'Radar unavailable, retrying'], 'WIND DATA UNAVAILABLE — RETRYING': ['Data angin belum tersedia, dicoba lagi', 'Wind data unavailable, retrying'],
  DRIZZLE: ['Gerimis', 'Drizzle'], 'LIGHT RAIN': ['Hujan ringan', 'Light rain'], 'MODERATE RAIN': ['Hujan sedang', 'Moderate rain'], 'HEAVY RAIN': ['Hujan deras', 'Heavy rain'], 'VERY HEAVY RAIN': ['Hujan sangat deras', 'Very heavy rain'], STORM: ['Badai', 'Storm'], HAIL: ['Hujan es', 'Hail'], 'LARGE HAIL': ['Hujan es besar', 'Large hail'],
  SUN: ['Min', 'Sun'], MON: ['Sen', 'Mon'], TUE: ['Sel', 'Tue'], WED: ['Rab', 'Wed'], THU: ['Kam', 'Thu'], FRI: ['Jum', 'Fri'],
  JAN: ['Jan', 'Jan'], FEB: ['Feb', 'Feb'], MAR: ['Mar', 'Mar'], APR: ['Apr', 'Apr'], MAY: ['Mei', 'May'], JUN: ['Jun', 'Jun'], JUL: ['Jul', 'Jul'], AUG: ['Agu', 'Aug'], SEP: ['Sep', 'Sep'], OCT: ['Okt', 'Oct'], NOV: ['Nov', 'Nov'], DEC: ['Des', 'Dec'],
  'FLOW SPEED': ['Laju aliran', 'Flow speed'], TAIL: ['Panjang ekor', 'Tail'], DENSITY: ['Kerapatan', 'Density'], OPACITY: ['Kepekatan', 'Opacity'], SHORT: ['Pendek', 'Short'], MEDIUM: ['Sedang', 'Medium'], LONG: ['Panjang', 'Long'], RESET: ['Atur ulang', 'Reset'],
  SNOW: ['Salju', 'Snow'], 'IN BLUE': ['Biru', 'In blue'], 'AS RAIN': ['Seperti hujan', 'As rain'], 'RAIN · dBZ · LIGHT → HEAVY → HAIL': ['Hujan (dBZ), ringan ke deras', 'Rain (dBZ), light to heavy'], 'SNOW · dBZ': ['Salju (dBZ)', 'Snow (dBZ)'],
  'Show the wind controls': ['Buka kendali angin'], 'Hide the wind controls': ['Lipat kendali angin'], 'Turn the Wind layer off': ['Matikan angin'], 'Show the rain controls': ['Buka kendali hujan'], 'Hide the rain controls': ['Lipat kendali hujan'], 'Turn the Rain layer off': ['Matikan hujan'],
  'Tune the radar': ['Atur tampilan radar'], 'Tune the wind': ['Atur tampilan angin'], Play: ['Putar'], Pause: ['Jeda'], 'Play the last two hours': ['Putar dua jam terakhir'], 'Back three hours': ['Mundur tiga jam'], 'Forward three hours': ['Maju tiga jam'], 'Back ten minutes': ['Mundur sepuluh menit'], 'Forward ten minutes': ['Maju sepuluh menit'],
  // Berkas wilayah (klik kanan)
  'REGION DOSSIER': ['Tentang tempat ini', 'About this place'], 'COMPILING INTEL...': ['Mengumpulkan keterangan', 'Gathering details'], LOCATION: ['Lokasi', 'Location'], COUNTRY: ['Negara', 'Country'], CAPITAL: ['Ibu kota', 'Capital'], POPULATION: ['Penduduk', 'Population'], REGION: ['Kawasan', 'Region'],
  LANGUAGES: ['Bahasa', 'Languages'], AREA: ['Luas', 'Area'], 'HEAD OF STATE': ['Kepala negara', 'Head of state'], 'INTELLIGENCE BRIEF': ['Ringkasan', 'Summary'],
  // Siaran berita dan ruang angkasa
  'LIVE STREAM': ['Langsung', 'Live'], 'EXTERNAL ONLY': ['Di situs asal', 'Source site'], 'Open in YouTube': ['Buka di YouTube'], 'Open site': ['Buka situsnya'], 'EMBED RESTRICTED': ['Tidak bisa diputar di sini', 'Cannot play here'], 'OPEN LIVE STREAM': ['Buka siarannya', 'Open the stream'],
  'LIVE FROM SPACE': ['Langsung dari luar angkasa', 'Live from space'], '4K EARTH': ['Bumi 4K', '4K Earth'], 'EARTH VIEW': ['Pandangan bumi', 'Earth view'], 'OVERVIEW CAM': ['Kamera luas', 'Wide view'], 'EXPAND FOR HD ↗': ['Perbesar untuk HD ↗', 'Expand for HD ↗'], SOURCE: ['Sumber', 'Source'],
  // Peringatan
  'LIVE ALERTS': ['Peringatan', 'Alerts'], NEWS: ['Berita', 'News'], WARN: ['Cuaca', 'Warnings'], QUAKE: ['Gempa', 'Quakes'], FEEDS: ['Siaran', 'Feeds'], SEVERE: ['Parah', 'Severe'], ROCKET: ['Roket', 'Rocket'], BREAKING: ['Terkini', 'Breaking'],
  'LAST HOUR': ['Satu jam terakhir', 'Last hour'], '1–6 HOURS AGO': ['1–6 jam lalu', '1–6 hours ago'], '6–24 HOURS AGO': ['6–24 jam lalu', '6–24 hours ago'], OLDER: ['Lebih lama', 'Older'], 'READING CHANNELS…': ['Membaca kanal…', 'Reading channels…'], 'CLEAR FILTERS': ['Hapus saringan', 'Clear filters'], 'TRY AGAIN': ['Coba lagi', 'Try again'],
  'Search headlines, places, channels…': ['Cari berita, tempat, kanal…'], 'Search feeds…': ['Cari siaran…'], 'All sides': ['Semua sisi'], 'SIGINT FEED': ['Berita intel', 'Intel feed'], 'AWAITING INTELLIGENCE...': ['Menunggu berita…', 'Waiting for news…'],
  // Ukur
  'DRAWING TOOLS': ['Alat ukur', 'Measuring tools'], BOX: ['Kotak', 'Box'], RADIUS: ['Lingkaran', 'Circle'], PATH: ['Garis', 'Line'], 'STEP 1 — CHOOSE A SHAPE': ['1. Pilih bentuk', '1. Choose a shape'], 'STEP 2 — NOW CLICK THE MAP': ['2. Klik peta', '2. Click the map'],
  'Now click on the map to place your first point.': ['Klik peta untuk titik pertama.'], 'Choose a shape above, then click the map': ['Pilih bentuk di atas, lalu klik peta'], 'to measure an area and see what is inside it.': ['untuk mengukur dan melihat isinya.'], 'Undo point': ['Hapus titik'], Finish: ['Selesai'], Cancel: ['Batal'], Delete: ['Hapus'], CLEAR: ['Bersihkan', 'Clear'],
  // Bagikan
  'SHARE VIEW': ['Bagikan tampilan', 'Share this view'], 'CURRENT VIEW': ['Tampilan sekarang', 'Current view'], 'SHAREABLE LINK': ['Tautan', 'Link'], 'layers active': ['lapisan aktif'], 'REGION PRESETS': ['Lompat ke', 'Jump to'],
  GLOBAL: ['Dunia', 'World'], EUROPE: ['Eropa', 'Europe'], 'MIDDLE EAST': ['Timur Tengah', 'Middle East'], 'EAST ASIA': ['Asia Timur', 'East Asia'], AMERICAS: ['Amerika', 'Americas'], AFRICA: ['Afrika', 'Africa'], 'S.E. ASIA': ['Asia Tenggara', 'Southeast Asia'], ARCTIC: ['Arktik', 'Arctic'],
  // Pintasan
  SHORTCUTS: ['Pintasan', 'Shortcuts'], 'PRESS [?] OR [ESC] TO CLOSE': ['Tekan ? atau Esc untuk menutup', 'Press ? or Esc to close'], 'Toggle fullscreen': ['Layar penuh'], 'Share current view': ['Bagikan tampilan'], 'Toggle layer panel': ['Panel lapisan'], 'Toggle markets panel': ['Panel pasar'], 'Ask OI': ['Tanya OI'],
  'Toggle intel feed': ['Berita intel'], 'Reset to global view': ['Kembali ke seluruh dunia'], 'Show this help': ['Bantuan ini'], 'Close panels / popups': ['Tutup panel'],
};

/** Teks yang memuat angka: pola → isi pengganti. */
const POLA: readonly [RegExp, id: string, en?: string][] = [
  ...POLA_RECON,
  [/^CAMERAS (\d+)$/, 'Kamera $1', 'Cameras $1'],
  [/^Watch for (\d+) seconds$/, 'Pantau selama $1 detik'],
  [/^Follow the (?:stream|feed) for (\d+) seconds.*$/, 'Pantau $1 detik dan hitung yang lewat'],
  [/^Count what is in view on the .*$/, 'Hitung isi semua gambar yang bisa dibaca'],
  [/^Terrain at zoom .*$/, 'Dekatkan peta untuk melihat pegunungan', 'Zoom in to see terrain'],
  [/^([+−])(\d+)D$/, '$1$2 hari', '$1$2 d'], [/^([+−])(\d+)H$/, '$1$2 jam', '$1$2 h'], [/^([+−])(\d+)D (\d+)H$/, '$1$2 hari $3 jam', '$1$2 d $3 h'], [/^−(\d+)MIN$/, '−$1 menit', '−$1 min'], [/^−(\d+)H (\d+)MIN$/, '−$1 jam $2 menit', '−$1 h $2 min'],
  [/^WIND SPEED · (.+)$/, 'Kecepatan angin ($1)', 'Wind speed ($1)'],
  [/^Close (.+)$/, 'Tutup $1'],
  [/^Show (.+) large$/, 'Perbesar $1'],
];

const ATRIBUT = ['title', 'aria-label', 'placeholder'] as const;
const LEWATI = '.cd-lapis, .maplibregl-canvas-container canvas, script, style, svg, textarea, [contenteditable="true"]';

/** Terjemahan satu teks; null bila tidak dikenal. Spasi di tepi dipertahankan. */
export function terjemahkan(asli: string, bahasa: Bahasa): string | null {
  const inti = asli.replace(/\s+/g, ' ').trim();
  if (!inti || inti.length > 400) return null;
  const cari = (x: string) => (Object.hasOwn(KAMUS, x) ? KAMUS[x][bahasa === 'id' ? 0 : 1] : null);
  let hasil: string | undefined;
  const k = cari(inti);
  // "OPEN PORTS (3)" utuh, atau "VULNERABILITIES (" yang angkanya menyusul di potongan teks berikutnya.
  const hitung = k === null ? /^(.+?)( \((?:\d+\))?)$/.exec(inti) : null, judul = hitung && cari(hitung[1]);
  if (k !== null) hasil = k;
  else if (hitung && judul) hasil = judul + hitung[2];
  else for (const [re, id, en] of POLA) if (re.test(inti)) { const ke = bahasa === 'id' ? id : en; hasil = ke && inti.replace(re, ke); break; }
  if (!hasil || hasil === inti) return null;
  return asli.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a: string, b: string) => `${a}${hasil}${b}`);
}

const WAKTU = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?$/;

/** Nilai di hasil RECON yang ditulis OSIRIS untuk mesin (JSON, waktu ISO, true/false), menjadi tulisan yang bisa dibaca. */
function dariJson(teks: string, bahasa: Bahasa): string | null {
  const id = bahasa === 'id';
  const nama = (k: string) => (Object.hasOwn(BARIS_RECON, k) && BARIS_RECON[k][id ? 0 : 1]) || k;
  const rapi = (x: string) => (WAKTU.test(x) ? new Date(x).toLocaleDateString(id ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : x);
  if (teks === 'true') return id ? 'Ya' : 'Yes';
  if (teks === 'false') return id ? 'Tidak' : 'No';
  if (WAKTU.test(teks)) return rapi(teks);
  if (!/^[[{]/.test(teks)) return null;
  let isi: object; try { isi = JSON.parse(teks); } catch { return null; }
  const ada = (v: unknown) => v !== null && v !== '' && !(typeof v === 'object' && !Object.keys(v as object).length);
  // Catatan DNS cukup isinya; keterangan kecil di dalam daftar cukup nilainya.
  const satu = (v: unknown, dalam = false): string => {
    if (Array.isArray(v)) return v.filter(ada).map(x => satu(x, true)).join(', ');
    if (typeof v === 'boolean') return v ? (id ? 'ya' : 'yes') : id ? 'tidak' : 'no';
    if (!v || typeof v !== 'object') return rapi(String(v ?? ''));
    if (typeof (v as { data?: unknown }).data === 'string') return (v as { data: string }).data;
    return Object.entries(v).filter(([, x]) => ada(x)).map(([k, x]) => (dalam ? (typeof x === 'string' ? rapi(nama(x)) : satu(x)) : `${k}: ${satu(x)}`)).join(dalam ? ' ' : '; ');
  };
  const baris = Array.isArray(isi) ? isi.filter(ada).map(x => satu(x)) : Object.entries(isi).filter(([, v]) => ada(v)).map(([k, v]) => `${nama(k.replace(/_/g, ' '))}: ${satu(v)}`);
  if (!baris.length) return id ? 'Tidak ada' : 'None';
  return baris.join(Array.isArray(isi) && baris.length <= 12 && baris.every(b => b.length < 40) ? ', ' : '\n');
}

/** Teks pendek yang artinya bergantung pada letaknya. */
function menurutTempat(n: Text, asli: string, bahasa: Bahasa): string | null {
  // "WATCH {30}S" dan "{7}D" tiba sebagai potongan teks; yang terakhir hanya satu huruf.
  if (/^[SD]$/.test(asli) && /^\d+$/.test(n.previousSibling?.nodeValue ?? '')) return bahasa === 'id' ? (asli === 'S' ? ' dtk' : ' hari') : ` ${asli.toLowerCase()}`;
  // Hasil RECON: kolom label, arah transaksi, dan tabel riwayat punya kamus sendiri.
  const p = n.parentElement;
  if (p?.previousElementSibling?.classList.contains('w-[90px]')) { const rapi = dariJson(asli, bahasa); if (rapi !== null) return rapi; }
  const khusus = p?.classList.contains('w-[90px]') ? BARIS_RECON : p?.classList.contains('w-[34px]') ? ARAH_RECON : p?.closest('table') || (p?.tagName === 'BUTTON' && asli === 'clear') ? TABEL_RECON : null;
  if (khusus && Object.hasOwn(khusus, asli)) return khusus[asli][bahasa === 'id' ? 0 : 1] ?? null;
  // YES dan NO hanya jawaban di baris tertentu; di tempat lain NO bisa berarti Norwegia.
  if (asli === 'YES' || asli === 'NO') {
    const baris = p?.previousElementSibling?.textContent ?? '';
    return /^(Valid|Berlaku|Malicious|Berbahaya)$/.test(baris) ? (bahasa === 'id' ? (asli === 'YES' ? 'Ya' : 'Tidak') : asli === 'YES' ? 'Yes' : 'No') : null;
  }
  // SAT di sakelar peta berarti satelit, di kotak waktu cuaca berarti Sabtu.
  if (asli === 'SAT' && n.parentElement?.closest('.flex-col-reverse')) return bahasa === 'id' ? 'Sab' : 'Sat';
  return null;
}

interface Catatan { asli: string; hasil: string }

/** Memasang penerjemah pada halaman OSIRIS untuk satu bahasa; mengembalikan pelepasnya. */
function pasang(bahasa: Bahasa, teks: WeakMap<Node, Catatan>, atribut: WeakMap<Element, Map<string, Catatan>>): () => void {
  const olahTeks = (n: Text) => {
    const c = teks.get(n), kini = n.nodeValue ?? '';
    const asli = c && c.hasil === kini ? c.asli : kini;
    const hasil = menurutTempat(n, asli, bahasa) ?? terjemahkan(asli, bahasa) ?? asli;
    if (hasil !== kini) n.nodeValue = hasil;
    if (hasil !== asli) teks.set(n, { asli, hasil }); else teks.delete(n);
  };
  const olahAtribut = (el: Element, nama: string) => {
    const kini = el.getAttribute(nama);
    if (kini === null) return;
    let m = atribut.get(el);
    const c = m?.get(nama);
    const asli = c && c.hasil === kini ? c.asli : kini;
    const hasil = terjemahkan(asli, bahasa) ?? asli;
    if (hasil !== kini) el.setAttribute(nama, hasil);
    if (hasil !== asli) { if (!m) atribut.set(el, (m = new Map())); m.set(nama, { asli, hasil }); } else m?.delete(nama);
  };
  const olah = (akar: Node) => {
    if (akar.nodeType === Node.TEXT_NODE) { if (!akar.parentElement?.closest(LEWATI)) olahTeks(akar as Text); return; }
    if (!(akar instanceof Element) || akar.closest(LEWATI)) return;
    const w = document.createTreeWalker(akar, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n => (n instanceof Element && n.matches(LEWATI) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    for (let n: Node | null = akar; n; n = w.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) olahTeks(n as Text);
      else for (const a of ATRIBUT) if ((n as Element).hasAttribute(a)) olahAtribut(n as Element, a);
    }
  };
  const mo = new MutationObserver(catatan => {
    for (const c of catatan) {
      if (c.type === 'childList') c.addedNodes.forEach(olah);
      else if (c.type === 'characterData') { if (teks.get(c.target)?.hasil !== c.target.nodeValue) olah(c.target); }
      else if (c.attributeName && !(c.target as Element).closest(LEWATI)) olahAtribut(c.target as Element, c.attributeName);
    }
  });
  olah(document.body);
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATRIBUT] });
  return () => mo.disconnect();
}

const teksTercatat = new WeakMap<Node, Catatan>();
const atributTercatat = new WeakMap<Element, Map<string, Catatan>>();
export function useTerjemahan(bahasa: Bahasa) {
  useEffect(() => pasang(bahasa, teksTercatat, atributTercatat), [bahasa]);
}
