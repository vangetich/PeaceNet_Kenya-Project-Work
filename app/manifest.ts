import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'PeaceNet Kenya — Peace & Development Network Trust',
    short_name: 'PeaceNet KE',
    description:
      'National Kenyan peacebuilding platform with Peace Service Operations, county conflict & peace heatmaps, bilingual English/Kiswahili support, and offline-first IndexedDB synchronization.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F7F5F0',
    theme_color: '#1B4D3E',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
