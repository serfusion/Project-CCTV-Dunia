'use client';
/** Foto udara di kartu titik yang belum punya kamera: citra Esri yang sama dengan mode satelit OSIRIS, dengan titiknya tepat di tengah. */
import { useMemo, useRef, useState } from 'react';
import { useTerlihat } from './Gambar';

const PETAK = 256;
export default function Udara({ lat, lng, zoom }: { lat: number; lng: number; zoom: number }) {
  const wadah = useRef<HTMLDivElement>(null), terlihat = useTerlihat(wadah);
  const [siap, setSiap] = useState(0);
  const petak = useMemo(() => {
    const z = Math.min(17, Math.round(zoom) + 2), n = 2 ** z, x = ((lng + 180) / 360) * n, y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
    // Empat petak di sekeliling sudut terdekat: titiknya selalu paling sedikit setengah petak dari tepinya.
    const x0 = Math.round(x) - 1, y0 = Math.round(y) - 1;
    return [0, 1, 2, 3].map(i => ({
      url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y0 + (i >> 1)}/${x0 + (i & 1)}`,
      kiri: (x0 + (i & 1) - x) * PETAK, atas: (y0 + (i >> 1) - y) * PETAK,
    }));
  }, [lat, lng, zoom]);
  return (
    <div ref={wadah} className="cd-gambar cd-udara" data-siap={siap >= 4 || undefined}>
      {terlihat && petak.map(p => <img key={p.url} src={p.url} alt="" width={PETAK} height={PETAK} draggable={false} decoding="async" data-siap={siap >= 4 || undefined} style={{ marginLeft: p.kiri, marginTop: p.atas }} onLoad={() => setSiap(s => s + 1)} onError={() => setSiap(s => s + 1)} />)}
      <i aria-hidden />
    </div>
  );
}
