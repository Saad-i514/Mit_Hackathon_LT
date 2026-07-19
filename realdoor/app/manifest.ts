import type { MetadataRoute } from 'next';

// Makes RealDoor installable to a phone home screen (PWA) with the brand icon + standalone chrome.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RealDoor — Application-Readiness Copilot',
    short_name: 'RealDoor',
    description: 'Read your documents, understand the rules, and prepare a readiness packet — you confirm, a human decides.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ECE8E0',
    theme_color: '#B23A2E',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
