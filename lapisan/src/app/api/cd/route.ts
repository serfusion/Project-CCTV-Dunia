/** Keadaan situs ini untuk tampilannya sendiri: fitur yang dimatikan untuk umum, dan versi yang sedang berjalan. */
import { VERSI } from '@/cctv-dunia/versi';

export const dynamic = 'force-dynamic';

export const GET = () => Response.json({ recon: process.env.CCTV_RECON === '1', versi: VERSI }, { headers: { 'Cache-Control': 'no-store' } });
