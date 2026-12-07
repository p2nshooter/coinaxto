/**
 * Places the prepared drafts (docs-axto/surat/*.json) in the axto.io portal bucket (surat/draf/<name>.json), where the
 * admin desk's mail section reads them. Tries the credential sets given (A_*, then B_*) and uses the account that holds
 * the bucket. Prints names and counts only.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUCKET = process.env.BUCKET || 'axto-portal';
const DIR = dirname(fileURLToPath(import.meta.url));
const set = ['A', 'B'].map((p) => ({ label: p, acc: process.env[`${p}_ACC`], key: process.env[`${p}_KEY`], email: process.env[`${p}_EMAIL`] })).filter((x) => x.acc && x.key && x.email);
const h = (a) => ({ 'X-Auth-Email': a.email, 'X-Auth-Key': a.key });

let akun = null;
for (const a of set) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a.acc}/r2/buckets/${BUCKET}`, { headers: h(a) });
  console.log(`credential set ${a.label}: bucket ${BUCKET} ${r.ok ? 'found' : `not found (${r.status})`}`);
  if (r.ok) { akun = a; break; }
}
if (!akun) { console.log(`::error::no credential set reaches the bucket ${BUCKET}`); process.exit(1); }

const berkas = readdirSync(DIR).filter((f) => f.endsWith('.json'));
let gagal = 0;
for (const f of berkas) {
  const isi = readFileSync(join(DIR, f));
  JSON.parse(isi); // only well-formed drafts go up
  const kunci = `surat/draf/${basename(f)}`;
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${akun.acc}/r2/buckets/${BUCKET}/objects/${encodeURIComponent(kunci)}`, { method: 'PUT', headers: { ...h(akun), 'content-type': 'application/json' }, body: isi });
  const j = await r.json().catch(() => ({}));
  console.log(`${kunci}: ${r.ok && j.success !== false ? 'uploaded' : `FAILED ${r.status}`} (${isi.length} bytes)`);
  if (!r.ok || j.success === false) gagal += 1;
}
process.exit(gagal ? 1 : 0);
