import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaPembaruan, ambilJson, bacaVersi, kodeDariVersi, periksa, tersimpan, JEDA_PERIKSA } from '../src/pembaruan.js';

const simBaru = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};
const jawab = (isi, ok = true, status = 200) => async () => ({ ok, status, text: async () => (typeof isi === 'string' ? isi : JSON.stringify(isi)) });
const VERSI = { paket: 'dev.axto.wallet', versi: '1.2.3', kodeVersi: 10203, ukuran: 900000, terbaru: 'https://unduh.axto.dev/axto-wallet.apk', terbit: '2026-12-17T00:00:00Z' };

test('kodeDariVersi sama dengan versionCode APK', () => {
  assert.equal(kodeDariVersi('1.0.0'), 10000);
  assert.equal(kodeDariVersi('1.1.0'), 10100);
  assert.equal(kodeDariVersi('2.10.3'), 21003);
  for (const salah of ['1.0', 'v1.0.0', '1.0.0-beta', '', null, '1.100.0']) assert.equal(kodeDariVersi(salah), 0);
});

test('bacaVersi hanya menerima versi.json resmi', () => {
  assert.deepEqual(bacaVersi(VERSI), { versi: '1.2.3', kode: 10203, url: VERSI.terbaru, ukuran: 900000, terbit: VERSI.terbit });
  assert.equal(bacaVersi({ ...VERSI, paket: 'com.lain' }), null);
  assert.equal(bacaVersi({ ...VERSI, kodeVersi: 10204 }), null);
  assert.equal(bacaVersi({ ...VERSI, terbaru: 'https://contoh.com/axto-wallet.apk' }), null);
  assert.equal(bacaVersi({ ...VERSI, terbaru: 'https://unduh.axto.dev.contoh.com/a.apk' }), null);
  assert.equal(bacaVersi([]), null);
  assert.equal(bacaVersi(null), null);
});

test('adaPembaruan membandingkan kode versi', () => {
  const info = bacaVersi(VERSI);
  assert.equal(adaPembaruan(info, '1.0.0'), true);
  assert.equal(adaPembaruan(info, '1.2.3'), false);
  assert.equal(adaPembaruan(info, '1.3.0'), false);
  assert.equal(adaPembaruan(null, '1.0.0'), false);
  assert.equal(adaPembaruan(info, 'web'), false);
});

test('ambilJson: galat HTTP dan berkas terlalu besar ditolak', async () => {
  await assert.rejects(ambilJson('https://unduh.axto.dev/x', { ambil: jawab('{}', false, 404) }), /HTTP 404/);
  await assert.rejects(ambilJson('https://unduh.axto.dev/x', { ambil: jawab('x'.repeat(100)), maks: 10 }), /TERLALU_BESAR/);
  assert.deepEqual(await ambilJson('https://unduh.axto.dev/x', { ambil: jawab({ a: 1 }) }), { a: 1 });
});

test('periksa: paling sering sekali per 6 jam, kecuali dipaksa', async () => {
  const sim = simBaru();
  let n = 0;
  const ambil = async (...a) => (n++, jawab(VERSI)(...a));
  const kini = 1_000_000;
  assert.equal((await periksa({ ambil, sim, kini })).versi, '1.2.3');
  assert.equal(n, 1);
  assert.equal((await periksa({ ambil, sim, kini: kini + 60_000 })).versi, '1.2.3');
  assert.equal(n, 1, 'dalam 6 jam tidak mengambil lagi');
  await periksa({ ambil, sim, kini: kini + 60_000, paksa: true });
  assert.equal(n, 2);
  await periksa({ ambil, sim, kini: kini + 60_000 + JEDA_PERIKSA + 1 });
  assert.equal(n, 3);
  assert.equal(tersimpan(sim).info.kode, 10203);
});
