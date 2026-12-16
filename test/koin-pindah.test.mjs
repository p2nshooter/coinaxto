// Penghentian penjualan voucher AXTO Coin: hanya kunci penjual yang boleh mengirim, hanya ke wallet biasa, dan aman diulang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import { periksa, ABI_VOUCHER, VOUCHER, AXTO } from '../koin-axto/market/koin-pindah-voucher.mjs';

const P = '0x1111111111111111111111111111111111111111';
const T = '0x2222222222222222222222222222222222222222';
const dasar = { penjual: P, dompet: P.toUpperCase().replace('0X', '0x'), tujuan: T, kodeTujuan: '0x', saldo: 50_000_000n };

test('moves only with the seller key, to a plain wallet, while the seller still holds vouchers', () => {
  assert.equal(periksa(dasar), null);
  assert.match(periksa({ ...dasar, dompet: T }), /BUKAN kunci wallet penjual/);
  assert.match(periksa({ ...dasar, tujuan: ethers.ZeroAddress }), /tidak terbaca/);
  assert.match(periksa({ ...dasar, tujuan: P }), /sama dengan wallet penjual/);
  assert.match(periksa({ ...dasar, kodeTujuan: '0x6080' }), /kontrak, bukan wallet/);
  assert.match(periksa({ ...dasar, saldo: 0n }), /sudah tidak memegang voucher/);
});

test('calls the ERC-1155 transfer and the live contract addresses', () => {
  const i = new ethers.Interface(ABI_VOUCHER);
  assert.equal(i.getFunction('safeTransferFrom').selector, '0xf242432a');
  assert.equal(i.getFunction('beli').selector, '0xb7dc3644');
  assert.equal(ethers.getAddress(VOUCHER), VOUCHER);
  assert.equal(ethers.getAddress(AXTO), AXTO);
});
