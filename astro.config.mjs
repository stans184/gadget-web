// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// GitHub Actions(configure-pages)가 SITE_URL / BASE_PATH 를 주입한다.
// - 사용자 사이트(USERNAME.github.io 레포): BASE_PATH 는 빈 값 → '/'
// - 프로젝트 사이트(예: gadget-web 레포):   BASE_PATH = '/gadget-web'
const site = process.env.SITE_URL || 'https://YOUR_USERNAME.github.io';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Play & Move 페이지의 ECharts 번들(필요한 차트만 import, gzip 약 180KB)이 기본 경고 기준(500KB)을 넘는다.
      chunkSizeWarningLimit: 700,
    },
  },
});
