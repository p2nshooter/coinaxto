/**
 * Jembatan ke Android (AxtoAndroid, disediakan MainActivity) dengan cadangan untuk peramban biasa.
 * Hanya salin/tempel/bagikan/buka tautan — tidak pernah menerima kunci atau frasa.
 */
const A = globalThis.AxtoAndroid;

export const diAndroid = !!A;

export async function salin(teks, { rahasia = false } = {}) {
  if (A) return A.salin(String(teks), !!rahasia);
  await navigator.clipboard.writeText(String(teks));
  return true;
}

export async function tempel() {
  if (A) return A.tempel() || '';
  try {
    return await navigator.clipboard.readText();
  } catch {
    return '';
  }
}

export async function bagikan(teks) {
  if (A) return A.bagikan(String(teks));
  if (navigator.share) return navigator.share({ text: String(teks) }).catch(() => {});
  return salin(teks);
}

/** Buka tautan https di peramban sistem (aplikasi tidak pernah memuat halaman luar di dalam dirinya). */
export function buka(url) {
  const u = String(url);
  if (!/^https:\/\//.test(u)) return;
  if (A) return A.buka(u);
  window.open(u, '_blank', 'noopener,noreferrer');
}

export const versi = () => (A ? A.versi() : globalThis.AXTO_BUILD?.versi || 'web');
