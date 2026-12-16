import { test } from 'node:test';
import assert from 'node:assert/strict';
import { akar, susun, hargaAxto, biaya, USDC, TIP_MAKS, AXTO_KOLAM, USDC_KOLAM } from '../koin-axto/market/koin-dex.mjs';

test('akar: akar kuadrat bilangan bulat dibulatkan ke bawah', () => {
  for (const n of [0n, 1n, 2n, 3n, 4n, 15n, 16n, 17n, 10n ** 40n, 2n ** 192n + 12345n]) {
    const r = akar(n);
    assert.ok(r * r <= n && (r + 1n) * (r + 1n) > n, String(n));
  }
});

test('susun: urutan token kolam dan harga awal 1 AXTO = $0,000001 (10 jt AXTO + 10 USDC)', () => {
  const kecil = '0x0000000000000000000000000000000000000001';
  const besar = '0xffffffffffffffffffffffffffffffffffffffff';
  const a = susun(kecil);
  assert.equal(a.token0, kecil);
  assert.equal(a.token1, USDC);
  assert.equal(a.jumlah0, AXTO_KOLAM);
  assert.equal(a.jumlah1, USDC_KOLAM);
  assert.ok(a.axtoDulu);
  assert.ok(Math.abs(hargaAxto(a.sqrtP, true) - 1e-6) / 1e-6 < 1e-9);
  const b = susun(besar);
  assert.equal(b.token0, USDC);
  assert.equal(b.jumlah0, USDC_KOLAM);
  assert.ok(!b.axtoDulu);
  assert.ok(Math.abs(hargaAxto(b.sqrtP, false) - 1e-6) / 1e-6 < 1e-9);
});

test('biaya: tip saran RPC dibatasi 0,01 gwei; maxFee = 2 × dasar + tip', async () => {
  const palsu = (tip) => ({ getBlock: async () => ({ baseFeePerGas: 5_000_000n }), send: async () => `0x${tip.toString(16)}` });
  const mahal = await biaya(palsu(10n ** 9n));
  assert.equal(mahal.maxPriorityFeePerGas, TIP_MAKS);
  assert.equal(mahal.maxFeePerGas, 10_000_000n + TIP_MAKS);
  const murah = await biaya(palsu(1_000_000n));
  assert.equal(murah.maxPriorityFeePerGas, 1_000_000n);
  assert.equal(murah.maxFeePerGas, 11_000_000n);
});
