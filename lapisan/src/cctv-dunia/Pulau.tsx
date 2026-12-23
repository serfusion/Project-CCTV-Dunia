'use client';
/** Dynamic Island: satu pil di atas layar yang menceritakan keadaan peta, dan mekar menjadi panel Jelajah saat diketuk. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, animate, motion } from 'framer-motion';
import { Cctv, Info, LoaderCircle, Navigation, Search, TriangleAlert } from 'lucide-react';
import { useBahasa } from './bahasa';
import { ISI, KURVA, PEGAS } from './gerak';

export type Keadaan =
  | { jenis: 'merek' }
  | { jenis: 'memuat' }
  | { jenis: 'dunia'; n: number }
  | { jenis: 'tempat'; nama: string; n: number }
  | { jenis: 'menuju'; nama: string }
  | { jenis: 'kabar'; teks: string; awas?: boolean };

/** Angka yang naik ke nilai barunya, bukan berganti mendadak. */
function Angka({ n }: { n: number }) {
  const { angka } = useBahasa();
  const ref = useRef<HTMLSpanElement>(null), lama = useRef(0);
  const [tulis] = useState(() => ({ kini: angka })); tulis.kini = angka;
  useEffect(() => {
    const dari = lama.current; lama.current = n;
    const c = animate(dari, n, { duration: Math.abs(n - dari) > 50 ? 0.9 : 0.35, ease: KURVA.out, onUpdate: v => { if (ref.current) ref.current.textContent = tulis.kini(Math.round(v)); } });
    return () => c.stop();
  }, [n, tulis]);
  return <span ref={ref} className="cd-angka">{angka(lama.current)}</span>;
}

function Wujud({ k }: { k: Keadaan }) {
  const { t } = useBahasa();
  switch (k.jenis) {
    case 'merek': return <><span className="cd-merek-ikon"><Cctv aria-hidden /></span><span className="cd-p-merek"><b>CCTV Dunia</b><small>{t('tagline')}</small></span></>;
    case 'memuat': return <><LoaderCircle className="cd-putar" aria-hidden /><b>{t('memuat')}</b></>;
    // Kaca pembesarnya selalu di kiri: pil ini kotak pencarian, juga saat menyebut tempat yang sedang dilihat.
    case 'dunia': return <><Search className="cd-aksen" aria-hidden /><b>{t('cariSingkat')}</b><span className="cd-redup cd-p-jumlah"><i className="cd-titik" /><Angka n={k.n} /> {t('kamera')}</span></>;
    case 'tempat': return <><Search className="cd-aksen" aria-hidden /><b className="cd-p-nama">{k.nama}</b>{k.n > 0 && <span className="cd-redup"><Angka n={k.n} /></span>}</>;
    case 'menuju': return <><Navigation className="cd-aksen cd-luncur" aria-hidden /><b className="cd-p-nama">{t('menuju', { x: k.nama })}</b></>;
    case 'kabar': return <>{k.awas ? <TriangleAlert className="cd-awas" aria-hidden /> : <Info className="cd-aksen" aria-hidden />}<b>{k.teks}</b></>;
  }
}
const kunci = (k: Keadaan) => (k.jenis === 'tempat' || k.jenis === 'menuju' ? `${k.jenis}:${k.nama}` : k.jenis === 'kabar' ? `kabar:${k.teks}` : k.jenis);

interface Props { keadaan: Keadaan; intro: boolean; terbuka: boolean; setTerbuka: (b: boolean) => void; panel: ReactNode; sembunyi?: boolean }

export default function Pulau({ keadaan, intro, terbuka, setTerbuka, panel, sembunyi = false }: Props) {
  const { t } = useBahasa();
  const [ukuran, setUkuran] = useState({ w: 216, h: 40 });
  const pengamat = useRef<ResizeObserver | null>(null);
  /** Wadah mengikuti ukuran isi yang sedang tampil; isi yang sedang keluar tidak lagi diukur. */
  const ukur = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    pengamat.current?.disconnect();
    const catat = () => { if (el.isConnected && el.offsetWidth) setUkuran(u => (u.w === el.offsetWidth && u.h === el.offsetHeight ? u : { w: el.offsetWidth, h: el.offsetHeight })); };
    catat();
    pengamat.current = new ResizeObserver(catat);
    pengamat.current.observe(el);
  }, []);
  useEffect(() => () => pengamat.current?.disconnect(), []);

  // Perubahan kecil memakai pegas pulau; pil menjadi panel (lebih dari dua kali) memakai pegas yang lebih sabar.
  const lama = useRef(ukuran);
  const besar = Math.max(ukuran.h / lama.current.h, lama.current.h / ukuran.h) > 2.2;
  useLayoutEffect(() => { lama.current = ukuran; }, [ukuran]);

  const wadah = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!terbuka) return;
    const tekan = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setTerbuka(false); } };
    const luar = (e: PointerEvent) => { if (!wadah.current?.contains(e.target as Node)) setTerbuka(false); };
    window.addEventListener('keydown', tekan, true); window.addEventListener('pointerdown', luar, true);
    return () => { window.removeEventListener('keydown', tekan, true); window.removeEventListener('pointerdown', luar, true); };
  }, [terbuka, setTerbuka]);
  // Kotak ketiknya dilepas saat itu juga: papan ketik HP langsung turun, dan pintasan "/" tidak jatuh ke panel yang sedang keluar.
  useLayoutEffect(() => { const el = document.activeElement; if (!terbuka && el instanceof HTMLInputElement && wadah.current?.contains(el)) el.blur(); }, [terbuka]);

  return (
    <div className="cd-pulau-tempat" data-intro={intro || undefined} data-sembunyi={sembunyi || undefined} data-terbuka={terbuka || undefined}>
      <motion.div
        ref={wadah} className="cd-pulau" data-terbuka={terbuka || undefined} role={terbuka ? 'dialog' : undefined} aria-label={terbuka ? t('jelajah') : undefined}
        initial={false} animate={{ width: ukuran.w, height: ukuran.h, borderRadius: terbuka ? 26 : Math.min(28, ukuran.h / 2) }} transition={besar ? PEGAS.expand : PEGAS.island}
      >
        <AnimatePresence initial={false}>
          {terbuka ? (
            <motion.div key="panel" ref={ukur} className="cd-pulau-isi" variants={ISI} initial="awal" animate="tampil" exit="keluar">{panel}</motion.div>
          ) : (
            <motion.div key={kunci(keadaan)} ref={ukur} className="cd-pulau-isi" variants={ISI} initial="awal" animate="tampil" exit="keluar">
              <button type="button" className="cd-pil" data-jenis={keadaan.jenis} aria-haspopup="dialog" aria-label={`${t('jelajah')}: ${t('cari')}`} disabled={intro} onClick={() => setTerbuka(true)}><Wujud k={keadaan} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <span className="cd-hanya-pembaca" role="status">{keadaan.jenis === 'tempat' ? `${keadaan.nama}: ${keadaan.n} ${t('kamera')}` : keadaan.jenis === 'kabar' ? keadaan.teks : ''}</span>
    </div>
  );
}
