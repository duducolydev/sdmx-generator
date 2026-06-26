import type {
  DataStructureDefinition,
  Codelist,
  ConceptScheme,
  LocalRepresentation,
  AttributeRelationship,
  LangMap,
} from '../model/types';
import { parseUrn } from '../model/urn';

export interface SerializeInput {
  dsd: DataStructureDefinition;
  codelists: Codelist[];
  conceptSchemes: ConceptScheme[];
}

const NS_MES = 'http://www.sdmx.org/resources/sdmxml/schemas/v2_1/message';
const NS_STR = 'http://www.sdmx.org/resources/sdmxml/schemas/v2_1/structure';
const NS_COM = 'http://www.sdmx.org/resources/sdmxml/schemas/v2_1/common';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function names(map: LangMap, tag: string): string {
  return Object.entries(map)
    .map(([lang, val]) => `<${tag} xml:lang="${esc(lang)}">${esc(val)}</${tag}>`)
    .join('');
}

function conceptRef(urn: string): string {
  const p = parseUrn(urn);
  return (
    `<Ref package="conceptscheme" class="Concept"` +
    ` agencyID="${esc(p.agencyID)}"` +
    ` maintainableParentID="${esc(p.id)}"` +
    ` maintainableParentVersion="${esc(p.version)}"` +
    ` id="${esc(p.itemId ?? '')}"/>`
  );
}

function localRep(rep: LocalRepresentation): string {
  if (rep.kind === 'codelist') {
    const p = parseUrn(rep.urn);
    return (
      `<str:LocalRepresentation>` +
      `<str:Enumeration>` +
      `<Ref package="codelist" class="Codelist"` +
      ` agencyID="${esc(p.agencyID)}" id="${esc(p.id)}" version="${esc(p.version)}"/>` +
      `</str:Enumeration>` +
      `</str:LocalRepresentation>`
    );
  }
  const { facets: f } = rep;
  const attrs = [
    `textType="${esc(f.textType)}"`,
    f.minLength != null ? `minLength="${f.minLength}"` : null,
    f.maxLength != null ? `maxLength="${f.maxLength}"` : null,
    f.pattern != null ? `pattern="${esc(f.pattern)}"` : null,
    f.isSequence != null ? `isSequence="${f.isSequence}"` : null,
  ]
    .filter((a): a is string => a !== null)
    .join(' ');
  return `<str:LocalRepresentation><str:TextFormat ${attrs}/></str:LocalRepresentation>`;
}

function attrRelationship(rel: AttributeRelationship, measureId: string): string {
  switch (rel.kind) {
    case 'none':
      return `<str:AttributeRelationship><str:None/></str:AttributeRelationship>`;
    case 'dimensions': {
      const dims = rel.dimensionIds
        .map((id) => `<str:Dimension><Ref id="${esc(id)}"/></str:Dimension>`)
        .join('');
      return `<str:AttributeRelationship>${dims}</str:AttributeRelationship>`;
    }
    case 'primaryMeasure':
      return (
        `<str:AttributeRelationship>` +
        `<str:PrimaryMeasure><Ref id="${esc(measureId)}"/></str:PrimaryMeasure>` +
        `</str:AttributeRelationship>`
      );
    case 'group':
      return (
        `<str:AttributeRelationship>` +
        `<str:Group><Ref id="${esc(rel.groupId)}"/></str:Group>` +
        `</str:AttributeRelationship>`
      );
  }
}

