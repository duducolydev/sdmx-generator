// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as XLSX from 'xlsx-js-style';
import { unlinkSync, mkdirSync } from 'fs';
import { join } from 'path';
import { parseFile } from '../src/core/ingest/parse';
import { detectShape, unpivot } from '../src/core/ingest/shape';

// Use a project-local temp dir (more reliable cross-platform than os.tmpdir())
const TMP = join(import.meta.dirname, '__fixtures_tmp__');
const TIDY_FILE = join(TMP, 'tidy.xlsx');
const WIDE_FILE = join(TMP, 'wide.xlsx');

// ---------------------------------------------------------------------------
// Fixtures — same logical dataset in tidy and wide form
// ---------------------------------------------------------------------------

const TIDY_DATA = [
  { REF_AREA: 'SN', INDICATOR: 'GDP', TIME_PERIOD: '2019', OBS_VALUE: 1000 },
  { REF_AREA: 'SN', INDICATOR: 'GDP', TIME_PERIOD: '2020', OBS_VALUE: 1100 },
  { REF_AREA: 'SN', INDICATOR: 'POP', TIME_PERIOD: '2019', OBS_VALUE: 2000 },
  { REF_AREA: 'SN', INDICATOR: 'POP', TIME_PERIOD: '2020', OBS_VALUE: 2100 },
  { REF_AREA: 'ML', INDICATOR: 'GDP', TIME_PERIOD: '2019', OBS_VALUE: 3000 },
  { REF_AREA: 'ML', INDICATOR: 'GDP', TIME_PERIOD: '2020', OBS_VALUE: 3100 },
  { REF_AREA: 'ML', INDICATOR: 'POP', TIME_PERIOD: '2019', OBS_VALUE: 4000 },
  { REF_AREA: 'ML', INDICATOR: 'POP', TIME_PERIOD: '2020', OBS_VALUE: 4100 },
  { REF_AREA: 'CI', INDICATOR: 'GDP', TIME_PERIOD: '2019', OBS_VALUE: 5000 },
  { REF_AREA: 'CI', INDICATOR: 'GDP', TIME_PERIOD: '2020', OBS_VALUE: 5100 },
  { REF_AREA: 'CI', INDICATOR: 'POP', TIME_PERIOD: '2019', OBS_VALUE: 6000 },
  { REF_AREA: 'CI', INDICATOR: 'POP', TIME_PERIOD: '2020', OBS_VALUE: 6100 },
];

const WIDE_DATA = [
  { REF_AREA: 'SN', INDICATOR: 'GDP', '2019': 1000, '2020': 1100 },
  { REF_AREA: 'SN', INDICATOR: 'POP', '2019': 2000, '2020': 2100 },
  { REF_AREA: 'ML', INDICATOR: 'GDP', '2019': 3000, '2020': 3100 },
  { REF_AREA: 'ML', INDICATOR: 'POP', '2019': 4000, '2020': 4100 },
  { REF_AREA: 'CI', INDICATOR: 'GDP', '2019': 5000, '2020': 5100 },
  { REF_AREA: 'CI', INDICATOR: 'POP', '2019': 6000, '2020': 6100 },
];

function makeXlsx(data: Record<string, unknown>[], filePath: string) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, filePath);
}

// ---------------------------------------------------------------------------
// All tests wrapped in one suite so beforeAll/afterAll scope correctly
// ---------------------------------------------------------------------------

