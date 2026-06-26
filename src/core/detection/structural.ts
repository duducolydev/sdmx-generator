import type { RawRow, ColumnProfile } from './profile';
import { nameMatches, ATTR_NAME_TOKENS, DIM_NAME_TOKENS } from './dictionary';

export interface CodeLabelPair {
  code: string;
  label: string;
}

// Improbable separator for composite key strings
const SEP = '§';

function isUnique(rows: RawRow[], cols: string[]): boolean {
  const seen = new Set<string>();
  for (const r of rows) {
    const k = cols.map((c) => String(r[c] ?? '')).join(SEP);
    if (seen.has(k)) return false;
    seen.add(k);
  }
  return true;
}

/**
 * Removal priority for minimising the candidate key.
 * High score = eject first. Attribute/label columns leave before real dimensions
 * so that high-variability columns (e.g. OBS_STATUS) don't usurp a dimension slot.
 */
function removalPriority(prof: ColumnProfile, labelCols: Set<string>): number {
  let p = 0;
  if (labelCols.has(prof.name)) p += 100;           // paired label: always eject first
  if (prof.distinctCount <= 1) p += 80;              // constant: useless in key
  if (nameMatches(prof.name, ATTR_NAME_TOKENS)) p += 60; // attribute name token
  if (prof.codedRatio < 0.5) p += 20;               // not coded
  if (prof.cardinalityRatio > 0.8) p += 15;          // quasi-identifier suspect
  if (nameMatches(prof.name, DIM_NAME_TOKENS)) p -= 50;  // known dimension concept: keep
  if (prof.codedRatio > 0.7 && prof.cardinalityRatio < 0.5) p -= 20;
  return p;
}

/**
 * Discovers the minimal unique subset of eligibleCols that identifies one observation.
 * Columns are removed in descending removalPriority order, so attributes/labels
 * exit before genuine dimensions.
 */
export function findCandidateKey(
  rows: RawRow[],
  eligibleCols: string[],
  profiles: ColumnProfile[],
  labelCols: Set<string>,
): string[] | null {
  if (!isUnique(rows, eligibleCols)) return null;

  let key = [...eligibleCols];

  const prio = (c: string): number => {
    const p = profiles.find((p) => p.name === c);
    if (!p) throw new Error(`Profile not found: ${c}`);
    return removalPriority(p, labelCols);
  };

  let changed = true;
  while (changed) {
    changed = false;
    const ordered = [...key].sort((a, b) => prio(b) - prio(a)); // highest priority first
    for (const c of ordered) {
      const trial = key.filter((x) => x !== c);
      if (trial.length > 0 && isUnique(rows, trial)) {
        key = trial;
        changed = true;
        break;
      }
    }
  }
  return key;
}

/** Returns true when targetCol takes the same value within every group defined by groupCols. */
export function constantWithin(rows: RawRow[], groupCols: string[], targetCol: string): boolean {
  const map = new Map<string, unknown>();
  for (const r of rows) {
    const g = groupCols.map((c) => String(r[c] ?? '')).join(SEP);
    if (!map.has(g)) {
      map.set(g, r[targetCol]);
    } else if (map.get(g) !== r[targetCol]) {
      return false;
    }
  }
  return true;
}

/** Minimal subset of dims on which targetCol functionally depends. null if it varies freely. */
export function minimalDependency(
  rows: RawRow[],
  dims: string[],
  targetCol: string,
): string[] | null {
  if (constantWithin(rows, [], targetCol)) return []; // global constant
  let dep = [...dims];
  if (!constantWithin(rows, dep, targetCol)) return null; // varies beyond dims alone

  let changed = true;
  while (changed) {
    changed = false;
    for (const c of [...dep]) {
      const trial = dep.filter((x) => x !== c);
      if (constantWithin(rows, trial, targetCol)) {
        dep = trial;
        changed = true;
        break;
      }
    }
  }
  return dep;
}

/** Detects bijective code ↔ label column pairs (same cardinality, one coded, one textual). */
export function detectCodeLabelPairs(rows: RawRow[], profiles: ColumnProfile[]): CodeLabelPair[] {
  const cats = profiles.filter((p) => p.type === 'categorical').map((p) => p.name);
  const pairs: CodeLabelPair[] = [];

  for (const a of cats) {
    for (const b of cats) {
      if (a === b) continue;
      const pa = profiles.find((p) => p.name === a)!;
      const pb = profiles.find((p) => p.name === b)!;
      const bijection =
        pa.distinctCount === pb.distinctCount &&
        constantWithin(rows, [a], b) &&
        constantWithin(rows, [b], a);
      if (bijection && pa.codedRatio >= 0.8 && pb.labelRatio >= 0.5) {
        pairs.push({ code: a, label: b });
      }
    }
  }

  // deduplicate (a,b) vs (b,a)
  return pairs.filter(
    (p, idx) => pairs.findIndex((q) => q.code === p.code && q.label === p.label) === idx,
  );
}
