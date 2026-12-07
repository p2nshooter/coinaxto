/**
 * Simulasi pembelian langsung axto.io di rantai Base NYATA tanpa transaksi: `eth_call` ke Seaport 1.6 dengan state
 * override (lapisan sementara milik panggilan itu saja — tidak ada yang tersimpan, tidak ada gas, tidak ada yang disiarkan).
 * Dipakai (1) uji ujung-ke-ujung (jual-axto-uji-rantai.mjs) dan (2) penanda tangan (jual-axto.mjs) untuk membuktikan
 * tanda tangan + bukti Merkle wallet toko benar-benar diterima Seaport sebelum manifes diterbitkan.
 *
 * Slot penyimpanan (dicek lewat getter kontrak itu sendiri di uji): USDC FiatTokenV2_2 saldo = mapping slot 9,
 * allowance = mapping slot 10; AxtoCollection (OpenZeppelin 5.1 ERC721) pemilik = slot 2, saldo = slot 3, operator = slot 5.
 */
import { ethers } from 'ethers';
import * as J from '../engine/src/jual.js';
import { calldata } from '../worker/src/abi.js';

const ab = ethers.AbiCoder.defaultAbiCoder();
const slotPeta = (kunci, tipe, slot) => ethers.keccak256(ab.encode([tipe, 'uint256'], [kunci, slot]));
const slotPeta2 = (a, b, slot) => ethers.keccak256(ab.encode(['address', 'bytes32'], [b, slotPeta(a, 'address', slot)]));
export const SLOT = {
  usdcSaldo: (a) => slotPeta(a, 'address', 9),
  usdcIzin: (pemilik, spender) => slotPeta2(pemilik, spender, 10),
  nftPemilik: (id) => slotPeta(id, 'uint256', 2),
  nftSaldo: (a) => slotPeta(a, 'address', 3),
  nftOperator: (pemilik, operator) => slotPeta2(pemilik, operator, 5),
};
const kata = (v) => ethers.toBeHex(v, 32);

/** Pembeli simulasi: alamat acak yang tidak pernah dipakai (tidak memegang apa pun di rantai). */
export const pembeliAcak = () => ethers.Wallet.createRandom().address;

/**
 * Simulasikan `fulfillBasicOrder_efficient_6GL6yc` oleh `pembeli` untuk token `t` dari manifes `m` seharga `usd`.
 * `alihkanKe` (opsional, hanya uji): anggap token milik alamat itu + conduit disetujui (untuk penanda tangan uji).
 * Mengembalikan { ok, hasil } atau { ok: false, galat } (data revert Seaport/kontrak).
 */
export async function simulasiBeli({ provider, m, t, usd, tandaTangan, pembeli = pembeliAcak(), alihkanKe = null, blok = 'latest' }) {
  const jumlah = J.satuanUsdc(usd);
  const override = {
    [J.USDC]: { stateDiff: { [SLOT.usdcSaldo(pembeli)]: kata(jumlah), [SLOT.usdcIzin(pembeli, J.SEAPORT)]: kata(jumlah) } },
    [pembeli]: { balance: ethers.toQuantity(ethers.parseEther('1')) },
  };
  if (alihkanKe) {
    override[m.kontrak] = { stateDiff: { [SLOT.nftPemilik(t)]: ethers.zeroPadValue(alihkanKe, 32), [SLOT.nftSaldo(alihkanKe)]: kata(1n), [SLOT.nftOperator(alihkanKe, J.CONDUIT)]: kata(1n) } };
  }
  const data = calldata(J.SIG_BELI, [J.parameterBeli(m, t, usd, tandaTangan)]);
  try {
    const hasil = await provider.send('eth_call', [{ from: pembeli, to: J.SEAPORT, data, gas: ethers.toQuantity(800_000) }, blok, override]);
    return { ok: BigInt(hasil) === 1n, hasil };
  } catch (e) {
    const d = e?.error?.data ?? e?.data ?? e?.info?.error?.data ?? null;
    return { ok: false, galat: d && d !== '0x' ? namaGalat(d) : (e.shortMessage || e.message || 'revert').slice(0, 120) };
  }
}

/** Nama galat Seaport/validator yang umum dari data revert (selector 4 bita). */
const GALAT = Object.fromEntries([
  'InvalidSigner()', 'InvalidSignature()', 'BadSignatureV(uint8)', 'InvalidTime(uint256,uint256)', 'OrderAlreadyFilled(bytes32)',
  'OrderIsCancelled(bytes32)', 'InvalidBasicOrderParameterEncoding()', 'InvalidConduit(bytes32,address)', 'TokenTransferGenericFailure(address,address,address,uint256,uint256)',
  'InvalidERC721TransferAmount(uint256)', 'InsufficientNativeTokensSupplied()', 'InvalidMsgValue(uint256)', 'BadContractSignature()', 'InvalidProof()',
].map((s) => [ethers.id(s).slice(0, 10), s]));
export const namaGalat = (d) => `${GALAT[String(d).slice(0, 10)] ?? 'galat'} ${String(d).slice(0, 10)}${String(d).length > 10 ? '…' : ''}`;
