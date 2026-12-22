/** Lapisan peta mulai seperti di OSIRIS. Satu tambahan: ikon wilayah perang, yang di sana selalu tampil tanpa sakelar. */
import { useMemo, useState } from 'react';

type Nyala<T> = { [K in keyof T]: boolean };

/** Pengganti useState untuk daftar lapisan OSIRIS. */
export function useLapisanCd<T extends Record<string, boolean>>(bawaan: T) {
  const [lapisan, atur] = useState<Nyala<T>>(bawaan);
  // Di sini ikut sakelar "Kejadian dunia".
  const tampil = useMemo(() => ({ ...lapisan, conflict_zones: Boolean(lapisan.global_incidents) }), [lapisan]);
  return [tampil as Nyala<T>, atur] as const;
}
