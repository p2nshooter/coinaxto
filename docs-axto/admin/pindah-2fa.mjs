/**
 * axto.io admin 2FA (owner, 8 Dec 2026: "Axto.io punya 2fa nya sendiri"). The key the owner set up for axto.io on
 * 28 Nov 2026 sits in the old account's private bucket (axto-nft-data, private/admin-2fa.json). The static axto.io
 * checks admin sign-ins against the portal bucket (axto-portal, sistem/admin-2fa.json), so the key is copied there once.
 * An existing key in the portal bucket is never overwritten. Only outcomes are printed, never the key.
 */
const set = ['A', 'B'].map((p) => ({ label: p, acc: process.env[`${p}_ACC`], key: process.env[`${p}_KEY`], email: process.env[`${p}_EMAIL`] })).filter((x) => x.acc && x.key && x.email);
const h = (a) => ({ 'X-Auth-Email': a.email, 'X-Auth-Key': a.key });
const obj = (a, b, k, init = {}) => fetch(`https://api.cloudflare.com/client/v4/accounts/${a.acc}/r2/buckets/${b}/objects/${encodeURIComponent(k)}`, { ...init, headers: { ...h(a), ...(init.headers ?? {}) } });
const bersih = (s) => String(s ?? '').toUpperCase().replace(/[\s=-]/g, '');
const sah = (j) => /^[A-Z2-7]{16,128}$/.test(bersih(j?.totp));
const cari = async (bucket) => { for (const a of set) { const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a.acc}/r2/buckets/${bucket}`, { headers: h(a) }); if (r.ok) return a; } return null; };

const portal = await cari('axto-portal');
const lama = await cari('axto-nft-data');
console.log(`portal bucket: ${portal ? `set ${portal.label}` : 'not reachable'} · old bucket: ${lama ? `set ${lama.label}` : 'not reachable'}`);
if (!portal) process.exit(1);

const ada = await obj(portal, 'axto-portal', 'sistem/admin-2fa.json');
if (ada.ok && sah(await ada.json().catch(() => null))) { console.log('admin 2FA: already in the portal bucket — left as it is'); process.exit(0); }
if (!lama) { console.log('admin 2FA: old bucket not reachable'); process.exit(1); }

let sumber = null;
for (const k of ['private/admin-2fa.json', 'private/admin-2fa']) {
  const r = await obj(lama, 'axto-nft-data', k);
  if (!r.ok) { console.log(`old bucket ${k}: ${r.status}`); continue; }
  const j = await r.json().catch(() => null);
  if (sah(j)) { sumber = bersih(j.totp); console.log(`old bucket ${k}: a 2FA key`); break; }
  console.log(`old bucket ${k}: present, not a 2FA key`);
}
if (!sumber) process.exit(1);
const w = await obj(portal, 'axto-portal', 'sistem/admin-2fa.json', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ totp: sumber, dari: 'axto.io 28 Nov 2026', dipindah: new Date().toISOString() }) });
console.log(`admin 2FA: ${w.ok ? 'copied to the portal bucket' : `write failed (${w.status})`}`);
process.exit(w.ok ? 0 : 1);
