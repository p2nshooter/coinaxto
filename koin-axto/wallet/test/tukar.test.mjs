import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAddress } from 'ethers';
import { JARINGAN } from '../src/jaringan.js';
import { ROUTER, bangunIzin, bangunTukar, biayaKolam, minimalDiterima, rute } from '../src/tukar.js';
import { ERC20 } from '../src/rantai.js';

const jar = JARINGAN.base;

test('rute: USDC↔AXTO langsung, ETH↔AXTO lewat USDC (dua fee ETH/USDC)', () => {
  assert.equal(rute(jar, 'USDC', 'AXTO').length, 1);
  const ea = rute(jar, 'ETH', 'AXTO');
  assert.equal(ea.length, 2);
  assert.deepEqual(ea[0].nama, ['ETH', 'USDC', 'AXTO']);
  // jalur terkemas: 20 + 3 + 20 + 3 + 20 byte
  assert.equal((ea[0].jalur.length - 2) / 2, 66);
  assert.deepEqual(rute(jar, 'AXTO', 'AXTO'), []);
  assert.ok(Math.abs(biayaKolam(rute(jar, 'USDC', 'AXTO')[0]) - 0.01) < 1e-12);
});

test('minimal diterima memotong sesuai toleransi', () => {
  assert.equal(minimalDiterima(10_000n, 100), 9_900n);
  assert.equal(minimalDiterima(10_000n, 50), 9_950n);
});

test('transaksi tukar: ke ETH di-unwrap ke penerima; dari ETH membawa value', () => {
  const penerima = '0x00000000000000000000000000000000000000AA';
  const [r] = rute(jar, 'AXTO', 'ETH');
  const tx = bangunTukar(jar, { dari: 'AXTO', ke: 'ETH', jalur: r.jalur, jumlahMasuk: 10n ** 18n, minKeluar: 5n, penerima, tenggat: 2_000_000_000 });
  assert.equal(tx.to, jar.uniswap.router);
  assert.equal(tx.value, 0n);
  const [tenggat, data] = ROUTER.decodeFunctionData('multicall', tx.data);
  assert.equal(tenggat, 2_000_000_000n);
  assert.equal(data.length, 2);
  const [p] = ROUTER.decodeFunctionData('exactInput', data[0]);
  assert.equal(p.recipient, '0x0000000000000000000000000000000000000002');
  const [min, ke] = ROUTER.decodeFunctionData('unwrapWETH9', data[1]);
  assert.equal(min, 5n);
  assert.equal(getAddress(ke), getAddress(penerima));

  const [r2] = rute(jar, 'ETH', 'AXTO');
  const tx2 = bangunTukar(jar, { dari: 'ETH', ke: 'AXTO', jalur: r2.jalur, jumlahMasuk: 7n, minKeluar: 1n, penerima, tenggat: 2_000_000_000 });
  assert.equal(tx2.value, 7n);
  const [, data2] = ROUTER.decodeFunctionData('multicall', tx2.data);
  assert.equal(data2.length, 1);
  assert.equal(getAddress(ROUTER.decodeFunctionData('exactInput', data2[0])[0].recipient), getAddress(penerima));
});

test('izin hanya sebesar jumlah tukar (bukan tak terbatas)', () => {
  const tx = bangunIzin(jar, 'USDC', 1_500_000n);
  assert.equal(tx.to, jar.token.USDC.alamat);
  const [spender, jumlah] = ERC20.decodeFunctionData('approve', tx.data);
  assert.equal(getAddress(spender), getAddress(jar.uniswap.router));
  assert.equal(jumlah, 1_500_000n);
});
