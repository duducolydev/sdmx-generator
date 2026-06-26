export type ColumnType = 'date' | 'numeric' | 'categorical';

export interface TimeFormat {
  re: RegExp;
  freq: string;
  label: string;
  fmt: string;
}

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  total: number;
  distinctCount: number;
  nullCount: number;
  cardinalityRatio: number;
  sample: string[];
  timeFmt: TimeFormat | null;
  codedRatio: number;
  labelRatio: number;
}

export type RawRow = Record<string, unknown>;

export const TIME_FORMATS: TimeFormat[] = [
  { re: /^\d{4}$/, freq: 'A', label: 'annuelle', fmt: 'YYYY' },
  { re: /^\d{4}-S[12]$/, freq: 'S', label: 'semestrielle', fmt: 'YYYY-Sn' },
  { re: /^\d{4}-Q[1-4]$/, freq: 'Q', label: 'trimestrielle', fmt: 'YYYY-Qn' },
  { re: /^\d{4}-\d{2}$/, freq: 'M', label: 'mensuelle', fmt: 'YYYY-MM' },
  { re: /^\d{4}-W\d{2}$/, freq: 'W', label: 'hebdomadaire', fmt: 'YYYY-Www' },
  { re: /^\d{4}-\d{2}-\d{2}$/, freq: 'D', label: 'quotidienne', fmt: 'YYYY-MM-DD' },
];

export function detectTimeFormat(value: unknown): TimeFormat | null {
  const s = String(value).trim();
  for (const f of TIME_FORMATS) if (f.re.test(s)) return f;
  return null;
}

export function looksCoded(value: unknown): boolean {
  const s = String(value).trim();
  return s.length > 0 && s.length <= 12 && /^[A-Z0-9_.\\-]+$/.test(s);
}

export function looksLabel(value: unknown): boolean {
  return /[a-zà-ÿ]/.test(String(value));
}

export function profileColumn(rows: RawRow[], name: string): ColumnProfile {
  const values = rows.map((r) => r[name]);
  const nonNull = values.filter((v) => v !== '' && v !== null && v !== undefined);
  const distinct = new Set(nonNull.map(String));
  const total = values.length;

  const allDate = nonNull.length > 0 && nonNull.every((v) => detectTimeFormat(v) !== null);
  const allNumeric =
    nonNull.length > 0 && nonNull.every((v) => /^-?\d+(\.\d+)?$/.test(String(v)));

  let type: ColumnType;
  if (allDate) type = 'date';
  else if (allNumeric) type = 'numeric';
  else type = 'categorical';

  const timeFmt = allDate ? detectTimeFormat(nonNull[0]) : null;

  return {
    name,
    type,
    total,
    distinctCount: distinct.size,
    nullCount: total - nonNull.length,
    cardinalityRatio: total ? distinct.size / total : 0,
    sample: [...distinct].slice(0, 5),
    timeFmt,
    codedRatio: nonNull.length ? nonNull.filter(looksCoded).length / nonNull.length : 0,
    labelRatio: nonNull.length ? nonNull.filter(looksLabel).length / nonNull.length : 0,
  };
}
