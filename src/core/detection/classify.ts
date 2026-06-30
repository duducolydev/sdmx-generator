import type { RawRow, ColumnProfile } from './profile';
import type { CodeLabelPair } from './structural';
import { minimalDependency } from './structural';
import {
  nameMatches,
  DIM_NAME_TOKENS,
  ATTR_NAME_TOKENS,
  FLAG_NAME_TOKENS,
  MEASURE_NAME_TOKENS,
  TIME_NAME_TOKENS,
} from './dictionary';
import type { BuiltinCodelist } from '../api/builtinCodelists';
import { matchKnownCodelist } from './codelistMatch';

export type SdmxRole =
  | 'TimeDimension'
  | 'Dimension'
  | 'PrimaryMeasure'
  | 'Attribute'
  | 'Flag'
  | 'Label (codelist)';

export interface Suggestion {
  role: SdmxRole;
  score: number;
  reason: string;
  matchedCodelistId?: string;
}

export interface ColumnResult {
  column: string;
  suggestions: Suggestion[];
  top: Suggestion;
  conflict: boolean;
}

export interface ScoringContext {
  key: string[] | null;
  dims: string[];
  timeCols: Set<string>;
  labelCols: Set<string>;
  pairs: CodeLabelPair[];
  knownCodelists?: BuiltinCodelist[];
}

