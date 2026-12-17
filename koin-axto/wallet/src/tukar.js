/**
 * Tukar AXTO ⇄ USDC ⇄ ETH lewat kolam Uniswap v3 di Base (tanpa perantara, tanpa biaya tambahan dari wallet).
 * Kutipan dari QuoterV2 (eth_call), eksekusi lewat SwapRouter02.multicall(tenggat, …) dengan batas minimal diterima.
 */
import { Interface, solidityPacked } from 'ethers';
import { ERC20 } from './rantai.js';

const QUOTER = new Interface([
  'function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)',
]);
export const ROUTER = new Interface([
  'function exactInput((bytes path, address recipient, uint256 amountIn, uint256 amountOutMinimum) params) payable returns (uint256 amountOut)',
  'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
  'function multicall(uint256 deadline, bytes[] data) payable returns (bytes[] results)',
]);
const ALAMAT_INI = '0x0000000000000000000000000000000000000002'; // konstanta SwapRouter02: ADDRESS_THIS

/** Daftar rute (lompatan token & fee) untuk pasangan dari→ke. ETH dilewatkan sebagai WETH. */
export function rute(jar, dari, ke) {
  if (dari === ke) return [];
  const { token: T, uniswap: U, kolamAxto } = jar;
  const fa = kolamAxto.fee;
  const hasil = [];
  for (const fe of U.feeEthUsdc) {
    const peta = {
      'USDC>AXTO': [[T.USDC.alamat, fa, T.AXTO.alamat], ['USDC', 'AXTO']],
      'AXTO>USDC': [[T.AXTO.alamat, fa, T.USDC.alamat], ['AXTO', 'USDC']],
      'ETH>AXTO': [[U.weth, fe, T.USDC.alamat, fa, T.AXTO.alamat], ['ETH', 'USDC', 'AXTO']],
      'AXTO>ETH': [[T.AXTO.alamat, fa, T.USDC.alamat, fe, U.weth], ['AXTO', 'USDC', 'ETH']],
      'ETH>USDC': [[U.weth, fe, T.USDC.alamat], ['ETH', 'USDC']],
      'USDC>ETH': [[T.USDC.alamat, fe, U.weth], ['USDC', 'ETH']],
    };
    const r = peta[`${dari}>${ke}`];
    if (!r) return [];
    const [lompat, nama] = r;
    const jenis = lompat.map((_, i) => (i % 2 ? 'uint24' : 'address'));
    const kunci = lompat.join('|');
    if (!hasil.some((x) => x.kunci === kunci)) hasil.push({ kunci, jalur: solidityPacked(jenis, lompat), nama, fee: lompat.filter((_, i) => i % 2) });
  }
  return hasil;
}

/** Kutipan terbaik di antara rute yang ada. null bila tidak ada rute yang bisa (likuiditas kurang dll.). */
export async function kutip(rantai, dari, ke, jumlahMasuk) {
  if (!jumlahMasuk || jumlahMasuk <= 0n) return null;
  let terbaik = null;
  for (const r of rute(rantai.jar, dari, ke)) {
    try {
      const data = QUOTER.encodeFunctionData('quoteExactInput', [r.jalur, jumlahMasuk]);
      const [keluar, , , gas] = QUOTER.decodeFunctionResult('quoteExactInput', await rantai.panggil(rantai.jar.uniswap.quoterV2, data));
      if (!terbaik || keluar > terbaik.keluar) terbaik = { ...r, keluar, gasPerkiraan: gas };
    } catch {
      /* rute ini tidak bisa — coba berikutnya */
    }
  }
  return terbaik;
}

export const minimalDiterima = (keluar, slipBps) => (keluar * BigInt(10_000 - slipBps)) / 10_000n;

/** Transaksi tukar (belum ditandatangani). */
export function bangunTukar(jar, { dari, ke, jalur, jumlahMasuk, minKeluar, penerima, tenggat }) {
  const keEth = ke === 'ETH';
  const data = [
    ROUTER.encodeFunctionData('exactInput', [{ path: jalur, recipient: keEth ? ALAMAT_INI : penerima, amountIn: jumlahMasuk, amountOutMinimum: minKeluar }]),
  ];
  if (keEth) data.push(ROUTER.encodeFunctionData('unwrapWETH9', [minKeluar, penerima]));
  return {
    to: jar.uniswap.router,
    data: ROUTER.encodeFunctionData('multicall', [BigInt(tenggat), data]),
    value: dari === 'ETH' ? jumlahMasuk : 0n,
  };
}

/** Izin token untuk router sebesar jumlah yang ditukar saja (bukan tak terbatas). */
export function bangunIzin(jar, simbol, jumlah) {
  return { to: jar.token[simbol].alamat, data: ERC20.encodeFunctionData('approve', [jar.uniswap.router, jumlah]), value: 0n };
}

/** Biaya kolam total (fraksi), mis. rute 0,05 % + 1 % ≈ 0,0105. */
export const biayaKolam = (r) => 1 - r.fee.reduce((m, f) => m * (1 - Number(f) / 1_000_000), 1);
