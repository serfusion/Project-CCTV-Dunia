'use client';
/**
 * Keadaan lalu lintas di satu tempat, dari peta langsung Waze (sematan resminya). Tombol atau kartu yang diketuk mekar menjadi panel
 * ini dan panelnya kembali ke sana. Tidak ada yang dimuat dari Waze sebelum panelnya dibuka.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Car, X } from 'lucide-react';
import { useBahasa } from './bahasa';
import { ISI, KURVA, PEGAS } from './gerak';
import type { Kotak } from './Morf';

export interface Lalin { nama: string; lat: number; lng: number; zoom: number }
interface Props { di: Lalin; dari: Kotak | null; onTutup: () => void }

const bulat = (n: number) => n.toFixed(5);

export default function Macet({ di, dari, onTutup }: Props) {
  const { t, bahasa } = useBahasa();
  // Letak dan ukuran akhirnya diatur gaya.css lewat penggaris yang tidak terlihat; panelnya bergerak ke sana.
  const penggaris = useRef<HTMLElement>(null), tutup = useRef<HTMLButtonElement>(null);
  const [ke, setKe] = useState<Kotak | null>(null), [mekar, setMekar] = useState(false), [siap, setSiap] = useState('');
  const ukur = useCallback(() => { const r = penggaris.current?.getBoundingClientRect(); if (r) setKe(k => (k && k.left === r.left && k.top === r.top && k.width === r.width && k.height === r.height ? k : { left: r.left, top: r.top, width: r.width, height: r.height })); }, []);
  useLayoutEffect(() => {
    ukur();
    const p = new ResizeObserver(ukur);
    p.observe(penggaris.current!);
    window.addEventListener('resize', ukur);
    return () => { p.disconnect(); window.removeEventListener('resize', ukur); };
  }, [ukur]);
  // Petanya menyusul sesudah panelnya hampir sampai, supaya mekarnya tidak tersendat.
  useEffect(() => { const h = setTimeout(() => setMekar(true), 340); return () => clearTimeout(h); }, []);
  useEffect(() => { if (ke) tutup.current?.focus({ preventScroll: true }); }, [!ke]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onTutup(); } };
    window.addEventListener('keydown', tekan, true);
    return () => window.removeEventListener('keydown', tekan, true);
  }, [onTutup]);

  const zoom = Math.min(16, Math.max(9, Math.round(di.zoom))), lat = bulat(di.lat), lng = bulat(di.lng);
  const peta = `https://embed.waze.com/${bahasa === 'id' ? 'id/' : ''}iframe?zoom=${zoom}&lat=${lat}&lon=${lng}&ct=livemap`;
  const asal = dari ? { x: dari.left, y: dari.top, width: dari.width, height: dari.height, borderRadius: Math.min(20, dari.height / 2) } : ke && { x: ke.left, y: ke.top + 24, width: ke.width, height: ke.height, borderRadius: 22, opacity: 0 };
  return (
    <>
      <i ref={penggaris} className="cd-macet-tempat" aria-hidden />
      {ke && asal && (
        <motion.section
          className="cd-macet" role="dialog" aria-label={t('lalinDi', { x: di.nama })} initial={asal} animate={{ x: ke.left, y: ke.top, width: ke.width, height: ke.height, borderRadius: 22, opacity: 1 }}
          exit={{ ...asal, opacity: 0, transition: { ...PEGAS.layout, opacity: { duration: 0.16, delay: dari ? 0.12 : 0, ease: KURVA.in } } }} transition={PEGAS.expand}
        >
          <motion.div className="cd-macet-isi" style={{ width: ke.width, height: ke.height }} variants={ISI} initial="awal" animate="tampil" exit="keluar">
            <header>
              <span className="cd-macet-ikon"><Car aria-hidden /></span>
              <h2><AnimatePresence mode="popLayout" initial={false}><motion.span key={di.nama} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }} transition={PEGAS.swap}>{di.nama || t('lalin')}</motion.span></AnimatePresence><small>{t('lalinSumber')}</small></h2>
              <button ref={tutup} type="button" className="cd-ikon" aria-label={t('tutup')} title={t('tutup')} onClick={onTutup}><X aria-hidden /></button>
            </header>
            <div className="cd-macet-peta" data-siap={siap === peta || undefined}>
              {mekar && <iframe key={peta} src={peta} title={t('lalinDi', { x: di.nama })} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="origin" onLoad={() => setSiap(peta)} />}
              <span role="status">{siap === peta ? '' : t('lalinMuat')}</span>
            </div>
            <footer>
              <span>{t('bukaDi')}</span>
              <a href={`https://www.google.com/maps/@${lat},${lng},${zoom}z/data=!5m1!1e1`} target="_blank" rel="noopener noreferrer">Google Maps<ArrowUpRight aria-hidden /></a>
              <a href={`https://www.waze.com/${bahasa === 'id' ? 'id/' : ''}live-map/directions?latlng=${lat}%2C${lng}`} target="_blank" rel="noopener noreferrer">Waze<ArrowUpRight aria-hidden /></a>
            </footer>
          </motion.div>
        </motion.section>
      )}
    </>
  );
}
