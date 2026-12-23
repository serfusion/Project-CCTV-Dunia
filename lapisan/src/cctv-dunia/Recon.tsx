'use client';
/**
 * RECON di balik password. Komponen inilah yang dipasang di halaman OSIRIS, bukan panelnya langsung (tambalan "kunci RECON"):
 * selama terkunci yang tampil hanya kotak passwordnya, dan kode panelnya baru diunduh saat passwordnya dikirim. Kotak yang sama
 * lalu membesar menjadi panelnya. Passwordnya diperiksa server; yang menjaga datanya middleware.ts, bukan berkas ini.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentType, type FormEvent } from 'react';
import { AnimatePresence, MotionConfig, animate, motion, useReducedMotion } from 'framer-motion';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, LockKeyholeOpen } from 'lucide-react';
import type OsintPanel from '@/components/OsintPanel';
import { useBahasa, type KunciTeks } from './bahasa';
import { ISI, PEGAS } from './gerak';
import { bukaRecon, keadaanPintu, kunciRecon, useReconTerbuka, type Jawaban, type Sebab } from './kunci';

type Props = ComponentProps<typeof OsintPanel>;
let Panel: ComponentType<Props> | null = null;
const muat = () => import('@/components/OsintPanel').then(m => { Panel = m.default; });

const PESAN: Record<Sebab, KunciTeks> = { salah: 'reconSalah', sering: 'reconSering', ramai: 'reconRamai', belum: 'reconBelum', mati: 'reconMati', putus: 'reconPutus' };

function Pintu({ terbuka, gagal }: { terbuka: boolean; gagal: boolean }) {
  const { t } = useBahasa();
  const diam = useReducedMotion();
  const baris = useRef<HTMLDivElement>(null), isian = useRef<HTMLInputElement>(null);
  const [lihat, setLihat] = useState(false), [memeriksa, setMemeriksa] = useState(false);
  const [jawaban, setJawaban] = useState<Jawaban | null>(null);
  useEffect(() => {
    void keadaanPintu().then(k => { if (k) setJawaban({ sebab: k }); });
    // Di HP papan tik layar tidak dipanggil tanpa diminta.
    if (window.matchMedia('(hover: hover)').matches) isian.current?.focus({ preventScroll: true });
  }, []);
  // Passwordnya benar, tetapi kode panelnya tidak bisa diunduh.
  useEffect(() => { if (gagal) { setMemeriksa(false); setJawaban({ sebab: 'putus' }); } }, [gagal]);

  const goyang = () => { if (baris.current && !diam) animate(baris.current, { x: [0, -9, 8, -5, 3, 0] }, { duration: 0.42 }); };
  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (memeriksa || !isian.current) return;
    if (!isian.current.value.trim()) { goyang(); isian.current.focus(); return; }
    setMemeriksa(true); setJawaban(null);
    muat().catch(() => {});
    const hasil = await bukaRecon(isian.current.value);
    if (!hasil.sebab) return;
    setMemeriksa(false); setJawaban(hasil); goyang();
    isian.current?.select();
  };

  const sebab = jawaban?.sebab, tertutup = sebab === 'belum' || sebab === 'mati';
  const habis = sebab === 'sering' || (sebab === 'salah' && jawaban?.sisa === 0);
  const pesan = terbuka ? t('reconSiapkan') : memeriksa ? t('reconPeriksa') : !sebab ? t('reconMinta') : habis ? t('reconSering', { n: jawaban?.menit ?? 10 }) : sebab === 'salah' && (jawaban?.sisa ?? 9) <= 3 ? t('reconSisa', { n: jawaban?.sisa ?? 0 }) : t(PESAN[sebab]);
  return (
    <form className="cd-pintu" onSubmit={kirim} noValidate>
      <div className="cd-pintu-kepala">
        <span className="cd-gembok" data-terbuka={terbuka || undefined}>
          <AnimatePresence initial={false}>
            <motion.i key={String(terbuka)} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.12 } }} transition={PEGAS.pop}>
              {terbuka ? <LockKeyholeOpen aria-hidden /> : <LockKeyhole aria-hidden />}
            </motion.i>
          </AnimatePresence>
        </span>
        <div>
          <h2>{t(terbuka ? 'reconTerbuka' : 'reconTerkunci')}</h2>
          <p id="cd-pintu-pesan" aria-live="polite" data-salah={(sebab && !tertutup) || undefined}><motion.span key={pesan} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={PEGAS.swap}>{pesan}</motion.span></p>
        </div>
      </div>
      {!tertutup && (
        <div ref={baris} className="cd-sandi">
          {/* one-time-code: peramban tidak menawarkan menyimpan atau mengisikannya, jadi benar-benar ditanya tiap kunjungan. */}
          <input ref={isian} type={lihat ? 'text' : 'password'} autoComplete="one-time-code" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" maxLength={200}
            placeholder={t('reconSandi')} aria-label={t('reconSandi')} aria-describedby="cd-pintu-pesan" aria-invalid={sebab === 'salah' || undefined} readOnly={memeriksa} onInput={() => { if (sebab && !habis) setJawaban(null); }} />
          <button type="button" className="cd-ikon" aria-label={t(lihat ? 'reconTutupi' : 'reconLihat')} title={t(lihat ? 'reconTutupi' : 'reconLihat')} onClick={() => { setLihat(!lihat); isian.current?.focus({ preventScroll: true }); }}>{lihat ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</button>
          <motion.button type="submit" className="cd-buka" whileTap={{ scale: 0.94 }} transition={PEGAS.press} aria-busy={memeriksa}>
            <span data-sibuk={memeriksa || undefined}>{t('reconBuka')}</span>{memeriksa && <LoaderCircle className="cd-putar" aria-hidden />}
          </motion.button>
        </div>
      )}
    </form>
  );
}