export function scoreColumn(
  rows: RawRow[],
  prof: ColumnProfile,
  ctx: ScoringContext,
): ColumnResult {
  const { key, dims, labelCols, pairs } = ctx;
  const inKey = key !== null && key.includes(prof.name);
  const sugg: Suggestion[] = [];

  const push = (role: SdmxRole, score: number, reason: string) =>
    sugg.push({ role, score: Math.min(1, score), reason });

  // Paired label column → not a DSD component, just feeds the codelist names
  if (labelCols.has(prof.name)) {
    const pair = pairs.find((p) => p.label === prof.name)!;
    push(
      'Label (codelist)',
      0.9,
      `Libellé en bijection avec la dimension codée « ${pair.code} » → alimente les noms de sa codelist, pas un composant séparé`,
    );
    push(
      'Dimension',
      0.15,
      'Pourrait être traité comme dimension distincte si le code et le libellé doivent coexister',
    );
    return finalize(prof, sugg);
  }

  // Time dimension — detected by data type OR column name
  if (prof.type === 'date' || nameMatches(prof.name, TIME_NAME_TOKENS)) {
    const byName = nameMatches(prof.name, TIME_NAME_TOKENS);
    const byData = prof.type === 'date';
    const s = 0.5 + (byName ? 0.25 : 0) + (byData ? 0.25 : 0);
    const freqTxt = prof.timeFmt
      ? ` (format ${prof.timeFmt.fmt} → FREQ=${prof.timeFmt.freq}, ${prof.timeFmt.label})`
      : '';
    push(
      'TimeDimension',
      s,
      `${byData ? 'Valeurs de type date' : 'Nom évocateur'}${freqTxt}`,
    );
    return finalize(prof, sugg);
  }

  // Primary measure — numeric, high cardinality, not in key
  if (prof.type === 'numeric') {
    let s = 0.3;
    if (!inKey) s += 0.3;
    if (prof.cardinalityRatio > 0.5) s += 0.2;
    if (nameMatches(prof.name, MEASURE_NAME_TOKENS)) s += 0.25;
    push(
      'PrimaryMeasure',
      s,
      `Numérique${prof.cardinalityRatio > 0.5 ? ', forte cardinalité' : ''}${nameMatches(prof.name, MEASURE_NAME_TOKENS) ? ', nom de mesure standard' : ''}`,
    );
    if (inKey)
      push('Dimension', 0.35, 'Présente dans la clé → pourrait être un code numérique (dimension), à confirmer');
    return finalize(prof, sugg);
  }

  // Categorical — dimension vs attribute/flag, via key membership + functional dependencies
  const nameDim  = nameMatches(prof.name, DIM_NAME_TOKENS);
  const nameAttr = nameMatches(prof.name, ATTR_NAME_TOKENS);
  const nameFlag = nameMatches(prof.name, FLAG_NAME_TOKENS);
  const dep = minimalDependency(rows, dims, prof.name);
  const isGlobalConstant = prof.distinctCount <= 1;

  // Codelist-match signal: cross-check column values against known codelists
  const clMatch = matchKnownCodelist(
    rows.map((r) => String(r[prof.name] ?? '').trim()),
    ctx.knownCodelists ?? [],
  );

  // Dimension score
  if (clMatch) {
    const pct = Math.round(clMatch.matchRatio * 100);
    const s = Math.min(1, 0.7 + clMatch.matchRatio * 0.25);
    const suggestion: Suggestion = {
      role: 'Dimension',
      score: s,
      reason: `Valeurs reconnues dans la codelist existante « ${clMatch.nameFr} » (${pct}% de correspondance) → réutilisation recommandée`,
      matchedCodelistId: clMatch.codelistId,
    };
    sugg.push(suggestion);
  } else if (inKey) {
    const s =
      0.6 +
      (prof.cardinalityRatio < 0.5 ? 0.15 : 0) +
      (prof.codedRatio > 0.7 ? 0.1 : 0) +
      (nameDim ? 0.1 : 0);
    push(
      'Dimension',
      s,
      `Fait partie de la clé minimale${prof.codedRatio > 0.7 ? ', valeurs codées' : ''}${nameDim ? ', concept SDMX usuel' : ''}`,
    );
  } else if (nameDim && isGlobalConstant) {
    push(
      'Dimension',
      0.6,
      `Concept SDMX usuel (« ${prof.name} ») → conventionnellement une dimension, même si constante dans cet échantillon`,
    );
  } else if (nameDim) {
    push('Dimension', 0.5, 'Concept SDMX usuel, mais absente de la clé minimale — à vérifier');
  }

  // Attribute / Flag score — with attachment level derived from functional dependency
  if (!inKey) {
    let level = 'observation';
    let levelReason = 'varie par observation';

    if (dep !== null && dep.length === 0) {
      level = 'dataset';
      levelReason = 'constante sur tout le jeu';
    } else if (dep !== null && dep.length > 0) {
      const seriesDims = dims.filter((d) => !ctx.timeCols.has(d));
      const isSeriesLevel = dep.every((d) => seriesDims.includes(d));
      level = isSeriesLevel ? 'série/groupe' : 'observation';
      levelReason = `constante par { ${dep.join(', ')} }`;
    }

    const isFlag = nameFlag || (level === 'observation' && prof.codedRatio > 0.7 && prof.distinctCount <= 8);

    if (isFlag) {
      const s =
        0.45 +
        (nameFlag ? 0.3 : 0) +
        (prof.codedRatio > 0.7 ? 0.1 : 0);
      push(
        'Flag',
        s,
        `Flag de qualité${nameFlag ? `, nom standard (${prof.name})` : ''} → attachement observation, faible cardinalité (${prof.distinctCount} valeurs)`,
      );
    } else {
      const s =
        0.35 +
        (nameAttr ? 0.3 : 0) +
        (dep !== null && dep.length === 0 ? 0.2 : 0) +
        (dep !== null && dep.length > 0 && level !== 'observation' ? 0.15 : 0);
      push(
        'Attribute',
        s,
        `Hors clé${nameAttr ? ", nom d'attribut standard" : ''} → attachement ${level} (${levelReason})`,
      );
    }
  }

  if (sugg.length === 0)
    push('Dimension', 0.3, 'Catégorielle sans signal fort — à classer manuellement');

  return finalize(prof, sugg);
}

function finalize(prof: ColumnProfile, sugg: Suggestion[]): ColumnResult {
  sugg.sort((a, b) => b.score - a.score);
  const top = sugg[0];
  const conflict = sugg.length > 1 && top.score - sugg[1].score < 0.2;
  return { column: prof.name, suggestions: sugg, top, conflict };
}

export function standardCodelistHint(name: string): string {
  const up = name.toUpperCase();
  if (up.includes('FREQ')) return 'CL_FREQ (SDMX cross-domain)';
  if (up.includes('AREA') || up.includes('COUNTRY'))
    return 'CL_AREA / ISO 3166 (réutilisable depuis un registre)';
  if (up.includes('CURRENCY')) return 'CL_CURRENCY / ISO 4217';
  if (up.includes('SEX')) return 'CL_SEX (SDMX cross-domain)';
  return 'local (aucun standard évident — à créer)';
}
