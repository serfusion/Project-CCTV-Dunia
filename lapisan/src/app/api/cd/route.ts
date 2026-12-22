/** Versi yang sedang berjalan. Dibaca skrip VPS untuk memastikan versi barunya benar-benar menyala. */
import { VERSI } from '@/cctv-dunia/versi';

export const dynamic = 'force-dynamic';

export const GET = () => Response.json({ versi: VERSI }, { headers: { 'Cache-Control': 'no-store' } });
