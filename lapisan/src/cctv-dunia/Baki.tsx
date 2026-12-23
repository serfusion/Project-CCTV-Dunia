'use client';
/**
 * Deretan kamera di bawah peta: yang terdekat dari tengah layar, atau satu pilihan tempat ramai (titik macet, alun-alun, dan
 * seterusnya). Yang disorot memutar siarannya; titik yang belum punya kamera membuka keadaan lalu lintasnya.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Car, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus, ShoppingBag, TrafficCone, TrainFront, TreePalm, Trees, type LucideIcon } from 'lucide-react';
import { useBahasa } from './bahasa';
import { KURVA, PEGAS } from './gerak';
import Gambar from './Gambar';
import { jenisKamera, judul, rapikan, type Kamera } from './kamera';
import { bendera, kodeNegara, namaNegara } from './negara';
import type { Butir } from './ramai';
import { KATEGORI, type Kategori } from './titik';
import Udara from './Udara';

export type Ragam = 'pilihan' | 'sekitar' | 'terdekat' | 'ramai';
export const IKON_KATEGORI: Record<Kategori, LucideIcon> = { macet: TrafficCone, alun: Trees, belanja: ShoppingBag, wisata: TreePalm, stasiun: TrainFront };

/** 0,4 km · 3,1 km · 12 km */
export const tulisKm = (km: number, angka: (n: number) => string) => angka(km < 9.95 ? Math.max(0.1, Math.round(km * 10) / 10) : Math.round(km));

interface KartuProps {
  b: Butir; aktif: boolean; terbuka: boolean; ragam: Ragam; jarak: boolean; bisaTambah: boolean; i: number;
  onBuka: (b: Butir, el: HTMLElement) => void; onTambah: (b: Butir, el: HTMLElement) => void;
  onSorot: (kunci: string | null) => void; onRusak: (id: string) => void;
}
const Kartu = memo(function Kartu({ b, aktif, terbuka, ragam, jarak, bisaTambah, i, onBuka, onTambah, onSorot, onRusak }: KartuProps) {
  const { t, bahasa, angka } = useBahasa();
  const { kamera: k, titik } = b;
  const jenis = k ? jenisKamera(k) : 'lalin', nama = titik?.nama ?? judul(k!), kode = titik ? null : kodeNegara(k!.country), dunia = ragam === 'pilihan', flag = dunia || ragam === 'terdekat' ? bendera(kode) : null;
  const kota = titik ? titik.kota : rapikan(k!.city || ''), negara = titik ? '' : namaNegara(kode, bahasa, k!.country);
  const tempat = titik ? kota : dunia ? [kota !== nama ? kota : '', negara].filter(Boolean).join(', ') : kota && kota !== nama ? kota : negara;
  const jauh = jarak && b.km >= 0.15 ? `${tulisKm(b.km, angka)} km` : b.n && b.n > 1 ? t('nKamera', { n: angka(b.n) }) : '';
  const ref = useRef<HTMLLIElement>(null);
  return (
    <motion.li
      ref={ref} layout="position" className="cd-kartu" data-kartu={k?.id ?? b.kunci} data-butir={b.kunci} data-jenis={jenis} data-aktif={aktif || undefined} data-terbuka={terbuka || undefined}
      initial={{ opacity: 0, y: 18, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...PEGAS.panel, delay: Math.min(i, 8) * 0.035 } }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: KURVA.in } }}
      transition={{ layout: PEGAS.stack }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') onSorot(b.kunci); }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') onSorot(null); }}
    >
      <motion.button
        type="button" className="cd-kartu-tombol" whileTap={{ scale: 0.97 }} transition={PEGAS.press} aria-label={t(k ? 'buka' : 'lalinDi', { x: nama })} aria-pressed={k ? terbuka : undefined}
        onClick={() => ref.current && onBuka(b, ref.current)} onFocus={() => onSorot(b.kunci)} onBlur={() => onSorot(null)}
      >
        {k ? <Gambar key={k.id} kamera={k} hidup={aktif && !terbuka} onRusak={onRusak} /> : titik && <Udara lat={titik.lat} lng={titik.lng} zoom={titik.zoom} />}
        <span className="cd-lencana" data-jenis={jenis}>{jenis === 'video' ? <i /> : jenis === 'lalin' ? <Car aria-hidden /> : null}{t(jenis === 'video' ? 'langsung' : jenis === 'foto' ? 'foto' : jenis === 'lalin' ? 'lalin' : 'situsAsal')}</span>
        <span className="cd-kartu-teks">
          <b>{nama}</b>
          <small>{flag && <img src={flag} alt="" width={14} height={14} />}<span>{tempat}</span>{jauh && <em>{jauh}</em>}</small>
        </span>
      </motion.button>
      {k && bisaTambah && !terbuka && (
        <button type="button" className="cd-kartu-tambah" title={t('tambah')} aria-label={`${t('tambah')}: ${nama}`} onClick={() => ref.current && onTambah(b, ref.current)}><Plus aria-hidden /></button>
      )}
    </motion.li>
  );
});

