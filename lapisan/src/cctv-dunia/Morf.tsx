'use client';
/** Kartu (atau titik di peta) mekar menjadi penampil, dan penampil yang ditutup kembali ke sana: satu benda, bukan dua yang bertukar. */
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KURVA, PEGAS } from './gerak';
import { tenang } from './peta';

export interface Kotak { left: number; top: number; width: number; height: number }
const kotak = (el: Element | null | undefined): Kotak | null => { const r = el?.getBoundingClientRect(); return r && r.width > 4 && r.height > 4 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null; };
/** Bidang gambar satu kamera di penampil OSIRIS. */
const bidang = (id: string) => { const u = document.querySelector(`[data-wall-tile="${CSS.escape(id)}"]`); return kotak(u?.querySelector('[data-cd="gambar"]') ?? u?.querySelector('.aspect-video') ?? u); };
/** Gambar kartunya ditahan di latar penampil sampai siarannya berjalan, jadi tidak ada layar hitam di antaranya. */
function tahanGambar(id: string, gambar: string | null) {
  const el = document.querySelector<HTMLElement>(`[data-wall-tile="${CSS.escape(id)}"] [data-cd="gambar"]`);
  if (el && gambar) el.style.backgroundImage = `url("${gambar.replace(/["\\\n]/g, encodeURIComponent)}")`;
}
const kartu = (id: string) => document.querySelector<HTMLElement>(`[data-kartu="${CSS.escape(id)}"] .cd-gambar`);
const gambarDi = (el: Element | null | undefined) => { const g = el?.querySelector<HTMLImageElement>('img[data-siap]'); return g?.currentSrc || g?.src || null; };
/** Bingkai siaran tanpa CORS hanya bisa dilukis dari kanvas ke kanvas. */
const kanvasDi = (el: Element | null | undefined) => el?.querySelector<HTMLCanvasElement>('canvas[data-siap]') ?? null;
const lukis = (dari: HTMLCanvasElement) => (k: HTMLCanvasElement | null) => { if (k) { k.width = dari.width; k.height = dari.height; k.getContext('2d')?.drawImage(dari, 0, 0); } };
const terlihat = (k: Kotak) => k.left > -k.width * 0.4 && k.left + k.width * 0.6 < window.innerWidth && k.top < window.innerHeight - 20;

interface Bayangan { n: number; id: string; gambar: string | null; kanvas?: HTMLCanvasElement | null; dari: Kotak; ke: Kotak; tutup: boolean; bulat: boolean }
/** Bayangan memudar sebelum pegasnya benar-benar diam, supaya siaran di bawahnya cepat terlihat. */
const LAMA = { buka: 430, tutup: 360 };

function Terbang({ b, onSelesai }: { b: Bayangan; onSelesai: (n: number) => void }) {
  useEffect(() => { const h = setTimeout(() => onSelesai(b.n), b.tutup ? LAMA.tutup : LAMA.buka); return () => clearTimeout(h); }, [b, onSelesai]);
  const r = b.bulat ? 40 : 14;
  return (
    <motion.div
      className="cd-bayangan" aria-hidden initial={{ ...b.dari, borderRadius: b.tutup ? 0 : r, opacity: b.bulat && !b.tutup ? 0.4 : 1 }}
      animate={{ ...b.ke, borderRadius: b.tutup ? r : 0, opacity: b.bulat && b.tutup ? 0.2 : 1 }} exit={{ opacity: 0, transition: { duration: 0.18, ease: KURVA.std } }}
      transition={b.tutup ? PEGAS.layout : PEGAS.expand}
    >
      {b.gambar ? <img src={b.gambar} alt="" /> : b.kanvas && <canvas ref={lukis(b.kanvas)} />}
    </motion.div>
  );
}

/** Mencatat letak ubin tepat sebelum React mencopotnya, satu-satunya saat letak akhirnya masih bisa dibaca. */
class Pengukur extends Component<{ ids: string[]; onCopot: (id: string, di: Kotak) => void }> {
  getSnapshotBeforeUpdate(lama: Readonly<{ ids: string[] }>) {
    return lama.ids.filter(id => !this.props.ids.includes(id)).map(id => ({ id, di: bidang(id) }));
  }
  componentDidUpdate(_p: unknown, _s: unknown, copot: { id: string; di: Kotak | null }[]) {
    // Ditukar dengan kamera lain: yang lama tidak perlu pulang, pandangan sudah pindah ke yang baru.
    if (copot?.length && this.props.ids.length === 0) copot.forEach(c => c.di && this.props.onCopot(c.id, c.di));
  }
  render() { return null; }
}

/** `titik` memberi letak satu kamera di layar peta, bila sedang terlihat. */
export function useMorf(ids: string[], titik: (id: string) => Kotak | null) {
  const asal = useRef(new Map<string, { dari: Kotak; gambar: string | null; kanvas: HTMLCanvasElement | null }>());
  const [bayangan, setBayangan] = useState<Bayangan[]>([]);
  const n = useRef(0), dulu = useRef<string[]>([]), titikRef = useRef(titik);
  titikRef.current = titik;
  const tambah = (b: Omit<Bayangan, 'n'>) => setBayangan(s => [...s.filter(x => x.id !== b.id), { ...b, n: ++n.current }]);
  /** Dipanggil tepat sebelum kamera dibuka dari kartunya: mengingat dari mana ia berangkat. */
  const berangkat = useCallback((id: string, el: HTMLElement) => {
    const g = el.querySelector('.cd-gambar'), dari = kotak(g);
    if (dari) asal.current.set(id, { dari, gambar: gambarDi(g), kanvas: kanvasDi(g) });
  }, []);
  const kunci = ids.join('|');
  useLayoutEffect(() => {
    const baru = ids.filter(id => !dulu.current.includes(id));
    dulu.current = ids;
    for (const id of baru) {
      const a = asal.current.get(id), di = a ? null : titikRef.current(id), dari = a?.dari ?? di, ke = bidang(id), gambar = a?.gambar ?? gambarDi(kartu(id));
      asal.current.delete(id);
      tahanGambar(id, gambar);
      if (dari && ke && !tenang()) tambah({ id, gambar, kanvas: a?.kanvas ?? kanvasDi(kartu(id)), dari, ke, tutup: false, bulat: !a });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci]);
  const pulang = useCallback((id: string, di: Kotak) => {
    if (tenang()) return;
    const el = kartu(id), k = kotak(el), ada = k && terlihat(k) ? k : null, ke = ada ?? titikRef.current(id) ?? { left: di.left + di.width * 0.3, top: di.top + di.height * 0.4, width: di.width * 0.4, height: di.height * 0.4 };
    tambah({ id, gambar: gambarDi(el), kanvas: kanvasDi(el), dari: di, ke, tutup: true, bulat: !ada });
  }, []);
  const hapus = useCallback((k: number) => setBayangan(b => b.filter(x => x.n !== k)), []);

  const lapis = (
    <>
      <Pengukur ids={ids} onCopot={pulang} />
      <AnimatePresence>{bayangan.map(b => <Terbang key={b.n} b={b} onSelesai={hapus} />)}</AnimatePresence>
    </>
  );
  return { berangkat, lapis };
}
