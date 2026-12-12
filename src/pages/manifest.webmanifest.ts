import type { APIRoute } from 'astro';
import { url } from '../lib/url';

export const GET: APIRoute = () => {
  const manifest = {
    name: 'Gadget Hub',
    short_name: 'Gadget Hub',
    description: '가민 수면·운동, 콘솔 플레이 타임, 최신 레이더, 장비 아카이브',
    lang: 'ko',
    start_url: url('/'),
    scope: url('/'),
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#18181b',
    icons: [
      {
        src: url('/icon-192.png'),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: url('/icon-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };

  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
};
