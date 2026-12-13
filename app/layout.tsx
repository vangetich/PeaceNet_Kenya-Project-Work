import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#1B4D3E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'PeaceNet Kenya — Peace and Development Network Trust',
  description:
    'Peace and Development Network Trust — Peace Service Operations connecting Kenyan CSOs, CBOs, inter-faith peace actors, field monitors, and policy researchers with regional heatmaps, AI policy support, and offline-first PWA sync.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'PeaceNet KE',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'PeaceNet Kenya — Peace and Development Network Trust',
    description:
      'Peace Service Operations connecting Kenyan CSOs, CBOs, inter-faith peace actors, field monitors, and policy researchers.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@PeaceNet_Kenya',
    title: 'PeaceNet Kenya — Peace and Development Network Trust',
    description:
      'Peace Service Operations connecting Kenyan CSOs, CBOs, inter-faith peace actors, field monitors, and policy researchers.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
