/**
 * Akses rantai (hanya baca + siarkan transaksi yang sudah ditandatangani di HP).
 * Node publik gratis dipakai bergantian: bila satu sibuk/limit/putus, otomatis pindah ke berikutnya.
 */
import { FetchRequest, Interface, JsonRpcProvider, Network, Transaction, getAddress, zeroPadValue } from 'ethers';

export const ERC20 = new Interface([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
]);
export const MC3 = new Interface([
  'function aggregate3((address target, bool allowFailure, bytes callData)[] calls) payable returns ((bool success, bytes returnData)[] returnData)',
  'function getEthBalance(address) view returns (uint256)',
  'function getBlockNumber() view returns (uint256)',
]);
const KOLAM = new Interface(['function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16, uint16, uint16, uint8, bool)']);
const UMPAN = new Interface(['function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)']);
const ORACLE = new Interface(['function getL1Fee(bytes) view returns (uint256)']);
const TOPIK_TRANSFER = ERC20.getEvent('Transfer').topicHash;

const TIP_MIN = 1_000_000n; // 0,001 gwei
const TIP_MAKS = 50_000_000n; // 0,05 gwei — Base murah; jangan pernah membayar tip 1 gwei bawaan

export function galatJaringan(e) {
  if (!e) return false;
  if (['NETWORK_ERROR', 'SERVER_ERROR', 'TIMEOUT', 'UNKNOWN_ERROR', 'BAD_DATA'].includes(e.code)) return true;
  return /rate|limit|429|timeout|fetch|network|50[234]|too many|unexpected token|failed to/i.test(String(e.message || ''));
}

const batasWaktu = (janji, ms) =>
  Promise.race([janji, new Promise((_, tolak) => setTimeout(() => tolak(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), ms))]);

export class Rantai {
  constructor(jar) {
    this.jar = jar;
    const jaringan = Network.from({ name: jar.id, chainId: jar.chainId });
    this.penyedia = jar.rpc.map((url) => {
      const req = new FetchRequest(url);
      req.timeout = 15_000;
      req.setThrottleParams({ maxAttempts: 1 });
      return new JsonRpcProvider(req, jaringan, { staticNetwork: jaringan, batchMaxCount: 1, cacheTimeout: -1 });
    });
    this.i = 0;
  }

  /** Jalankan fn(penyedia); pindah node hanya untuk galat jaringan/limit, bukan untuk revert. */
  async coba(fn) {
    let akhir;
    for (let k = 0; k < this.penyedia.length; k++) {
      const idx = (this.i + k) % this.penyedia.length;
      try {
        const r = await batasWaktu(fn(this.penyedia[idx]), 20_000);
        this.i = idx;
        return r;
      } catch (e) {
        akhir = e;
        if (!galatJaringan(e)) throw e;
      }
    }
    throw akhir;
  }

  panggil(to, data, dari) {
    return this.coba((p) => p.call({ to, data, ...(dari ? { from: dari } : {}) }));
  }

  /** Saldo AXTO/USDC/ETH + harga AXTO (kolam) + harga ETH (Chainlink) dalam satu eth_call (Multicall3). */
  async ringkasan(alamat) {
    const { token, multicall3, kolamAxto, chainlinkEthUsd } = this.jar;
    const calls = [
      [token.AXTO.alamat, ERC20.encodeFunctionData('balanceOf', [alamat])],
      [token.USDC.alamat, ERC20.encodeFunctionData('balanceOf', [alamat])],
      [multicall3, MC3.encodeFunctionData('getEthBalance', [alamat])],
      [kolamAxto.alamat, KOLAM.encodeFunctionData('slot0')],
      [chainlinkEthUsd, UMPAN.encodeFunctionData('latestRoundData')],
      [multicall3, MC3.encodeFunctionData('getBlockNumber')],
    ].map(([target, callData]) => ({ target, allowFailure: true, callData }));
    const mentah = await this.panggil(multicall3, MC3.encodeFunctionData('aggregate3', [calls]));
    const [hasil] = MC3.decodeFunctionResult('aggregate3', mentah);
    const ambil = (i, iface, fn) => (hasil[i].success ? iface.decodeFunctionResult(fn, hasil[i].returnData) : null);
    const axto = ambil(0, ERC20, 'balanceOf')?.[0] ?? null;
    const usdc = ambil(1, ERC20, 'balanceOf')?.[0] ?? null;
    const eth = ambil(2, MC3, 'getEthBalance')?.[0] ?? null;
    const slot0 = ambil(3, KOLAM, 'slot0');
    const umpan = ambil(4, UMPAN, 'latestRoundData');
    const blok = Number(ambil(5, MC3, 'getBlockNumber')?.[0] ?? 0);
    return {
      saldo: { AXTO: axto, USDC: usdc, ETH: eth },
      harga: { AXTO: slot0 ? hargaDariSqrt(slot0[0], token.USDC, token.AXTO) : null, USDC: 1, ETH: umpan ? Number(umpan[1]) / 1e8 : null },
      blok,
    };
  }

  async biaya() {
    const [blok, saran] = await Promise.all([
      this.coba((p) => p.getBlock('latest')),
      this.coba((p) => p.send('eth_maxPriorityFeePerGas', [])).catch(() => null),
    ]);
    const dasar = blok?.baseFeePerGas ?? 0n;
    let tip = saran ? BigInt(saran) : TIP_MIN;
    if (tip < TIP_MIN) tip = TIP_MIN;
    if (tip > TIP_MAKS) tip = TIP_MAKS;
    return { dasar, maxPriorityFeePerGas: tip, maxFeePerGas: dasar * 2n + tip };
  }

