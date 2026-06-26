/**
 * Excel export matching the M&D Manager DSD template format (DSD/*.xlsx).
 *
 * Sheet order:
 *   métadonnées → STRUCTURE → FREQ → [codelists by component ID] → [DATASET]_DATA → DF_[ID]
 *
 * STRUCTURE roles: CUBE | CUBE_CATEGORY? | FREQ | DIM | FOOTNOTE | TIME | VALUE | DATASET | DATAFLOW
 * Codelist sheets: named by component ID (not CL_ prefix), cols: ID | PARENTCODE | ORDER | NAME_FR | NAME_EN
 * Data sheet: TIDY format — all dimension/attr columns + OBS_VALUE + TIME_PERIOD as rows
 */
import * as XLSX from 'xlsx';
import type {
  DataStructureDefinition,
  Codelist,
  ConceptScheme,
  AttributeRelationship,
} from '../model/types';
import { parseUrn } from '../model/urn';
import type { RawRow } from '../detection/profile';
import type { ComponentConfig } from '../model/build';

export interface ExcelExportInput {
  dsd: DataStructureDefinition;
  codelists: Codelist[];
  conceptScheme: ConceptScheme;
  tidyRows: RawRow[];
  configs: ComponentConfig[];
  cubeCategory?: string;
  datasetNameOverride?: string;   // custom data sheet name (default: dsd.id + '_DATA')
  dataflowNameOverride?: string;  // custom DF sheet name (default: 'DF_' + dsd.id)
  dataflowNameFr?: string;        // FR label in DF sheet
  dataflowNameEn?: string;        // EN label in DF sheet
}

// ─── Color palette ────────────────────────────────────────────────────────────
// Exact fgColor rgb values verified from M&D Manager workbooks:
//   DSD_ELEVAGE_FK_OK.xlsx, DSD_IREEF_LG_OK.xlsx  (read with cellStyles: true)
//
// Only col-A (ROLE cell) is filled per data row; col-B for CUBE/CUBE_CATEGORY
// gets YELLOW_ID; every other data cell carries no fill.
// The header row fills every column with HEADER_BG.

const ROLE_A: Record<string, string> = {
  CUBE:          'FFE699',  // light yellow-gold
  CUBE_CATEGORY: 'FFE699',
  FREQ:          'B4C7E7',  // light blue (shared: FREQ / DIM / TIME / VALUE)
  DIM:           'B4C7E7',
  FOOTNOTE:      'C5E0B4',  // light green
  TIME:          'B4C7E7',
  VALUE:         'B4C7E7',
  DATASET:       'FBE5D6',  // light peach
  DATAFLOW:      'F4B183',  // medium peach-orange
};

const HEADER_BG = 'E2F0D9';  // light green — header row on all sheets
const YELLOW_ID = 'FFFF00';  // CUBE / CUBE_CATEGORY ID cell (col B)

function solid(rgb: string, bold = false): object {
  return { fill: { patternType: 'solid', fgColor: { rgb } }, font: { bold, sz: 10 } };
}

/** Apply role-based colors to the STRUCTURE sheet (exact M&D Manager template). */
function styleStructure(ws: XLSX.WorkSheet, rows: unknown[][]): void {
  const ncols = Math.max(...rows.map((r) => (r as unknown[]).length));

  for (let r = 0; r < rows.length; r++) {
    const role = r === 0 ? '__HEADER' : String((rows[r] as unknown[])[0] ?? '');

    for (let c = 0; c < ncols; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });

      if (r === 0) {
        // Header row — fill every cell
        if (!ws[addr]) ws[addr] = { t: 'z' };
        ws[addr].s = solid(HEADER_BG, true);
      } else if (c === 0 && ROLE_A[role]) {
        // ROLE column — role-specific fill only
        if (!ws[addr]) ws[addr] = { t: 'z' };
        ws[addr].s = solid(ROLE_A[role]);
      } else if ((role === 'CUBE' || role === 'CUBE_CATEGORY') && c === 1) {
        // ID cell for CUBE / CUBE_CATEGORY — pure yellow, bold
        if (!ws[addr]) ws[addr] = { t: 'z' };
        ws[addr].s = solid(YELLOW_ID, true);
      }
      // All other cells: no fill override (leave Excel default)
    }
  }
}

