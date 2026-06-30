import type { RawRow } from './profile';
import { profileColumn } from './profile';
import { findCandidateKey, detectCodeLabelPairs } from './structural';
import { scoreColumn, standardCodelistHint } from './classify';
import { nameMatches, TIME_NAME_TOKENS } from './dictionary';
import type { BuiltinCodelist } from '../api/builtinCodelists';

export type { RawRow } from './profile';
export type { ColumnProfile, ColumnType, TimeFormat } from './profile';
export type { CodeLabelPair } from './structural';
export type { SdmxRole, Suggestion, ColumnResult, ScoringContext } from './classify';

export interface DsdSkeleton {
  dimensions: string[];
  timeDimension: string | null;
  primaryMeasure: string | null;
  attributes: Array<{ id: string; level: string }>;
}

export interface CodelistCandidate {
  forColumn: string;
  suggestedId: string;
  size: number;
  labelColumn: string | null;
  standardHint: string;
}

export interface AnalysisResult {
  profiles: ReturnType<typeof profileColumn>[];
  key: string[] | null;
  pairs: ReturnType<typeof detectCodeLabelPairs>;
  results: ReturnType<typeof scoreColumn>[];
  skeleton: DsdSkeleton;
  codelists: CodelistCandidate[];
}

export interface AnalyzeOptions {
  knownCodelists?: BuiltinCodelist[];
}

export function analyze(rows: RawRow[], opts?: AnalyzeOptions): AnalysisResult {
  const cols = Object.keys(rows[0]);
  const profiles = cols.map((c) => profileColumn(rows, c));

  // Step 1: detect bijective code ↔ label pairs — labels are never eligible for key
  const pairs = detectCodeLabelPairs(rows, profiles);
  const labelCols = new Set(pairs.map((p) => p.label));

  // Step 2: find minimal candidate key among eligible columns
  // (exclude high-cardinality numeric cols and paired label cols)
  const eligible = profiles
    .filter((p) => !(p.type === 'numeric' && p.cardinalityRatio > 0.5))
    .filter((p) => !labelCols.has(p.name))
    .map((p) => p.name);

  const key = findCandidateKey(rows, eligible, profiles, labelCols);

  // Step 3: split key into time vs non-time dimensions
  const timeCols = new Set(
    profiles
      .filter((p) => p.type === 'date' || nameMatches(p.name, TIME_NAME_TOKENS))
      .map((p) => p.name),
  );
  const dims = (key ?? []).filter((c) => !timeCols.has(c));

  const ctx = { key, dims, timeCols, labelCols, pairs, knownCodelists: opts?.knownCodelists };

  // Step 4: score every column
  const results = profiles.map((p) => scoreColumn(rows, p, ctx));

  // Step 5: assemble DSD skeleton
  const skeleton: DsdSkeleton = {
    dimensions: results.filter((r) => r.top.role === 'Dimension').map((r) => r.column),
    timeDimension: results.find((r) => r.top.role === 'TimeDimension')?.column ?? null,
    primaryMeasure: results.find((r) => r.top.role === 'PrimaryMeasure')?.column ?? null,
    attributes: results
      .filter((r) => r.top.role === 'Attribute' || r.top.role === 'Flag')
      .map((r) => ({
        id: r.column,
        level: /attachement (\S+)/.exec(r.top.reason)?.[1] ?? '?',
      })),
  };

  // Step 6: codelist candidates for dimension columns
  const codelists: CodelistCandidate[] = results
    .filter((r) => r.top.role === 'Dimension')
    .map((r) => {
      const prof = profiles.find((p) => p.name === r.column)!;
      const pair = pairs.find((p) => p.code === r.column);
      return {
        forColumn: r.column,
        suggestedId: `CL_${r.column}`,
        size: prof.distinctCount,
        labelColumn: pair?.label ?? null,
        standardHint: standardCodelistHint(r.column),
      };
    });

  return { profiles, key, pairs, results, skeleton, codelists };
}
