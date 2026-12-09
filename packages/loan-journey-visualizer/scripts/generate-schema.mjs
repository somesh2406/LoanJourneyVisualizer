// Generates schema/journey-data.schema.json from the TypeScript contract
// (src/core/contract/types.ts). The types are the single source of truth.
//   node scripts/generate-schema.mjs           write the schema
//   node scripts/generate-schema.mjs --check   fail if the committed schema is stale
import { createGenerator } from 'ts-json-schema-generator';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'schema/journey-data.schema.json');

const schema = createGenerator({
  path: resolve(root, 'src/core/contract/types.ts'),
  tsconfig: resolve(root, 'tsconfig.json'),
  type: 'JourneyData',
  expose: 'export',
  topRef: true,
  jsDoc: 'extended',
  additionalProperties: true,
  skipTypeCheck: true,
}).createSchema('JourneyData');

const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const doc = {
  $id: 'https://github.com/somesh2406/LoanJourneyVisualizer/schema/journey-data.schema.json',
  title: 'Loan Journey Visualizer — journey data',
  description: `Data contract for ${pkg.name}. Generated from src/core/contract/types.ts; do not edit by hand.`,
  ...schema,
};
const text = `${JSON.stringify(doc, null, 2)}\n`;

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(out, 'utf8');
  } catch {
    // missing file is reported below
  }
  if (current !== text) {
    console.error('schema/journey-data.schema.json is out of date. Run `npm run schema`.');
    process.exit(1);
  }
  console.log('schema is up to date');
} else {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${out}`);
}
