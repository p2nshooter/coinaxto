/**
 * Bangun AXTO Wallet: src/ → www/ (satu berkas JS ter-bundle, CSS, ikon), lalu bila diminta salin ke aset Android.
 *   node scripts/bangun.mjs            → www/
 *   node scripts/bangun.mjs --android  → www/ + android/app/src/main/assets/www/
 */
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(akar, 'src');
const www = join(akar, 'www');
const paket = JSON.parse(await readFile(join(akar, 'package.json'), 'utf8'));
// WebView Android modern; BigInt (ethers v6) butuh Chrome 67+, kita minta 80+ dan beri pesan jelas bila lebih tua.
const TARGET = ['chrome80', 'safari15'];

await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });

await build({
  entryPoints: [join(src, 'aplikasi.js')],
  outfile: join(www, 'app.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: TARGET,
  minify: true,
  legalComments: 'eof',
  charset: 'utf8',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});
await build({
  entryPoints: [join(src, 'gaya.css')],
  outfile: join(www, 'app.css'),
  bundle: true,
  minify: true,
  target: TARGET,
  logLevel: 'warning',
});
await cp(join(src, 'index.html'), join(www, 'index.html'));
await cp(join(src, 'aset'), join(www, 'aset'), { recursive: true });

// build.js: versi + pemeriksaan kemampuan WebView (skrip biasa, jalan sebelum modul).
const versi = paket.version;
await writeFile(
  join(www, 'build.js'),
  `window.AXTO_BUILD={versi:${JSON.stringify(versi)}};` +
    `(function(){var ok=typeof BigInt==='function'&&!!(window.crypto&&crypto.subtle)&&'noModule' in document.createElement('script');` +
    `if(!ok){document.addEventListener('DOMContentLoaded',function(){var a=document.getElementById('app');` +
    `if(a)a.innerHTML='<div class="layar tengah"><div class="isi"><h1>Perbarui WebView</h1><p class="redup">AXTO Wallet membutuhkan Android System WebView / Chrome versi baru. Perbarui lewat Play Store, lalu buka lagi.</p></div></div>';});}})();\n`,
);

if (process.argv.includes('--android')) {
  const tujuan = join(akar, 'android', 'app', 'src', 'main', 'assets', 'www');
  await rm(tujuan, { recursive: true, force: true });
  await mkdir(dirname(tujuan), { recursive: true });
  await cp(www, tujuan, { recursive: true });
}
console.log(`AXTO Wallet ${versi} dibangun → www/${process.argv.includes('--android') ? ' (+ aset Android)' : ''}`);
