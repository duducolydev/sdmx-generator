// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { serialize } from '../src/core/serialize/sdmxml21';
import { buildUrn } from '../src/core/model/urn';
import type {
  DataStructureDefinition,
  Codelist,
  ConceptScheme,
} from '../src/core/model/types';
import { validateSdmxXml } from './helpers/validateXsd';

// ---------------------------------------------------------------------------
// Fixture: minimal realistic DSD matching detection-engine.js sample
// Agency TEST, version 1.0
// Dimensions: FREQ, REF_AREA, INDICATOR
// TimeDimension: TIME_PERIOD
// PrimaryMeasure: OBS_VALUE
// Attributes: UNIT (series level), OBS_STATUS (observation level)
// ---------------------------------------------------------------------------

const AGENCY = 'TEST';
const VER = '1.0';

const cs: ConceptScheme = {
  agencyID: AGENCY,
  id: 'CS_TEST',
  version: VER,
  names: { fr: 'Concepts TEST', en: 'TEST Concepts' },
  concepts: [
    { agencyID: AGENCY, id: 'FREQ', version: VER, names: { fr: 'Fréquence', en: 'Frequency' } },
    { agencyID: AGENCY, id: 'REF_AREA', version: VER, names: { fr: 'Zone géographique', en: 'Reference Area' } },
    { agencyID: AGENCY, id: 'INDICATOR', version: VER, names: { fr: 'Indicateur', en: 'Indicator' } },
    { agencyID: AGENCY, id: 'TIME_PERIOD', version: VER, names: { fr: 'Période', en: 'Time Period' } },
    { agencyID: AGENCY, id: 'OBS_VALUE', version: VER, names: { fr: 'Valeur', en: 'Obs Value' } },
    { agencyID: AGENCY, id: 'UNIT', version: VER, names: { fr: 'Unité', en: 'Unit' } },
    { agencyID: AGENCY, id: 'OBS_STATUS', version: VER, names: { fr: 'Statut', en: 'Obs Status' } },
  ],
};

function conceptUrn(conceptId: string) {
  return buildUrn({ artifactClass: 'Concept', agencyID: AGENCY, id: 'CS_TEST', version: VER, itemId: conceptId });
}

function clUrn(id: string) {
  return buildUrn({ artifactClass: 'Codelist', agencyID: AGENCY, id, version: VER });
}

const clFreq: Codelist = {
  agencyID: AGENCY, id: 'CL_FREQ', version: VER,
  names: { fr: 'Fréquence', en: 'Frequency' },
  codes: [
    { id: 'A', names: { fr: 'Annuelle', en: 'Annual' } },
    { id: 'M', names: { fr: 'Mensuelle', en: 'Monthly' } },
  ],
};

const clArea: Codelist = {
  agencyID: AGENCY, id: 'CL_REF_AREA', version: VER,
  names: { fr: 'Zone', en: 'Area' },
  codes: [
    { id: 'SN', names: { fr: 'Sénégal', en: 'Senegal' } },
    { id: 'ML', names: { fr: 'Mali', en: 'Mali' } },
    { id: 'CI', names: { fr: "Côte d'Ivoire", en: 'Ivory Coast' } },
  ],
};

const clInd: Codelist = {
  agencyID: AGENCY, id: 'CL_INDICATOR', version: VER,
  names: { fr: 'Indicateur', en: 'Indicator' },
  codes: [
    { id: 'GDP', names: { fr: 'PIB', en: 'GDP' } },
    { id: 'POP', names: { fr: 'Population', en: 'Population' } },
  ],
};

const clStatus: Codelist = {
  agencyID: AGENCY, id: 'CL_OBS_STATUS', version: VER,
  names: { fr: 'Statut', en: 'Status' },
  codes: [
    { id: 'A', names: { fr: 'Normal', en: 'Normal' } },
    { id: 'E', names: { fr: 'Estimé', en: 'Estimated' } },
    { id: 'P', names: { fr: 'Provisoire', en: 'Provisional' } },
  ],
};

