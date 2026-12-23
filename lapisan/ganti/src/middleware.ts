/**
 * Pengganti middleware OSIRIS. Aslinya mengirim alamat IP dan peramban setiap pengunjung ke server statistik yang hanya ada
 * di jaringan OSIRIS sendiri; di sini tidak ada yang dicatat. Yang dikerjakan:
 *
 * - daftar kamera dan satelit diambil dari satu salinan untuk semua orang (lapisan/pelayan/bersama.cjs);
 * - RECON hanya menjawab yang membawa tanda masuk, yaitu yang sudah mengetik passwordnya (cctv-dunia/tanda.ts);
 * - RECON: CCTV_RECON=0 di /etc/superfal/cctv-dunia.env mematikan semuanya, juga untuk yang tahu passwordnya;
 * - bagian OSIRIS untuk pengembang (dokumentasi, API program, MCP) tidak dipasang di sini.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { KEPALA, dimatikan, tandaSah } from '@/cctv-dunia/tanda';

const LEPAS = /^\/(?:docs|privacy|api\/(?:mcp|sdk|github-webhook|entity|ai\/analyze|ai\/briefing))(?:\/|$)/;
const tolak = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store', [KEPALA]: 'terkunci' } });

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/api/cctv' || pathname === '/api/satellites') {
    const bersama = process.env.CD_BERSAMA, dariSana = request.headers.get('x-cd-asli') === process.env.CD_KUNCI;
    const sama = search === (pathname === '/api/cctv' ? '?region=all' : '') && /^(GET|HEAD)$/.test(request.method);
    return bersama && sama && !dariSana ? NextResponse.rewrite(new URL(pathname + search, bersama)) : NextResponse.next();
  }
  if (LEPAS.test(pathname)) return NextResponse.rewrite(new URL('/_tidak-ada', request.url));

  if (dimatikan()) return tolak(403, 'RECON sedang dimatikan. / RECON is switched off.');
  if (!(await tandaSah(request.headers.get(KEPALA)))) return tolak(401, 'RECON terkunci. Buka dulu dengan password di panel Recon. / RECON is locked. Open it with the password in the Recon panel first.');
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/cctv', '/api/satellites',
    '/api/osint/:path*', '/api/scanner/:path*', '/api/chain/:path*',
    '/docs/:path*', '/privacy/:path*', '/api/mcp/:path*', '/api/sdk/:path*', '/api/github-webhook/:path*', '/api/entity/:path*', '/api/ai/analyze/:path*', '/api/ai/briefing/:path*',
  ],
};
