'use client';
/**
 * CCTV Dunia: tampilan di atas OSIRIS. Dipasang satu kali di akhir halaman utama OSIRIS (lihat lapisan/tambalan.mjs) dan
 * bekerja lewat keadaan yang sudah ada di sana: data kamera, pusat peta, dan dinding kamera. Tidak menyalin fungsi OSIRIS.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Cctv, Dices, Globe, Info, LocateFixed } from 'lucide-react';
import { placeAt, type PlaceName } from '@/lib/geosearch';
import Baki, { type Ragam } from './Baki';
import BilahHp, { PilihBahasa, type PanelHp } from './BilahHp';
import { useBahasa } from './bahasa';
import { ambilBingkai } from './bingkai';
import { KURVA, PEGAS } from './gerak';
import Jelajah from './Jelajah';
import { acak, buatIndeks, hitungDalam, idYouTube, judul, pendaratan, pilihanHari, rapikan, sumberGambar, terdekat, type Bingkai, type Dekat, type Kamera, type Tujuan } from './kamera';
import { useMorf, type Kotak } from './Morf';
import { namaNegara } from './negara';
import { Sorot, aturRuang, dandani, ketukRamah, lihatDunia, putarBumi, terbang, usePeta, type Ruang } from './peta';
import Pulau, { type Keadaan } from './Pulau';
import { pasangRecon } from './recon';
import Tentang from './Tentang';
import { useTerjemahan } from './terjemah';

export { useLapisanCd } from './lapisan';

type Titik = { lat: number; lng: number };
interface Pusat extends Titik { bounds?: Bingkai }

export interface CctvDuniaProps {
  kamera?: Kamera[];
  pusat: Pusat | null;
  zoom: number;
  satelit: boolean;
  terbangKe: (l: { lat: number; lng: number; zoom?: number; duration?: number; ts: number }) => void;
  dinding: { id: string; lat?: number; lng?: number }[];
  buka: (k: Kamera[], beriTempat?: boolean) => void;
  tutup: (id: string) => void;
  takMuat: { text: string; ts: number } | null;
  hp: boolean;
  tampil: boolean;
  panelHp: PanelHp;
  setPanelHp: (p: PanelHp) => void;
  rute: boolean;
  setRute: (b: boolean) => void;
  navigasi: boolean;
  cariAsli: boolean;
  setCariAsli: (b: boolean) => void;
}

/* OSIRIS menebak kota pengunjung lalu terbang ke sana. Di sini yang tampil lebih dulu seluruh dunia, jadi penerbangan itu ditahan;
   ke tempat pengunjung lewat tombol "Dekat saya". */
let terpasang = false;
export const cdMendarat = (_rumah: Titik) => terpasang;

/** Di bawah zoom ini yang tampil seluruh bumi, bukan satu tempat. */
const DUNIA = 4;
const TINGGI = { besar: { buka: 206, tutup: 56 }, pendek: { buka: 158, tutup: 56 }, gepeng: { buka: 158, tutup: 56 }, hp: { buka: 166, tutup: 50 }, rebah: { buka: 98, tutup: 50 } } as const;
/** Navigasi di HP, dan baris status OSIRIS di komputer (tidak ada di layar yang sangat rendah). */
const NAV = 62, NAV_REBAH = 46, BARIS_STATUS = 28;
const kunciBaki = 'cctv-dunia.baki';

/** Satu kamera yang benar-benar sedang menyala, dicoba paling banyak enam kali. */
async function kameraHidup(ix: ReturnType<typeof buatIndeks>): Promise<Kamera | null> {
  let terakhir: Kamera | null = null;
  for (let i = 0; i < 6; i++) {
    const k = acak(ix);
    if (!k) return null;
    terakhir = k;
    const yt = idYouTube(k), s = sumberGambar(k);
    try {
      if (yt) {
        const g = new Image(); g.src = s.foto!;
        await g.decode();
        if (g.naturalWidth > 120) return k;
      } else if (s.video?.jenis === 'hls') { await ambilBingkai(s.video.url); return k; }
      else if (k.stream_type !== 'iframe') return k;
    } catch { /* siaran ini sedang mati: undi lagi */ }
  }
  return terakhir;
}