  async biayaL1(tx) {
    const data = ORACLE.encodeFunctionData('getL1Fee', [Transaction.from({ ...tx, from: undefined }).unsignedSerialized]);
    return ORACLE.decodeFunctionResult('getL1Fee', await this.panggil(this.jar.oracleGasL1, data))[0];
  }

  /**
   * Siapkan transaksi EIP-1559 lengkap untuk ditandatangani di HP.
   * Mengembalikan tx + perkiraan biaya (wajar) dan biaya maksimum (batas atas).
   */
  async siapkan(dari, { to, data = '0x', value = 0n }) {
    const [nonce, fee, gas] = await Promise.all([
      this.coba((p) => p.getTransactionCount(dari, 'pending')),
      this.biaya(),
      this.coba((p) => p.estimateGas({ from: dari, to, data, value })),
    ]);
    const gasLimit = (gas * 125n) / 100n + 5_000n;
    const tx = { type: 2, chainId: this.jar.chainId, nonce, to, data, value, gasLimit, maxFeePerGas: fee.maxFeePerGas, maxPriorityFeePerGas: fee.maxPriorityFeePerGas };
    let l1 = 0n;
    try {
      l1 = await this.biayaL1(tx);
    } catch {
      /* oracle tidak tersedia: perkiraan tanpa biaya L1 */
    }
    return { tx, perkiraan: gas * (fee.dasar + fee.maxPriorityFeePerGas) + l1, maksimum: gasLimit * fee.maxFeePerGas + l1 };
  }

  /** Tanda tangan di HP, lalu siarkan. Mengembalikan hash. */
  async kirim(penanda, tx) {
    const ttd = await penanda.signTransaction(tx);
    const hash = Transaction.from(ttd).hash;
    await this.coba(async (p) => {
      try {
        await p.broadcastTransaction(ttd);
      } catch (e) {
        const m = String(e?.message || '');
        if (/already known|known transaction|already imported/i.test(m)) return;
        if (/nonce too low/i.test(m) && (await p.getTransaction(hash).catch(() => null))) return;
        throw e;
      }
    });
    return hash;
  }

  /** Tunggu konfirmasi (polling 2 detik). null bila belum ada setelah batas waktu. */
  async tunggu(hash, ms = 180_000) {
    const akhir = Date.now() + ms;
    while (Date.now() < akhir) {
      const r = await this.coba((p) => p.getTransactionReceipt(hash)).catch(() => null);
      if (r) return r;
      await new Promise((z) => setTimeout(z, 2_000));
    }
    return null;
  }

  async izin(tokenAlamat, pemilik, pembelanja) {
    const r = await this.panggil(tokenAlamat, ERC20.encodeFunctionData('allowance', [pemilik, pembelanja]));
    return ERC20.decodeFunctionResult('allowance', r)[0];
  }

  /**
   * Riwayat transfer token (masuk & keluar) untuk alamat, dari blok `dari` sampai `ke`, dipecah per rentang yang diizinkan node.
   * Waktu dihitung dari nomor blok (Base: 2 detik per blok).
   */
  async riwayatToken(alamat, simbol, dari, ke, waktuBlokKe) {
    const t = this.jar.token[simbol];
    const topik = zeroPadValue(getAddress(alamat), 32);
    const item = [];
    for (let a = dari; a <= ke; a += this.jar.rentangLog + 1) {
      const b = Math.min(ke, a + this.jar.rentangLog);
      const [keluar, masuk] = await Promise.all([
        this.coba((p) => p.getLogs({ address: t.alamat, topics: [TOPIK_TRANSFER, topik], fromBlock: a, toBlock: b })),
        this.coba((p) => p.getLogs({ address: t.alamat, topics: [TOPIK_TRANSFER, null, topik], fromBlock: a, toBlock: b })),
      ]);
      const lihat = new Set();
      for (const log of [...keluar, ...masuk]) {
        const kunci = `${log.transactionHash}:${log.index}`;
        if (lihat.has(kunci)) continue;
        lihat.add(kunci);
        const ev = ERC20.parseLog(log);
        const daripada = getAddress(ev.args[0]);
        const kepada = getAddress(ev.args[1]);
        const sendiri = daripada === getAddress(alamat) && kepada === getAddress(alamat);
        item.push({
          hash: log.transactionHash,
          blok: log.blockNumber,
          waktu: (waktuBlokKe - (ke - log.blockNumber) * this.jar.detikPerBlok) * 1000,
          simbol,
          jumlah: ev.args[2].toString(),
          arah: sendiri ? 'sendiri' : daripada === getAddress(alamat) ? 'keluar' : 'masuk',
          lawan: daripada === getAddress(alamat) ? kepada : daripada,
        });
      }
    }
    return item;
  }
}

/** Harga token B dalam USD dari sqrtPriceX96 kolam USDC/B (urutan token0/token1 mengikuti alamat). */
export function hargaDariSqrt(sqrtPriceX96, usdc, lain) {
  const s = Number(sqrtPriceX96) / 2 ** 96;
  const p = s * s; // token1_mentah per token0_mentah
  const usdcToken0 = usdc.alamat.toLowerCase() < lain.alamat.toLowerCase();
  if (usdcToken0) {
    // lain per USDC (manusia) = p * 10^(dUSDC - dLain); harga USD per lain = kebalikannya
    const lainPerUsdc = p * 10 ** (usdc.desimal - lain.desimal);
    return lainPerUsdc > 0 ? 1 / lainPerUsdc : null;
  }
  // token0 = lain: USDC per lain = p * 10^(dLain - dUSDC)
  return p * 10 ** (lain.desimal - usdc.desimal);
}
