// Wires node_modules to a local mobilewright monorepo checkout so the idiomatic
// `flow.test.ts` can resolve `@mobilewright/test` + `mobilewright` + the
// Playwright runner. The packages aren't published yet, so we link the
// monorepo's already-built node_modules.
//
//   MOBILEWRIGHT_DIR=/path/to/mobilewright node setup.mjs
//
// (Replace with a normal `npm install` once mobilewright is published.)
import { existsSync, lstatSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mw = process.env.MOBILEWRIGHT_DIR;
if (!mw) {
  console.error('Set MOBILEWRIGHT_DIR to your local mobilewright monorepo checkout.');
  process.exit(1);
}
const src = resolve(mw, 'node_modules');
if (!existsSync(src)) {
  console.error(`No node_modules at ${src} — run \`npm install && npm run build\` in mobilewright first.`);
  process.exit(1);
}
const target = join(here, 'node_modules');
try { if (lstatSync(target)) rmSync(target, { recursive: true, force: true }); } catch {}
symlinkSync(src, target, 'dir');
console.log(`linked tests/node_modules -> ${src}`);
