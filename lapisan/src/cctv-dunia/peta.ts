/** Sambungan ke peta MapLibre milik OSIRIS: warna kamera, terbang yang halus, penanda sorot, dan ketukan yang ramah jari. */
import { useSyncExternalStore } from 'react';
import type { Map as Peta, Marker, ExpressionSpecification } from 'maplibre-gl';
import type { Kamera } from './kamera';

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
export function terbang(peta: Peta, ke: { lat: number; lng: number; zoom: number }, ruang: Ruang) {
  const c = peta.getCenter();
  const jauh = Math.hypot(ke.lat - c.lat, ((ke.lng - c.lng + 540) % 360) - 180);
  const lama = Math.min(3400, 850 + Math.sqrt(jauh) * 210 + Math.abs(ke.zoom - peta.getZoom()) * 90);
  if (tenang()) peta.jumpTo({ center: [ke.lng, ke.lat], zoom: ke.zoom, padding: ruang });
  else peta.flyTo({ center: [ke.lng, ke.lat], zoom: ke.zoom, duration: lama, curve: 1.5, easing: halus, padding: ruang, essential: true });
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
  async ke(k: Kamera | null) {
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
