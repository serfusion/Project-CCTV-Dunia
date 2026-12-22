'use client';
/** Deretan kamera di bawah peta: selalu berisi yang terdekat dari tengah layar, dan yang disorot memutar siarannya. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus } from 'lucide-react';
import { useBahasa } from './bahasa';
import { KURVA, PEGAS } from './gerak';
import Gambar from './Gambar';
import { jenisKamera, judul, rapikan, type Dekat, type Kamera } from './kamera';
import { bendera, kodeNegara, namaNegara } from './negara';

export type Ragam = 'pilihan' | 'sekitar' | 'terdekat';

interface KartuProps {
  k: Kamera; aktif: boolean; terbuka: boolean; dunia: boolean; bisaTambah: boolean; i: number;
  onBuka: (k: Kamera, el: HTMLElement) => void; onTambah: (k: Kamera, el: HTMLElement) => void;
  onSorot: (k: Kamera | null) => void; onRusak: (id: string) => void;
}
const Kartu = memo(function Kartu({ k, aktif, terbuka, dunia, bisaTambah, i, onBuka, onTambah, onSorot, onRusak }: KartuProps) {
  const { t, bahasa } = useBahasa();
  const jenis = jenisKamera(k), nama = judul(k), kode = kodeNegara(k.country), flag = bendera(kode);
  const kota = rapikan(k.city || '');
  const bawah = dunia ? [kota !== nama ? kota : '', namaNegara(kode, bahasa, k.country)].filter(Boolean).join(', ') : kota && kota !== nama ? kota : namaNegara(kode, bahasa, k.country);
  const ref = useRef<HTMLLIElement>(null);
  return (
    <motion.li
      ref={ref} layout="position" className="cd-kartu" data-kartu={k.id} data-aktif={aktif || undefined} data-terbuka={terbuka || undefined}
      initial={{ opacity: 0, y: 18, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...PEGAS.panel, delay: Math.min(i, 8) * 0.035 } }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: KURVA.in } }}
      transition={{ layout: PEGAS.stack }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') onSorot(k); }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') onSorot(null); }}
    >
      <motion.button
        type="button" className="cd-kartu-tombol" whileTap={{ scale: 0.97 }} transition={PEGAS.press} aria-label={t('buka', { x: nama })} aria-pressed={terbuka}
        onClick={() => ref.current && onBuka(k, ref.current)} onFocus={() => onSorot(k)} onBlur={() => onSorot(null)}
      >
        <Gambar kamera={k} hidup={aktif && !terbuka} onRusak={onRusak} />
        <span className="cd-lencana" data-jenis={jenis}>{jenis === 'video' && <i />}{t(jenis === 'video' ? 'langsung' : jenis === 'foto' ? 'foto' : 'situsAsal')}</span>
        <span className="cd-kartu-teks">
          <b>{nama}</b>
          <small>{dunia && flag && <img src={flag} alt="" width={14} height={14} />}{bawah}</small>
        </span>
      </motion.button>
      {bisaTambah && !terbuka && (
        <button type="button" className="cd-kartu-tambah" title={t('tambah')} aria-label={`${t('tambah')}: ${nama}`} onClick={() => ref.current && onTambah(k, ref.current)}><Plus aria-hidden /></button>
      )}
    </motion.li>
  );
});

interface Props {
  daftar: Dekat[]; ragam: Ragam; memuat: boolean; hp: boolean;
  buka: boolean; setBuka: (b: boolean) => void;
  video: boolean; setVideo: (v: boolean) => void;
  terbuka: Set<string>;
  onBuka: KartuProps['onBuka']; onTambah: KartuProps['onTambah']; onRusak: KartuProps['onRusak'];
  onSorot: (k: Kamera | null) => void;
  jumlah: number;
}

export default function Baki({ daftar, ragam, memuat, hp, buka, setBuka, video, setVideo, terbuka, onBuka, onTambah, onRusak, onSorot, jumlah }: Props) {
  const { t, angka } = useBahasa();
  const rel = useRef<HTMLUListElement>(null);
  const [sorot, setSorot] = useState<string | null>(null);
  const [tepi, setTepi] = useState({ kiri: false, kanan: false });

  /** Di HP tidak ada kursor: yang disorot adalah kartu paling dekat ke tepi kiri deretan. */
  const [tersnap, setTersnap] = useState<string | null>(null);
  const ukur = useCallback(() => {
    const el = rel.current;
    if (!el) return;
    setTepi({ kiri: el.scrollLeft > 8, kanan: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 });
    if (!hp) return;
    let pilih: HTMLElement | null = null, d = Infinity;
    for (const c of el.querySelectorAll<HTMLElement>('[data-kartu]')) { const j = Math.abs(c.offsetLeft - el.scrollLeft - 12); if (j < d) { d = j; pilih = c; } }
    setTersnap(pilih?.dataset.kartu ?? null);
  }, [hp]);
  const tunda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gulir = () => { if (tunda.current) clearTimeout(tunda.current); tunda.current = setTimeout(ukur, 90); };
  const kunciDaftar = daftar.map(d => d.kamera.id).join('|');
  // Daftar baru: kembali ke awal deretan.
  useEffect(() => { rel.current?.scrollTo({ left: 0 }); const h = setTimeout(ukur, 60); return () => clearTimeout(h); }, [kunciDaftar, buka, ukur]);
  useEffect(() => { window.addEventListener('resize', ukur); return () => window.removeEventListener('resize', ukur); }, [ukur]);

  // Roda tetikus menggulir ke samping.
  useEffect(() => {
    const el = rel.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault(); el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  }, [buka]);
  const geser = (arah: 1 | -1) => rel.current?.scrollBy({ left: arah * rel.current.clientWidth * 0.8, behavior: 'smooth' });

  const pilih = useCallback((k: Kamera | null) => setSorot(k?.id ?? null), []);
  const aktif = sorot ?? (hp ? tersnap : null);
  const kameraAktif = useMemo(() => (buka && aktif ? daftar.find(d => d.kamera.id === aktif)?.kamera ?? null : null), [aktif, daftar, buka]);
  // Kamera yang sedang terbuka sudah ditandai OSIRIS di peta.
  useEffect(() => { onSorot((ragam === 'pilihan' && !sorot) || (kameraAktif && terbuka.has(kameraAktif.id)) ? null : kameraAktif); }, [kameraAktif, onSorot, ragam, sorot, terbuka]);

  const kepala = t(ragam === 'pilihan' ? 'pilihan' : ragam === 'terdekat' ? 'terdekat' : 'disekitar');
  return (
    <section className="cd-baki" data-buka={buka || undefined} aria-label={kepala}>
      <AnimatePresence mode="popLayout" initial={false}>
        {buka ? (
          <motion.div key="isi" className="cd-baki-isi" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: PEGAS.expand }} exit={{ y: 48, opacity: 0, transition: { duration: 0.2, ease: KURVA.in } }}>
            <header className="cd-baki-kepala">
              <h2>{kepala}{ragam === 'sekitar' && jumlah > 0 && <span>{angka(jumlah)}</span>}</h2>
              <div className="cd-pilah" role="group" aria-label={t('hasilKamera')}>
                {[false, true].map(v => (
                  <button key={String(v)} type="button" aria-pressed={video === v} onClick={() => setVideo(v)}>
                    {video === v && <motion.i layoutId="cd-pilah" transition={PEGAS.swap} />}<span>{t(v ? 'video' : 'semua')}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="cd-ikon" aria-label={t('sembunyikan')} title={t('sembunyikan')} onClick={() => setBuka(false)}><ChevronDown aria-hidden /></button>
            </header>
            <div className="cd-rel-bungkus" data-kiri={tepi.kiri || undefined} data-kanan={tepi.kanan || undefined}>
              <ul ref={rel} className="cd-rel" onScroll={gulir}>
                {memuat && !daftar.length ? Array.from({ length: hp ? 3 : 7 }, (_, i) => <li key={`k${i}`} className="cd-kartu cd-kerangka" style={{ animationDelay: `${i * 90}ms` }} aria-hidden />) : null}
                <AnimatePresence mode="popLayout" initial={false}>
                  {daftar.map((d, i) => (
                    <Kartu key={d.kamera.id} k={d.kamera} i={i} aktif={aktif === d.kamera.id} terbuka={terbuka.has(d.kamera.id)} dunia={ragam !== 'sekitar'} bisaTambah={terbuka.size > 0}
                      onBuka={onBuka} onTambah={onTambah} onSorot={pilih} onRusak={onRusak} />
                  ))}
                </AnimatePresence>
                {!memuat && !daftar.length && <li className="cd-baki-kosong">{t(video ? 'tanpaVideo' : 'belumAda')}</li>}
              </ul>
              {!hp && tepi.kiri && <button type="button" className="cd-geser kiri" aria-label={t('sebelumnya')} onClick={() => geser(-1)}><ChevronLeft aria-hidden /></button>}
              {!hp && tepi.kanan && <button type="button" className="cd-geser kanan" aria-label={t('berikutnya')} onClick={() => geser(1)}><ChevronRight aria-hidden /></button>}
            </div>
          </motion.div>
        ) : (
          <motion.button key="pil" type="button" className="cd-baki-pil" initial={{ y: 24, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1, transition: PEGAS.island }} exit={{ y: 16, opacity: 0, transition: { duration: 0.14, ease: KURVA.in } }} whileTap={{ scale: 0.96 }} onClick={() => setBuka(true)}>
            <ChevronUp aria-hidden />{t('tampilkan')}{jumlah > 0 && <span>{angka(jumlah)}</span>}
          </motion.button>
        )}
      </AnimatePresence>
    </section>
  );
}
