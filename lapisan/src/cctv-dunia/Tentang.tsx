'use client';
/** Siapa pembuat mesinnya, milik siapa gambarnya, dan data apa yang keluar dari peramban pengunjung. */
import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Cctv, X } from 'lucide-react';
import { useBahasa } from './bahasa';
import { KURVA, PEGAS } from './gerak';
import { VERSI } from './versi';

const OSIRIS = 'https://github.com/simplifaisoul/osiris';
const SITUS = 'https://github.com/serfusion/Project-CCTV-Dunia';
const PETA = [
  ['OpenStreetMap', 'https://www.openstreetmap.org/copyright'], ['OpenFreeMap', 'https://openfreemap.org'], ['OpenMapTiles', 'https://openmaptiles.org'],
  ['Esri World Imagery', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'], ['GeoNames (CC BY 4.0)', 'https://www.geonames.org'], ['Wikipedia', 'https://www.wikipedia.org'], ['Wikidata', 'https://www.wikidata.org'],
] as const;
const Tautan = ({ ke, children }: { ke: string; children: string }) => <a href={ke} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight aria-hidden /></a>;

export default function Tentang({ jumlah, negara, onTutup }: { jumlah: number; negara: number; onTutup: () => void }) {
  const { t, angka, bahasa } = useBahasa();
  const kotak = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sebelum = document.activeElement as HTMLElement | null;
    kotak.current?.focus({ preventScroll: true });
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onTutup(); return; }
      if (e.key !== 'Tab' || !kotak.current) return;
      const f = [...kotak.current.querySelectorAll<HTMLElement>('a, button')];
      const di = document.activeElement;
      if (e.shiftKey ? di === f[0] || di === kotak.current : di === f[f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus(); }
    };
    window.addEventListener('keydown', tekan, true);
    return () => { window.removeEventListener('keydown', tekan, true); sebelum?.focus?.({ preventScroll: true }); };
  }, [onTutup]);
  const tanggal = VERSI.tanggal ? new Date(VERSI.tanggal).toLocaleDateString(bahasa === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return (
    <motion.div className="cd-tirai" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.24 } }} exit={{ opacity: 0, transition: { duration: 0.16 } }} onClick={e => { if (e.target === e.currentTarget) onTutup(); }}>
      <motion.div ref={kotak} className="cd-tentang" role="dialog" aria-modal="true" aria-labelledby="cd-tentang-judul" tabIndex={-1}
        initial={{ y: 40, scale: 0.96 }} animate={{ y: 0, scale: 1, transition: PEGAS.expand }} exit={{ y: 24, scale: 0.98, transition: { duration: 0.16, ease: KURVA.in } }}>
        <button type="button" className="cd-ikon cd-tutup" aria-label={t('tutup')} onClick={onTutup}><X aria-hidden /></button>
        <span className="cd-merek-ikon besar"><Cctv aria-hidden /></span>
        <h2 id="cd-tentang-judul">{t('tentangJudul')}</h2>
        <p>{t('tentangIsi', { n: angka(jumlah || 82_000), m: angka(negara || 109) })}</p>
        <h3>{t('mesinJudul')}</h3>
        <p>{t('mesinIsi')}</p>
        <p className="cd-tautan"><Tautan ke={OSIRIS}>{t('lihatKode')}</Tautan><Tautan ke={SITUS}>{t('kodeSitus')}</Tautan><Tautan ke="/docs">{t('dokumentasi')}</Tautan></p>
        <h3>{t('gambarJudul')}</h3>
        <p>{t('gambarIsi')}</p>
        <h3>{t('privasiJudul')}</h3>
        <p>{t('privasiIsi')}</p>
        <p className="cd-tautan"><Tautan ke="/privacy">{t('privasiOsiris')}</Tautan></p>
        <h3>{t('petaJudul')}</h3>
        <p className="cd-tautan">{PETA.map(([n, u]) => <Tautan key={n} ke={u}>{n}</Tautan>)}</p>
        <footer>{VERSI.osiris && <a href={`${OSIRIS}/commit/${VERSI.osiris}`} target="_blank" rel="noopener noreferrer">{t('versi', { x: `${VERSI.osiris.slice(0, 7)}${tanggal ? `, ${tanggal}` : ''}` })}</a>}<span className="cd-pintasan">{t('pintasan')}</span></footer>
      </motion.div>
    </motion.div>
  );
}
