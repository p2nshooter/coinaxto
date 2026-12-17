import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAddress, toBeHex, zeroPadValue } from 'ethers';
import { ERC721, TOPIK_TRANSFER, pindaiNft, tambahDariTanda, tokenDariLog, tokenTersimpan } from '../src/nft.js';
import { MC3 } from '../src/rantai.js';

const A = getAddress('0x1111111111111111111111111111111111111111'); // wallet uji
const B = getAddress('0x2222222222222222222222222222222222222222');
const NOL = '0x0000000000000000000000000000000000000000';
const KONTRAK = getAddress('0x3333333333333333333333333333333333333333');
const LAIN = getAddress('0x4444444444444444444444444444444444444444');
const MC = '0xcA11bde05977b3631167028862bE2a173976CA11';
const pad = (a) => zeroPadValue(a, 32).toLowerCase();
const log = (blok, dari, ke, id, alamat = KONTRAK) => ({ address: alamat, blockNumber: blok, topics: [TOPIK_TRANSFER, pad(dari), pad(ke), zeroPadValue(toBeHex(id), 32)] });
const simBaru = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

/** Rantai tiruan: log tetap + pemilik sekarang; mencatat setiap rentang getLogs. */
function rantaiTiruan(logs, pemilikKini) {
  const rentang = [];
  const penyedia = {
    async getLogs({ address, topics, fromBlock, toBlock }) {
      rentang.push([fromBlock, toBlock]);
      assert.ok(toBlock - fromBlock <= 9, 'rentang log tidak melebihi batas node');
      assert.equal(topics[0], TOPIK_TRANSFER);
      return logs.filter(
        (l) => l.address.toLowerCase() === address.toLowerCase() && l.blockNumber >= fromBlock && l.blockNumber <= toBlock && (!topics[2] || l.topics[2] === topics[2].toLowerCase()),
      );
    },
  };
  return {
    rentang,
    jar: { rentangLog: 9, multicall3: MC },
    coba: (fn) => fn(penyedia),
    async panggil(to, data) {
      assert.equal(to, MC);
      const [calls] = MC3.decodeFunctionData('aggregate3', data);
      const hasil = calls.map((c) => {
        const id = ERC721.decodeFunctionData('ownerOf', c.callData)[0].toString();
        const p = pemilikKini.get(id);
        return p ? [true, ERC721.encodeFunctionResult('ownerOf', [p])] : [false, '0x'];
      });
      return MC3.encodeFunctionResult('aggregate3', [hasil]);
    },
  };
}

test('tokenDariLog: hanya ERC-721 (4 topik) ke alamat yang diminta', () => {
  assert.equal(tokenDariLog(log(1, NOL, A, 42), A), '42');
  assert.equal(tokenDariLog(log(1, NOL, B, 42), A), null);
  const erc20 = log(1, NOL, A, 42);
  erc20.topics = erc20.topics.slice(0, 3);
  assert.equal(tokenDariLog(erc20, A), null);
  assert.equal(tokenDariLog({ topics: ['0x00', 1, 2, 3] }, A), null);
});

test('pindaiNft: terbaru dulu, bertahap, ringan, hanya token yang masih dimiliki', async () => {
  const logs = [log(15, NOL, A, 5), log(20, NOL, A, 99), log(30, NOL, B, 9), log(42, NOL, A, 7), log(60, A, B, 7), log(95, NOL, A, 11), log(103, NOL, A, 13)];
  logs[1].topics = logs[1].topics.slice(0, 3); // log ERC-20 di blok 20 diabaikan
  const pemilikKini = new Map([['5', A], ['7', B], ['9', B], ['11', A], ['13', A]]);
  const rantai = rantaiTiruan(logs, pemilikKini);
  const sim = simBaru();
  const koleksi = { id: 'uji', kontrak: KONTRAK, mulai: 10 };
  const opsi = { sim, langkah: 3 };

  let r = await pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 100 });
  assert.deepEqual(r, { token: ['11'], selesai: false }, 'putaran pertama: NFT terbaru langsung tampil');
  assert.deepEqual(rantai.rentang, [[91, 100], [81, 90], [71, 80]]);

  r = await pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 100 });
  assert.deepEqual(r, { token: ['11'], selesai: false }, 'token 7 sudah dijual — tidak tampil');

  r = await pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 105 });
  assert.deepEqual(r.token.sort(), ['11', '13'], 'blok baru dibaca dulu');
  assert.equal(r.selesai, false);

  r = await pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 105 });
  assert.deepEqual(r.token.sort(), ['11', '13', '5']);
  assert.equal(r.selesai, true);
  assert.deepEqual(tokenTersimpan(A, KONTRAK, sim).sort(), ['11', '13', '5']);

  // rentang tidak tumpang tindih dan menutup seluruh blok 10..105 tepat sekali
  const blok = rantai.rentang.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).sort((x, y) => x - y);
  assert.deepEqual(blok, Array.from({ length: 96 }, (_, i) => 10 + i));

  const n = rantai.rentang.length;
  r = await pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 105 });
  assert.equal(rantai.rentang.length, n, 'sudah selesai & tidak ada blok baru → tidak membaca log lagi');
  await assert.rejects(pindaiNft(rantai, A, koleksi, { ...opsi, blokKini: 0 }), /blok sekarang/);
});

test('tambahDariTanda: NFT yang baru dibeli langsung tercatat, lalu dipastikan pemiliknya', async () => {
  const sim = simBaru();
  const koleksi = [{ id: 'uji', kontrak: KONTRAK, mulai: 10 }];
  const tanda = { logs: [log(200, NOL, A, 77), log(200, NOL, A, 88, LAIN), log(200, NOL, B, 66)] };
  assert.deepEqual(tambahDariTanda(A, tanda, koleksi, sim), [{ koleksi: 'uji', id: '77' }]);
  assert.deepEqual(tokenTersimpan(A, KONTRAK, sim), ['77']);
  const rantai = rantaiTiruan([], new Map([['77', A]]));
  const r = await pindaiNft(rantai, A, koleksi[0], { sim, blokKini: 205, langkah: 1 });
  assert.deepEqual(r.token, ['77'], 'tetap tampil walau riwayat lamanya belum terbaca');
});
