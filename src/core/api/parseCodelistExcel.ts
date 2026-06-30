import * as XLSX from 'xlsx-js-style';
import type { BuiltinCode, BuiltinCodelist } from './builtinCodelists';

/** Parse one sheet from an ArrayBuffer as a codelist.
 *  Accepts columns (case-insensitive): ID/Id, NAME_FR/Name_FR, NAME_EN/Name_EN,
 *  PARENTCODE/ParentCode, ORDER/Order. */
function parseSheet(ws: XLSX.WorkSheet, sheetName: string): BuiltinCodelist | null {
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });
  if (raw.length === 0) return null;

  // Normalize key lookup (case-insensitive)
  const get = (row: Record<string, unknown>, ...keys: string[]): string => {
    for (const key of keys) {
      const found = Object.keys(row).find((k) => k.toLowerCase() === key.toLowerCase());
      if (found && row[found] != null) return String(row[found]).trim();
    }
    return '';
  };

  const codes: BuiltinCode[] = [];
  for (const row of raw) {
    const id = get(row, 'ID', 'Id');
    if (!id) continue;
    const nameFr = get(row, 'NAME_FR', 'Name_FR', 'LIBELLE_FR', 'LIBELLE');
    const nameEn = get(row, 'NAME_EN', 'Name_EN', 'LIBELLE_EN');
    const parent = get(row, 'PARENTCODE', 'ParentCode', 'PARENT_CODE', 'Parent');

    codes.push({ id, nameFr, nameEn, ...(parent ? { parent } : {}) });
  }

  if (codes.length === 0) return null;

  // Infer codelist name from sheet name (e.g. "CL_UNIT" → "CL_UNIT")
  const clId = sheetName.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  return {
    id: clId,
    nameFr: sheetName,
    nameEn: sheetName,
    codes,
  };
}

export interface ParseCodelistResult {
  codelists: BuiltinCodelist[];
  errors: string[];
}

/** Parse an Excel file (ArrayBuffer) into one BuiltinCodelist per sheet. */
export function parseCodelistFile(buffer: ArrayBuffer, fileName: string): ParseCodelistResult {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  } catch (e) {
    return { codelists: [], errors: [`Impossible de lire « ${fileName} » : ${String(e)}`] };
  }

  const codelists: BuiltinCodelist[] = [];
  const errors: string[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const cl = parseSheet(ws, sheetName);
    if (cl) {
      codelists.push(cl);
    } else {
      errors.push(`Feuille « ${sheetName } » ignorée (aucune ligne ID valide).`);
    }
  }

  return { codelists, errors };
}
