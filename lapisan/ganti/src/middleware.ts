/**
 * Pengganti middleware OSIRIS. Aslinya mengirim alamat IP dan peramban setiap pengunjung ke server statistik yang hanya ada
 * di jaringan OSIRIS sendiri; di sini tidak ada yang dicatat. Yang dikerjakan:
 *
 * - daftar kamera dan satelit diambil dari satu salinan untuk semua orang (lapisan/pelayan/bersama.cjs);
 * - RECON: alamat yang ditempel utuh ("https://contoh.com/halaman") dipangkas menjadi nama situsnya, karena itulah yang
 *   diminta alat-alatnya;
 * - RECON: CCTV_RECON=0 di /etc/superfal/cctv-dunia.env mematikan semuanya, untuk berjaga-jaga bila disalahgunakan orang.
 */
import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/api/cctv' || pathname === '/api/satellites') {
    const bersama = process.env.CD_BERSAMA, dariSana = request.headers.get('x-cd-asli') === process.env.CD_KUNCI;
    const sama = search === (pathname === '/api/cctv' ? '?region=all' : '') && /^(GET|HEAD)$/.test(request.method);
    return bersama && sama && !dariSana ? NextResponse.rewrite(new URL(pathname + search, bersama)) : NextResponse.next();
  }
  if (process.env.CCTV_RECON === '0') {
    return NextResponse.json({ error: 'RECON sedang dimatikan. / RECON is switched off.' }, { status: 403 });
  }
  const url = request.nextUrl.clone();
  let berubah = false;
  for (const nama of ['target', 'domain']) {
    const isi = url.searchParams.get(nama)?.trim();
    if (!isi || !/^https?:\/\/|^[\w.-]+\.[a-z]{2,}\/.*/i.test(isi)) continue;
    try {
      url.searchParams.set(nama, new URL(isi.includes('://') ? isi : `https://${isi}`).hostname);
      berubah = true;
    } catch { /* bukan alamat situs: biar alatnya yang menjawab */ }
  }
  return berubah ? NextResponse.rewrite(url) : NextResponse.next();
}

export const config = { matcher: ['/api/osint/:path*', '/api/scanner/:path*', '/api/cctv', '/api/satellites'] };
