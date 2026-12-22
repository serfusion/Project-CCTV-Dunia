'use client';
/** Panel Jelajah: cari kamera, kota, dan tempat, atau telusuri negara lalu kotanya. */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, Dices, Globe, Image as Foto, LocateFixed, MapPin, Navigation, Search, Video, X } from 'lucide-react';
import { searchPlaces, type GeoResult } from '@/lib/geosearch';
import { useBahasa } from './bahasa';
import { KURVA, PEGAS, berurutan } from './gerak';
import { cariKamera, cariKota, jenisKamera, judul, kotaDi, polos, rapikan, siapkanCari, type Indeks, type Kamera, type Tujuan } from './kamera';
import { bendera, kodeNegara, namaNegara } from './negara';

interface Props {
  ix: Indeks | null;
  pusat: { lat: number; lng: number } | null;
  hp: boolean;
  onPergi: (t: Tujuan) => void;
  onKamera: (k: Kamera) => void;
  onDunia: () => void;
  onDekat: () => void;
  onAcak: () => void;
  onTutup: () => void;
}

function Baris({ i, ikon, nama, bawah, angka, lanjut, onClick }: { i: number; ikon: ReactNode; nama: string; bawah?: string; angka?: string; lanjut?: boolean; onClick: () => void }) {
  return (
    <motion.li initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={berurutan(i, 0.04)}>
      <button type="button" className="cd-baris" data-hasil onClick={onClick}>
        <span className="cd-baris-ikon">{ikon}</span>
        <span className="cd-baris-teks"><b>{nama}</b>{bawah && <small>{bawah}</small>}</span>
        {angka && <span className="cd-baris-angka">{angka}</span>}
        {lanjut && <ChevronRight className="cd-baris-lanjut" aria-hidden />}
      </button>
    </motion.li>
  );
}
const Bendera = ({ kode }: { kode: string | null }) => { const b = bendera(kode); return b ? <img src={b} alt="" width={24} height={24} loading="lazy" decoding="async" /> : <Globe aria-hidden />; };

const SEKALI = 60;