/** Header row style for codelist / data / DF sheets (same HEADER_BG). */
function styleHeader(ws: XLSX.WorkSheet, numCols: number): void {
  for (let c = 0; c < numCols; c++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c });
    if (ws[addr]) ws[addr].s = solid(HEADER_BG, true);
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Standard frequency codes — always present in M&D Manager template
const FREQ_CODES: unknown[][] = [
  ['A',  null, 1, 'Annuelle',                        'Annual'],
  ['S',  null, 2, 'Semestrielle',                    'Half-yearly, semester'],
  ['Q',  null, 3, 'Trimestrielle',                   'Quarterly'],
  ['M',  null, 4, 'Mensuelle',                       'Monthly'],
  ['W',  null, 5, 'Hebdomadaire',                    'Weekly'],
  ['D',  null, 6, 'Journalière',                     'Daily'],
  ['H',  null, 7, 'Horaire',                         'Hourly'],
  ['B',  null, 8, 'Quotidienne - semaine ouvrable',  'Daily – business week'],
  ['N',  null, 9, 'Minute',                          'Minutely'],
];

function safe31(s: string): string {
  return s.length > 31 ? s.slice(0, 31) : s;
}

function makeSheet(rows: unknown[][], colWidths?: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  if (colWidths) ws['!cols'] = colWidths.map((wch) => ({ wch }));
  return ws;
}

function footnoteRelDimensions(rel: AttributeRelationship): string | null {
  if (rel.kind === 'dimensions') return rel.dimensionIds.join(';');
  if (rel.kind === 'none') return 'DATASET';
  return null;
}

function toOrigCol(sdmxId: string, configs: ComponentConfig[]): string {
  return configs.find((c) => c.id === sdmxId)?.column ?? sdmxId;
}

// ─── Main builder ─────────────────────────────────────────────────────────────

