// Uji kunci otomatis: pilihan 5/10/15 menit dan tanpa kunci; diam dan latar belakang memakai pilihan yang sama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KUNCI_BAWAAN, PILIHAN_KUNCI, kunciKarenaDiam, kunciSetelahLatar, labelKunci, menitKunci } from '../src/kunci.js';

const MENIT = 60_000;

test('pilihan: 5, 10, 15 menit dan tanpa kunci otomatis', () => {
  assert.deepEqual(PILIHAN_KUNCI, [5, 10, 15, 0]);
  assert.equal(KUNCI_BAWAAN, 5);
  assert.deepEqual(PILIHAN_KUNCI.map(labelKunci), ['5 menit', '10 menit', '15 menit', 'Tidak']);
});

test('nilai tersimpan: pilihan sah dipakai apa adanya, nilai lama atau rusak menjadi 5 menit (bukan tanpa kunci)', () => {
  for (const m of PILIHAN_KUNCI) assert.equal(menitKunci(m), m);
  assert.equal(menitKunci('10'), 10);
  assert.equal(menitKunci('0'), 0);
  for (const salah of [1, 2, 7, 60, -5, 2.5, NaN, 'abc', null, undefined, '', false, true, {}, []]) assert.equal(menitKunci(salah), KUNCI_BAWAAN, String(salah));
});

test('didiamkan: mengunci hanya setelah lewat batas pilihan', () => {
  assert.equal(kunciKarenaDiam(5, 5 * MENIT), false);
  assert.equal(kunciKarenaDiam(5, 5 * MENIT + 1), true);
  assert.equal(kunciKarenaDiam(10, 9 * MENIT), false);
  assert.equal(kunciKarenaDiam(10, 10 * MENIT + 1), true);
  assert.equal(kunciKarenaDiam(15, 14 * MENIT), false);
  assert.equal(kunciKarenaDiam(15, 15 * MENIT + 1), true);
});

test('kembali dari latar belakang: mengikuti pilihan, bukan 60 detik tetap seperti dulu', () => {
  for (const m of [5, 10, 15]) {
    assert.equal(kunciSetelahLatar(m, 61_000), false, `${m} menit, ditinggal 61 detik`);
    assert.equal(kunciSetelahLatar(m, (m - 1) * MENIT), false, `${m} menit, ditinggal ${m - 1} menit`);
    assert.equal(kunciSetelahLatar(m, m * MENIT + 1), true, `${m} menit, ditinggal lebih dari ${m} menit`);
  }
});

test('tanpa kunci otomatis: tidak pernah mengunci karena diam atau ditinggal, berapa pun lamanya', () => {
  assert.equal(kunciKarenaDiam(0, 24 * 60 * MENIT), false);
  assert.equal(kunciSetelahLatar(0, 24 * 60 * MENIT), false);
});

test('aplikasi memakai aturan ini (tidak ada lagi batas 60 detik tetap saat kembali dari latar belakang)', () => {
  const src = readFileSync(new URL('../src/aplikasi.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/kunci\.js'/);
  assert.doesNotMatch(src, /tersembunyiSejak\s*>\s*60_000/);
  assert.doesNotMatch(src, /\[1,\s*5,\s*15\]/);
  assert.match(src, /kunciSetelahLatar\(/);
  assert.match(src, /kunciKarenaDiam\(/);
});
