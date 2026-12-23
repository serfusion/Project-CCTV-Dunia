/** Mencari desa, kampung, dan tempat alam di Indonesia: `?q=` nama, `lat` dan `lng` pusat peta (dibulatkan, boleh kosong). */
import { cariKampung } from '@/cctv-dunia/kampung';

export const dynamic = 'force-dynamic';

export async function GET(minta: Request) {
  const u = new URL(minta.url).searchParams, q = (u.get('q') ?? '').slice(0, 60), lat = Number(u.get('lat') || NaN), lng = Number(u.get('lng') || NaN);
  try {
    return Response.json({ hasil: await cariKampung(q, Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null) }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
  } catch (e) {
    console.error('[daerah]', e instanceof Error ? e.message : e);
    return Response.json({ hasil: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
