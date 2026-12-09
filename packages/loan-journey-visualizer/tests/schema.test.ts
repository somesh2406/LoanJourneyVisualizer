import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateJourneyData } from '../src';
import { createLargeJourney, journeyFixtures, scenarioActiveUnderwriting } from '../src/fixtures';

const schema = JSON.parse(readFileSync(resolve(__dirname, '../schema/journey-data.schema.json'), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

const mutate = (fn: (d: Record<string, any>) => void) => {
  const d = structuredClone(scenarioActiveUnderwriting) as unknown as Record<string, any>;
  fn(d);
  return d;
};

describe('published JSON Schema', () => {
  it.each(journeyFixtures.map((f) => [f.id, f.data] as const))('accepts fixture %s (and so does the runtime validator)', (_id, data) => {
    expect(validateSchema(data), JSON.stringify(validateSchema.errors?.slice(0, 3))).toBe(true);
    expect(validateJourneyData(data).valid).toBe(true);
  });

  it('accepts a generated large journey', () => {
    const data = createLargeJourney({ stages: 60, lanes: 6 });
    expect(validateSchema(data)).toBe(true);
    expect(validateJourneyData(data).valid).toBe(true);
  });

  const structural: Array<[string, (d: Record<string, any>) => void]> = [
    ['missing execution', (d) => delete d.execution],
    ['wrong schemaVersion', (d) => (d.schemaVersion = '1.0')],
    ['stage without laneId', (d) => delete d.definition.stages[0].laneId],
    ['identifier with spaces', (d) => (d.definition.stages[0].id = 'bad id')],
    ['timestamp without offset', (d) => (d.execution.events[0].timestamp = '2026-11-24T09:32:00')],
    ['non-integer sequence', (d) => (d.execution.events[0].sequence = 'one')],
    ['unknown event kind', (d) => (d.execution.events[0].kind = 'teleported')],
    ['lanes not an array', (d) => (d.definition.lanes = {})],
  ];
  it.each(structural)('rejects %s in both validators', (_name, fn) => {
    const data = mutate(fn);
    expect(validateSchema(data)).toBe(false);
    expect(validateJourneyData(data).valid).toBe(false);
  });

  it('leaves referential rules to the runtime validator', () => {
    // JSON Schema cannot express "laneId must name a declared lane"; validateJourneyData does.
    const data = mutate((d) => (d.definition.stages[0].laneId = 'nowhere'));
    expect(validateSchema(data)).toBe(true);
    const result = validateJourneyData(data);
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.code).toBe('reference');
  });
});
