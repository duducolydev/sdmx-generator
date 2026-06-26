// Exact replica of the detection-engine.js demo sample — used to freeze behavior
export const AREAS: [string, string][] = [
  ['SN', 'Sénégal'],
  ['ML', 'Mali'],
  ['CI', "Côte d'Ivoire"],
];
export const INDS: [string, string][] = [
  ['GDP', 'XOF'],
  ['POP', 'NUMBER'],
];
export const YEARS = ['2019', '2020'];
export const STATUS = ['A', 'E', 'P'];

export interface SampleRow extends Record<string, unknown> {
  FREQ: string;
  REF_AREA: string;
  REF_AREA_LABEL: string;
  INDICATOR: string;
  TIME_PERIOD: string;
  OBS_VALUE: string;
  UNIT: string;
  OBS_STATUS: string;
}

export function buildSampleRows(): SampleRow[] {
  const rows: SampleRow[] = [];
  let i = 0;
  for (const [area, alabel] of AREAS)
    for (const [ind, unit] of INDS)
      for (const y of YEARS) {
        rows.push({
          FREQ: 'A',
          REF_AREA: area,
          REF_AREA_LABEL: alabel,
          INDICATOR: ind,
          TIME_PERIOD: y,
          OBS_VALUE: (1000 + i * 137.5).toFixed(1),
          UNIT: unit,
          OBS_STATUS: STATUS[i % 3],
        });
        i++;
      }
  return rows;
}
