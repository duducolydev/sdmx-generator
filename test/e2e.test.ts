// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { analyze } from '../src/core/detection/index';
import { buildDsd, defaultConfigs } from '../src/core/model/build';
import { serialize } from '../src/core/serialize/sdmxml21';
import { validate } from '../src/core/validate/structural';
import { validateSdmxXml } from './helpers/validateXsd';
import { buildSampleRows } from './fixtures/sampleRows';
import type { ColumnOverride } from '../src/core/model/build';

const ROWS = buildSampleRows();
const META = { agency: 'TEST', dsdId: 'DSD_E2E', version: '1.0' };

function buildPipeline(overrides: ColumnOverride[] = []) {
  const analysis = analyze(ROWS);
  const configs = defaultConfigs(analysis, overrides);
  return buildDsd({ rows: ROWS, analysis, overrides, configs, meta: META });
}

describe('M5 — pipeline intégration', () => {
  it('rows → analyze → buildDsd → validate (0 erreurs)', () => {
    const { dsd, codelists, conceptScheme } = buildPipeline();
    const issues = validate({ dsd, codelists, conceptSchemes: [conceptScheme] });
    const errors = issues.filter((i) => i.severity === 'error');
    expect(errors, JSON.stringify(errors, null, 2)).toHaveLength(0);
  });

  it('le DSD généré contient une TimeDimension TIME_PERIOD et la mesure OBS_VALUE', () => {
    const { dsd } = buildPipeline();
    expect(dsd.timeDimension?.id).toBe('TIME_PERIOD');
    expect(dsd.measureList.id).toBe('OBS_VALUE');
  });

  it('serialize → XML valide XSD SDMX 2.1', () => {
    const { dsd, codelists, conceptScheme } = buildPipeline();
    const xml = serialize({ dsd, codelists, conceptSchemes: [conceptScheme] });
    expect(xml).toContain('<str:TimeDimension id="TIME_PERIOD">');
    expect(xml).toContain('<str:PrimaryMeasure id="OBS_VALUE">');
    const result = validateSdmxXml(xml);
    expect(result.valid, result.error).toBe(true);
  });

  it('validate() détecte les IDs dupliqués', () => {
    const { dsd, codelists, conceptScheme } = buildPipeline();
    const firstDim = dsd.dimensionList[0]!;
    const badDsd = {
      ...dsd,
      attributeList: [
        ...dsd.attributeList,
        {
          id: firstDim.id,
          conceptIdentity: firstDim.conceptIdentity,
          localRepresentation: firstDim.localRepresentation,
          assignmentStatus: 'Conditional' as const,
          attributeRelationship: { kind: 'primaryMeasure' as const },
        },
      ],
    };
    const issues = validate({ dsd: badDsd, codelists, conceptSchemes: [conceptScheme] });
    expect(issues.filter((i) => i.code === 'DUPLICATE_ID')).not.toHaveLength(0);
  });

  it('validate() détecte un format d\'ID invalide (commence par chiffre)', () => {
    const { dsd, codelists, conceptScheme } = buildPipeline();
    const badDsd = {
      ...dsd,
      dimensionList: [
        { ...dsd.dimensionList[0]!, id: '123BAD' },
        ...dsd.dimensionList.slice(1),
      ],
    };
    const issues = validate({ dsd: badDsd, codelists, conceptSchemes: [conceptScheme] });
    expect(issues.filter((i) => i.code === 'INVALID_ID_FORMAT')).not.toHaveLength(0);
  });

  it('validate() détecte une référence de dimension inexistante dans attributeRelationship', () => {
    const { dsd, codelists, conceptScheme } = buildPipeline();
    const badDsd = {
      ...dsd,
      attributeList: [
        {
          id: 'TEST_ATTR',
          conceptIdentity: dsd.measureList.conceptIdentity,
          localRepresentation: { kind: 'facets' as const, facets: { textType: 'String' as const } },
          assignmentStatus: 'Conditional' as const,
          attributeRelationship: {
            kind: 'dimensions' as const,
            dimensionIds: ['DIM_INEXISTANTE'],
          },
        },
      ],
    };
    const issues = validate({ dsd: badDsd, codelists, conceptSchemes: [conceptScheme] });
    expect(issues.filter((i) => i.code === 'INVALID_ATTR_REL')).not.toHaveLength(0);
  });
});
