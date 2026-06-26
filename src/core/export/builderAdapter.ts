import type { ExcelExportInput } from './excel';
import type { BuilderComp, BuilderCode, DsdBuilderMeta, RawRow } from '../../state/dsdBuilderStore';
import { buildUrn } from '../model/urn';
import type {
  DataStructureDefinition,
  Dimension,
  TimeDimension,
  PrimaryMeasure,
  Attribute,
  AttributeRelationship,
  Codelist,
  ConceptScheme,
} from '../model/types';

interface BuilderSnapshot {
  meta: DsdBuilderMeta;
  components: BuilderComp[];
  codelists: Record<string, BuilderCode[]>;
  datasetName: string;
  dataflowName: string;
  dataflowNameFr: string;
  dataflowNameEn: string;
  /** Tidy rows from file import (empty when using manual builder mode). */
  tidyRows: RawRow[];
}

function parseRelation(rel: string): AttributeRelationship {
  const r = (rel ?? '').trim().toUpperCase();
  if (r === 'DATASET') return { kind: 'none' };
  const ids = r.split(';').map((s) => s.trim()).filter(Boolean);
  if (ids.length > 0) return { kind: 'dimensions', dimensionIds: ids };
  return { kind: 'primaryMeasure' };
}

function safeId(sdmxId: string, fallback: string): string {
  return sdmxId.trim() || fallback;
}

export function builderToExport(s: BuilderSnapshot): ExcelExportInput {
  const { agency, dsdId, version, nameFr, nameEn, cubeCategory } = s.meta;
  const csId = `CS_${dsdId}`;

  const cUrn = (itemId: string) =>
    buildUrn({ artifactClass: 'Concept', agencyID: agency, id: csId, version, itemId });
  const clUrn = (clId: string) =>
    buildUrn({ artifactClass: 'Codelist', agencyID: agency, id: clId, version });

  const dimComps      = s.components.filter((c) => c.role === 'DIM');
  const footnoteComps = s.components.filter((c) => c.role === 'FOOTNOTE');
  const timeComp      = s.components.find((c) => c.role === 'TIME');
  const valueComp     = s.components.find((c) => c.role === 'VALUE');

  // ── Dimensions
  const dimensions: Dimension[] = dimComps.map((c, i) => {
    const id = safeId(c.sdmxId, `DIM_${i + 1}`);
    return {
      id,
      position: i + 1,
      conceptIdentity: cUrn(id),
      localRepresentation: c.hasCodelist
        ? { kind: 'codelist' as const, urn: clUrn(`CL_${id}`) }
        : { kind: 'facets' as const, facets: { textType: 'String' as const } },
    };
  });

  // ── Time dimension
  const timeDimension: TimeDimension | undefined = timeComp
    ? {
        id: safeId(timeComp.sdmxId, 'TIME_PERIOD'),
        conceptIdentity: cUrn(safeId(timeComp.sdmxId, 'TIME_PERIOD')),
        localRepresentation: { kind: 'facets', facets: { textType: 'ObservationalTimePeriod' as const } },
      }
    : undefined;

  // ── Primary measure
  const measureList: PrimaryMeasure = {
    id: safeId(valueComp?.sdmxId ?? '', 'OBS_VALUE'),
    conceptIdentity: cUrn(safeId(valueComp?.sdmxId ?? '', 'OBS_VALUE')),
  };

  // ── Attributes (FOOTNOTEs)
  const attributes: Attribute[] = footnoteComps.map((c, i) => {
    const id = safeId(c.sdmxId, `ATTR_${i + 1}`);
    return {
      id,
      conceptIdentity: cUrn(id),
      localRepresentation: c.hasCodelist
        ? { kind: 'codelist' as const, urn: clUrn(`CL_${id}`) }
        : { kind: 'facets' as const, facets: { textType: 'String' as const } },
      assignmentStatus: 'Conditional' as const,
      attributeRelationship: parseRelation(c.dimRelation),
    };
  });

  const dsd: DataStructureDefinition = {
    agencyID: agency,
    id: dsdId,
    version,
    names: { fr: nameFr || dsdId, en: nameEn || dsdId },
    dimensionList: dimensions,
    timeDimension,
    measureList,
    attributeList: attributes,
  };

  // ── Codelists (DIM + FOOTNOTE with hasCodelist; skip FREQ — hardcoded in excel.ts)
  const codelists: Codelist[] = [];
  for (const comp of [...dimComps, ...footnoteComps]) {
    if (!comp.hasCodelist) continue;
    const id = safeId(comp.sdmxId, comp.uid);
    const codes = (s.codelists[comp.uid] ?? []).map((code) => ({
      id: code.codeId || '_X',
      names: {
        fr: code.nameFr || code.codeId || '',
        en: code.nameEn || code.nameFr || code.codeId || '',
      },
      parent: code.parentCode || undefined,
    }));
    codelists.push({
      agencyID: agency,
      id: `CL_${id}`,
      version,
      names: {
        fr: `Codelist ${comp.nameFr || id}`,
        en: `Codelist ${comp.nameEn || comp.nameFr || id}`,
      },
      codes,
    });
  }

  // ── Concept scheme (all components)
  const conceptScheme: ConceptScheme = {
    agencyID: agency,
    id: csId,
    version,
    names: { fr: `Concepts pour ${dsdId}`, en: `Concepts for ${dsdId}` },
    concepts: s.components.map((c) => {
      const id = safeId(c.sdmxId, c.uid);
      return {
        agencyID: agency,
        id,
        version,
        names: { fr: c.nameFr || id, en: c.nameEn || c.nameFr || id },
      };
    }),
  };

  // Map current sdmxId → original tidy-row key so toOrigCol() works even when
  // the user renames a component's sdmxId after applying import detection.
  const configs = [...dimComps, ...footnoteComps]
    .filter((c) => c.importColumn)
    .map((c) => ({
      id: safeId(c.sdmxId, c.uid),
      column: c.importColumn!,
      nameFr: c.nameFr || c.sdmxId,
      nameEn: c.nameEn || c.nameFr || c.sdmxId,
    }));

  return {
    dsd,
    codelists,
    conceptScheme,
    // Use imported tidy rows when available; empty otherwise (user fills data manually)
    tidyRows: s.tidyRows ?? [],
    configs,
    cubeCategory: cubeCategory || undefined,
    datasetNameOverride: s.datasetName || undefined,
    dataflowNameOverride: s.dataflowName || undefined,
    dataflowNameFr: s.dataflowNameFr || undefined,
    dataflowNameEn: s.dataflowNameEn || undefined,
  };
}
