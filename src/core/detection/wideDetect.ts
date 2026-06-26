/**
 * Wide-format detection and wide→tidy pivot.
 *
 * "Wide" means time periods appear as column headers (e.g. 2022, 2023, 2024-Q1).
 * "Tidy" means one row per observation with TIME_PERIOD and OBS_VALUE columns.
 */
import type { RawRow } from './profile';
import { detectTimeFormat } from './profile';

export interface WideInfo {
  isWide: boolean;
  timeCols: string[];   // column headers that are time periods (e.g. ['2022','2023'])
  dataCols: string[];   // all other column headers
  freq: string;         // SDMX FREQ code inferred from time column format
}

export function detectWide(headers: string[]): WideInfo {
  const timeCols = headers.filter((h) => detectTimeFormat(h) !== null);
  const dataCols = headers.filter((h) => !timeCols.includes(h));
  const freq = timeCols.length > 0 ? (detectTimeFormat(timeCols[0])?.freq ?? 'A') : 'A';
  return { isWide: timeCols.length > 0, timeCols, dataCols, freq };
}

/**
 * Convert wide rows to TIDY format.
 * Each (row, timePeriod) pair with a non-null value becomes one tidy row.
 * The time period value goes into TIME_PERIOD; the cell value into OBS_VALUE.
 */
export function wideToTidy(
  rows: RawRow[],
  timeCols: string[],
  dataCols: string[],
): RawRow[] {
  const out: RawRow[] = [];
  for (const row of rows) {
    for (const tp of timeCols) {
      const v = row[tp];
      if (v == null || v === '') continue;
      const newRow: RawRow = {};
      for (const c of dataCols) newRow[c] = row[c] ?? null;
      newRow['OBS_VALUE'] = v;
      newRow['TIME_PERIOD'] = tp;
      out.push(newRow);
    }
  }
  return out;
}
