/** Sambungan ke peta MapLibre milik OSIRIS: warna kamera, terbang yang halus, penanda sorot, dan ketukan yang ramah jari. */
import { useSyncExternalStore } from 'react';
import type { Map as Peta, Marker, ExpressionSpecification } from 'maplibre-gl';

type JendelaPeta = Window & { __osirisMap?: Peta };
const PERISTIWA = 'cd:peta';

/** Dipanggil OsirisMap (lewat tambalan) begitu petanya siap, juga saat peta dibuat ulang karena ganti tema. */
export function daftarkanPeta(peta: Peta) {
  (window as JendelaPeta).__osirisMap = peta;
  window.dispatchEvent(new Event(PERISTIWA));
}
const langganan = (f: () => void) => { window.addEventListener(PERISTIWA, f); return () => window.removeEventListener(PERISTIWA, f); };
export const usePeta = (): Peta | null => useSyncExternalStore(langganan, () => (window as JendelaPeta).__osirisMap ?? null, () => null);

export const WARNA = { video: '#4ade80', foto: '#7aa2ff' } as const;
const warna: ExpressionSpecification = ['match', ['coalesce', ['get', 'stream_type'], ''], ['hls', 'mp4', 'mjpeg', 'iframe'], WARNA.video, WARNA.foto];

/** Titik kamera: dari jauh seperti lampu kota, dari dekat jelas mana yang siaran video dan mana yang foto. */
export function dandani(peta: Peta) {
  const cat = (lapis: string, isi: Record<string, unknown>) => {
    if (!peta.getLayer(lapis)) return;
    for (const [k, v] of Object.entries(isi)) { try { peta.setPaintProperty(lapis, k as never, v as never); } catch { /* properti berubah di versi baru */ } }
  };
  cat('cctv-dots', {
    'circle-color': warna,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.1, 4, 1.7, 7, 2.9, 10, 5, 13, 7.5, 16, 9],
    'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.72, 7, 0.95],
    'circle-stroke-color': '#0b0b0e',
    'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, 0, 9, 1.25, 13, 2],
    'circle-stroke-opacity': 0.9,
  });
  cat('cctv-glow', {
    'circle-color': warna,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.6, 5, 5, 9, 10, 14, 20],
    'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.16, 8, 0.22, 14, 0.18],
    'circle-blur': 1,
  });
  cat('cctv-label', { 'text-color': '#d4d4d8', 'text-halo-color': '#0b0b0e', 'text-halo-width': 1.4, 'text-opacity': 0.92 });
  cat('cctv-picked-ring', { 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 });
  cat('cctv-picked-slot', { 'text-color': '#ffffff', 'text-halo-color': '#0b0b0e' });
  try { peta.setLayoutProperty('cctv-label', 'text-size', 11); } catch { /* lapisannya tidak ada */ }
}

export interface Ruang { top: number; bottom: number; left: number; right: number }
export const tenang = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const halus = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Terbang dengan lama yang mengikuti jaraknya: lompatan dekat singkat, antarbenua tenang. */
export function terbang(peta: Peta, { lat, lng, ...ke }: { lat: number; lng: number; zoom: number; bearing?: number; pitch?: number }, ruang: Ruang) {
  const c = peta.getCenter();
  const jauh = Math.hypot(lat - c.lat, ((lng - c.lng + 540) % 360) - 180);
  const lama = Math.min(3400, 850 + Math.sqrt(jauh) * 210 + Math.abs(ke.zoom - peta.getZoom()) * 90);
  if (tenang()) peta.jumpTo({ center: [lng, lat], ...ke, padding: ruang });
  else peta.flyTo({ center: [lng, lat], ...ke, duration: lama, curve: 1.5, easing: halus, padding: ruang, essential: true });
}

/**
 * Zoom yang memperlihatkan seluruh bumi di bagian layar yang tidak tertutup, dari HP kecil sampai layar lebar. Kamera MapLibre
 * berada 1,5 kali tinggi layar di atas permukaan, jadi bola yang terlihat sedikit lebih kecil daripada ukurannya di peta.
 */
function zoomDunia(peta: Peta, ruang: Ruang, lat: number): number {
  const w = window.innerWidth, h = window.innerHeight, bebas = { w: w - ruang.left - ruang.right, h: h - ruang.top - ruang.bottom };
  if (peta.getProjection()?.type === 'mercator') return Math.min(2.6, Math.max(1, Math.log2(bebas.w / 512)));
  const jari = Math.max(Math.min(bebas.w * 0.47, bebas.h * 0.45), Math.min(w, h) * 0.3), kamera = h * 1.5;
  const s = Math.sin(Math.atan(jari / kamera));
  return Math.log2((((kamera * s) / (1 - s)) * 2 * Math.PI * Math.cos((lat * Math.PI) / 180)) / 512);
}

