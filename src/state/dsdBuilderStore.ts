import { create } from 'zustand';

export type CompRole = 'FREQ' | 'DIM' | 'FOOTNOTE' | 'TIME' | 'VALUE';

export interface BuilderComp {
  uid: string;
  role: CompRole;
  sdmxId: string;
  nameFr: string;
  nameEn: string;
  fixed: boolean;       // true = non-supprimable
  hasCodelist: boolean;
  dimRelation: string;  // FOOTNOTE: 'DATASET' | 'DIM1;DIM2' | ''
  /** Tidy-row key for this component (set at import time, stable even if user renames sdmxId). */
  importColumn?: string;
}

export interface BuilderCode {
  uid: string;
  codeId: string;
  parentCode: string;
  nameFr: string;
  nameEn: string;
}

export interface DsdBuilderMeta {
  agency: string;
  dsdId: string;
  version: string;
  nameFr: string;
  nameEn: string;
  cubeCategory: string;
}

export type RawRow = Record<string, unknown>;

/** Result of running auto-detection on imported files. */
export interface DetectionApplyOpts {
  /** Non-FREQ dimension column names (original, not yet sanitized). */
  detectedDims: string[];
  /** Attribute column names (original). */
  detectedAttrs: string[];
  /** Tidy rows (already pivoted if wide format). */
  tidyRows: RawRow[];
  format: 'tidy' | 'wide';
  /** Original wide-format time column headers (e.g. ['2022','2023']). */
  timeCols: string[];
}

interface State {
  meta: DsdBuilderMeta;
  components: BuilderComp[];
  codelists: Record<string, BuilderCode[]>;  // comp.uid → codes
  datasetName: string;
  dataflowName: string;
  dataflowNameFr: string;
  dataflowNameEn: string;

  // ── Import state ─────────────────────────────────────────────────────────
  importedFiles: Array<{ name: string; rows: RawRow[] }>;
  tidyRows: RawRow[];
  importFormat: 'tidy' | 'wide' | null;
  wideTimeCols: string[];

  // ── Actions ──────────────────────────────────────────────────────────────
  setMeta: (patch: Partial<DsdBuilderMeta>) => void;
  addDim: () => void;
  addAttr: () => void;
  updateComp: (uid: string, patch: Partial<BuilderComp>) => void;
  removeComp: (uid: string) => void;
  moveComp: (uid: string, dir: 'up' | 'down') => void;
  addCode: (compUid: string) => void;
  updateCode: (compUid: string, cuid: string, patch: Partial<BuilderCode>) => void;
  removeCode: (compUid: string, cuid: string) => void;
  moveCode: (compUid: string, cuid: string, dir: 'up' | 'down') => void;
  setCodesForComp: (uid: string, codes: BuilderCode[]) => void;
  setExportMeta: (patch: Partial<Pick<State, 'datasetName' | 'dataflowName' | 'dataflowNameFr' | 'dataflowNameEn'>>) => void;

  // Import actions
  addImportedFile: (name: string, rows: RawRow[]) => void;
  removeImportedFile: (name: string) => void;
  clearImport: () => void;
  applyDetection: (opts: DetectionApplyOpts) => void;
}

let _seq = 0;
const nextUid = () => `_${++_seq}`;

const FIXED_COMPS: BuilderComp[] = [
  { uid: '__freq',  role: 'FREQ',  sdmxId: 'FREQ',        nameFr: 'Fréquence',    nameEn: 'Frequency',    fixed: true,  hasCodelist: true,  dimRelation: '' },
  { uid: '__time',  role: 'TIME',  sdmxId: 'TIME_PERIOD', nameFr: 'Période',      nameEn: 'Time period',  fixed: true,  hasCodelist: false, dimRelation: '' },
  { uid: '__value', role: 'VALUE', sdmxId: 'OBS_VALUE',   nameFr: 'Valeur',       nameEn: 'Value',        fixed: true,  hasCodelist: false, dimRelation: '' },
];

// Standard FOOTNOTE attributes present in most ANSD DSDs — removable
const DEFAULT_FOOTNOTES: BuilderComp[] = [
  { uid: '__source', role: 'FOOTNOTE', sdmxId: 'SOURCE', nameFr: 'Source',  nameEn: 'Source', fixed: false, hasCodelist: false, dimRelation: 'DATASET' },
  { uid: '__unit',   role: 'FOOTNOTE', sdmxId: 'UNIT',   nameFr: 'Unité',   nameEn: 'Unit',   fixed: false, hasCodelist: true,  dimRelation: 'DATASET' },
];

function initialComponents(): BuilderComp[] {
  const [freq, ...rest] = FIXED_COMPS;
  return [freq, ...DEFAULT_FOOTNOTES, ...rest];
}

const sanitizeId = (v: string): string =>
  v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');

