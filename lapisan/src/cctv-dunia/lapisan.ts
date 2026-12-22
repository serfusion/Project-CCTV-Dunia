/** Lapisan yang menyala saat pertama dibuka: kamera dan siang/malam. Yang lain tetap ada di panel Lapisan, tinggal dinyalakan. */
import { useMemo, useState } from 'react';

const NYALA = new Set(['cctv', 'day_night', 'wind_controls', 'rain_controls']);

type Nyala<T> = { [K in keyof T]: boolean };

/** Pengganti useState untuk daftar lapisan OSIRIS; lapisan baru di versi berikutnya ikut dimulai dalam keadaan mati. */
export function useLapisanCd<T extends Record<string, boolean>>(bawaan: T) {
  const [lapisan, atur] = useState<Nyala<T>>(() => Object.fromEntries(Object.keys(bawaan).map(k => [k, NYALA.has(k)])) as Nyala<T>);
  // Ikon wilayah perang di OSIRIS selalu tampil dan tidak punya sakelar: di sini ikut "Kejadian dunia".
  const tampil = useMemo(() => ({ ...lapisan, conflict_zones: Boolean(lapisan.global_incidents) }), [lapisan]);
  return [tampil as Nyala<T>, atur] as const;
}