/** Seluruh bumi, utuh. `langsung` dipakai di balik layar pembuka: letak akhirnya sudah terpasang sebelum bumi terlihat. */
export function lihatDunia(peta: Peta, ruang: Ruang, langsung = false) {
  const lat = 20, zoom = zoomDunia(peta, ruang, lat);
  if (peta.getMinZoom() > zoom) peta.setMinZoom(zoom);
  if (langsung) { peta.jumpTo({ zoom, padding: ruang }); return; }
  terbang(peta, { lat, lng: peta.getCenter().lng, zoom, bearing: 0, pitch: Math.min(20, peta.getPitch()) }, ruang);
}

/** Seluruh Indonesia di layar lebar; di layar sempit Jawa dan Bali, tempat hampir semua titik ramainya. */
export function lihatIndonesia(peta: Peta, ruang: Ruang) {
  const lebar = window.innerWidth - ruang.left - ruang.right, zoom = (derajat: number) => Math.log2((lebar * 360) / (512 * derajat));
  terbang(peta, zoom(47) > 4.12 ? { lat: -2.6, lng: 118, zoom: Math.min(5.2, zoom(47)) } : { lat: -7.2, lng: 110.3, zoom: zoom(10.8) }, ruang);
}

/** Jarak yang sudah ditempuh pada waktu t (0–1): mulai pelan, laju tetap, lalu berhenti pelan. */
const putaran = (t: number, naik = 0.08, turun = 0.16) => {
  const v = 1 / (1 - (naik + turun) / 2);
  return t < naik ? (v * t * t) / (2 * naik) : t < 1 - turun ? v * (t - naik / 2) : 1 - (v * (1 - t) ** 2) / (2 * turun);
};

/** Bumi berputar pelan satu kali saat halaman terbuka, supaya yang terlihat seluruh dunia. Mengembalikan penghentinya. */
export function putarBumi(peta: Peta, lama = 42_000): () => void {
  if (tenang()) return () => {};
  const BAGIAN = 3;
  let batal = false, gambar = 0;
  // Peta selalu memilih jalan terpendek, jadi satu putaran penuh dibagi tiga.
  const jalan = (n: number) => {
    const c = peta.getCenter(), dari = putaran(n / BAGIAN), jauh = putaran((n + 1) / BAGIAN) - dari, mulai = performance.now();
    peta.once('moveend', () => { if (!batal && n + 1 < BAGIAN && performance.now() - mulai > lama / BAGIAN - 250) jalan(n + 1); });
    peta.easeTo({ center: [c.lng - 360 * jauh, c.lat], duration: lama / BAGIAN, easing: t => (putaran((n + t) / BAGIAN) - dari) / jauh });
  };
  jalan(0);
  // Di perangkat yang tidak sanggup menggambarnya dengan mulus (di bawah 20 gambar per detik), bumi berhenti pelan.
  const hitung = () => { gambar++; };
  peta.on('render', hitung);
  setTimeout(() => {
    peta.off('render', hitung);
    if (batal || gambar >= 30) return;
    batal = true;
    const c = peta.getCenter();
    peta.easeTo({ center: [c.lng - 2.6, c.lat], duration: 900, easing: t => 1 - (1 - t) ** 3 });
  }, 1500);
  return () => { if (!batal) { batal = true; if (peta.isMoving()) peta.stop(); } };
}

/** Menggeser pusat peta ke bagian layar yang tidak tertutup; menunggu bila peta sedang bergerak. */
export function aturRuang(peta: Peta, ruang: Ruang): () => void {
  const p = peta.getPadding();
  if ((['top', 'bottom', 'left', 'right'] as const).every(k => Math.abs((p[k] ?? 0) - ruang[k]) < 2)) return () => {};
  let batal = false;
  const jalan = () => { if (!batal) peta.easeTo({ padding: ruang, duration: tenang() ? 0 : 520, easing: halus }); };
  if (peta.isMoving()) peta.once('moveend', jalan); else jalan();
  return () => { batal = true; };
}

/** Cincin berdenyut di atas titik kamera yang sedang disorot di deretan bawah. */
export class Sorot {
  private penanda: Marker | null = null;
  private el: HTMLDivElement | null = null;
  private urut = 0;
  constructor(private peta: Peta) {}
  async ke(k: { lat: number; lng: number } | null) {
    const saya = ++this.urut;
    if (!k) { this.el?.classList.remove('nyala'); return; }
    if (!this.penanda) {
      const { Marker } = await import('maplibre-gl');
      if (saya !== this.urut) return;
      this.el = document.createElement('div');
      this.el.className = 'cd-sorot'; this.el.innerHTML = '<i></i>';
      this.penanda = new Marker({ element: this.el, anchor: 'center' }).setLngLat([k.lng, k.lat]).addTo(this.peta);
    }
    this.el!.classList.remove('nyala');
    this.penanda.setLngLat([k.lng, k.lat]);
    void this.el!.offsetWidth;
    this.el!.classList.add('nyala');
  }
  hapus() { this.urut++; this.penanda?.remove(); this.penanda = null; }
}