/** Satu pilihan di kepala deretan; latarnya satu benda yang meluncur dari pilihan ke pilihan. */
function Keping({ aktif, onClick, children }: { aktif: boolean; onClick: (el: HTMLElement) => void; children: ReactNode }) {
  return (
    <motion.button type="button" className="cd-keping" aria-pressed={aktif} whileTap={{ scale: 0.95 }} transition={PEGAS.press} onClick={e => onClick(e.currentTarget)}>
      {aktif && <motion.i layoutId="cd-keping" transition={PEGAS.swap} />}<span>{children}</span>
    </motion.button>
  );
}

interface Props {
  daftar: Butir[]; ragam: Ragam; memuat: boolean; hp: boolean;
  /** Kartunya menyebut jaraknya: dari tempat yang dituju, atau dari tengah peta bila di layar tidak ada kamera. */
  jarak: boolean;
  buka: boolean; setBuka: (b: boolean) => void;
  video: boolean; setVideo: (v: boolean) => void;
  /** Pilihan tempat ramai; hanya ditawarkan dari pandangan dunia dan di Indonesia. */
  kat: Kategori | null; setKat: (k: Kategori | null) => void; tawarkan: boolean;
  /** Keadaan lalu lintas di tengah peta; kosong selama yang tampil seluruh dunia. */
  onLalin: ((el: HTMLElement) => void) | null; lalin: boolean;
  terbuka: Set<string>;
  onBuka: KartuProps['onBuka']; onTambah: KartuProps['onTambah']; onRusak: KartuProps['onRusak'];
  onSorot: (di: { lat: number; lng: number } | null) => void;
  jumlah: number;
}

