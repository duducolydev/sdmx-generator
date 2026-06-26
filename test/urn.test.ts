import { describe, it, expect } from 'vitest';
import { buildUrn, parseUrn } from '../src/core/model/urn';
import type { UrnParts } from '../src/core/model/urn';

const CASES: UrnParts[] = [
  { artifactClass: 'DataStructure', agencyID: 'TEST', id: 'DSD_TEST', version: '1.0' },
  { artifactClass: 'Codelist', agencyID: 'TEST', id: 'CL_FREQ', version: '1.0' },
  { artifactClass: 'ConceptScheme', agencyID: 'TEST', id: 'CS_TEST', version: '1.0' },
  { artifactClass: 'Concept', agencyID: 'TEST', id: 'CS_TEST', version: '1.0', itemId: 'FREQ' },
  { artifactClass: 'Code', agencyID: 'TEST', id: 'CL_FREQ', version: '1.0', itemId: 'A' },
];

describe('URN build', () => {
  it('DataStructure', () => {
    expect(buildUrn(CASES[0])).toBe(
      'urn:sdmx:org.sdmx.infomodel.datastructure.DataStructure=TEST:DSD_TEST(1.0)',
    );
  });

  it('Codelist', () => {
    expect(buildUrn(CASES[1])).toBe(
      'urn:sdmx:org.sdmx.infomodel.codelist.Codelist=TEST:CL_FREQ(1.0)',
    );
  });

  it('ConceptScheme', () => {
    expect(buildUrn(CASES[2])).toBe(
      'urn:sdmx:org.sdmx.infomodel.conceptscheme.ConceptScheme=TEST:CS_TEST(1.0)',
    );
  });

  it('Concept (item)', () => {
    expect(buildUrn(CASES[3])).toBe(
      'urn:sdmx:org.sdmx.infomodel.conceptscheme.Concept=TEST:CS_TEST(1.0).FREQ',
    );
  });

  it('Code (item)', () => {
    expect(buildUrn(CASES[4])).toBe(
      'urn:sdmx:org.sdmx.infomodel.codelist.Code=TEST:CL_FREQ(1.0).A',
    );
  });
});

describe('URN round-trip', () => {
  for (const parts of CASES) {
    it(`round-trip: ${parts.artifactClass}`, () => {
      const urn = buildUrn(parts);
      const parsed = parseUrn(urn);
      expect(parsed.artifactClass).toBe(parts.artifactClass);
      expect(parsed.agencyID).toBe(parts.agencyID);
      expect(parsed.id).toBe(parts.id);
      expect(parsed.version).toBe(parts.version);
      expect(parsed.itemId).toBe(parts.itemId);
    });
  }
});

describe('URN parse — invalid input', () => {
  it('throws on malformed URN', () => {
    expect(() => parseUrn('not-a-urn')).toThrow('Invalid SDMX URN');
  });
});