describe('M3 — ingest', () => {
  beforeAll(() => {
    mkdirSync(TMP, { recursive: true });
    makeXlsx(TIDY_DATA as Record<string, unknown>[], TIDY_FILE);
    makeXlsx(WIDE_DATA as Record<string, unknown>[], WIDE_FILE);
  });

  afterAll(async () => {
    try { unlinkSync(TIDY_FILE); } catch { /* ignore */ }
    try { unlinkSync(WIDE_FILE); } catch { /* ignore */ }
    try { (await import('fs')).rmdirSync(TMP); } catch { /* ignore */ }
  });

  // ── Parsing — tidy file
  describe('parse — tidy Excel', () => {
    it('returns correct sheet name', () => {
      const r = parseFile(TIDY_FILE);
      expect(r.activeSheet).toBe('Data');
      expect(r.sheetNames).toEqual(['Data']);
    });

    it('reads all 12 rows', () => {
      expect(parseFile(TIDY_FILE).rows).toHaveLength(12);
    });

    it('returns correct headers', () => {
      expect(parseFile(TIDY_FILE).headers).toEqual([
        'REF_AREA', 'INDICATOR', 'TIME_PERIOD', 'OBS_VALUE',
      ]);
    });

    it('sheetName option matches default', () => {
      const r1 = parseFile(TIDY_FILE);
      const r2 = parseFile(TIDY_FILE, { sheetName: 'Data' });
      expect(r1.rows).toEqual(r2.rows);
    });

    it('throws on unknown sheetName', () => {
      expect(() => parseFile(TIDY_FILE, { sheetName: 'Missing' })).toThrow(
        'Sheet "Missing" not found',
      );
    });
  });

  // ── Parsing — wide file
  describe('parse — wide Excel', () => {
    it('reads 6 rows before unpivot', () => {
      expect(parseFile(WIDE_FILE).rows).toHaveLength(6);
    });

    it('headers include stringified year columns', () => {
      const { headers } = parseFile(WIDE_FILE);
      expect(headers).toContain('2019');
      expect(headers).toContain('2020');
    });
  });

  // ── Shape detection
  describe('shape detection', () => {
    it('tidy file → shape = tidy', () => {
      const { headers, rows } = parseFile(TIDY_FILE);
      expect(detectShape(headers, rows).shape).toBe('tidy');
    });

    it('wide file → shape = wide', () => {
      const { headers, rows } = parseFile(WIDE_FILE);
      expect(detectShape(headers, rows).shape).toBe('wide');
    });

    it('wide: spreadColumns = [2019, 2020]', () => {
      const { headers, rows } = parseFile(WIDE_FILE);
      const d = detectShape(headers, rows);
      expect(d.spreadColumns).toEqual(expect.arrayContaining(['2019', '2020']));
      expect(d.spreadColumns).toHaveLength(2);
    });

    it('wide: idColumns = [REF_AREA, INDICATOR]', () => {
      const { headers, rows } = parseFile(WIDE_FILE);
      const d = detectShape(headers, rows);
      expect(d.idColumns).toEqual(expect.arrayContaining(['REF_AREA', 'INDICATOR']));
      expect(d.idColumns).toHaveLength(2);
    });
  });

  // ── DoD: tidy .xlsx and wide .xlsx produce equivalent tidy rows after unpivot
  describe('tidy/wide equivalence after unpivot', () => {
    it('unpivot produces 12 rows — same count as tidy', () => {
      const { headers, rows } = parseFile(WIDE_FILE);
      const shape = detectShape(headers, rows);
      const out = unpivot(rows, {
        idColumns: shape.idColumns,
        variableColumn: 'TIME_PERIOD',
        valueColumn: 'OBS_VALUE',
      });
      expect(out).toHaveLength(12);
    });

    it('unpivoted rows match tidy rows on all key columns', () => {
      const tidy = parseFile(TIDY_FILE);
      const wide = parseFile(WIDE_FILE);
      const shape = detectShape(wide.headers, wide.rows);
      const unpivoted = unpivot(wide.rows, {
        idColumns: shape.idColumns,
        variableColumn: 'TIME_PERIOD',
        valueColumn: 'OBS_VALUE',
      });

      const key = (r: Record<string, unknown>) =>
        `${String(r.REF_AREA)}|${String(r.INDICATOR)}|${String(r.TIME_PERIOD)}`;

      const sortedTidy = [...tidy.rows].sort((a, b) => key(a).localeCompare(key(b)));
      const sortedOut = [...unpivoted].sort((a, b) => key(a).localeCompare(key(b)));

      expect(sortedOut).toHaveLength(sortedTidy.length);
      for (let i = 0; i < sortedTidy.length; i++) {
        const t = sortedTidy[i];
        const u = sortedOut[i];
        expect(String(u.REF_AREA)).toBe(String(t.REF_AREA));
        expect(String(u.INDICATOR)).toBe(String(t.INDICATOR));
        expect(String(u.TIME_PERIOD)).toBe(String(t.TIME_PERIOD));
        expect(Number(u.OBS_VALUE)).toBe(Number(t.OBS_VALUE));
      }
    });
  });
});
