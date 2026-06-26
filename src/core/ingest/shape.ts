import type { RawRow } from '../detection/profile';

export type TableShape = 'tidy' | 'wide';

export interface ShapeDetection {
  shape: TableShape;
  confidence: number;
  /** Column headers that look like spread values (years, quarters…). Empty for tidy. */
  spreadColumns: string[];
  /** Columns that identify a series/group. All headers for tidy. */
  idColumns: string[];
}

export interface UnpivotSpec {
  idColumns: string[];
  variableColumn: string; // name for the new column holding the old spread-header value
  valueColumn: string;    // name for the new column holding the cell values
}

/**
 * Checks whether a column header looks like a time-period value
 * (annual, quarterly, monthly, semester) — used to identify spread columns in wide tables.
 * Kept local so that ingest/ does not depend on detection/.
 */
function looksLikeTimePeriodHeader(h: string): boolean {
  const s = h.trim();
  return (
    /^\d{4}$/.test(s) ||          // 2019
    /^\d{4}-S[12]$/.test(s) ||    // 2019-S1
    /^\d{4}-Q[1-4]$/.test(s) ||   // 2019-Q1
    /^\d{4}-\d{2}$/.test(s) ||    // 2019-01
    /^\d{4}-W\d{2}$/.test(s) ||   // 2019-W01
    /^\d{4}-\d{2}-\d{2}$/.test(s) // 2019-01-01
  );
}

/**
 * Heuristic shape detection: wide when ≥ 2 column headers look like time-period values
 * AND the majority of their cells are numeric.
 */
export function detectShape(headers: string[], rows: RawRow[]): ShapeDetection {
  const spreadColumns = headers.filter((h) => {
    if (!looksLikeTimePeriodHeader(h)) return false;
    if (rows.length === 0) return false;
    const numericCount = rows.filter((r) => {
      const v = String(r[h] ?? '');
      return v !== '' && /^-?\d+(\.\d+)?$/.test(v);
    }).length;
    return numericCount / rows.length > 0.5;
  });

  const idColumns = headers.filter((h) => !spreadColumns.includes(h));
  const isWide = spreadColumns.length >= 2 && idColumns.length >= 1;

  return {
    shape: isWide ? 'wide' : 'tidy',
    confidence: isWide ? Math.min(1, 0.5 + spreadColumns.length / headers.length) : 0.8,
    spreadColumns: isWide ? spreadColumns : [],
    idColumns: isWide ? idColumns : headers,
  };
}

/**
 * Transforms a wide table to tidy form (melt/unpivot).
 * Spread columns are inferred as all columns NOT listed in spec.idColumns.
 *
 * IMPORTANT: must only be called after explicit user confirmation (brief §9).
 */
export function unpivot(rows: RawRow[], spec: UnpivotSpec): RawRow[] {
  if (rows.length === 0) return [];
  const { idColumns, variableColumn, valueColumn } = spec;
  const spreadColumns = Object.keys(rows[0]).filter((h) => !idColumns.includes(h));

  const result: RawRow[] = [];
  for (const row of rows) {
    for (const col of spreadColumns) {
      const newRow: RawRow = {};
      for (const id of idColumns) newRow[id] = row[id];
      newRow[variableColumn] = col;
      newRow[valueColumn] = row[col];
      result.push(newRow);
    }
  }
  return result;
}
