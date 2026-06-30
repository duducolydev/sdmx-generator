import type { AnalysisResult } from '../detection/index';
import type { SdmxRole } from '../detection/classify';
import type {
  DataStructureDefinition,
  Dimension,
  TimeDimension,
  PrimaryMeasure,
  Attribute,
  AttributeRelationship,
  Codelist,
  Code,
  ConceptScheme,
  LocalRepresentation,
  AssignmentStatus,
} from './types';
import { buildUrn } from './urn';
import { CONCEPT_META } from '../detection/dictionary';
import type { RawRow } from '../detection/profile';

// ─── User-editable overrides (shared between store and build) ────────────────

export interface ColumnOverride {
  column: string;
  role: SdmxRole;
}

export interface ComponentConfig {
  column: string;
  id: string;
  nameFr: string;
  nameEn: string;
  position?: number;           // Dimension ordering
  assignmentStatus?: AssignmentStatus; // Attribute only
}

export interface DsdMetadata {
  agency: string;
  dsdId: string;
  version: string;
  cubeCategory?: string;  // CUBE_CATEGORY code (ex: BSSEC)
}

// ─── Build I/O ───────────────────────────────────────────────────────────────

export interface BuildInput {
  rows: RawRow[];
  analysis: AnalysisResult;
  overrides: ColumnOverride[];
  configs: ComponentConfig[];
  meta: DsdMetadata;
}

export interface BuildOutput {
  dsd: DataStructureDefinition;
  codelists: Codelist[];
  conceptScheme: ConceptScheme;
}

// ─── Helpers (exported so UI can reuse them) ─────────────────────────────────

export function effectiveRole(
  column: string,
  analysis: AnalysisResult,
  overrides: ColumnOverride[],
): SdmxRole {
  const ov = overrides.find((o) => o.column === column);
  if (ov) return ov.role;
  return analysis.results.find((r) => r.column === column)?.top.role ?? 'Label (codelist)';
}

function sanitizeId(col: string): string {
  const raw = col.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  return /^\d/.test(raw) ? `_${raw}` : raw;
}

/** Sanitize a raw data VALUE into a valid SDMX code ID, stripping diacritics. */
function sanitizeCodeId(value: string): string {
  const raw = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^\d/.test(raw) ? `_${raw}` : raw || '_X';
}

function resolveConfig(column: string, configs: ComponentConfig[]): ComponentConfig {
  const hit = configs.find((c) => c.column === column);
  if (hit) return hit;
  const meta = CONCEPT_META[column.toUpperCase()];
  return {
    column,
    id: sanitizeId(column),
    nameFr: meta?.nameFr ?? column,
    nameEn: meta?.nameEn ?? column,
  };
}

/** Compute sensible defaults from a fresh AnalysisResult. */
export function defaultConfigs(
  analysis: AnalysisResult,
  overrides: ColumnOverride[],
): ComponentConfig[] {
  let dimPos = 0;
  return analysis.results.map((r) => {
    const role = effectiveRole(r.column, analysis, overrides);
    const meta = CONCEPT_META[r.column.toUpperCase()];
    if (role === 'Dimension') dimPos++;
    return {
      column: r.column,
      id: sanitizeId(r.column),
      nameFr: meta?.nameFr ?? r.column,
      nameEn: meta?.nameEn ?? r.column,
      position: role === 'Dimension' ? dimPos : undefined,
      assignmentStatus: role === 'Attribute' ? ('Conditional' as const) : undefined,
    };
  });
}

function parseAttributeRelationship(
  reason: string,
  colToId: Map<string, string>,
): AttributeRelationship {
  if (/attachement dataset/.test(reason)) return { kind: 'none' };
  const m = /constante par \{ ([^}]+) \}/.exec(reason);
  if (m) {
    const dimensionIds = m[1]
      .split(/,\s*/)
      .filter(Boolean)
      .map((c) => colToId.get(c) ?? sanitizeId(c));
    return { kind: 'dimensions', dimensionIds };
  }
  return { kind: 'primaryMeasure' };
}

// ─── Main builder ─────────────────────────────────────────────────────────────

