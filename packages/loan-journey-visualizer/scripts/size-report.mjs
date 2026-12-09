// Prints raw and gzip sizes of the built package entry points.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css)$/.test(name)) files.push(p);
  }
};
walk(dist);
const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
let total = 0;
let totalGz = 0;
console.log('file'.padEnd(40), 'raw'.padStart(10), 'gzip'.padStart(10));
for (const f of files.sort()) {
  const buf = readFileSync(f);
  const gz = gzipSync(buf, { level: 9 }).length;
  total += buf.length;
  totalGz += gz;
  console.log(relative(dist, f).padEnd(40), kb(buf.length).padStart(10), kb(gz).padStart(10));
}
console.log('total'.padEnd(40), kb(total).padStart(10), kb(totalGz).padStart(10));
