'use client';
/** Gambar satu kamera di kartu: foto yang menyegarkan diri tanpa kedip, bingkai siaran, atau siarannya sendiri saat disorot. */
import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Play, Video } from 'lucide-react';
import { HLS_CEPAT, ambilBingkai, bingkaiTersimpan, lukisBingkai } from './bingkai';
import { sumberGambar, type Kamera, type Sumber } from './kamera';
import { bisaAsli } from './pemutar';

const JEDA_FOTO = 15_000, BATAS_MUAT = 15_000;
/** Alamat yang sama selama satu jeda, supaya kartu yang dipasang ulang memakai simpanan peramban. */
const segarkan = (url: string, jeda = JEDA_FOTO) => `${url}${url.includes('?') ? '&' : '?'}_t=${Math.floor(Date.now() / jeda)}`;

export function useTerlihat(ref: RefObject<Element | null>, tepi = '0px 160px'): boolean {
  const [ya, setYa] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setYa(e.isIntersecting), { rootMargin: tepi });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, tepi]);
  return ya;
}

/** Host yang mengizinkan isi gambarnya dibaca (CORS), dan menjawab kamera yang mati dengan gambar tulisan, bukan galat. */
const BISA_DIPERIKSA = /^https:\/\/cwwp2\.dot\.ca\.gov\//;
/** Gambar "Temporarily Unavailable" Caltrans: dua pertiganya putih polos, sedangkan pemandangan paling terang pun hanya sepersepuluh. */
function gambarPengganti(img: HTMLImageElement): boolean {
  try {
    const k = document.createElement('canvas'); k.width = 16; k.height = 12;
    const c = k.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(img, 0, 0, 16, 12);
    const d = c.getImageData(0, 0, 16, 12).data;
    let putih = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) > 232) putih++;
    return putih > 96;
  } catch { return false; }
}

const hemat = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

function Siaran({ video, onJalan }: { video: NonNullable<Sumber['video']>; onJalan: (ya: boolean) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let hls: { destroy: () => void } | null = null, batal = false;
    const main = () => onJalan(true);
    v.addEventListener('playing', main);
    if (video.jenis === 'mp4' || video.asli) { v.src = video.url; v.play().catch(() => {}); }
    else void import('hls.js').then(({ default: Hls }) => {
      if (batal) return;
      if (Hls.isSupported()) {
        const h = new Hls({ ...HLS_CEPAT, capLevelToPlayerSize: true, maxBufferLength: 6 });
        h.loadSource(video.url); h.attachMedia(v); hls = h;
      } else v.src = video.url;
      v.play().catch(() => {});
    }).catch(() => {});
    return () => { batal = true; v.removeEventListener('playing', main); onJalan(false); hls?.destroy(); v.removeAttribute('src'); v.load(); };
  }, [video, onJalan]);
  return <video ref={ref} className="cd-g-video" muted playsInline loop={video.jenis === 'mp4'} aria-hidden />;
}

interface Props {
  kamera: Kamera;
  /** Putar siarannya (kartu yang sedang disorot). */
  hidup?: boolean;
  /** Gambarnya tidak ada: kartunya boleh diganti kamera lain. */
  onRusak?: (id: string) => void;
}

