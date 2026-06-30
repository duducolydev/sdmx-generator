import * as XLSX from 'xlsx-js-style';
import type { RawRow } from '../detection/profile';

export interface ParseOptions {
  sheetName?: string; // default: first sheet
  headerRow?: number; // 0-based row index within sheet, default: 0
}

export interface ParseResult {
  sheetNames: string[];
  activeSheet: string;
  headerRowIndex: number;
  headers: string[];
  rows: RawRow[];
}

/** Browser-compatible: read from an ArrayBuffer or Uint8Array (e.g., FileReader result). */
export function parseBuffer(data: ArrayBuffer | Uint8Array, opts?: ParseOptions): ParseResult {
  const arr = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
  const wb = XLSX.read(arr, { type: 'array' });
  return extractSheet(wb, opts);
}

/** Node.js only — read directly from a file-system path. */
export function parseFile(filePath: string, opts?: ParseOptions): ParseResult {
  const wb = XLSX.readFile(filePath);
  return extractSheet(wb, opts);
}

function extractSheet(wb: XLSX.WorkBook, opts?: ParseOptions): ParseResult {
  const sheetName = opts?.sheetName ?? wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    throw new Error(
      `Sheet "${sheetName}" not found. Available: ${wb.SheetNames.join(', ')}`,
    );
  }

  const headerRowIndex = opts?.headerRow ?? 0;
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null }) as unknown[][];

  if (aoa.length <= headerRowIndex) {
    return { sheetNames: wb.SheetNames, activeSheet: sheetName, headerRowIndex, headers: [], rows: [] };
  }

  const headers = (aoa[headerRowIndex] as unknown[]).map((h) =>
    h == null ? '' : String(h),
  );

  const rows: RawRow[] = [];
  for (let i = headerRowIndex + 1; i < aoa.length; i++) {
    const arr = aoa[i] as unknown[];
    const row: RawRow = {};
    for (let j = 0; j < headers.length; j++) {
      const v = arr[j];
      row[headers[j]] =
        v instanceof Date
          ? v.toISOString().slice(0, 10) // Date cells → YYYY-MM-DD
          : v == null
            ? ''
            : String(v);
    }
    if (headers.every((h) => row[h] === '')) continue; // skip blank rows
    rows.push(row);
  }

  return { sheetNames: wb.SheetNames, activeSheet: sheetName, headerRowIndex, headers, rows };
}