/** Ketukan yang meleset sedikit dari titik kamera tetap membukanya; yang tepat sudah ditangani OSIRIS. */
export function ketukRamah(peta: Peta, buka: (sifat: Record<string, unknown>, lng: number, lat: number) => void): () => void {
  const klik = (e: { point: { x: number; y: number }; defaultPrevented: boolean; originalEvent: MouseEvent | TouchEvent }) => {
    if (e.defaultPrevented || !peta.getLayer('cctv-dots')) return;
    const { x, y } = e.point;
    // Ada objek lain tepat di bawah jari: biarkan pemiliknya menjawab.
    if (peta.queryRenderedFeatures([x, y]).some(f => f.source !== 'cctv' && ['circle', 'symbol'].includes(f.layer.type) && !('sourceLayer' in f && f.sourceLayer))) return;
    if (peta.queryRenderedFeatures([x, y], { layers: ['cctv-dots'] }).length) return;
    const r = window.matchMedia('(pointer: coarse)').matches ? 18 : 9;
    let dekat: { f: ReturnType<Peta['queryRenderedFeatures']>[number]; d: number } | null = null;
    for (const f of peta.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['cctv-dots'] })) {
      if (f.geometry.type !== 'Point') continue;
      const p = peta.project(f.geometry.coordinates as [number, number]);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= r && (!dekat || d < dekat.d)) dekat = { f, d };
    }
    if (dekat?.f.geometry.type === 'Point') buka(dekat.f.properties, dekat.f.geometry.coordinates[0], dekat.f.geometry.coordinates[1]);
  };
  peta.on('click', klik as never);
  return () => { peta.off('click', klik as never); };
}

/** Titik ramai di peta selama pilihannya aktif: cincin untuk yang punya kamera, lingkaran kosong untuk yang belum. */
export interface Tanda { kunci: string; nama: string; lat: number; lng: number; kamera: boolean }
const TANDA = 'cd-tanda';
export function pasangTanda(peta: Peta, daftar: Tanda[], ketuk: (kunci: string) => void): () => void {
  const copot = () => { try { for (const l of [`${TANDA}-nama`, TANDA]) if (peta.getLayer(l)) peta.removeLayer(l); if (peta.getSource(TANDA)) peta.removeSource(TANDA); } catch { /* petanya sudah dibuang */ } };
  copot();
  try {
    peta.addSource(TANDA, { type: 'geojson', data: { type: 'FeatureCollection', features: daftar.map((d, urut) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] }, properties: { ...d, urut } })) } });
    peta.addLayer({
      id: TANDA, type: 'circle', source: TANDA,
      paint: {
        'circle-color': ['case', ['get', 'kamera'], '#ffffff', '#0b0b0e'], 'circle-stroke-color': ['case', ['get', 'kamera'], WARNA.foto, '#ffffff'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.2, 8, 5, 13, 7], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4, 1.6, 8, 2.4, 13, 3],
      },
    });
    peta.addLayer({
      id: `${TANDA}-nama`, type: 'symbol', source: TANDA,
      layout: { 'text-field': ['get', 'nama'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10.5, 9, 12.5], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9, 'symbol-sort-key': ['get', 'urut'], 'text-padding': 3 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b0b0e', 'text-halo-width': 1.6 },
    });
  } catch { copot(); return () => {}; }

  // Dilihat sebelum MapLibre: di dekat titik ini hampir selalu ada titik kamera, dan yang dituju jarinya nama yang tertulis.
  const wadah = peta.getContainer();
  let turun: [number, number] | null = null;
  const dekat = (e: MouseEvent, r: number) => {
    const k = wadah.getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top;
    if (!peta.getLayer(TANDA)) return null;
    // Dari dekat titik kameranya sudah terpisah, jadi yang tepat di bawah jari yang dibuka.
    if (peta.getZoom() > 13 && peta.getLayer('cctv-dots') && peta.queryRenderedFeatures([x, y], { layers: ['cctv-dots'] }).length) return null;
    return peta.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: [TANDA, `${TANDA}-nama`] })[0]?.properties.kunci as string | undefined;
  };
  const tekan = (e: PointerEvent) => { turun = [e.clientX, e.clientY]; };
  const klik = (e: MouseEvent) => {
    if (!(e.target instanceof HTMLCanvasElement) || !turun || Math.hypot(e.clientX - turun[0], e.clientY - turun[1]) > 6) return;
    const kunci = dekat(e, window.matchMedia('(pointer: coarse)').matches ? 14 : 6);
    if (kunci) { e.stopPropagation(); ketuk(kunci); }
  };
  const masuk = () => { peta.getCanvas().style.cursor = 'pointer'; }, keluar = () => { peta.getCanvas().style.cursor = ''; };
  wadah.addEventListener('pointerdown', tekan, true); wadah.addEventListener('click', klik, true);
  peta.on('mouseenter', TANDA, masuk); peta.on('mouseleave', TANDA, keluar);
  return () => {
    wadah.removeEventListener('pointerdown', tekan, true); wadah.removeEventListener('click', klik, true);
    peta.off('mouseenter', TANDA, masuk); peta.off('mouseleave', TANDA, keluar); keluar(); copot();
  };
}
