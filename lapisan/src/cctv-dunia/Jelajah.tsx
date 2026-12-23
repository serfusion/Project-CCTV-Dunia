'use client';
/**
 * Panel Jelajah: cari daerah atau tempat dan langsung melihat kameranya, cari kamera menurut nama, atau telusuri negara lalu kotanya.
 * Daerah dan titik ramai di Indonesia dicari di peramban sendiri (tempat.ts), jadi hasilnya muncul bersama ketikannya; desa dan
 * kampung menyusul sekejap kemudian dari server sendiri (kampung.ts).
 */
import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Building2, ChevronRight, Dices, Globe, Image as Foto, LoaderCircle, LocateFixed, MapPin, Mountain, Navigation, Search, Signpost, Video, X, type LucideIcon } from 'lucide-react';
import { searchPlaces, type GeoResult } from '@/lib/geosearch';
import { IKON_KATEGORI, tulisKm } from './Baki';
import { useBahasa } from './bahasa';
import Gambar from './Gambar';
import { KURVA, PEGAS, berurutan } from './gerak';
import { EJAAN, cariKamera, cariKota, jarak, jenisKamera, judul, kotaDi, polos, rapikan, siapkanCari, type Dekat, type Indeks, type Kamera, type Tujuan } from './kamera';
import { bendera, kodeNegara, namaNegara } from './negara';
import { ramai } from './ramai';
import { cariTempat, inti, kameraDi, kategoriDari, kelasPersis, lengkapiKampung, mauJalan, rapi, siapkanTempat, tujuanKe, type JenisTempat, type KampungMentah, type Tempat } from './tempat';
import { KATEGORI, type Kategori } from './titik';

interface Props {
  ix: Indeks | null;
  pusat: { lat: number; lng: number } | null;
  /** Tengah peta bila pengunjung sedang melihat satu daerah, bukan seluruh dunia. */
  dekat: { lat: number; lng: number } | null;
  fokus: boolean;
  onPergi: (t: Tujuan) => void;
  onKat: (k: Kategori) => void;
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

/** Kamera hasil teratas, langsung di bawah namanya. Gambarnya menunggu ketikannya berhenti sebentar. */
const Cuplikan = memo(function Cuplikan({ daftar, kunci, onKamera }: { daftar: (Dekat & { nama?: string })[]; kunci: string; onKamera: (k: Kamera) => void }) {
  const { t, angka } = useBahasa();
  const [siap, setSiap] = useState(''), [rusak, setRusak] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => { const h = setTimeout(() => setSiap(kunci), 260); return () => clearTimeout(h); }, [kunci]);
  const gagal = useMemo(() => (id: string) => setRusak(r => new Set(r).add(id)), []);
  return (
    <motion.li className="cd-cuplikan" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={berurutan(1, 0.04)}>
      <ul>
        {daftar.filter(d => !rusak.has(String(d.kamera.id))).slice(0, 8).map(({ kamera: k, km, nama = judul(k) }) => (
          <li key={k.id}>
            <motion.button type="button" whileTap={{ scale: 0.96 }} transition={PEGAS.press} aria-label={t('buka', { x: nama })} onClick={() => onKamera(k)}>
              {siap === kunci ? <Gambar kamera={k} onRusak={gagal} /> : <span className="cd-gambar" />}
              <span className="cd-kartu-teks"><b>{nama}</b>{km >= 0.15 && <small>{tulisKm(km, angka)} km</small>}</span>
            </motion.button>
          </li>
        ))}
      </ul>
    </motion.li>
  );
});

const SEKALI = 60;
/** Selain ini: penanda tempat biasa. */
const IKON_JENIS: Partial<Record<JenisTempat, LucideIcon>> = { alam: Mountain, jalan: Signpost, gedung: Building2, simpang: IKON_KATEGORI.macet, belanja: IKON_KATEGORI.belanja, stasiun: IKON_KATEGORI.stasiun, wisata: IKON_KATEGORI.wisata };
/** Yang paling sering dicari orang Indonesia: tulisan di tombolnya, lalu kata yang dicari. */
const SERING = [['Puncak', 'puncak bogor'], ['Malioboro', 'malioboro'], ['Bandung', 'kota bandung'], ['Jakarta', 'jakarta pusat'], ['Bali', 'provinsi bali'], ['Malang', 'kota malang'], ['Semarang', 'simpang lima semarang'], ['Surabaya', 'kota surabaya']] as const;

