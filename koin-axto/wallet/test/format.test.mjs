import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bacaJumlah, fmtHarga, fmtJumlah, fmtUsd, pendek, potongDesimal } from '../src/format.js';

test('bacaJumlah: koma/titik desimal, tolak masukan ganda/huruf', () => {
  assert.equal(bacaJumlah('1,5'), '1.5');
  assert.equal(bacaJumlah('1.5'), '1.5');
  assert.equal(bacaJumlah(' 2500 '), '2500');
  assert.equal(bacaJumlah('.25'), '0.25');
  assert.equal(bacaJumlah('7.'), '7');
  assert.equal(bacaJumlah('1.000,5'), null);
  assert.equal(bacaJumlah('abc'), null);
  assert.equal(bacaJumlah(''), null);
  assert.equal(bacaJumlah('-1'), null);
});

test('potongDesimal mengikuti desimal token', () => {
  assert.equal(potongDesimal('1.123456789', 6), '1.123456');
  assert.equal(potongDesimal('42', 6), '42');
});

test('format gaya Indonesia', () => {
  assert.equal(fmtUsd(12500), '$12.500,00');
  assert.equal(fmtUsd(0.004), '<$0,01');
  assert.equal(fmtUsd(null), '—');
  assert.equal(fmtHarga(0.0000009988123), '$0,0000009988');
  assert.equal(fmtHarga(3120.5), '$3.120,50');
  assert.equal(fmtJumlah(90000000), '90.000.000');
  assert.equal(fmtJumlah(1.23456789), '1,2346');
  assert.equal(pendek('0xa9c94851F7eF17217326287DC7827966e4d14d55'), '0xa9c9…4d55');
});
