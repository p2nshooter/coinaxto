/**
 * Daftar jaringan AXTO Wallet. Base aktif sekarang; jaringan lain disiapkan bertahap (aktif: false) — begitu kontrak AXTO
 * dan kolamnya ada di jaringan itu, cukup isi blok yang sama lalu ubah `aktif` menjadi true.
 *
 * Semua alamat di sini publik (kontrak token, kolam, router Uniswap, oracle). Tidak ada kunci, tidak ada alamat wallet.
 */
export const JARINGAN = {
  base: {
    id: 'base',
    nama: 'Base',
    chainId: 8453,
    gas: 'ETH',
    aktif: true,
    // Node publik gratis, dicoba bergantian bila satu sibuk/limit. Node pertama mengizinkan eth_getLogs 50.000 blok.
    rpc: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org', 'https://base.llamarpc.com'],
    rentangLog: 49_999,
    detikPerBlok: 2,
    penjelajah: 'https://basescan.org',
    multicall3: '0xcA11bde05977b3631167028862bE2a173976CA11',
    // OP Stack: biaya L1 (data) dihitung oleh predeploy GasPriceOracle
    oracleGasL1: '0x420000000000000000000000000000000000000F',
    chainlinkEthUsd: '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70',
    uniswap: {
      quoterV2: '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a',
      router: '0x2626664c2603336E57B271c5C0b26F421741e481',
      weth: '0x4200000000000000000000000000000000000006',
      // kolam ETH/USDC yang dicoba; dipilih yang memberi hasil terbaik
      feeEthUsdc: [500, 3000],
    },
    token: {
      AXTO: {
        simbol: 'AXTO',
        nama: 'AXTO Coin',
        alamat: '0xa9c94851F7eF17217326287DC7827966e4d14d55',
        desimal: 18,
        ikon: 'aset/axto.png',
        blokTerbit: 71_274_924,
      },
      USDC: {
        simbol: 'USDC',
        nama: 'USD Coin',
        alamat: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
        desimal: 6,
        ikon: 'aset/usdc.svg',
      },
      ETH: { simbol: 'ETH', nama: 'Ether', alamat: null, desimal: 18, ikon: 'aset/eth.svg', asli: true },
    },
    // Kolam utama AXTO: USDC/AXTO 1 % (token0 = USDC)
    kolamAxto: { alamat: '0x287091682AB00C0bD59099Fb1f1f2EfD8132eD99', fee: 10_000 },
    tautan: {
      token: 'https://basescan.org/token/0xa9c94851F7eF17217326287DC7827966e4d14d55',
      kolam: 'https://dexscreener.com/base/0x287091682AB00C0bD59099Fb1f1f2EfD8132eD99',
      uniswap:
        'https://app.uniswap.org/swap?chain=base&inputCurrency=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&outputCurrency=0xa9c94851F7eF17217326287DC7827966e4d14d55',
    },
  },
  // Disiapkan bertahap — belum aktif (belum ada kontrak AXTO di jaringan ini).
  ethereum: { id: 'ethereum', nama: 'Ethereum', chainId: 1, gas: 'ETH', aktif: false },
  bnb: { id: 'bnb', nama: 'BNB Smart Chain', chainId: 56, gas: 'BNB', aktif: false },
  polygon: { id: 'polygon', nama: 'Polygon', chainId: 137, gas: 'POL', aktif: false },
  arbitrum: { id: 'arbitrum', nama: 'Arbitrum One', chainId: 42161, gas: 'ETH', aktif: false },
};

export const JARINGAN_AWAL = 'base';
export const URUTAN_TOKEN = ['AXTO', 'USDC', 'ETH'];
export const SITUS = 'https://axto.dev';