export default function Jelajah({ ix, pusat, dekat, fokus, onPergi, onKat, onKamera, onDunia, onDekat, onAcak, onTutup }: Props) {
  const { t, bahasa, angka } = useBahasa();
  const [q, setQ] = useState('');
  const [negara, setNegara] = useState<string | null>(null);
  const [muat, setMuat] = useState(SEKALI);
  const cari = useDeferredValue(q.trim());
  /** Daftar daerah di Indonesia: diunduh sekali, biasanya sudah ada sebelum panel ini dibuka. */
  const [daerah, setDaerah] = useState<'muat' | 'siap' | 'gagal'>('muat');
  /** Enter yang ditekan sebelum hasilnya muncul; dijalankan begitu ada. */
  const [menunggu, setMenunggu] = useState('');
  const wadah = useRef<HTMLDivElement>(null), masukan = useRef<HTMLInputElement>(null), isi = useRef<HTMLDivElement>(null), ujung = useRef<HTMLLIElement>(null);

  // Saat itu juga, selagi masih di dalam ketukannya: hanya dengan begitu papan tik iPhone ikut terbuka.
  useLayoutEffect(() => { if (fokus) masukan.current?.focus({ preventScroll: true }); }, [fokus]);
  useEffect(() => { let hidup = true; siapkanTempat().then(() => { if (hidup) setDaerah('siap'); }, () => { if (hidup) setDaerah('gagal'); /* titik ramai dan pencarian daring tetap ada */ }); return () => { hidup = false; }; }, []);
  // Papan tik di HP menutupi separuh layar: panelnya mengecil supaya hasilnya tetap terlihat semua.
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const ukur = () => wadah.current?.style.setProperty('--cd-layar', `${Math.round(v.height)}px`);
    ukur(); v.addEventListener('resize', ukur);
    return () => v.removeEventListener('resize', ukur);
  }, []);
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
    if (!cari || negara) return null;
    const p = polos(cari), utama = bahasa === 'id' ? 'ID' : undefined;
    const daerahnya = cariTempat(ix, cari, 6, dekat), kota = ix ? cariKota(ix, cari, 5) : [];
    let kamera = ix ? cariKamera(ix, cari, 14, false, utama) : [];
    // "cctv macet puncak" tidak tertulis di nama kamera mana pun, "puncak" iya.
    if (ix && !kamera.length && inti(cari) !== p) kamera = cariKamera(ix, inti(cari), 14, false, utama);
    return {
      kat: kategoriDari(cari), daerah: daerahnya, kamera,
      negara: daftarNegara.filter(n => polos(n.nama).startsWith(p) || polos(n.label).startsWith(p) || polos(namaNegara(n.kode, 'en', n.label)).startsWith(p)).slice(0, 3),
      // Kota di Indonesia sudah diwakili daftar daerahnya.
      kota: daerahnya.length ? kota.filter(k => k.kunci !== 'ID') : kota,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `daerah`: daftarnya selesai diunduh
  }, [ix, cari, negara, daftarNegara, bahasa, dekat, daerah]);

  /** Desa, kampung, dan tempat alam dari server; `untuk` kata yang dijawabnya. */
  const [kampung, setKampung] = useState<{ untuk: string; isi: KampungMentah[] }>({ untuk: '', isi: [] });
  const dekatRef = useRef(dekat); dekatRef.current = dekat;
  useEffect(() => {
    if (negara || cari.length < 3) return;
    const c = new AbortController(), jawab = (isi: KampungMentah[]) => { if (!c.signal.aborted) setKampung({ untuk: cari, isi }); };
    const h = setTimeout(() => {
      const d = dekatRef.current;
      fetch(`/api/cd/daerah?q=${encodeURIComponent(cari)}${d ? `&lat=${d.lat.toFixed(1)}&lng=${d.lng.toFixed(1)}` : ''}`, { signal: c.signal })
        .then(r => (r.ok ? r.json() as Promise<{ hasil: KampungMentah[] }> : { hasil: [] })).then(j => jawab(j.hasil)).catch(() => jawab([]));
    }, 110);
    return () => { clearTimeout(h); c.abort(); };
  }, [cari, negara]);
  const kampungSiap = cari.length < 3 || kampung.untuk === cari, jalan = mauJalan(cari);
  // "jalan bandung" ada di Malang: kota yang senama belum tentu yang dimaksud.
  const sendiriPas = hasil?.daerah[0]?.persis === true && (!jalan || hasil.daerah[0].jenis === 'titik');
  const daerahnya = useMemo(() => {
    if (!hasil) return [];
    // Sambil menunggu jawaban huruf berikutnya, jawaban yang lama disaring sendiri: barisnya tidak berkedip.
    const p = inti(cari), isi = kampung.untuk === cari ? kampung.isi : cari.length < 3 ? [] : kampung.isi.filter(m => ` ${rapi(m.nama)}`.includes(` ${p}`)).map(({ persis: _, ...m }) => ({ ...m, ...(rapi(m.nama) === p && { persis: true as const }) }));
    const lain = lengkapiKampung(ix, isi, hasil.daerah, sendiriPas ? 3 : 6);
    const persis = [...hasil.daerah, ...lain].filter(t => t.persis).sort((a, b) => kelasPersis(a, jalan) - kelasPersis(b, jalan));
    return [...persis, ...hasil.daerah.filter(t => !t.persis), ...lain.filter(t => !t.persis)].slice(0, 8);
  }, [hasil, kampung, cari, ix, sendiriPas, jalan]);
  const teratas: Tempat | undefined = daerahnya[0];
  const cuplikan = useMemo(() => (ix && teratas ? kameraDi(ix, teratas, 14) : []), [ix, teratas]);
  const katDicari = hasil?.kat ?? null;
  const cuplikanKat = useMemo(() => (ix && katDicari && !teratas ? ramai(ix, katDicari, { dekat: null, buruk: () => false }).flatMap(b => (b.kamera ? [{ kamera: b.kamera, km: 0, nama: b.titik?.nama }] : [])).slice(0, 14) : []), [ix, katDicari, teratas]);
  // Sudah pasti yang dimaksud: tidak perlu ditanyakan lagi ke layanan peta, yang jawabannya bisa di benua lain.
  const pasti = bahasa === 'id' && (sendiriPas || cuplikanKat.length > 0);
  const cepat = useMemo(() => SERING.map(([teks, q]) => ({ teks, t: cariTempat(ix, q, 1)[0] as Tempat | undefined })).filter(c => c.t), [ix, daerah]); // eslint-disable-line react-hooks/exhaustive-deps

  const [tempat, setTempat] = useState<GeoResult[]>([]);
  /** Kata yang jawaban daringnya sudah lengkap. */
  const [terjawab, setTerjawab] = useState('');
  // Dari pandangan dunia, tempat di Indonesia lebih mungkin yang dimaksud pembaca Indonesia.
  const acuan = useRef(pusat); acuan.current = dekat ?? (bahasa === 'id' ? { lat: -6.9, lng: 110 } : pusat);
  useEffect(() => {
    if (cari.length < 3 || negara || pasti) { setTempat([]); return; }
    const c = new AbortController();
    const h = setTimeout(() => { searchPlaces(EJAAN[polos(cari).trim()] ?? cari, acuan.current, c.signal, r => setTempat(r.slice(0, 8))).then(r => setTempat(r.slice(0, 8))).catch(() => {}).finally(() => { if (!c.signal.aborted) setTerjawab(cari); }); }, 240);
    return () => { clearTimeout(h); c.abort(); };
  }, [cari, negara, pasti]);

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

  /** Baris pertama untuk kata yang sedang tertulis; kosong selama hasilnya belum sampai, kecuali `seadanya`. */
  const pertama = (seadanya = false) => {
    const el = isi.current?.querySelector<HTMLElement>('[data-untuk]');
    return el?.dataset.untuk === q.trim() && (seadanya || (daerah !== 'muat' && el.dataset.lengkap)) ? el.querySelector<HTMLButtonElement>('[data-hasil]') : null;
  };
  const pertamaRef = useRef(pertama); pertamaRef.current = pertama;
  useEffect(() => {
    if (!menunggu) return;
    if (menunggu !== q.trim()) { setMenunggu(''); return; }
    const h = setInterval(() => { const b = pertamaRef.current(); if (b) { clearInterval(h); setMenunggu(''); b.click(); } }, 50), akhir = setTimeout(() => { setMenunggu(''); pertamaRef.current(true)?.click(); }, 5000);
    return () => { clearInterval(h); clearTimeout(akhir); };
  }, [menunggu, q]);
  const tombol = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    const baris = [...(isi.current?.querySelectorAll<HTMLButtonElement>('[data-hasil]') ?? [])];
    const di = baris.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Enter') { if (document.activeElement === masukan.current && q.trim()) { e.preventDefault(); const b = pertama(); if (b) b.click(); else setMenunggu(q.trim()); } return; }
    e.preventDefault();
    const ke = di + (e.key === 'ArrowDown' ? 1 : -1);
    if (ke < 0) masukan.current?.focus(); else baris[Math.min(ke, baris.length - 1)]?.focus();
  };

  let i = 0;
  const luar = hasil ? tempat.filter(p => !daerahnya.some(d => polos(d.nama) === polos(p.name) && jarak(d.lat, d.lng, p.lat, p.lng) < 12)).slice(0, 5) : [];
  // Tebakan ejaan kalah dari tempat yang memang bernama begitu; kata pendek terlalu mudah mirip ("mekah" dengan Pal Merah).
  const luarPas = teratas?.kira === true && teratas.jenis !== 'titik' && luar.some(p => cari.length < 7 || polos(p.name) === polos(cari));
  const kosong = hasil && !hasil.kat && !daerahnya.length && !hasil.negara.length && !hasil.kota.length && !hasil.kamera.length && !luar.length;
  const masihMencari = kosong && (daerah === 'muat' || !kampungSiap || (cari.length > 2 && terjawab !== cari));
  // Nama yang hanya mirip tidak mendahului kota atau negara yang memang bernama begitu ("London", "Paris").
  const dunia = hasil && teratas && !sendiriPas && (hasil.negara.length > 0 || hasil.kota.some(k => teratas.kira || polos(k.nama) === polos(cari)));
  const jumlahDi = (d: Tempat) => (d.jumlah ? t('nKamera', { n: angka(d.jumlah) }) : d.km < 60 ? t('terdekatKm', { n: tulisKm(d.km, angka) }) : ix ? t('belumAdaKamera') : '');
  // Enter menunggu jawaban yang lebih pasti selama yang ada baru tebakan ejaan; titik ramai cukup pasti ("gafog").
  const lengkap = sendiriPas || (kampungSiap && (!teratas?.kira || teratas.jenis === 'titik' || terjawab === cari || cari.length < 3));
  const bagianLuar = luar.length > 0 && <div key="luar"><h3>{t('tempat')}</h3><ul>{luar.map(p => <Baris key={`${p.name}${p.lat}${p.lng}`} i={i++} ikon={<Navigation aria-hidden />} nama={p.name} bawah={p.context} onClick={() => onPergi(tujuanKe(ix, { lat: p.lat, lng: p.lng, zoom: 13, nama: p.name }))} />)}</ul></div>;
  const bagianDaerah = daerahnya.length > 0 && (
    <div key="daerah"><h3>{t('daerah')}</h3><ul>{daerahnya.flatMap((d, u) => {
      const Ikon = d.kat ? IKON_KATEGORI[d.kat] : IKON_JENIS[d.jenis] ?? MapPin, kunci = `${d.nama}|${d.lat}`;
      const baris = <Baris key={kunci} i={i++} ikon={<Ikon className={d.kat ? 'cd-aksen' : undefined} aria-hidden />} nama={d.nama} bawah={d.bawah} angka={jumlahDi(d)} onClick={() => onPergi(tujuanKe(ix, d))} />;
      return u === 0 && cuplikan.length > 0 ? [baris, <Cuplikan key={`c${kunci}`} kunci={kunci} daftar={cuplikan} onKamera={onKamera} />] : [baris];
    })}</ul></div>
  );
  const bagianDunia = hasil && (
    <div key="dunia">
      {hasil.negara.length > 0 && <><h3>{t('negara')}</h3><ul>{hasil.negara.map(n => <Baris key={n.label} i={i++} ikon={<Bendera kode={n.kode} />} nama={n.nama} angka={angka(n.jumlah)} lanjut onClick={() => pindah(n.label)} />)}</ul></>}
      {hasil.kota.length > 0 && <><h3>{t('kota')}</h3><ul>{hasil.kota.map(k => <Baris key={k.kunci + k.nama} i={i++} ikon={<MapPin aria-hidden />} nama={k.nama} bawah={namaNegara(kodeNegara(k.kunci), bahasa, k.kunci)} angka={angka(k.jumlah)} onClick={() => onPergi(k)} />)}</ul></>}
    </div>
  );
  return (
    <div ref={wadah} className="cd-jelajah" onKeyDown={tombol}>
      <div className="cd-cari">
        {menunggu ? <LoaderCircle className="cd-putar" aria-hidden /> : <Search aria-hidden />}
        <input ref={masukan} type="search" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} value={q} onChange={e => setQ(e.target.value)} placeholder={kini ? `${t('kota')} · ${kini.nama}` : t('cari')} aria-label={t('cari')} />
        {q ? <button type="button" className="cd-ikon" aria-label={t('bersihkan')} onClick={() => { setQ(''); masukan.current?.focus(); }}><X aria-hidden /></button>
          : <button type="button" className="cd-ikon" aria-label={t('tutup')} onClick={onTutup}><X aria-hidden /></button>}
      </div>
      <div ref={isi} className="cd-jelajah-isi" onTouchMove={() => { if (document.activeElement === masukan.current) masukan.current?.blur(); }}>
        <AnimatePresence mode="wait" initial={false}>
          {kini ? (
            <motion.div key={`n${kini.label}`} data-untuk={cari} data-lengkap initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0, transition: PEGAS.panel }} exit={{ opacity: 0, x: 16, transition: { duration: 0.12, ease: KURVA.in } }}>
              <div className="cd-negara-kepala">
                <button type="button" className="cd-ikon" aria-label={t('kembali')} onClick={() => pindah(null)}><ArrowLeft aria-hidden /></button>
                <Bendera kode={kini.kode} /><h3>{kini.nama}<small>{angka(kini.jumlah)} {t('kamera')}</small></h3>
              </div>
              <ul>{kota.slice(0, muat).map((k, n) => <Baris key={k.nama} i={n} ikon={<MapPin aria-hidden />} nama={k.nama} angka={angka(k.jumlah)} bawah={k.video ? `${angka(k.video)} ${t('video').toLowerCase()}` : undefined} onClick={() => onPergi(k)} />)}
                {kota.length > muat && <li ref={ujung} className="cd-ujung" aria-hidden />}</ul>
            </motion.div>
          ) : hasil ? (
            <motion.div key="hasil" data-untuk={cari} data-lengkap={lengkap || undefined} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.14 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
              {hasil.kat && (() => { const k = hasil.kat, Ikon = IKON_KATEGORI[k]; return <ul><Baris i={i++} ikon={<Ikon className="cd-aksen" aria-hidden />} nama={t(k)} bawah={t('ramaiJudul')} lanjut onClick={() => onKat(k)} />{cuplikanKat.length > 0 && <Cuplikan kunci={k} daftar={cuplikanKat} onKamera={onKamera} />}</ul>; })()}
              {luarPas && bagianLuar}
              {dunia ? [bagianDunia, bagianDaerah] : [bagianDaerah, bagianDunia]}
              {hasil.kamera.length > 0 && <><h3>{t('hasilKamera')}</h3><ul>{hasil.kamera.map(k => <Baris key={k.id} i={i++} ikon={jenisKamera(k) === 'video' ? <Video className="cd-ik-video" aria-hidden /> : <Foto className="cd-aksen" aria-hidden />} nama={judul(k)} bawah={[rapikan(k.city || ''), namaNegara(kodeNegara(k.country), bahasa, k.country)].filter(Boolean).join(', ')} onClick={() => onKamera(k)} />)}</ul></>}
              {!luarPas && bagianLuar}
              {masihMencari ? <p className="cd-tanpa-hasil" role="status"><LoaderCircle className="cd-putar" aria-hidden />{t('mencari', { x: cari })}</p>
                : kosong && <p className="cd-tanpa-hasil"><b>{t('tidakAda', { x: cari })}</b>{t('tidakAdaSaran')}</p>}
            </motion.div>
          ) : (
            <motion.div key="awal" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0, transition: PEGAS.panel }} exit={{ opacity: 0, x: -12, transition: { duration: 0.12, ease: KURVA.in } }}>
              <h3>{t('ramaiJudul')}</h3>
              <div className="cd-ramai">{KATEGORI.map((k, u) => { const Ikon = IKON_KATEGORI[k]; return <motion.button key={k} type="button" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: berurutan(u, 0.05) }} whileTap={{ scale: 0.95 }} transition={PEGAS.press} onClick={() => onKat(k)}><Ikon aria-hidden />{t(k)}</motion.button>; })}</div>
              <div className="cd-sering" role="group" aria-label={t('sering')}>{cepat.map(({ teks, t: d }) => <button key={teks} type="button" onClick={() => onPergi(tujuanKe(ix, { ...d!, nama: teks }))}>{teks}</button>)}</div>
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
