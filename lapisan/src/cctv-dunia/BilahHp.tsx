'use client';
/** Navigasi bawah di HP: lima tombol yang terbaca, semua alat lain ada di lembar "Lainnya". */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bluetooth, BookOpen, ChartColumn, ChartLine, Compass, Dices, Ellipsis, HeartHandshake, Info, Layers, Newspaper, Orbit, Radar, Route, Share2, type LucideIcon } from 'lucide-react';
import { setBahasa, useBahasa, type KunciTeks } from './bahasa';
import { KURVA, PEGAS } from './gerak';

export type PanelHp = 'layers' | 'markets' | 'intel' | 'search' | 'recon' | 'remote' | 'oi' | null;
type Tombol = 'jelajah' | 'lapisan' | 'acak' | 'rute' | 'lainnya';
const UTAMA: { id: Tombol; Ikon: LucideIcon }[] = [
  { id: 'jelajah', Ikon: Compass }, { id: 'lapisan', Ikon: Layers }, { id: 'acak', Ikon: Dices }, { id: 'rute', Ikon: Route }, { id: 'lainnya', Ikon: Ellipsis },
];
const LAIN: { panel: Exclude<PanelHp, null>; teks: KunciTeks; Ikon: LucideIcon }[] = [
  { panel: 'recon', teks: 'recon', Ikon: Radar }, { panel: 'oi', teks: 'oi', Ikon: Orbit }, { panel: 'intel', teks: 'berita', Ikon: Newspaper },
  { panel: 'markets', teks: 'pasar', Ikon: ChartColumn }, { panel: 'remote', teks: 'remote', Ikon: Bluetooth }, { panel: 'search', teks: 'bagikan', Ikon: Share2 },
];

/**
 * Dua tombol OSIRIS di pojok kanan atas HP. Tombolnya disembunyikan gaya.css dan ditekan dari lembar ini, jadi isinya tetap
 * milik OSIRIS. Bila hulu menghapus salah satunya, butirnya ikut hilang dari lembar.
 */
const POJOK = 'main > .absolute.top-3.right-3 > div >';
const ASLI: { teks: KunciTeks; Ikon: LucideIcon; tombol: string }[] = [
  { teks: 'token', Ikon: ChartLine, tombol: `${POJOK} button` }, { teks: 'dukung', Ikon: HeartHandshake, tombol: `${POJOK} div > button[aria-haspopup='menu']` },
];
const tombolAsli = (pemilih: string) => document.querySelector<HTMLButtonElement>(pemilih);
/** Pojok itu baru dipasang OSIRIS lagi sesudah perencana rute tertutup, jadi tombolnya ditunggu sebentar. */
function tekan(pemilih: string, sisa = 20) {
  const b = tombolAsli(pemilih);
  if (b) b.click(); else if (sisa) setTimeout(tekan, 25, pemilih, sisa - 1);
}

export function PilihBahasa() {
  const { bahasa, t } = useBahasa();
  return (
    <div className="cd-pilah cd-bahasa" role="group" aria-label={t('bahasa')}>
      {(['id', 'en'] as const).map(b => (
        <button key={b} type="button" aria-pressed={bahasa === b} lang={b} title={b === 'id' ? 'Bahasa Indonesia' : 'English'} onClick={() => setBahasa(b)}>
          {bahasa === b && <motion.i layoutId="cd-bahasa" transition={PEGAS.swap} />}<span>{b.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}

interface Props {
  aktif: Tombol | null; navigasi: boolean; lembar: boolean; setLembar: (b: boolean) => void;
  onTombol: (t: Exclude<Tombol, 'lainnya'>) => void; onPanel: (p: PanelHp) => void; onPeta: () => void; onTentang: () => void;
}
export default function BilahHp({ aktif, navigasi, lembar, setLembar, onTombol, onPanel, onPeta, onTentang }: Props) {
  const { t } = useBahasa();
  const [asli, setAsli] = useState(ASLI);
  const tertutup = aktif === 'rute';
  useEffect(() => { if (lembar && !tertutup) setAsli(ASLI.filter(a => tombolAsli(a.tombol))); }, [lembar, tertutup]);
  const kini = lembar ? 'lainnya' : aktif;
  return (
    <>
      <AnimatePresence>
        {lembar && (
          <motion.div key="tirai" className="cd-tirai lembar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.16 } }} onClick={() => setLembar(false)}>
            <motion.div className="cd-lembar" role="dialog" aria-label={t('lainnya')} initial={{ y: '100%' }} animate={{ y: 0, transition: PEGAS.expand }} exit={{ y: '100%', transition: { duration: 0.22, ease: KURVA.in } }} onClick={e => e.stopPropagation()}
              drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_e, i) => { if (i.offset.y > 70 || i.velocity.y > 500) setLembar(false); }}>
              <i className="cd-pegangan" />
              <ul>
                {LAIN.map(({ panel, teks, Ikon }) => <li key={panel}><button type="button" onClick={() => { setLembar(false); onPanel(panel); }}><Ikon aria-hidden />{t(teks)}</button></li>)}
                {!navigasi && asli.map(({ teks, Ikon, tombol }) => <li key={teks}><button type="button" onClick={() => { setLembar(false); onPeta(); setTimeout(tekan, 0, tombol); }}><Ikon aria-hidden />{t(teks)}</button></li>)}
                <li><a href="/docs"><BookOpen aria-hidden />{t('dokumentasi')}</a></li>
                <li><button type="button" onClick={() => { setLembar(false); onTentang(); }}><Info aria-hidden />{t('tentang')}</button></li>
              </ul>
              <div className="cd-lembar-kaki"><span>{t('bahasa')}</span><PilihBahasa /></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="cd-nav" aria-label={t('jelajah')}>
        {UTAMA.map(({ id, Ikon }) => (
          <motion.button key={id} type="button" aria-pressed={kini === id} disabled={id === 'rute' && navigasi} whileTap={{ scale: 0.92 }} transition={PEGAS.press}
            onClick={() => { if (id === 'lainnya') setLembar(!lembar); else { setLembar(false); onTombol(id); } }}>
            {kini === id && <motion.i layoutId="cd-nav" transition={PEGAS.layout} />}<Ikon aria-hidden /><span>{t(id)}</span>
          </motion.button>
        ))}
      </nav>
    </>
  );
}
