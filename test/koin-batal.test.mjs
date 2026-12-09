// Pembatalan listing AXTO Coin: hanya pesanan voucher milik penjual yang dipilih, dan alamat Seaport 1.6 benar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';
import { komponen, SEAPORT, VOUCHER, ABI } from '../koin-axto/market/koin-batal-opensea.mjs';

const P = '0x1111111111111111111111111111111111111111';
const daftar = (offerer, token, seaport = SEAPORT) => ({ protocol_address: seaport, protocol_data: { parameters: {
  offerer, zone: ethers.ZeroAddress, offer: [{ itemType: 3, token, identifierOrCriteria: '1', startAmount: '10', endAmount: '10' }],
  consideration: [{ itemType: 0, token: ethers.ZeroAddress, identifierOrCriteria: '0', startAmount: '5', endAmount: '5', recipient: offerer }],
  orderType: 3, startTime: '1', endTime: '2', zoneHash: ethers.ZeroHash, salt: '7', conduitKey: ethers.ZeroHash, totalOriginalConsiderationItems: 1, counter: '0' } } });

test('only the seller’s AXTO Coin voucher listings are picked', () => {
  const k = komponen(daftar(P, VOUCHER), P.toUpperCase().replace('0X', '0x'));
  assert.ok(k && k.offer[0].startAmount === 10n && k.counter === 0n && !('totalOriginalConsiderationItems' in k));
  assert.equal(komponen(daftar(P, '0x2222222222222222222222222222222222222222'), P), null); // museum work, not the coin
  assert.equal(komponen(daftar('0x3333333333333333333333333333333333333333', VOUCHER), P), null); // someone else's listing
  assert.equal(komponen(daftar(P, VOUCHER, '0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC'), P), null); // another Seaport
  const i = new ethers.Interface(ABI);
  assert.equal(i.getFunction('cancel').selector, '0xfd9f1e10');
  assert.equal(ethers.getAddress(SEAPORT), '0x0000000000000068F116a894984e2DB1123eB395');
});
