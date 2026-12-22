/**
 * Bahasa gerak CCTV Dunia. Angkanya dari serfusion/bang-motion (references/ui-motion.md): pegas dengan massa,
 * keluar lebih cepat dari masuk, blur isi paling banyak 10 px, dan pantulan hanya untuk benda "fisik".
 */
import type { Transition, Variants } from 'framer-motion';

/** Pegas yang diatur lewat durasi dan pantulan (pemetaan SwiftUI), dihitung menjadi kekakuan dan redaman. */
const dari = (durasi: number, pantul: number) => {
  const w = (2 * Math.PI) / durasi;
  return { type: 'spring', stiffness: w * w, damping: 2 * (1 - pantul) * w, mass: 1 } as const;
};

export const PEGAS = {
  /** Tombol ditekan. */
  press: { type: 'spring', stiffness: 500, damping: 30, mass: 0.6 },
  /** Label, ikon, atau angka berganti. */
  swap: { type: 'spring', stiffness: 460, damping: 30, mass: 0.55 },
  /** Kartu atau panel masuk. */
  panel: { type: 'spring', stiffness: 420, damping: 40, mass: 0.5 },
  /** Wadah berubah ukuran. */
  layout: { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 },
  /** Deretan kartu menata ulang. */
  stack: { type: 'spring', stiffness: 420, damping: 34, mass: 0.75 },
  /** Dynamic Island: kenyal tipis. */
  island: dari(0.5, 0.28),
  /** Titik dan lencana yang meletup. */
  pop: dari(0.55, 0.42),
  /** Wadah berubah ukuran besar: pil menjadi panel, kartu menjadi penampil. */
  expand: dari(0.62, 0.18),
  /** Benda besar yang tenang. */
  calm: dari(0.9, 0),
} as const satisfies Record<string, Transition>;

export const KURVA = {
  out: [0.16, 1, 0.3, 1],
  in: [0.7, 0, 0.84, 0],
  std: [0.4, 0, 0.2, 1],
  drawer: [0.32, 0.72, 0, 1],
} as const;

/** Isi yang berganti di dalam satu wadah: yang lama tersedot keluar, yang baru mengembang berurutan. */
export const ISI: Variants = {
  awal: { opacity: 0, scale: 0.94, filter: 'blur(8px)' },
  tampil: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { ...PEGAS.swap, delay: 0.09, opacity: { duration: 0.2, delay: 0.09 }, filter: { duration: 0.24, delay: 0.09 } } },
  keluar: { opacity: 0, scale: 0.86, filter: 'blur(6px)', transition: { duration: 0.16, ease: KURVA.in } },
};

/** Baris yang muncul berurutan, 45 ms sekali, tidak pernah lebih dari sepuluh langkah. */
export const berurutan = (i: number, mulai = 0.1): Transition => ({ ...PEGAS.panel, delay: mulai + Math.min(i, 10) * 0.045 });
