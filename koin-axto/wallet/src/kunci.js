/**
 * Kunci otomatis AXTO Wallet — aturan waktunya saja (murni, diuji tanpa layar).
 *
 * Pemilik, 18 Des 2026: „timer nya jg cepet bgt ke kunci … bisa kunci otomatis 5, 10–15 menit atau unlock“.
 * Dulu pilihannya 1/5/15 menit, tetapi kembali dari latar belakang selalu mengunci setelah 60 detik tanpa melihat pilihan
 * itu. Kini kedua keadaan (didiamkan, ditinggal ke aplikasi lain) mengikuti satu pilihan: 5, 10, 15 menit, atau tanpa kunci
 * otomatis (0). Menekan „Kunci sekarang“ dan memulai ulang aplikasi tetap mengunci wallet.
 */
export const PILIHAN_KUNCI = [5, 10, 15, 0]; // menit; 0 = tidak dikunci otomatis
export const KUNCI_BAWAAN = 5;

/** Nilai tersimpan → pilihan yang sah. Nilai lama (1 menit) atau rusak kembali ke bawaan, tidak pernah menjadi „tanpa kunci“. */
export function menitKunci(nilai) {
  const angka = typeof nilai === 'string' && /^\d{1,3}$/.test(nilai.trim()) ? Number(nilai.trim()) : nilai;
  return typeof angka === 'number' && PILIHAN_KUNCI.includes(angka) ? angka : KUNCI_BAWAAN;
}

/** Wallet terbuka tetapi tidak disentuh selama diamMs: perlu dikunci? */
export const kunciKarenaDiam = (menit, diamMs) => menit > 0 && diamMs > menit * 60_000;

/** Aplikasi kembali dari latar belakang setelah tersembunyiMs: perlu dikunci? Memakai pilihan yang sama. */
export const kunciSetelahLatar = (menit, tersembunyiMs) => menit > 0 && tersembunyiMs > menit * 60_000;

export const labelKunci = (menit) => (menit === 0 ? 'Tidak' : `${menit} menit`);