function Gambar({ kamera, hidup = false, onRusak }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const terlihat = useTerlihat(wadah);
  const s = useMemo(() => sumberGambar(kamera), [kamera]);
  const lukis = !s.foto && s.video?.asli === true && !kamera.tanpaSalin, diam = kamera.tanpaSalin === 1;
  const [src, setSrc] = useState<string | null>(() => (!s.foto && !lukis && s.video?.jenis === 'hls' ? bingkaiTersimpan(s.video.url) ?? null : null));
  const [siap, setSiap] = useState(false);
  const [jalan, setJalan] = useState(false);
  const id = kamera.id;
  const cors = BISA_DIPERIKSA.test(s.foto ?? '') ? 'anonymous' : undefined;
  const img = useRef<HTMLImageElement>(null), kanvas = useRef<HTMLCanvasElement>(null);

  // Host yang tidak menjawab menahan antrean unduhan peramban: dibatasi waktunya, dan dibatalkan saat kartunya pergi.
  useEffect(() => {
    if (!src || siap) return;
    const el = img.current, h = setTimeout(() => onRusak?.(id), BATAS_MUAT);
    return () => { clearTimeout(h); setTimeout(() => { if (el && !el.isConnected && !el.complete) el.removeAttribute('src'); }, 0); };
  }, [src, siap, id, onRusak]);

  // Foto: gambar berikutnya diuraikan dulu di belakang layar, baru ditukar.
  useEffect(() => {
    if (!terlihat || !s.foto) return;
    const foto = s.foto;
    // Yang jarang berganti (YouTube) mulai dari alamat biasanya: simpanan peramban masih sama barunya.
    setSrc(a => a ?? (s.segar && !s.jeda ? segarkan(foto) : foto));
    if (!s.segar) return;
    let batal = false;
    const iv = setInterval(() => {
      if (document.hidden) return;
      const g = new Image(); const u = segarkan(foto, s.jeda);
      if (cors) g.crossOrigin = cors;
      g.src = u;
      g.decode().then(() => { if (!batal) setSrc(u); }).catch(() => { /* gambar lama tetap dipakai */ });
    }, s.jeda ?? JEDA_FOTO);
    return () => { batal = true; clearInterval(iv); };
  }, [terlihat, s, cors]);

  // Siaran tanpa foto: satu bingkai diambil dari siarannya.
  useEffect(() => {
    if (!terlihat || s.foto || diam || s.video?.jenis !== 'hls') return;
    const c = new AbortController(); let hidupkan = true;
    const gagal = (e: Error) => { if (hidupkan && e.name !== 'AbortError') onRusak?.(id); };
    if (!lukis) ambilBingkai(s.video.url, c.signal).then(u => { if (hidupkan) setSrc(u); }).catch(gagal);
    else if (!bisaAsli()) onRusak?.(id);
    else lukisBingkai(s.video.url, c.signal).then(g => {
      const k = kanvas.current;
      if (!hidupkan || !k) return;
      k.width = g.width; k.height = g.height; k.getContext('2d')!.drawImage(g, 0, 0);
      setSiap(true);
    }).catch(gagal);
    return () => { hidupkan = false; c.abort(); };
  }, [terlihat, s, id, onRusak, lukis, diam]);

  const [putar, setPutar] = useState(false);
  useEffect(() => {
    if (!hidup || !terlihat || !s.video || hemat()) { setPutar(false); return; }
    // Sekadar melintas dengan tetikus tidak membuka siaran.
    const t = setTimeout(() => setPutar(true), 320);
    return () => clearTimeout(t);
  }, [hidup, terlihat, s]);

  const kosong = (!s.foto && !s.video) || diam;
  return (
    <div ref={wadah} className="cd-gambar" data-siap={siap || jalan || kosong || undefined} data-sampul={s.sampul}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={img} crossOrigin={cors} src={src} alt="" draggable={false} decoding="async" fetchPriority="high" data-siap={siap || undefined}
          onLoad={e => {
            // YouTube menjawab siaran yang sudah tidak ada dengan gambar pengganti 120x90.
            const g = e.currentTarget;
            if ((src.includes('ytimg.com') && g.naturalWidth <= 120) || (cors && gambarPengganti(g))) onRusak?.(id);
            else setSiap(true);
          }}
          onError={() => { if (!siap) onRusak?.(id); }}
        />
      )}
      {!s.foto && s.video?.jenis === 'mp4' && terlihat && !putar && (
        <video className="cd-g-diam" src={`${s.video.url}#t=0.1`} preload="metadata" muted playsInline aria-hidden onLoadedData={() => setSiap(true)} onError={() => onRusak?.(id)} />
      )}
      {lukis && <canvas ref={kanvas} data-siap={siap || undefined} aria-hidden />}
      {putar && s.video && <Siaran video={s.video} onJalan={setJalan} />}
      {kosong && <span className="cd-g-kosong"><Video aria-hidden /></span>}
      {s.sampul && siap && <span className="cd-g-putar"><Play aria-hidden /></span>}
      <i className="cd-g-hidup" data-jalan={jalan || undefined} aria-hidden />
    </div>
  );
}
export default memo(Gambar);
