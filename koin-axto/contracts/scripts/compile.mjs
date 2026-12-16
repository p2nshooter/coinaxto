/**
 * Kompilasi kontrak koin dengan solc-js (tanpa binari luar), pengaturan sama dengan kontrak AXTO sebelumnya
 * (solc 0.8.28, optimizer 200, evm paris). Default hanya src/AxtoCoin.sol; argumen lain = berkas di src/.
 * Artefak → out/<Nama>.json, masukan standar untuk verifikasi Sourcify → out/_verify-input.json, versi → out/_solc.json.
 */
import solc from 'solc';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pilih = process.argv.slice(2).length ? process.argv.slice(2) : ['AxtoCoin.sol'];
const sources = Object.fromEntries(pilih.map((f) => [`src/${f}`, { content: readFileSync(join(ROOT, 'src', f), 'utf8') }]));
const settings = { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris' };
const input = { language: 'Solidity', sources, settings: { ...settings, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } } };

function findImports(path) {
  for (const base of [join(ROOT, 'node_modules'), ROOT]) {
    const p = join(base, path);
    if (existsSync(p)) return { contents: readFileSync(p, 'utf8') };
  }
  return { error: `not found: ${path}` };
}

const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
for (const e of out.errors ?? []) console.error(e.formattedMessage);
if ((out.errors ?? []).some((e) => e.severity === 'error')) process.exit(1);
mkdirSync(join(ROOT, 'out'), { recursive: true });
for (const [file, contracts] of Object.entries(out.contracts)) {
  for (const [name, c] of Object.entries(contracts)) {
    if (!c.evm.bytecode.object || !file.startsWith('src/')) continue;
    writeFileSync(join(ROOT, 'out', `${name}.json`), JSON.stringify({ contractName: name, source: file, abi: c.abi, bytecode: `0x${c.evm.bytecode.object}`, deployedBytecode: `0x${c.evm.deployedBytecode.object}` }));
    console.log(`${name}: ${c.evm.deployedBytecode.object.length / 2} B`);
  }
}
const verifySources = Object.fromEntries(Object.keys(out.sources ?? {}).map((p) => [p, { content: sources[p]?.content ?? findImports(p).contents }]));
writeFileSync(join(ROOT, 'out', '_verify-input.json'), JSON.stringify({ language: 'Solidity', sources: verifySources, settings: { ...settings, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'metadata'] } } } }));
writeFileSync(join(ROOT, 'out', '_solc.json'), JSON.stringify({ version: solc.version() }));
console.log(`selesai (solc ${solc.version()})`);