export function buildExcelWorkbook(input: ExcelExportInput): XLSX.WorkBook {
  const { dsd, codelists, conceptScheme, tidyRows, configs, cubeCategory } = input;
  const wb = XLSX.utils.book_new();

  const dimsSorted = [...dsd.dimensionList].sort((a, b) => a.position - b.position);
  const hasFreqDim = dsd.dimensionList.some((d) => d.id === 'FREQ');

  const conceptMap = new Map(conceptScheme.concepts.map((c) => [c.id, c]));
  const cname = (id: string) => ({
    fr: conceptMap.get(id)?.names?.fr ?? '',
    en: conceptMap.get(id)?.names?.en ?? '',
  });

  const clToCompId = new Map<string, string>();
  for (const dim of dsd.dimensionList) {
    if (dim.localRepresentation.kind === 'codelist') {
      try { clToCompId.set(parseUrn(dim.localRepresentation.urn).id, dim.id); } catch { /* skip */ }
    }
  }
  for (const attr of dsd.attributeList) {
    if (attr.localRepresentation.kind === 'codelist') {
      try { clToCompId.set(parseUrn(attr.localRepresentation.urn).id, attr.id); } catch { /* skip */ }
    }
  }

  const datasetName  = safe31(input.datasetNameOverride  || `${dsd.id}_DATA`);
  const dataflowName = safe31(input.dataflowNameOverride || `DF_${dsd.id}`);

  // ── 1. métadonnées ─────────────────────────────────────────────────────────
  {
    const ws = makeSheet([[dsd.names?.fr ?? dsd.id, dsd.names?.en ?? dsd.id]], [60, 60]);
    XLSX.utils.book_append_sheet(wb, ws, 'métadonnées');
  }

  // ── 2. STRUCTURE ───────────────────────────────────────────────────────────
  {
    const structRows: unknown[][] = [
      ['ROLE', 'ID', 'FIXED_VALUE', 'DIMENSION', 'VERSION', 'NAME_FR', 'NAME_EN'],
      ['CUBE', dsd.id, null, null, dsd.version, dsd.names?.fr ?? dsd.id, dsd.names?.en ?? ''],
    ];

    if (cubeCategory) structRows.push(['CUBE_CATEGORY', cubeCategory, null, null, null, null, null]);
    structRows.push(['FREQ', 'FREQ', null, null, null, 'Fréquence', 'Frequency']);

    for (const dim of dimsSorted) {
      if (dim.id === 'FREQ') continue;
      const { fr, en } = cname(dim.id);
      structRows.push(['DIM', dim.id, null, null, null, fr, en]);
    }

    for (const attr of dsd.attributeList) {
      const { fr, en } = cname(attr.id);
      structRows.push([
        'FOOTNOTE', attr.id, null,
        footnoteRelDimensions(attr.attributeRelationship),
        null, fr, en,
      ]);
    }

    if (dsd.timeDimension) {
      const { fr, en } = cname(dsd.timeDimension.id);
      structRows.push(['TIME',  dsd.timeDimension.id, null, null, null, fr || 'Période',    en || 'Time period']);
    }

    { const { fr, en } = cname(dsd.measureList.id);
      structRows.push(['VALUE', dsd.measureList.id,   null, null, null, fr || 'Valeur',     en || 'Value']);
    }

    structRows.push(['DATASET',  datasetName,  null, null, null, null, null]);
    structRows.push(['DATAFLOW', dataflowName, null, null, null, null, null]);

    const ws = makeSheet(structRows, [14, 22, 14, 32, 10, 42, 42]);
    styleStructure(ws, structRows);
    XLSX.utils.book_append_sheet(wb, ws, 'STRUCTURE');
  }

  // ── 3. FREQ codelist ───────────────────────────────────────────────────────
  {
    const rows = [['ID', 'PARENTCODE', 'ORDER', 'NAME_FR', 'NAME_EN'], ...FREQ_CODES];
    const ws = makeSheet(rows, [6, 14, 8, 28, 28]);
    styleHeader(ws, 5);
    XLSX.utils.book_append_sheet(wb, ws, 'FREQ');
  }

  // ── 4. Codelist sheets ─────────────────────────────────────────────────────
  for (const cl of codelists) {
    const compId = clToCompId.get(cl.id) ?? cl.id.replace(/^CL_/, '');
    const rows: unknown[][] = [
      ['ID', 'PARENTCODE', 'ORDER', 'NAME_FR', 'NAME_EN'],
      ...cl.codes.map((code, i) => [
        code.id,
        code.parent ?? null,
        i + 1,
        code.names?.fr ?? code.id,
        code.names?.en ?? '',
      ]),
    ];
    const ws = makeSheet(rows, [22, 14, 8, 40, 40]);
    styleHeader(ws, 5);
    XLSX.utils.book_append_sheet(wb, ws, safe31(compId));
  }

  // ── 5. Data sheet (TIDY) ───────────────────────────────────────────────────
  {
    const timeSdmxId      = dsd.timeDimension?.id;
    const measureSdmxId   = dsd.measureList.id;
    const timeOrigColName = timeSdmxId ? toOrigCol(timeSdmxId, configs) : null;
    const measureOrigColName = toOrigCol(measureSdmxId, configs);

    const freqPrefix: { sdmxId: string; origColName: string }[] = hasFreqDim
      ? []
      : [{ sdmxId: 'FREQ', origColName: '__FREQ__' }];

    const mainCols: { sdmxId: string; origColName: string }[] = [
      ...freqPrefix,
      ...dimsSorted.filter((d) => d.id !== 'FREQ').map((d) => ({
        sdmxId: d.id, origColName: toOrigCol(d.id, configs),
      })),
      ...dsd.attributeList.map((a) => ({
        sdmxId: a.id, origColName: toOrigCol(a.id, configs),
      })),
    ];

    const colRawToCode = new Map<string, Map<string, string>>();
    const buildRawMap = (compId: string, repUrn: string) => {
      try {
        const clId = parseUrn(repUrn).id;
        const cl = codelists.find((c) => c.id === clId);
        if (!cl) return;
        const origColName = toOrigCol(compId, configs);
        const m = new Map<string, string>();
        for (const code of cl.codes) {
          if (code.names?.fr) m.set(code.names.fr, code.id);
          m.set(code.id, code.id);
        }
        colRawToCode.set(origColName, m);
      } catch { /* skip */ }
    };
    for (const dim of dsd.dimensionList) {
      if (dim.localRepresentation.kind === 'codelist') buildRawMap(dim.id, dim.localRepresentation.urn);
    }
    for (const attr of dsd.attributeList) {
      if (attr.localRepresentation.kind === 'codelist') buildRawMap(attr.id, attr.localRepresentation.urn);
    }

    const headers: unknown[] = [
      ...mainCols.map((c) => c.sdmxId),
      measureSdmxId,
      ...(timeSdmxId ? [timeSdmxId] : []),
    ];

    const augmented: RawRow[] = hasFreqDim
      ? tidyRows
      : tidyRows.map((r) => ({ ...r, __FREQ__: r['FREQ'] ?? 'A' }));

    const dataRows: unknown[][] = augmented.map((row) => [
      ...mainCols.map((c) => {
        const rawVal = row[c.origColName] ?? null;
        if (rawVal == null) return null;
        const rawToCode = colRawToCode.get(c.origColName);
        return rawToCode ? (rawToCode.get(String(rawVal)) ?? rawVal) : rawVal;
      }),
      row[measureOrigColName] ?? null,
      ...(timeOrigColName ? [row[timeOrigColName] ?? null] : []),
    ]);

    const colW = headers.map((_, i) => (i < mainCols.length ? 22 : 14));
    const ws = makeSheet(tidyRows.length > 0 ? [headers, ...dataRows] : [headers], colW);
    styleHeader(ws, headers.length);
    XLSX.utils.book_append_sheet(wb, ws, datasetName);
  }

  // ── 6. DF sheet ────────────────────────────────────────────────────────────
  {
    // Per-dimension ID_ columns (non-FREQ dims), matching M&D Manager format
    const dimIdCols = dimsSorted.filter((d) => d.id !== 'FREQ').map((d) => `ID_${d.id}`);
    const dfHeaders = [
      'CATEGORYSCHEME_ID', 'CATEGORY_ID',
      ...dimIdCols,
      'ID', 'NAME_FR', 'NAME_EN', 'HIDE_DIMENSION', 'METADATALINK', 'DATALINK',
    ];
    const dfDataRow: unknown[] = [
      null, null,
      ...dimIdCols.map(() => null),
      dsd.id,
      input.dataflowNameFr || dsd.names?.fr || dsd.id,
      input.dataflowNameEn || dsd.names?.en || '',
      null, null, null,
    ];
    const colW = [24, 20, ...dimIdCols.map(() => 18), 22, 40, 40, 16, 30, 30];
    const ws = makeSheet([dfHeaders, dfDataRow], colW);
    styleHeader(ws, dfHeaders.length);
    XLSX.utils.book_append_sheet(wb, ws, dataflowName);
  }

  return wb;
}

export function downloadExcel(input: ExcelExportInput, filename: string): void {
  const wb = buildExcelWorkbook(input);
  // cellStyles: true enables cell fill/font/border styles in the xlsx output
  const buf: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
