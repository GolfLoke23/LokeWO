import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
const env = process.env;
const r = await build({ entryPoints: ['src/app.tsx'], bundle: true, minify: true, write: false, format: 'iife', jsx: 'transform',
  define: { 'process.env.NODE_ENV': '"production"', __SB_URL__: JSON.stringify(env.FOS_SUPABASE_URL ?? 'https://xaahqombzlxvkahwdprc.supabase.co'), __SB_KEY__: JSON.stringify(env.FOS_SUPABASE_ANON_KEY ?? 'sb_publishable_ejD2xx82A8CJCGDIw1tf6A_J6N3U-l3') } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#14161b"><meta name="apple-mobile-web-app-capable" content="yes"><title>FITNESS OS</title><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="FITNESS OS"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="claude:search" content="FITNESS OS is a personal training tracker. Log workouts, see charts and records, plan a calendar, set goals and ask a rule-based coach. Dark glass dashboard over a twilight mountain scene."><style>${readFileSync('src/styles.css', 'utf8')}</style></head><body><div id="root"></div><script>${js}</script><script>if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script></body></html>`);
cpSync('public', 'dist', { recursive: true });
console.log('dist/index.html', (js.length / 1024).toFixed(0) + ' kB');