export function serialize(input: SerializeInput): string {
  const { dsd, codelists, conceptSchemes } = input;
  const prepared = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  // Codelists — must appear before Concepts in mes:Structures
  const clXml = codelists.length
    ? `<str:Codelists>${codelists
        .map(
          (cl) =>
            `<str:Codelist id="${esc(cl.id)}" agencyID="${esc(cl.agencyID)}" version="${esc(cl.version)}" isFinal="false">` +
            names(cl.names, 'com:Name') +
            cl.codes
              .map(
                (c) =>
                  `<str:Code id="${esc(c.id)}"${c.parent ? ` parent="${esc(c.parent)}"` : ''}>` +
                  names(c.names, 'com:Name') +
                  `</str:Code>`,
              )
              .join('') +
            `</str:Codelist>`,
        )
        .join('')}</str:Codelists>`
    : '';

  // ConceptSchemes — must appear before DataStructures
  const csXml = conceptSchemes.length
    ? `<str:Concepts>${conceptSchemes
        .map(
          (cs) =>
            `<str:ConceptScheme id="${esc(cs.id)}" agencyID="${esc(cs.agencyID)}" version="${esc(cs.version)}" isFinal="false">` +
            names(cs.names, 'com:Name') +
            cs.concepts
              .map(
                (c) =>
                  `<str:Concept id="${esc(c.id)}">${names(c.names, 'com:Name')}</str:Concept>`,
              )
              .join('') +
            `</str:ConceptScheme>`,
        )
        .join('')}</str:Concepts>`
    : '';

  // DimensionList: regular dims sorted by position, then TimeDimension
  const sortedDims = [...dsd.dimensionList].sort((a, b) => a.position - b.position);
  const dimXml = sortedDims
    .map(
      (d) =>
        `<str:Dimension id="${esc(d.id)}" position="${d.position}">` +
        `<str:ConceptIdentity>${conceptRef(d.conceptIdentity)}</str:ConceptIdentity>` +
        localRep(d.localRepresentation) +
        `</str:Dimension>`,
    )
    .join('');
  const timeDimXml = dsd.timeDimension
    ? `<str:TimeDimension id="${esc(dsd.timeDimension.id)}">` +
      `<str:ConceptIdentity>${conceptRef(dsd.timeDimension.conceptIdentity)}</str:ConceptIdentity>` +
      localRep(dsd.timeDimension.localRepresentation) +
      `</str:TimeDimension>`
    : '';

  // AttributeList (optional — omit if empty)
  // SDMX 2.1 DataStructureComponents order: DimensionList, Group*, AttributeList?, MeasureList
  const attrXml = dsd.attributeList.length
    ? `<str:AttributeList id="AttributeDescriptor">${dsd.attributeList
        .map(
          (a) =>
            `<str:Attribute id="${esc(a.id)}" assignmentStatus="${esc(a.assignmentStatus)}">` +
            `<str:ConceptIdentity>${conceptRef(a.conceptIdentity)}</str:ConceptIdentity>` +
            localRep(a.localRepresentation) +
            attrRelationship(a.attributeRelationship, dsd.measureList.id) +
            `</str:Attribute>`,
        )
        .join('')}</str:AttributeList>`
    : '';

  const measureXml =
    `<str:PrimaryMeasure id="${esc(dsd.measureList.id)}">` +
    `<str:ConceptIdentity>${conceptRef(dsd.measureList.conceptIdentity)}</str:ConceptIdentity>` +
    (dsd.measureList.localRepresentation ? localRep(dsd.measureList.localRepresentation) : '') +
    `</str:PrimaryMeasure>`;

  const dsdXml =
    `<str:DataStructure id="${esc(dsd.id)}" agencyID="${esc(dsd.agencyID)}" version="${esc(dsd.version)}" isFinal="false">` +
    names(dsd.names, 'com:Name') +
    `<str:DataStructureComponents>` +
    `<str:DimensionList id="DimensionDescriptor">${dimXml}${timeDimXml}</str:DimensionList>` +
    attrXml +
    `<str:MeasureList id="MeasureDescriptor">${measureXml}</str:MeasureList>` +
    `</str:DataStructureComponents>` +
    `</str:DataStructure>`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<mes:Structure xmlns:mes="${NS_MES}" xmlns:str="${NS_STR}" xmlns:com="${NS_COM}">` +
    `<mes:Header>` +
    `<mes:ID>MSG_${esc(dsd.id)}</mes:ID>` +
    `<mes:Test>false</mes:Test>` +
    `<mes:Prepared>${prepared}</mes:Prepared>` +
    `<mes:Sender id="UNKNOWN"/>` +
    `</mes:Header>` +
    `<mes:Structures>` +
    clXml +
    csXml +
    `<str:DataStructures>${dsdXml}</str:DataStructures>` +
    `</mes:Structures>` +
    `</mes:Structure>`
  );
}
