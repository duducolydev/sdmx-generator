import { useRef, useState } from 'react';
import { parseBuffer } from '../../core/ingest/parse';
import type { ParseResult } from '../../core/ingest/parse';
import { useWizardStore } from '../../state/wizardStore';

export function StepImport() {
  const store = useWizardStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [buf, setBuf] = useState<ArrayBuffer | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [sheet, setSheet] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const pr = store.parseResult;

  const doParse = (buffer: ArrayBuffer, sheetName?: string, hdr = 0): ParseResult | null => {
    try {
      const r = parseBuffer(buffer, { sheetName, headerRow: hdr });
      store.setParseResult(r);
      setError(null);
      return r;
    } catch (e) {
      setError(String(e));
      return null;
    }
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const buffer = ev.target!.result as ArrayBuffer;
      setBuf(buffer);
      setHeaderRow(0);
      setSheet(undefined);
      doParse(buffer, undefined, 0);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDrop = (ev: React.DragEvent) => {
    ev.preventDefault();
    setDragging(false);
    const file = ev.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const onSheetChange = (name: string) => {
    setSheet(name);
    if (buf) doParse(buf, name, headerRow);
  };

  const onHeaderRowChange = (val: number) => {
    setHeaderRow(val);
    if (buf) doParse(buf, sheet, val);
  };

  const canNext = !!pr && pr.rows.length > 0 && !error;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">1 — Importer un fichier Excel</h2>

      {/* Dropzone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={[
          'flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-12 cursor-pointer transition-colors',
          dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50',
        ].join(' ')}
      >
        <svg className="w-12 h-12 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0120 9.414V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-gray-600">Glisser-déposer un fichier Excel ou <span className="text-blue-600 underline">parcourir</span></p>
        <p className="text-xs text-gray-400 mt-1">.xlsx / .xls acceptés</p>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Options + preview */}
      {pr && buf && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            {/* Sheet selector */}
            {pr.sheetNames.length > 1 && (
              <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                Feuille
                <select
                  value={sheet ?? pr.activeSheet}
                  onChange={(e) => onSheetChange(e.target.value)}
                  className="border rounded px-2 py-1.5 text-sm"
                >
                  {pr.sheetNames.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}

            {/* Header row */}
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Ligne d'en-tête (0-indexé)
              <input
                type="number" min={0} value={headerRow}
                onChange={(e) => onHeaderRowChange(parseInt(e.target.value, 10) || 0)}
                className="border rounded px-2 py-1.5 text-sm w-24"
              />
            </label>
          </div>

          {/* Stats */}
          <p className="text-sm text-gray-600">
            <strong>{pr.rows.length}</strong> lignes · <strong>{pr.headers.length}</strong> colonnes
            {pr.rows.length === 0 && <span className="text-amber-600 ml-2">⚠ Aucune ligne détectée — ajuster la ligne d'en-tête ?</span>}
          </p>

          {/* Preview */}
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50">
                <tr>
                  {pr.headers.map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap border-b">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pr.rows.slice(0, 5).map((row, i) => (
                  <tr key={i} className="odd:bg-white even:bg-gray-50">
                    {pr.headers.map((h) => (
                      <td key={h} className="px-3 py-1.5 text-gray-700 whitespace-nowrap border-b border-gray-100">
                        {String(row[h] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
                {pr.rows.length > 5 && (
                  <tr>
                    <td colSpan={pr.headers.length} className="px-3 py-2 text-gray-400 italic text-center">
                      … {pr.rows.length - 5} lignes supplémentaires
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          disabled={!canNext}
          onClick={() => store.setStep('shape')}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Suivant →
        </button>
      </div>
    </div>
  );
}
