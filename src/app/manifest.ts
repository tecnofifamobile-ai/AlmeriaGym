import { MetadataRoute } from 'next'
 
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AcroStella',
    short_name: 'AcroStella',
    description: 'Plataforma Planificadora de la Temporada ACRO',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f2f3f7',
    theme_color: '#f2f3f7',
    icons: [
      {
        src: '/pwa-icon-v3-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-icon-v3-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-icon-v3-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