export default function Recon(props: Props) {
  const { t } = useBahasa();
  const diam = useReducedMotion(), terbuka = useReconTerbuka();
  const [masuk, setMasuk] = useState(terbuka && !!Panel), [gagal, setGagal] = useState(false);
  const kotak = useRef<HTMLDivElement>(null), tinggi = useRef(0), pertama = useRef(true);
  const tampil = terbuka && masuk;

  useEffect(() => {
    if (!terbuka) { setMasuk(false); return; }
    let batal = false;
    setGagal(false);
    // Sekejap untuk melihat gemboknya terbuka, sambil menunggu kode panelnya.
    Promise.all([muat(), new Promise(r => setTimeout(r, 240))]).then(() => { if (!batal) setMasuk(true); }, () => { setGagal(true); kunciRecon(); });
    return () => { batal = true; };
  }, [terbuka]);

  // Tinggi kotaknya dicatat terus. Saat isinya berganti, dari tinggi itulah ia membesar atau mengecil ke ukuran barunya.
  useEffect(() => {
    const el = kotak.current;
    if (!el) return;
    const p = new ResizeObserver(() => { tinggi.current = el.offsetHeight; });
    p.observe(el);
    return () => p.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = kotak.current, dari = tinggi.current;
    if (pertama.current) { pertama.current = false; return; }
    if (!el) return;
    if (tampil) el.focus({ preventScroll: true });
    if (!dari || diam) return;
    // Di HP panelnya lebih panjang dari lacinya: cukup membesar sampai lacinya penuh.
    const laci = el.closest<HTMLElement>('.fixed.glass-panel'), ke = Math.min(el.offsetHeight, laci ? laci.clientHeight - el.offsetTop : Infinity);
    const lepas = () => { el.style.height = ''; };
    el.style.height = `${dari}px`;
    const gerak = animate(dari, ke, { ...PEGAS.expand, onUpdate: h => { el.style.height = `${h}px`; }, onComplete: lepas });
    return () => { gerak.stop(); lepas(); };
  }, [tampil, diam]);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={kotak} className="cd-recon" data-hp={props.isMobile || undefined} tabIndex={-1}>
        <AnimatePresence initial={false} mode="popLayout">
          {tampil && Panel
            ? <motion.div key="panel" className="cd-recon-isi" variants={ISI} initial="awal" animate="tampil" exit="keluar"><Panel {...props} /></motion.div>
            : <motion.div key="pintu" className="cd-recon-isi cd-lapis" variants={ISI} initial="awal" animate="tampil" exit="keluar"><Pintu terbuka={terbuka} gagal={gagal} /></motion.div>}
        </AnimatePresence>
      </div>
      {tampil && (
        <motion.button type="button" className="cd-recon-kunci" title={t('reconKunci')} aria-label={t('reconKunci')} onClick={kunciRecon} data-hp={props.isMobile || undefined}
          initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { ...PEGAS.pop, delay: 0.22 } }} whileTap={{ scale: 0.88 }}><LockKeyholeOpen aria-hidden /></motion.button>
      )}
    </MotionConfig>
  );
}
