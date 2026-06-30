import type { BuiltinCodelist } from '../api/builtinCodelists';

export interface CodelistMatch {
  codelistId: string;
  nameFr: string;
  matchRatio: number;
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
}

/**
 * Returns the known codelist whose codes/labels best cover the given column
 * values (accent-insensitive). Returns null when the best ratio < 0.6.
 */
export function matchKnownCodelist(
  values: string[],
  codelists: BuiltinCodelist[],
): CodelistMatch | null {
  const distinct = [...new Set(values.map(normalize))].filter(Boolean);
  if (distinct.length === 0) return null;

  let best: CodelistMatch | null = null;
  for (const cl of codelists) {
    const codeSet = new Set(cl.codes.map((c) => normalize(c.id)));
    const labelSet = new Set(
      cl.codes
        .flatMap((c) => [normalize(c.nameFr ?? ''), normalize(c.nameEn ?? '')])
        .filter(Boolean),
    );
    const hits = distinct.filter((v) => codeSet.has(v) || labelSet.has(v)).length;
    const ratio = hits / distinct.length;
    if (ratio >= 0.6 && (!best || ratio > best.matchRatio)) {
      best = { codelistId: cl.id, nameFr: cl.nameFr, matchRatio: ratio };
    }
  }
  return best;
}
