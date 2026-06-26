import { describe, it, expect, beforeAll } from 'vitest';
import { analyze } from '../src/core/detection/index';
import type { AnalysisResult } from '../src/core/detection/index';
import { buildSampleRows } from './fixtures/sampleRows';

let result: AnalysisResult;

beforeAll(() => {
  result = analyze(buildSampleRows());
});

// ---------------------------------------------------------------------------
// Candidate key
// ---------------------------------------------------------------------------
describe('candidate key', () => {
  it('is exactly { REF_AREA, INDICATOR, TIME_PERIOD }', () => {
    expect(result.key).not.toBeNull();
    expect(result.key).toHaveLength(3);
    expect(result.key).toEqual(expect.arrayContaining(['REF_AREA', 'INDICATOR', 'TIME_PERIOD']));
  });

  it('does NOT include FREQ (constant column, ejected)', () => {
    expect(result.key).not.toContain('FREQ');
  });

  it('does NOT include OBS_STATUS or UNIT (attribute columns, ejected)', () => {
    expect(result.key).not.toContain('OBS_STATUS');
    expect(result.key).not.toContain('UNIT');
  });
});

// ---------------------------------------------------------------------------
// Code ↔ label pairs
// ---------------------------------------------------------------------------
describe('code/label pair detection', () => {
  it('detects REF_AREA ↔ REF_AREA_LABEL bijection', () => {
    const pair = result.pairs.find((p) => p.code === 'REF_AREA');
    expect(pair).toBeDefined();
    expect(pair?.label).toBe('REF_AREA_LABEL');
  });

  it('produces exactly one pair', () => {
    expect(result.pairs).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Column roles
// ---------------------------------------------------------------------------
describe('column roles', () => {
  const role = (col: string) => result.results.find((r) => r.column === col)!;

  it('FREQ → Dimension (top), WITH conflict flag (close to Attribute)', () => {
    const r = role('FREQ');
    expect(r.top.role).toBe('Dimension');
    expect(r.conflict).toBe(true);
  });

  it('REF_AREA → Dimension, no conflict', () => {
    const r = role('REF_AREA');
    expect(r.top.role).toBe('Dimension');
    expect(r.conflict).toBe(false);
  });

  it('REF_AREA_LABEL → Label (codelist)', () => {
    expect(role('REF_AREA_LABEL').top.role).toBe('Label (codelist)');
  });

  it('INDICATOR → Dimension, no conflict', () => {
    const r = role('INDICATOR');
    expect(r.top.role).toBe('Dimension');
    expect(r.conflict).toBe(false);
  });

  it('TIME_PERIOD → TimeDimension', () => {
    expect(role('TIME_PERIOD').top.role).toBe('TimeDimension');
  });

  it('OBS_VALUE → PrimaryMeasure', () => {
    expect(role('OBS_VALUE').top.role).toBe('PrimaryMeasure');
  });

  it('UNIT → Attribute (series/group level, depends on INDICATOR)', () => {
    const r = role('UNIT');
    expect(r.top.role).toBe('Attribute');
    expect(r.top.reason).toContain('série/groupe');
    expect(r.top.reason).toContain('INDICATOR');
  });

  it('OBS_STATUS → Attribute (observation level)', () => {
    const r = role('OBS_STATUS');
    expect(r.top.role).toBe('Attribute');
    expect(r.top.reason).toContain('observation');
  });
});

// ---------------------------------------------------------------------------
// Adversarial cases (§11 brief)
// ---------------------------------------------------------------------------
describe('adversarial cases', () => {
  it('OBS_STATUS does NOT become a Dimension (high variability must not usurp)', () => {
    const r = result.results.find((r) => r.column === 'OBS_STATUS')!;
    expect(r.top.role).not.toBe('Dimension');
  });

  it('OBS_VALUE (numeric, high cardinality) is NOT confused with a dimension code', () => {
    const r = result.results.find((r) => r.column === 'OBS_VALUE')!;
    expect(r.top.role).toBe('PrimaryMeasure');
  });

  it('FREQ (constant concept-dimension) triggers conflict flag, not silent dimension choice', () => {
    const r = result.results.find((r) => r.column === 'FREQ')!;
    expect(r.conflict).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// DSD skeleton
// ---------------------------------------------------------------------------
describe('DSD skeleton', () => {
  it('timeDimension is TIME_PERIOD', () => {
    expect(result.skeleton.timeDimension).toBe('TIME_PERIOD');
  });

  it('primaryMeasure is OBS_VALUE', () => {
    expect(result.skeleton.primaryMeasure).toBe('OBS_VALUE');
  });

  it('dimensions include FREQ, REF_AREA, INDICATOR (labels excluded)', () => {
    expect(result.skeleton.dimensions).toEqual(
      expect.arrayContaining(['FREQ', 'REF_AREA', 'INDICATOR']),
    );
    expect(result.skeleton.dimensions).not.toContain('REF_AREA_LABEL');
    expect(result.skeleton.dimensions).not.toContain('OBS_VALUE');
  });

  it('attributes include UNIT and OBS_STATUS', () => {
    const ids = result.skeleton.attributes.map((a) => a.id);
    expect(ids).toContain('UNIT');
    expect(ids).toContain('OBS_STATUS');
  });
});

// ---------------------------------------------------------------------------
// Codelist candidates
// ---------------------------------------------------------------------------
describe('codelist candidates', () => {
  it('REF_AREA codelist has labelColumn = REF_AREA_LABEL', () => {
    const cl = result.codelists.find((c) => c.forColumn === 'REF_AREA');
    expect(cl?.labelColumn).toBe('REF_AREA_LABEL');
  });

  it('FREQ codelist has standardHint mentioning CL_FREQ', () => {
    const cl = result.codelists.find((c) => c.forColumn === 'FREQ');
    expect(cl?.standardHint).toContain('CL_FREQ');
  });
});