export function buildDsd(input: BuildInput): BuildOutput {
  const { rows, analysis, overrides, configs, meta } = input;
  const { agency, dsdId, version } = meta;

  const csId = `CS_${dsdId}`;
  const role = (col: string) => effectiveRole(col, analysis, overrides);
  const allCols = analysis.results.map((r) => r.column);

  const dimCols = allCols.filter((c) => role(c) === 'Dimension');
  const timeCol = allCols.find((c) => role(c) === 'TimeDimension') ?? null;
  const measureCol = allCols.find((c) => role(c) === 'PrimaryMeasure') ?? null;
  const attrCols = allCols.filter((c) => role(c) === 'Attribute' || role(c) === 'Flag');

  const conceptUrn = (col: string) => {
    const cfg = resolveConfig(col, configs);
    return buildUrn({ artifactClass: 'Concept', agencyID: agency, id: csId, version, itemId: cfg.id });
  };

  const isCoded = (col: string) => {
    const prof = analysis.profiles.find((p) => p.name === col);
    return !!(prof && prof.codedRatio > 0.7);
  };

  const localRep = (col: string): LocalRepresentation => {
    if (isCoded(col)) {
      const cfg = resolveConfig(col, configs);
      return {
        kind: 'codelist',
        urn: buildUrn({ artifactClass: 'Codelist', agencyID: agency, id: `CL_${cfg.id}`, version }),
      };
    }
    return { kind: 'facets', facets: { textType: 'String' } };
  };

  // ── Dimensions (sorted by user position, then detection order)
  const dimsSorted = [...dimCols].sort((a, b) => {
    const pa = configs.find((c) => c.column === a)?.position ?? 999;
    const pb = configs.find((c) => c.column === b)?.position ?? 999;
    return pa !== pb ? pa - pb : dimCols.indexOf(a) - dimCols.indexOf(b);
  });

  const dimensions: Dimension[] = dimsSorted.map((col, idx) => ({
    id: resolveConfig(col, configs).id,
    position: idx + 1,
    conceptIdentity: conceptUrn(col),
    localRepresentation: localRep(col),
  }));

  // ── TimeDimension
  const timeDimension: TimeDimension | undefined = timeCol
    ? {
        id: resolveConfig(timeCol, configs).id,
        conceptIdentity: conceptUrn(timeCol),
        localRepresentation: { kind: 'facets', facets: { textType: 'ObservationalTimePeriod' } },
      }
    : undefined;

  // ── PrimaryMeasure (required by SDMX 2.1)
  const measureList: PrimaryMeasure = measureCol
    ? { id: resolveConfig(measureCol, configs).id, conceptIdentity: conceptUrn(measureCol) }
    : {
        id: 'OBS_VALUE',
        conceptIdentity: buildUrn({
          artifactClass: 'Concept',
          agencyID: agency,
          id: csId,
          version,
          itemId: 'OBS_VALUE',
        }),
      };

  // Map column name → SDMX ID (for attributeRelationship dimension references)
  const colToId = new Map<string, string>();
  for (const col of dimCols) colToId.set(col, resolveConfig(col, configs).id);
  if (timeCol) colToId.set(timeCol, resolveConfig(timeCol, configs).id);

  // ── Attributes
  const attributes: Attribute[] = attrCols.map((col) => {
    const cfg = resolveConfig(col, configs);
    const result = analysis.results.find((r) => r.column === col)!;
    return {
      id: cfg.id,
      conceptIdentity: conceptUrn(col),
      localRepresentation: localRep(col),
      assignmentStatus: cfg.assignmentStatus ?? 'Conditional',
      attributeRelationship: parseAttributeRelationship(result.top.reason, colToId),
    };
  });

  // ── DSD
  const dsd: DataStructureDefinition = {
    agencyID: agency,
    id: dsdId,
    version,
    names: { fr: dsdId, en: dsdId },
    dimensionList: dimensions,
    timeDimension,
    measureList,
    attributeList: attributes,
  };

  // ── ConceptScheme
  const activeCols = [
    ...dimCols,
    ...(timeCol ? [timeCol] : []),
    ...(measureCol ? [measureCol] : []),
    ...attrCols,
  ];
  const conceptScheme: ConceptScheme = {
    agencyID: agency,
    id: csId,
    version,
    names: { fr: `Concepts pour ${dsdId}`, en: `Concepts for ${dsdId}` },
    concepts: activeCols.map((col) => {
      const cfg = resolveConfig(col, configs);
      return { agencyID: agency, id: cfg.id, version, names: { fr: cfg.nameFr, en: cfg.nameEn } };
    }),
  };

  // ── Codelists (one per coded column)
  const codedCols = [...dimCols, ...attrCols].filter(isCoded);
  const codelists: Codelist[] = codedCols.map((col) => {
    const cfg = resolveConfig(col, configs);
    const pair = analysis.pairs.find((p) => p.code === col);
    const labelCol = pair?.label ?? null;

    // Raw values sorted → sanitized code IDs with collision avoidance
    const rawValues = Array.from(
      new Set(rows.map((r) => String(r[col] ?? '').trim()).filter(Boolean)),
    ).sort();

    const usedIds = new Set<string>();
    const rawToId = new Map<string, string>();
    for (const rawVal of rawValues) {
      let codeId = sanitizeCodeId(rawVal);
      if (usedIds.has(codeId)) {
        let n = 2;
        while (usedIds.has(`${codeId}_${n}`)) n++;
        codeId = `${codeId}_${n}`;
      }
      usedIds.add(codeId);
      rawToId.set(rawVal, codeId);
    }

    const codes: Code[] = rawValues.map((rawVal) => {
      const codeId = rawToId.get(rawVal)!;
      const labelRow = labelCol ? rows.find((r) => String(r[col] ?? '') === rawVal) : null;
      const label = labelRow && labelCol ? String(labelRow[labelCol] ?? rawVal) : rawVal;
      return { id: codeId, names: { fr: label, en: label } };
    });

    return {
      agencyID: agency,
      id: `CL_${cfg.id}`,
      version,
      names: { fr: `Codelist ${cfg.nameFr}`, en: `Codelist ${cfg.nameEn}` },
      codes,
    };
  });

  return { dsd, codelists, conceptScheme };
}
