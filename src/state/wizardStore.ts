import { create } from 'zustand';
import type { ParseResult } from '../core/ingest/parse';
import type { ShapeDetection, UnpivotSpec } from '../core/ingest/shape';
import type { AnalysisResult } from '../core/detection/index';
import type { SdmxRole } from '../core/detection/classify';
import type { DataStructureDefinition, Codelist, ConceptScheme } from '../core/model/types';
import type { ColumnOverride, ComponentConfig, DsdMetadata } from '../core/model/build';
import { defaultConfigs } from '../core/model/build';
import type { RawRow } from '../core/detection/profile';

export type { ColumnOverride, ComponentConfig, DsdMetadata };

export type WizardStep =
  | 'import'
  | 'shape'
  | 'review'
  | 'configure'
  | 'registry'
  | 'validate'
  | 'export';

export interface TidyData {
  rows: RawRow[];
  headers: string[];
}

const DEFAULT_META: DsdMetadata = { agency: 'AGENCY', dsdId: 'DSD_01', version: '1.0' };

interface WizardState {
  step: WizardStep;
  parseResult: ParseResult | null;
  shapeDetection: ShapeDetection | null;
  tidy: TidyData | null;
  unpivotSpec: UnpivotSpec | null;
  analysisResult: AnalysisResult | null;
  overrides: ColumnOverride[];
  configs: ComponentConfig[];
  meta: DsdMetadata;
  dsd: DataStructureDefinition | null;
  codelists: Codelist[];
  conceptScheme: ConceptScheme | null;

  setStep: (s: WizardStep) => void;
  setParseResult: (r: ParseResult) => void;
  setShapeResult: (shape: ShapeDetection, tidy: TidyData, unpivot?: UnpivotSpec) => void;
  setAnalysis: (r: AnalysisResult) => void;
  setOverride: (column: string, role: SdmxRole) => void;
  setConfig: (cfg: ComponentConfig) => void;
  setMeta: (m: DsdMetadata) => void;
  setModel: (dsd: DataStructureDefinition, cls: Codelist[], cs: ConceptScheme) => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>()((set) => ({
  step: 'import',
  parseResult: null,
  shapeDetection: null,
  tidy: null,
  unpivotSpec: null,
  analysisResult: null,
  overrides: [],
  configs: [],
  meta: DEFAULT_META,
  dsd: null,
  codelists: [],
  conceptScheme: null,

  setStep: (step) => set({ step }),

  setParseResult: (parseResult) =>
    set({
      parseResult,
      shapeDetection: null,
      tidy: null,
      unpivotSpec: null,
      analysisResult: null,
      overrides: [],
      configs: [],
      dsd: null,
      codelists: [],
      conceptScheme: null,
    }),

  setShapeResult: (shapeDetection, tidy, unpivotSpec) =>
    set({ shapeDetection, tidy, unpivotSpec: unpivotSpec ?? null }),

  setAnalysis: (analysisResult) => {
    const overrides: ColumnOverride[] = [];
    set({
      analysisResult,
      overrides,
      configs: defaultConfigs(analysisResult, overrides),
      dsd: null,
      codelists: [],
      conceptScheme: null,
    });
  },

  setOverride: (column, role) =>
    set((s) => ({
      overrides: [...s.overrides.filter((o) => o.column !== column), { column, role }],
    })),

  setConfig: (cfg) =>
    set((s) => ({
      configs: [...s.configs.filter((c) => c.column !== cfg.column), cfg],
    })),

  setMeta: (meta) => set({ meta }),

  setModel: (dsd, codelists, conceptScheme) => set({ dsd, codelists, conceptScheme }),

  reset: () =>
    set({
      step: 'import',
      parseResult: null,
      shapeDetection: null,
      tidy: null,
      unpivotSpec: null,
      analysisResult: null,
      overrides: [],
      configs: [],
      meta: DEFAULT_META,
      dsd: null,
      codelists: [],
      conceptScheme: null,
    }),
}));
