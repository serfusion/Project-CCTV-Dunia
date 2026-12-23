/** Kamera Indonesia yang terbaru: jauh lebih kecil daripada katalog dunia, jadi tampil lebih dulu. `?portal` menampilkan keadaan tiap portal. */
import { bacaIndonesia } from '@/cctv-dunia/indonesia-server';

export const dynamic = 'force-dynamic';

export async function GET(minta: Request) {
  const h = await bacaIndonesia();
  if (!h) return Response.json({ kamera: [], calon: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  if (new URL(minta.url).searchParams.has('portal')) return Response.json({ pada: h.pada, kamera: h.kamera.length, calon: h.calon.length, portal: h.portal }, { headers: { 'Cache-Control': 'no-store' } });
  return Response.json({ pada: h.pada, kamera: h.kamera, calon: h.calon }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=600' } });
}
