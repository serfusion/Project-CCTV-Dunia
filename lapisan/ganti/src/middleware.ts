/**
 * Pengganti middleware OSIRIS. Aslinya mencatat alamat IP dan peramban setiap pengunjung ke server analitik; di sini
 * tidak ada pencatatan sama sekali. Yang tersisa hanya dua penjagaan:
 *
 * - /api/osint/* dan /api/scanner (cari data orang, nomor telepon, dan pindai port) dimatikan untuk umum, karena
 *   permintaannya berangkat dari alamat server ini. Pemilik menyalakannya dengan CCTV_RECON=1 (lihat README).
 * - /privacy dan /docs menerangkan osirisai.live, bukan situs ini: dialihkan ke sumber aslinya.
 */
import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    if (process.env.CCTV_RECON === '1') return NextResponse.next();
    return NextResponse.json({ error: 'Fitur ini dimatikan di situs ini. / This feature is switched off on this site.' }, { status: 403 });
  }
  return NextResponse.redirect(`https://osirisai.live${pathname}`, 307);
}

export const config = { matcher: ['/api/osint/:path*', '/api/scanner/:path*', '/privacy', '/docs'] };
