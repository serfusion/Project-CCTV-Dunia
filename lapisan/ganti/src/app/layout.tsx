import type { Metadata, Viewport } from 'next';
import ErrorBoundary from '@/components/ErrorBoundary';
import './globals.css';

const SITUS = 'https://cctv.superfal-dev.com';
const NAMA = 'CCTV Dunia';
const JUDUL = 'CCTV Dunia: kamera langsung dari seluruh dunia';
const KETERANGAN = 'Puluhan ribu kamera publik di satu globe: jalan raya, pantai, gunung, dan alun-alun, langsung dan gratis. Cari kota Anda atau buka kamera acak.';

export const viewport: Viewport = { themeColor: '#09090b', width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'dark' };

export const metadata: Metadata = {
  metadataBase: new URL(SITUS),
  title: { default: JUDUL, template: `%s | ${NAMA}` },
  description: KETERANGAN,
  applicationName: NAMA,
  alternates: { canonical: '/' },
  manifest: '/site.webmanifest',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: { type: 'website', siteName: NAMA, title: JUDUL, description: KETERANGAN, url: SITUS, locale: 'id_ID', images: [{ url: '/cctv-dunia/og.jpg', width: 1200, height: 630, alt: 'CCTV Dunia' }] },
  twitter: { card: 'summary_large_image', title: JUDUL, description: KETERANGAN, images: ['/cctv-dunia/og.jpg'] },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: NAMA },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" dir="ltr">
      <body className="antialiased">
        <ErrorBoundary name={NAMA}>{children}</ErrorBoundary>
      </body>
    </html>
  );
}