const Isi = memo(function Isi({ kamera, pusat, zoom, satelit, terbangKe, dinding, buka, tutup, takMuat, hp, tampil, panelHp, setPanelHp, rute, setRute, navigasi, cariAsli, setCariAsli }: CctvDuniaProps) {
  const { t, bahasa } = useBahasa();
  useTerjemahan(bahasa);
  const peta = usePeta();
  const ix = useMemo(() => (kamera?.length ? buatIndeks(kamera) : null), [kamera]);

  const [jelajah, setJelajah] = useState(false);
  const [tentang, setTentang] = useState(false);
  const [lembar, setLembar] = useState(false);
  const [video, setVideo] = useState(false);
  const [bakiBuka, setBakiBuka] = useState(true);
  const [rusak, setRusak] = useState<ReadonlyMap<string, number>>(new Map());
  const [kabar, setKabar] = useState<{ teks: string; awas?: boolean; lama?: number } | null>(null);
  const [tujuan, setTujuan] = useState<Tujuan | null>(null);
  const [mengundi, setMengundi] = useState(false);

  useEffect(() => { try { if (localStorage.getItem(kunciBaki) === '0') setBakiBuka(false); } catch { /* penyimpanan diblokir */ } }, []);
  const aturBaki = useCallback((b: boolean) => { setBakiBuka(b); try { localStorage.setItem(kunciBaki, b ? '1' : '0'); } catch { /* penyimpanan diblokir */ } }, []);
  useEffect(() => { document.documentElement.lang = bahasa; }, [bahasa]);
  useEffect(pasangRecon, []);

  useEffect(() => { if (!kabar) return; const h = setTimeout(() => setKabar(null), kabar.lama ?? 2600); return () => clearTimeout(h); }, [kabar]);
  const takMuatTs = takMuat?.ts;
  useEffect(() => { if (takMuatTs) setKabar({ teks: t('penuh', { n: 8 }), awas: true }); }, [takMuatTs, t]);

  /* ── Ruang: berapa bagian bawah layar yang tertutup. Peta dan alat OSIRIS ikut bergeser. ── */
  // Layar rendah: laptop di dalam peramban ("pendek", lalu "gepeng"), dan HP yang dimiringkan ("rebah").
  const [rendah, setRendah] = useState<'pendek' | 'gepeng' | 'rebah' | null>(null);
  useEffect(() => {
    const semua = [499, 580, 760].map(t => window.matchMedia(`(max-height: ${t}px)`));
    const ukur = () => setRendah((['rebah', 'gepeng', 'pendek'] as const)[semua.findIndex(m => m.matches)] ?? null);
    ukur(); semua.forEach(m => m.addEventListener('change', ukur));
    return () => semua.forEach(m => m.removeEventListener('change', ukur));
  }, []);
  const rebah = rendah === 'rebah';
  const ukuran = TINGGI[rebah ? 'rebah' : hp ? 'hp' : rendah ?? 'besar'];
  const lipat = hp && (panelHp !== null || navigasi);
  const tinggiBaki = lipat ? 0 : bakiBuka ? ukuran.buka : ukuran.tutup;
  const nav = hp ? (rebah ? NAV_REBAH : NAV) : rebah || rendah === 'gepeng' ? 0 : BARIS_STATUS;
  const adaDinding = dinding.length > 0;
  const ruang = useMemo<Ruang>(() => ({
    top: 56, left: 0, bottom: Math.min(tinggiBaki + nav + (hp && !rebah && adaDinding ? 300 : 0), 620),
    right: !adaDinding || typeof window === 'undefined' ? 0 : rebah ? Math.min(468, window.innerWidth * 0.58) : !hp && window.innerWidth > 1100 ? 500 : 0,
  }), [tinggiBaki, nav, hp, rebah, adaDinding]);
  const ruangRef = useRef(ruang); ruangRef.current = ruang;
  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty('--cd-baki', `${tinggiBaki}px`); s.setProperty('--cd-nav', `${nav}px`);
  }, [tinggiBaki, nav]);
  const oiHp = panelHp === 'oi';
  useEffect(() => {
    // Selama panel OI di HP terbuka, OSIRIS yang mengatur ruang petanya.
    if (!peta || !tampil || oiHp) return;
    let lepas = () => {};
    const h = setTimeout(() => { lepas = aturRuang(peta, ruang); }, 60);
    return () => { clearTimeout(h); lepas(); };
  }, [peta, tampil, ruang, oiHp]);

  /* ── Peta: warna titik, penanda sorot, ketukan yang meleset sedikit. ── */
  const sorot = useRef<Sorot | null>(null);
  const bukaRef = useRef(buka); bukaRef.current = buka;
  useEffect(() => {
    if (!peta) return;
    const rias = () => dandani(peta);
    // OSIRIS memberi warnanya sendiri sesaat setelah peta siap: rias sesudahnya.
    const h = [setTimeout(rias, 0), setTimeout(rias, 400)];
    peta.once('idle', rias);
    const s = new Sorot(peta); sorot.current = s;
    const lepas = ketukRamah(peta, (sifat, lng, lat) => bukaRef.current([{ ...(sifat as unknown as Kamera), id: String(sifat.id), lng, lat }]));
    return () => { h.forEach(clearTimeout); lepas(); s.hapus(); sorot.current = null; };
  }, [peta]);
  const onSorot = useCallback((k: Kamera | null) => { void sorot.current?.ke(k); }, []);

  /* ── Terbang ── */
  const terakhirDituju = useRef<Tujuan | null>(null);
  const pergi = useCallback((ke: Tujuan) => {
    terakhirDituju.current = ke;
    setTujuan(ke); setJelajah(false); setLembar(false);
    if (peta) terbang(peta, ke, ruangRef.current);
    else terbangKe({ lat: ke.lat, lng: ke.lng, zoom: ke.zoom, ts: Date.now() });
  }, [peta, terbangKe]);
  const keDunia = useCallback(() => {
    setTujuan(null); setJelajah(false); setLembar(false);
    if (peta) lihatDunia(peta, ruangRef.current);
  }, [peta]);
  useEffect(() => { setTujuan(null); }, [pusat]);

  /* ── Pembuka: seluruh dunia, berputar pelan satu kali atau sampai layar disentuh. ── */
  useEffect(() => { terpasang = true; return () => { terpasang = false; }; }, []);
  const disentuh = useRef(false), dibuka = useRef(false);
  useEffect(() => {
    if (!peta || dibuka.current) return;
    dibuka.current = true;
    if (peta.getZoom() < DUNIA) lihatDunia(peta, ruangRef.current, true);
  }, [peta]);
  useEffect(() => {
    if (!peta || !tampil || disentuh.current) return;
    let berhenti = () => {};
    const putar = () => { if (!disentuh.current && peta.getZoom() < DUNIA) berhenti = putarBumi(peta); };
    const mulai = setTimeout(() => { if (peta.isMoving()) peta.once('moveend', putar); else putar(); }, 700);
    const sentuh = () => { disentuh.current = true; clearTimeout(mulai); berhenti(); };
    const jenis = ['pointerdown', 'wheel', 'keydown'] as const, cara = { once: true, passive: true, capture: true };
    jenis.forEach(j => window.addEventListener(j, sentuh, cara));
    return () => { clearTimeout(mulai); berhenti(); jenis.forEach(j => window.removeEventListener(j, sentuh, cara)); };
  }, [peta, tampil]);

  /* ── Tempat dan jumlah di layar ── */
  const [tempat, setTempat] = useState<PlaceName | null | undefined>(undefined);
  const dunia = zoom < DUNIA;
  useEffect(() => {
    if (!pusat || dunia) { setTempat(undefined); return; }
    let hidup = true;
    const tanya = () => { placeAt(pusat.lat, pusat.lng).then(p => { if (hidup) setTempat(p); }).catch(() => {}); };
    // Nama tempat yang baru dituju sudah diketahui: daftar nama tempat (1,4 MB) menunggu sampai gambar kameranya tampil.
    const m = terakhirDituju.current, disana = m !== null && Math.abs(pusat.lat - m.lat) + Math.abs(pusat.lng - m.lng) < 0.3;
    terakhirDituju.current = null;
    if (disana) setTempat({ city: m.nama, label: m.nama }); else tanya();
    const h = disana ? setTimeout(tanya, 4000) : undefined;
    return () => { hidup = false; clearTimeout(h); };
  }, [pusat, dunia]);
  const diLayar = useMemo(() => (ix && pusat?.bounds && !dunia ? hitungDalam(ix, pusat.bounds) : ix?.semua.length ?? 0), [ix, pusat, dunia]);

  /* ── Deretan kamera ── */
  // Kamera tanpa gambar minggir dari deretan, lalu dicoba lagi lima menit kemudian.
  const onRusak = useCallback((id: string) => setRusak(r => new Map(r).set(id, Date.now())), []);
  const { daftar, ragam } = useMemo((): { daftar: Dekat[]; ragam: Ragam } => {
    if (!ix) return { daftar: [], ragam: 'pilihan' };
    const batas = Date.now() - 300_000, baik = (d: Dekat[], n: number) => d.filter(x => (rusak.get(x.kamera.id) ?? 0) < batas).slice(0, n);
    const acuan = tujuan ?? pusat;
    if (!acuan || (tujuan ? tujuan.zoom : zoom) < DUNIA) return { daftar: baik(pilihanHari(ix, 60), 20), ragam: 'pilihan' };
    const sekitar = baik(terdekat(ix, acuan.lat, acuan.lng, 90, { bingkai: tujuan ? undefined : pusat?.bounds, video }), 24);
    if (sekitar.length) return { daftar: sekitar, ragam: 'sekitar' };
    return { daftar: baik(terdekat(ix, acuan.lat, acuan.lng, 40, { video }), 12), ragam: 'terdekat' };
  }, [ix, pusat, tujuan, zoom, video, rusak]);

  /* ── Membuka kamera ── */
  const ids = useMemo(() => dinding.map(d => String(d.id)), [dinding]);
  const terbuka = useMemo(() => new Set(ids), [ids]);
  // Letak kamera di layar: penampil mekar dari titiknya di peta, dan kembali ke sana.
  const letak = useRef(new Map<string, Titik>());
  useMemo(() => { for (const d of dinding) if (Number.isFinite(d.lat) && Number.isFinite(d.lng)) letak.current.set(String(d.id), { lat: d.lat!, lng: d.lng! }); }, [dinding]);
  const titik = useCallback((id: string): Kotak | null => {
    const p = letak.current.get(id);
    if (!peta || !p || peta.getZoom() < DUNIA || peta.isMoving()) return null;
    const { x, y } = peta.project([p.lng, p.lat]);
    return x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight ? { left: x - 14, top: y - 10, width: 28, height: 20 } : null;
  }, [peta]);
  const { berangkat, lapis } = useMorf(ids, titik);
  const bukaKamera = useCallback((k: Kamera, el: HTMLElement | null, tambah: boolean) => {
    const id = String(k.id);
    if (ids.includes(id)) { tutup(id); return; }
    if (el) berangkat(id, el);
    // Satu penampil terbuka: isinya ditukar. Berdampingan hanya lewat tombol tambah.
    if (!tambah && ids.length === 1) tutup(ids[0]);
    buka([{ ...k, type: 'cctv' } as Kamera]);
  }, [ids, tutup, buka, berangkat]);
  const ragamRef = useRef(ragam); ragamRef.current = ragam;
  const onBuka = useCallback((k: Kamera, el: HTMLElement) => {
    const jauh = ragamRef.current !== 'sekitar' && !ids.includes(String(k.id));
    bukaKamera(k, el, false);
    if (jauh) pergi({ lat: k.lat, lng: k.lng, zoom: 11, nama: rapikan(k.city || '') || judul(k) });
  }, [bukaKamera, pergi, ids]);
  const onTambah = useCallback((k: Kamera, el: HTMLElement) => bukaKamera(k, el, true), [bukaKamera]);
  const keKamera = useCallback((k: Kamera) => {
    pergi({ lat: k.lat, lng: k.lng, zoom: 13, nama: rapikan(k.city || '') || judul(k) });
    if (!ids.includes(String(k.id))) bukaKamera(k, null, false);
  }, [pergi, bukaKamera, ids]);

  const onAcak = useCallback(async () => {
    if (!ix || mengundi) return;
    setMengundi(true); setJelajah(false);
    const k = await kameraHidup(ix);
    setMengundi(false);
    if (k) keKamera(k);
  }, [ix, mengundi, keKamera]);

  const onDekat = useCallback(() => {
    setJelajah(false);
    const ke = (p: Titik) => { const d = ix && pendaratan(ix, p.lat, p.lng); if (d) pergi(d); else setKabar({ teks: t('gagalMuat'), awas: true }); };
    // Izin lokasi ditolak: kotanya ditebak dari alamat IP.
    const tanpa = () => fetch('/api/geo').then(r => r.json()).then((g: { status?: string; lat?: number; lon?: number }) => {
      if (g.status !== 'success' || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) throw new Error('tidak ketemu');
      ke({ lat: g.lat!, lng: g.lon! });
    }).catch(() => setKabar({ teks: t('lokasiDitolak'), awas: true }));
    if (!navigator.geolocation) { void tanpa(); return; }
    setKabar({ teks: t('mencariLokasi'), lama: 9000 });
    navigator.geolocation.getCurrentPosition(p => { setKabar(null); ke({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => { setKabar(null); void tanpa(); }, { maximumAge: 600_000, timeout: 8000 });
  }, [ix, pergi, t]);

  // Tautan ke satu kamera: ?kamera=<id>
  const tautan = useRef<string | null>(null);
  useEffect(() => { tautan.current = new URLSearchParams(window.location.search).get('kamera'); }, []);
  useEffect(() => {
    if (!ix || !tampil || !tautan.current) return;
    const k = ix.semua.find(x => String(x.id) === tautan.current);
    tautan.current = null;
    if (k) { disentuh.current = true; keKamera(k); }
  }, [ix, tampil, keKamera]);

  /* ── Pencarian: satu pintu. Tombol dan pintasan pencarian OSIRIS membuka Jelajah. ── */
  useEffect(() => { if (cariAsli) { setCariAsli(false); setJelajah(true); } }, [cariAsli, setCariAsli]);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (['INPUT', 'TEXTAREA'].includes(el?.tagName ?? '') || el?.isContentEditable) return;
      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); setJelajah(true); }
      // "R" milik OSIRIS terbang ke zoom yang tetap; di sini ke zoom yang pas dengan layarnya.
      else if (e.key === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented) setTimeout(keDunia, 60);
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [keDunia]);
  // Esc menutup kamera yang terakhir dibuka. Dari layar penuh, OSIRIS lebih dulu mengembalikannya ke samping peta.
  const esc = useRef(() => {});
  esc.current = () => { const id = ids.at(-1); if (id) tutup(id); };
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement | null)?.tagName ?? '')) return;
      // Grafik $OSIRIS tidak punya jalan keluar lewat papan tik.
      const grafik = document.querySelector<HTMLElement>('main > .status-bar-desktop > .fixed.inset-0');
      if (grafik) { e.stopPropagation(); grafik.click(); return; }
      // Dilihat paling awal, sebelum panel lain menutup dirinya karena tombol yang sama.
      if (document.querySelector(".cd-lapis [role='dialog'], main > .status-bar-desktop [role='menu'], body > .fixed.inset-4, main > [style*='--wall-w']:is(.inset-2, .md\\:w-auto)")) return;
      setTimeout(() => { if (!e.defaultPrevented) esc.current(); }, 0);
    };
    window.addEventListener('keydown', tekan, true);
    return () => window.removeEventListener('keydown', tekan, true);
  }, []);
  const tutupTentang = useCallback(() => setTentang(false), []);
  const tutupJelajah = useCallback(() => setJelajah(false), []);

  const namaTempat = tempat === undefined ? '' : tempat === null ? t('laut')
    : (zoom >= 8.2 ? tempat.city : zoom >= 6.2 ? tempat.state : '') || namaNegara(tempat.countryCode ?? null, bahasa, tempat.country) || tempat.city || t('laut');
  const keadaan: Keadaan = !tampil ? { jenis: 'merek' }
    : kabar ? { jenis: 'kabar', ...kabar }
      : !ix || mengundi ? { jenis: 'memuat' }
        : tujuan ? { jenis: 'menuju', nama: tujuan.nama }
          : dunia || !namaTempat ? { jenis: 'dunia', n: ix.semua.length, negara: ix.jumlahNegara }
            : { jenis: 'tempat', nama: namaTempat, n: diLayar };

  const sembunyiPulau = hp && (rute || navigasi);
  return (
    <MotionConfig reducedMotion="user">
      <div className="cd-lapis" data-hp={hp || undefined} data-siap={tampil || undefined}>
        <AnimatePresence>
          {!tampil && <motion.div key="intro" className="cd-intro" exit={{ opacity: 0, transition: { duration: 0.55, ease: KURVA.std } }} aria-hidden />}
        </AnimatePresence>
        <i className="cd-atas" aria-hidden />

        <motion.button type="button" className="cd-merek" initial={false} animate={tampil && !sembunyiPulau ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }} transition={{ ...PEGAS.panel, delay: tampil ? 0.25 : 0 }} whileTap={{ scale: 0.97 }} onClick={() => setTentang(true)} aria-label={t('tentangJudul')}>
          <span className="cd-merek-ikon"><Cctv aria-hidden /></span>
          <span className="cd-merek-teks"><b>CCTV Dunia</b><small>{t('oleh')}</small></span>
        </motion.button>

        <motion.div className="cd-kanan" initial={false} animate={tampil && !sembunyiPulau ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }} transition={{ ...PEGAS.panel, delay: tampil ? 0.3 : 0 }}>
          {hp ? (
            // Dari jauh menuju tempat pengunjung, dari dekat kembali ke seluruh dunia.
            <button type="button" className="cd-bulat" aria-label={t(dunia ? 'dekatSaya' : 'seluruhDunia')} title={t(dunia ? 'dekatSaya' : 'seluruhDunia')} onClick={dunia ? onDekat : keDunia}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={dunia ? 'dekat' : 'dunia'} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.12 } }} transition={PEGAS.swap}>{dunia ? <LocateFixed aria-hidden /> : <Globe aria-hidden />}</motion.span>
              </AnimatePresence>
            </button>
          ) : (
            <>
              <motion.button type="button" className="cd-tombol" whileTap={{ scale: 0.96 }} transition={PEGAS.press} onClick={() => void onAcak()} disabled={!ix || mengundi}><Dices aria-hidden className={mengundi ? 'cd-guling' : undefined} />{t('acak')}</motion.button>
              <button type="button" className="cd-bulat" aria-label={t('seluruhDunia')} title={t('seluruhDunia')} onClick={keDunia}><Globe aria-hidden /></button>
              <button type="button" className="cd-bulat" aria-label={t('dekatSaya')} title={t('dekatSaya')} onClick={onDekat}><LocateFixed aria-hidden /></button>
              <PilihBahasa />
              <button type="button" className="cd-bulat" aria-label={t('tentang')} title={t('tentang')} onClick={() => setTentang(true)}><Info aria-hidden /></button>
            </>
          )}
        </motion.div>

        <Pulau keadaan={keadaan} intro={!tampil} sembunyi={sembunyiPulau} terbuka={jelajah} setTerbuka={setJelajah}
          panel={<Jelajah ix={ix} pusat={pusat} hp={hp} onPergi={pergi} onKamera={keKamera} onDunia={keDunia} onDekat={onDekat} onAcak={() => void onAcak()} onTutup={tutupJelajah} />} />

        <motion.div className="cd-bawah" initial={false} animate={tampil && !lipat ? { opacity: 1, y: 0 } : { opacity: 0, y: 60 }} transition={tampil && !lipat ? { ...PEGAS.expand, delay: 0.1 } : { duration: 0.18, ease: KURVA.in }} data-lipat={lipat || undefined}>
          <Baki daftar={daftar} ragam={ragam} memuat={!ix} hp={hp} buka={bakiBuka} setBuka={aturBaki} video={video} setVideo={setVideo} terbuka={terbuka} jumlah={dunia ? 0 : diLayar} onBuka={onBuka} onTambah={onTambah} onRusak={onRusak} onSorot={onSorot} />
        </motion.div>

        <p className="cd-kredit">{satelit
          ? <a href="https://www.esri.com" target="_blank" rel="noopener noreferrer">© Esri, Maxar, Earthstar Geographics</a>
          : <><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a></>}</p>

        {hp && tampil && (
          <BilahHp aktif={jelajah ? 'jelajah' : panelHp === 'layers' ? 'lapisan' : rute || navigasi ? 'rute' : mengundi ? 'acak' : null} navigasi={navigasi} lembar={lembar} setLembar={setLembar}
            onTentang={() => setTentang(true)} onPanel={p => { setJelajah(false); setPanelHp(p); }} onPeta={() => { setJelajah(false); setPanelHp(null); if (rute) setRute(false); }}
            onTombol={id => {
              if (id === 'acak') { setPanelHp(null); void onAcak(); return; }
              if (id === 'jelajah') { setPanelHp(null); setJelajah(!jelajah); return; }
              setJelajah(false);
              if (id === 'lapisan') setPanelHp(panelHp === 'layers' ? null : 'layers');
              else { setPanelHp(null); setRute(!rute); }
            }} />
        )}

        {lapis}
        <AnimatePresence>{tentang && <Tentang key="tentang" jumlah={ix?.semua.length ?? 0} negara={ix?.jumlahNegara ?? 0} onTutup={tutupTentang} />}</AnimatePresence>
      </div>
    </MotionConfig>
  );
});

/** Zoom berubah puluhan kali per detik saat peta digeser; tampilan hanya perlu tahu nilainya saat peta berhenti. */
export default function CctvDunia({ zoom, ...sisa }: CctvDuniaProps) {
  const kini = useRef(zoom); kini.current = zoom;
  const [diam, setDiam] = useState(zoom);
  useEffect(() => { setDiam(kini.current); }, [sisa.pusat]);
  return <Isi {...sisa} zoom={diam} />;
}