const dsd: DataStructureDefinition = {
  agencyID: AGENCY,
  id: 'DSD_TEST',
  version: VER,
  names: { fr: 'DSD de test', en: 'Test DSD' },
  dimensionList: [
    {
      id: 'FREQ', position: 1,
      conceptIdentity: conceptUrn('FREQ'),
      localRepresentation: { kind: 'codelist', urn: clUrn('CL_FREQ') },
    },
    {
      id: 'REF_AREA', position: 2,
      conceptIdentity: conceptUrn('REF_AREA'),
      localRepresentation: { kind: 'codelist', urn: clUrn('CL_REF_AREA') },
    },
    {
      id: 'INDICATOR', position: 3,
      conceptIdentity: conceptUrn('INDICATOR'),
      localRepresentation: { kind: 'codelist', urn: clUrn('CL_INDICATOR') },
    },
  ],
  timeDimension: {
    id: 'TIME_PERIOD',
    conceptIdentity: conceptUrn('TIME_PERIOD'),
    localRepresentation: { kind: 'facets', facets: { textType: 'ObservationalTimePeriod' } },
  },
  measureList: {
    id: 'OBS_VALUE',
    conceptIdentity: conceptUrn('OBS_VALUE'),
  },
  attributeList: [
    {
      id: 'UNIT',
      conceptIdentity: conceptUrn('UNIT'),
      localRepresentation: { kind: 'facets', facets: { textType: 'String', maxLength: 12 } },
      assignmentStatus: 'Conditional',
      attributeRelationship: { kind: 'dimensions', dimensionIds: ['INDICATOR'] },
    },
    {
      id: 'OBS_STATUS',
      conceptIdentity: conceptUrn('OBS_STATUS'),
      localRepresentation: { kind: 'codelist', urn: clUrn('CL_OBS_STATUS') },
      assignmentStatus: 'Conditional',
      attributeRelationship: { kind: 'primaryMeasure' },
    },
  ],
};

const INPUT = { dsd, codelists: [clFreq, clArea, clInd, clStatus], conceptSchemes: [cs] };

// ---------------------------------------------------------------------------

describe('SDMX-ML 2.1 serializer — structure', () => {
  it('produces a well-formed XML declaration', () => {
    const xml = serialize(INPUT);
    expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  });

  it('has the v2_1 message namespace on root', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('xmlns:mes="http://www.sdmx.org/resources/sdmxml/schemas/v2_1/message"');
  });

  it('contains all 3 dimensions with position attributes', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('id="FREQ" position="1"');
    expect(xml).toContain('id="REF_AREA" position="2"');
    expect(xml).toContain('id="INDICATOR" position="3"');
  });

  it('contains TimeDimension', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('<str:TimeDimension id="TIME_PERIOD">');
  });

  it('contains PrimaryMeasure', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('<str:PrimaryMeasure id="OBS_VALUE">');
  });

  it('UNIT attribute has series-level (dimension) relationship', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('<str:Dimension><Ref id="INDICATOR"/></str:Dimension>');
  });

  it('OBS_STATUS attribute has observation-level (primaryMeasure) relationship', () => {
    const xml = serialize(INPUT);
    expect(xml).toContain('<str:PrimaryMeasure><Ref id="OBS_VALUE"/></str:PrimaryMeasure>');
  });

  it('codelists appear before ConceptSchemes in Structures', () => {
    const xml = serialize(INPUT);
    const clPos = xml.indexOf('<str:Codelists>');
    const csPos = xml.indexOf('<str:Concepts>');
    const dsPos = xml.indexOf('<str:DataStructures>');
    expect(clPos).toBeLessThan(csPos);
    expect(csPos).toBeLessThan(dsPos);
  });

  it('apostrophe in code name is preserved as-is (valid in XML element content)', () => {
    const xml = serialize(INPUT);
    // Apostrophe in element text does not require escaping — only & < > " need escaping
    expect(xml).toContain("Côte d'Ivoire");
  });
});

describe('SDMX-ML 2.1 serializer — XSD validation', () => {
  it('passes XSD validation against SDMXMessage.xsd', () => {
    const xml = serialize(INPUT);
    const result = validateSdmxXml(xml);
    expect(result.valid, result.error).toBe(true);
  });
});

describe('SDMX-ML 2.1 serializer — DSD without attributes', () => {
  it('omits AttributeList when attribute list is empty', () => {
    const minimal = { ...dsd, attributeList: [] };
    const xml = serialize({ ...INPUT, dsd: minimal });
    expect(xml).not.toContain('<str:AttributeList');
  });

  it('minimal DSD (no attrs, no codelists, no CS) still passes XSD validation', () => {
    const minDsd: DataStructureDefinition = {
      agencyID: AGENCY,
      id: 'DSD_MINIMAL',
      version: VER,
      names: { en: 'Minimal DSD' },
      dimensionList: [
        {
          id: 'DIM1', position: 1,
          conceptIdentity: conceptUrn('FREQ'),
          localRepresentation: { kind: 'facets', facets: { textType: 'String' } },
        },
      ],
      timeDimension: {
        id: 'TIME_PERIOD',
        conceptIdentity: conceptUrn('TIME_PERIOD'),
        localRepresentation: { kind: 'facets', facets: { textType: 'ObservationalTimePeriod' } },
      },
      measureList: { id: 'OBS_VALUE', conceptIdentity: conceptUrn('OBS_VALUE') },
      attributeList: [],
    };
    const xml = serialize({ dsd: minDsd, codelists: [], conceptSchemes: [] });
    const result = validateSdmxXml(xml);
    expect(result.valid, result.error).toBe(true);
  });
});