export default function Baki({ daftar, ragam, jarak, memuat, hp, buka, setBuka, video, setVideo, kat, setKat, tawarkan, onLalin, lalin, terbuka, onBuka, onTambah, onRusak, onSorot, jumlah }: Props) {
  const { t, angka } = useBahasa();
  const rel = useRef<HTMLUListElement>(null), pita = useRef<HTMLDivElement>(null);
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
    setTersnap(pilih?.dataset.butir ?? null);
  }, [hp]);
  const tunda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gulir = () => { if (tunda.current) clearTimeout(tunda.current); tunda.current = setTimeout(ukur, 90); };
  const kunciDaftar = daftar.map(d => d.kunci).join('|');
  // Daftar baru: kembali ke awal deretan.
  useEffect(() => { rel.current?.scrollTo({ left: 0 }); const h = [60, 480].map(ms => setTimeout(ukur, ms)); return () => h.forEach(clearTimeout); }, [kunciDaftar, buka, ukur]);
  useEffect(() => { window.addEventListener('resize', ukur); return () => window.removeEventListener('resize', ukur); }, [ukur]);
  // Pilihan yang aktif selalu terlihat, juga di layar sempit.
  useEffect(() => { const el = pita.current?.querySelector<HTMLElement>('[aria-pressed="true"]'), p = pita.current; if (el && p) p.scrollTo({ left: el.offsetLeft - (p.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' }); }, [kat, buka, tawarkan]);

  // Roda tetikus menggulir ke samping.
  useEffect(() => {
    const lepas = [rel.current, pita.current].map((el: HTMLElement | null) => {
      if (!el) return () => {};
      const roda = (e: WheelEvent) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
        e.preventDefault(); el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      };
      el.addEventListener('wheel', roda, { passive: false });
      return () => el.removeEventListener('wheel', roda);
    });
    return () => lepas.forEach(f => f());
  }, [buka]);
  const geser = (arah: 1 | -1) => rel.current?.scrollBy({ left: arah * rel.current.clientWidth * 0.8, behavior: 'smooth' });

  const aktif = sorot ?? (hp ? tersnap : null);
  const butirAktif = useMemo(() => (buka && aktif ? daftar.find(d => d.kunci === aktif) ?? null : null), [aktif, daftar, buka]);
  // Kamera yang sedang terbuka sudah ditandai OSIRIS di peta.
  useEffect(() => { onSorot((ragam === 'pilihan' && !sorot) || (butirAktif?.kamera && terbuka.has(String(butirAktif.kamera.id))) ? null : butirAktif?.kamera ?? butirAktif?.titik ?? null); }, [butirAktif, onSorot, ragam, sorot, terbuka]);

  const dasar = ragam === 'ramai' ? (jumlah > 0 ? 'sekitar' : 'pilihan') : ragam;
  const kepala = <>{t(dasar === 'pilihan' ? 'pilihan' : dasar === 'terdekat' ? 'terdekat' : 'disekitar')}{dasar === 'sekitar' && jumlah > 0 && <small>{angka(jumlah)}</small>}</>;
  const saring = ragam === 'sekitar' || ragam === 'terdekat';
  const id = bendera('ID');
  return (
    <section className="cd-baki" data-buka={buka || undefined} aria-label={t('hasilKamera')}>
      <AnimatePresence mode="popLayout" initial={false}>
        {buka ? (
          <motion.div key="isi" className="cd-baki-isi" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: PEGAS.expand }} exit={{ y: 48, opacity: 0, transition: { duration: 0.2, ease: KURVA.in } }}>
            <header className="cd-baki-kepala">
              {tawarkan ? (
                <div ref={pita} className="cd-pita" role="group" aria-label={t('ramaiJudul')}>
                  <Keping aktif={!kat} onClick={() => setKat(null)}>{kepala}</Keping>
                  {id && <img src={id} alt="Indonesia" title="Indonesia" width={16} height={16} />}
                  {KATEGORI.map(k => { const Ikon = IKON_KATEGORI[k]; return <Keping key={k} aktif={kat === k} onClick={() => setKat(kat === k ? null : k)}><Ikon aria-hidden />{t(k)}</Keping>; })}
                  {hp && saring && <Keping aktif={false} onClick={() => setVideo(!video)}>{t(video ? 'semua' : 'hanyaVideo')}</Keping>}
                </div>
              ) : <h2>{kepala}</h2>}
              {onLalin && <motion.button type="button" className="cd-keping cd-lalin" aria-pressed={lalin} whileTap={{ scale: 0.95 }} transition={PEGAS.press} onClick={e => onLalin(e.currentTarget)}><span><Car aria-hidden />{t('lalin')}</span></motion.button>}
              {saring && !(hp && tawarkan) && (
                <div className="cd-pilah" role="group" aria-label={t('hasilKamera')}>
                  {[false, true].map(v => (
                    <button key={String(v)} type="button" aria-pressed={video === v} onClick={() => setVideo(v)}>
                      {video === v && <motion.i layoutId="cd-pilah" transition={PEGAS.swap} />}<span>{t(v ? 'video' : 'semua')}</span>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="cd-ikon" aria-label={t('sembunyikan')} title={t('sembunyikan')} onClick={() => setBuka(false)}><ChevronDown aria-hidden /></button>
            </header>
            <div className="cd-rel-bungkus" data-kiri={tepi.kiri || undefined} data-kanan={tepi.kanan || undefined}>
              <ul ref={rel} className="cd-rel" onScroll={gulir}>
                {memuat && !daftar.length ? Array.from({ length: hp ? 3 : 7 }, (_, i) => <li key={`k${i}`} className="cd-kartu cd-kerangka" style={{ animationDelay: `${i * 90}ms` }} aria-hidden />) : null}
                <AnimatePresence mode="popLayout" initial={false}>
                  {daftar.map((b, i) => {
                    const buka = !!b.kamera && terbuka.has(String(b.kamera.id));
                    return <Kartu key={b.kunci} b={b} i={i} aktif={aktif === b.kunci} terbuka={buka} ragam={ragam} jarak={jarak} bisaTambah={terbuka.size > 0} onBuka={onBuka} onTambah={onTambah} onSorot={setSorot} onRusak={onRusak} />;
                  })}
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