export default function Jelajah({ ix, pusat, hp, onPergi, onKamera, onDunia, onDekat, onAcak, onTutup }: Props) {
  const { t, bahasa, angka } = useBahasa();
  const [q, setQ] = useState('');
  const [negara, setNegara] = useState<string | null>(null);
  const [muat, setMuat] = useState(SEKALI);
  const cari = useDeferredValue(q.trim());
  const masukan = useRef<HTMLInputElement>(null), isi = useRef<HTMLDivElement>(null), ujung = useRef<HTMLLIElement>(null);

  useEffect(() => { if (!hp) masukan.current?.focus({ preventScroll: true }); }, [hp]);
  // Teks pencarian disiapkan saat peramban senggang, supaya ketikan pertama tidak tersendat.
  useEffect(() => {
    if (!ix) return;
    if ('requestIdleCallback' in window) { const h = requestIdleCallback(() => siapkanCari(ix)); return () => cancelIdleCallback(h); }
    const h = setTimeout(() => siapkanCari(ix), 400);
    return () => clearTimeout(h);
  }, [ix]);

  const daftarNegara = useMemo(() => {
    const semua = (ix?.negara ?? []).map(n => ({ ...n, nama: namaNegara(n.kode, bahasa, n.label) }));
    // Indonesia lebih dulu bagi pembaca Indonesia; sisanya menurut jumlah kamera.
    return bahasa === 'id' ? [...semua.filter(n => n.kode === 'ID'), ...semua.filter(n => n.kode !== 'ID')] : semua;
  }, [ix, bahasa]);
  const kini = negara ? daftarNegara.find(n => n.label === negara) : null;
  const kota = useMemo(() => {
    if (!ix || !negara) return [];
    const p = polos(cari);
    return kotaDi(ix, negara).filter(k => !p || polos(k.nama).includes(p));
  }, [ix, negara, cari]);

  const hasil = useMemo(() => {
    if (!ix || !cari || negara) return null;
    const p = polos(cari);
    return {
      negara: daftarNegara.filter(n => polos(n.nama).startsWith(p) || polos(n.label).startsWith(p) || polos(namaNegara(n.kode, 'en', n.label)).startsWith(p)).slice(0, 3),
      kota: cariKota(ix, cari, 5), kamera: cariKamera(ix, cari, 14),
    };
  }, [ix, cari, negara, daftarNegara]);

  const [tempat, setTempat] = useState<GeoResult[]>([]);
  const dekat = useRef(pusat); dekat.current = pusat;
  useEffect(() => {
    if (cari.length < 3 || negara) { setTempat([]); return; }
    const c = new AbortController();
    const h = setTimeout(() => { searchPlaces(cari, dekat.current, c.signal, r => setTempat(r.slice(0, 5))).then(r => setTempat(r.slice(0, 5))).catch(() => {}); }, 240);
    return () => { clearTimeout(h); c.abort(); };
  }, [cari, negara]);

  const pindah = (n: string | null) => { setNegara(n); setQ(''); setMuat(SEKALI); isi.current?.scrollTo({ top: 0 }); };
  useEffect(() => { setMuat(SEKALI); isi.current?.scrollTo({ top: 0 }); }, [cari]);
  // Daftar kota yang panjang (Amerika Serikat: ribuan) ditambah saat ujungnya terlihat.
  useEffect(() => {
    const el = ujung.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setMuat(m => m + SEKALI); }, { root: isi.current, rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [negara, muat, kota.length]);

  const tombol = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    const baris = [...(isi.current?.querySelectorAll<HTMLButtonElement>('[data-hasil]') ?? [])];
    const di = baris.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Enter') { if (document.activeElement === masukan.current && cari && baris[0]) { e.preventDefault(); baris[0].click(); } return; }
    e.preventDefault();
    const ke = di + (e.key === 'ArrowDown' ? 1 : -1);
    if (ke < 0) masukan.current?.focus(); else baris[Math.min(ke, baris.length - 1)]?.focus();
  };

  let i = 0;
  const kosong = hasil && !hasil.negara.length && !hasil.kota.length && !hasil.kamera.length && !tempat.length;
  return (
    <div className="cd-jelajah" onKeyDown={tombol}>
      <div className="cd-cari">
        <Search aria-hidden />
        <input ref={masukan} type="search" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} value={q} onChange={e => setQ(e.target.value)} placeholder={kini ? `${t('kota')} · ${kini.nama}` : t('cari')} aria-label={t('cari')} />
        {q ? <button type="button" className="cd-ikon" aria-label={t('bersihkan')} onClick={() => { setQ(''); masukan.current?.focus(); }}><X aria-hidden /></button>
          : <button type="button" className="cd-ikon" aria-label={t('tutup')} onClick={onTutup}><X aria-hidden /></button>}
      </div>
      <div ref={isi} className="cd-jelajah-isi">
        <AnimatePresence mode="wait" initial={false}>
          {kini ? (
            <motion.div key={`n${kini.label}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0, transition: PEGAS.panel }} exit={{ opacity: 0, x: 16, transition: { duration: 0.12, ease: KURVA.in } }}>
              <div className="cd-negara-kepala">
                <button type="button" className="cd-ikon" aria-label={t('kembali')} onClick={() => pindah(null)}><ArrowLeft aria-hidden /></button>
                <Bendera kode={kini.kode} /><h3>{kini.nama}<small>{angka(kini.jumlah)} {t('kamera')}</small></h3>
              </div>
              <ul>{kota.slice(0, muat).map((k, n) => <Baris key={k.nama} i={n} ikon={<MapPin aria-hidden />} nama={k.nama} angka={angka(k.jumlah)} bawah={k.video ? `${angka(k.video)} ${t('video').toLowerCase()}` : undefined} onClick={() => onPergi(k)} />)}
                {kota.length > muat && <li ref={ujung} className="cd-ujung" aria-hidden />}</ul>
            </motion.div>
          ) : hasil ? (
            <motion.div key="hasil" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.14 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
              {hasil.negara.length > 0 && <><h3>{t('negara')}</h3><ul>{hasil.negara.map(n => <Baris key={n.label} i={i++} ikon={<Bendera kode={n.kode} />} nama={n.nama} angka={angka(n.jumlah)} lanjut onClick={() => pindah(n.label)} />)}</ul></>}
              {hasil.kota.length > 0 && <><h3>{t('kota')}</h3><ul>{hasil.kota.map(k => <Baris key={k.kunci + k.nama} i={i++} ikon={<MapPin aria-hidden />} nama={k.nama} bawah={namaNegara(kodeNegara(k.kunci), bahasa, k.kunci)} angka={angka(k.jumlah)} onClick={() => onPergi(k)} />)}</ul></>}
              {hasil.kamera.length > 0 && <><h3>{t('hasilKamera')}</h3><ul>{hasil.kamera.map(k => <Baris key={k.id} i={i++} ikon={jenisKamera(k) === 'video' ? <Video className="cd-ik-video" aria-hidden /> : <Foto className="cd-aksen" aria-hidden />} nama={judul(k)} bawah={[rapikan(k.city || ''), namaNegara(kodeNegara(k.country), bahasa, k.country)].filter(Boolean).join(', ')} onClick={() => onKamera(k)} />)}</ul></>}
              {tempat.length > 0 && <><h3>{t('tempat')}</h3><ul>{tempat.map(p => <Baris key={`${p.name}${p.lat}${p.lng}`} i={i++} ikon={<Navigation aria-hidden />} nama={p.name} bawah={p.context} onClick={() => onPergi({ lat: p.lat, lng: p.lng, zoom: 12, nama: p.name })} />)}</ul></>}
              {kosong && <p className="cd-tanpa-hasil"><b>{t('tidakAda', { x: cari })}</b>{t('tidakAdaSaran')}</p>}
            </motion.div>
          ) : (
            <motion.div key="awal" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0, transition: PEGAS.panel }} exit={{ opacity: 0, x: -12, transition: { duration: 0.12, ease: KURVA.in } }}>
              <div className="cd-pintas">
                <motion.button type="button" whileTap={{ scale: 0.96 }} transition={PEGAS.press} onClick={onDekat}><LocateFixed aria-hidden />{t('dekatSaya')}</motion.button>
                <motion.button type="button" whileTap={{ scale: 0.96 }} transition={PEGAS.press} onClick={onAcak} disabled={!ix}><Dices aria-hidden />{t('acak')}</motion.button>
              </div>
              <ul><Baris i={0} ikon={<Globe className="cd-aksen" aria-hidden />} nama={t('seluruhDunia')} angka={ix ? angka(ix.semua.length) : undefined} onClick={onDunia} /></ul>
              <h3>{t('negara')}<small>{ix ? angka(ix.jumlahNegara) : ''}</small></h3>
              <ul>{daftarNegara.map((n, u) => <Baris key={n.label} i={u + 1} ikon={<Bendera kode={n.kode} />} nama={n.nama} angka={angka(n.jumlah)} lanjut onClick={() => pindah(n.label)} />)}</ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