export const useDsdBuilder = create<State>()((set) => ({
  meta: { agency: 'AGENCY', dsdId: 'DSD_01', version: '1.0', nameFr: '', nameEn: '', cubeCategory: '' },
  components: initialComponents(),
  codelists: {},
  datasetName: '',
  dataflowName: '',
  dataflowNameFr: '',
  dataflowNameEn: '',

  importedFiles: [],
  tidyRows: [],
  importFormat: null,
  wideTimeCols: [],

  setMeta: (patch) => set((s) => ({ meta: { ...s.meta, ...patch } })),

  addDim: () => set((s) => {
    const comps = [...s.components];
    const insertAt = comps.findIndex((c) => c.role === 'FOOTNOTE' || c.uid === '__time');
    const newComp: BuilderComp = {
      uid: nextUid(), role: 'DIM', sdmxId: '', nameFr: '', nameEn: '',
      fixed: false, hasCodelist: true, dimRelation: '',
    };
    comps.splice(insertAt >= 0 ? insertAt : comps.length - 2, 0, newComp);
    return { components: comps };
  }),

  addAttr: () => set((s) => {
    const comps = [...s.components];
    const insertAt = comps.findIndex((c) => c.uid === '__time');
    const newComp: BuilderComp = {
      uid: nextUid(), role: 'FOOTNOTE', sdmxId: '', nameFr: '', nameEn: '',
      fixed: false, hasCodelist: false, dimRelation: 'DATASET',
    };
    comps.splice(insertAt >= 0 ? insertAt : comps.length - 2, 0, newComp);
    return { components: comps };
  }),

  updateComp: (uid, patch) =>
    set((s) => ({ components: s.components.map((c) => c.uid === uid ? { ...c, ...patch } : c) })),

  removeComp: (uid) =>
    set((s) => ({ components: s.components.filter((c) => c.uid !== uid || c.fixed) })),

  moveComp: (uid, dir) => set((s) => {
    const comps = [...s.components];
    const idx = comps.findIndex((c) => c.uid === uid);
    if (idx < 0) return {};
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= comps.length) return {};
    if (comps[target].fixed) return {};
    if (comps[idx].role !== comps[target].role &&
        (comps[target].role === 'DIM' || comps[target].role === 'FOOTNOTE')) return {};
    [comps[idx], comps[target]] = [comps[target], comps[idx]];
    return { components: comps };
  }),

  addCode: (compUid) => set((s) => {
    const prev = s.codelists[compUid] ?? [];
    return {
      codelists: {
        ...s.codelists,
        [compUid]: [...prev, { uid: nextUid(), codeId: '', parentCode: '', nameFr: '', nameEn: '' }],
      },
    };
  }),

  updateCode: (compUid, cuid, patch) => set((s) => ({
    codelists: {
      ...s.codelists,
      [compUid]: (s.codelists[compUid] ?? []).map((c) => c.uid === cuid ? { ...c, ...patch } : c),
    },
  })),

  removeCode: (compUid, cuid) => set((s) => ({
    codelists: {
      ...s.codelists,
      [compUid]: (s.codelists[compUid] ?? []).filter((c) => c.uid !== cuid),
    },
  })),

  moveCode: (compUid, cuid, dir) => set((s) => {
    const codes = [...(s.codelists[compUid] ?? [])];
    const idx = codes.findIndex((c) => c.uid === cuid);
    if (idx < 0) return {};
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= codes.length) return {};
    [codes[idx], codes[target]] = [codes[target], codes[idx]];
    return { codelists: { ...s.codelists, [compUid]: codes } };
  }),

  setCodesForComp: (uid, codes) => set((s) => ({
    codelists: { ...s.codelists, [uid]: codes },
  })),

  setExportMeta: (patch) => set(patch),

  // ── Import actions ─────────────────────────────────────────────────────────

  addImportedFile: (name, rows) => set((s) => ({
    importedFiles: [
      ...s.importedFiles.filter((f) => f.name !== name),
      { name, rows },
    ],
  })),

  removeImportedFile: (name) => set((s) => ({
    importedFiles: s.importedFiles.filter((f) => f.name !== name),
  })),

  clearImport: () => set({
    importedFiles: [],
    tidyRows: [],
    importFormat: null,
    wideTimeCols: [],
  }),

  applyDetection: ({ detectedDims, detectedAttrs, tidyRows, format, timeCols }) =>
    set(() => {
      // Build new component list: FREQ | detected DIMs | detected FOOTNOTEs | TIME | VALUE
      const dimComps: BuilderComp[] = detectedDims.map((col) => {
        const id = sanitizeId(col);
        return {
          uid: nextUid(),
          role: 'DIM' as const,
          sdmxId: id,
          nameFr: '',
          nameEn: '',
          fixed: false,
          hasCodelist: true,
          dimRelation: '',
          importColumn: id,  // tidy-row key after rename (= sanitized original col)
        };
      });

      const attrComps: BuilderComp[] = detectedAttrs.map((col) => {
        const id = sanitizeId(col);
        const isSource = id === 'SOURCE';
        const isUnit   = id === 'UNIT' || id === 'UNITE';
        return {
          uid: isSource ? '__source' : isUnit ? '__unit' : nextUid(),
          role: 'FOOTNOTE' as const,
          sdmxId: id,
          nameFr: isSource ? 'Source' : isUnit ? 'Unité' : '',
          nameEn: isSource ? 'Source' : isUnit ? 'Unit' : '',
          fixed: false,
          hasCodelist: isUnit,
          dimRelation: 'DATASET',
          importColumn: id,  // tidy-row key after rename (= sanitized original col)
        };
      });

      const [freqComp, timeComp, valueComp] = FIXED_COMPS;

      // Normalize tidy row column names to sanitized SDMX IDs so that
      // builderAdapter can use empty configs (toOrigCol falls back to sdmxId)
      const allNonFixed = [...detectedDims, ...detectedAttrs];
      const renameMap = new Map<string, string>();
      for (const col of allNonFixed) {
        const id = sanitizeId(col);
        if (col !== id) renameMap.set(col, id);
      }
      const renamedRows: RawRow[] = renameMap.size === 0
        ? tidyRows
        : tidyRows.map((row) => {
            const out: RawRow = {};
            for (const [k, v] of Object.entries(row)) {
              out[renameMap.get(k) ?? k] = v;
            }
            return out;
          });

      return {
        components: [freqComp, ...dimComps, ...attrComps, timeComp, valueComp],
        tidyRows: renamedRows,
        importFormat: format,
        wideTimeCols: timeCols,
        codelists: {},
      };
    }),
}));
