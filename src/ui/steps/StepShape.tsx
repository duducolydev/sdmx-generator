import { useState, useEffect } from 'react';
import { detectShape, unpivot } from '../../core/ingest/shape';
import type { ShapeDetection } from '../../core/ingest/shape';
import { analyze } from '../../core/detection/index';
import type { RawRow } from '../../core/detection/profile';
import { useWizardStore } from '../../state/wizardStore';

export function StepShape() {
  const store = useWizardStore();
  const pr = store.parseResult;

  const [shape, setShape] = useState<ShapeDetection | null>(null);
  const [idCols, setIdCols] = useState<string[]>([]);
  const [varCol, setVarCol] = useState('TIME_PERIOD');
  const [valCol, setValCol] = useState('OBS_VALUE');
  const [preview, setPreview] = useState<RawRow[]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);

  // Detect shape whenever parseResult changes
  useEffect(() => {
    if (!pr || pr.rows.length === 0) return;
    const detected = detectShape(pr.headers, pr.rows);
    setShape(detected);
    setIdCols(detected.idColumns);

    if (detected.shape === 'tidy') {
      setPreview(pr.rows.slice(0, 5));
      setPreviewHeaders(pr.headers);
    }
  }, [pr]);

  // Recompute unpivot preview when user edits columns
  useEffect(() => {
    if (!pr || !shape || shape.shape !== 'wide') return;
    const unpivoted = unpivot(pr.rows, { idColumns: idCols, variableColumn: varCol, valueColumn: valCol });
    const headers = [...idCols, varCol, valCol];
    setPreview(unpivoted.slice(0, 5));
    setPreviewHeaders(headers);
  }, [pr, shape, idCols, varCol, valCol]);

  if (!pr) {
    return <p className="text-gray-500">Veuillez d'abord importer un fichier à l'étape 1.</p>;
  }

  const toggleIdCol = (col: string) => {
    setIdCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col],
    );
  };

  const handleNext = () => {
    if (!shape || !pr) return;

    let finalRows: RawRow[];
    let finalHeaders: string[];
    let spec = undefined;

    if (shape.shape === 'wide') {
      spec = { idColumns: idCols, variableColumn: varCol, valueColumn: valCol };
      finalRows = unpivot(pr.rows, spec);
      finalHeaders = [...idCols, varCol, valCol];
    } else {
      finalRows = pr.rows;
      finalHeaders = pr.headers;
    }

    const tidy = { rows: finalRows, headers: finalHeaders };
    store.setShapeResult(shape, tidy, spec);
    const result = analyze(finalRows);
    store.setAnalysis(result);
    store.setStep('review');
  };

  const canNext = !!shape && (shape.shape === 'tidy' || (idCols.length > 0 && varCol && valCol));

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">2 — Forme du tableau</h2>

      {/* Detection result */}
      {shape && (
        <div className={[
          'rounded-lg border p-4',
          shape.shape === 'tidy'
            ? 'bg-green-50 border-green-200'
            : 'bg-amber-50 border-amber-200',
        ].join(' ')}>
          <p className="font-medium">
            {shape.shape === 'tidy'
              ? '✓ Tableau tidy — chaque ligne est une observation'
              : '⚠ Tableau large (wide) — des valeurs sont étalées en colonnes'}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            Confiance : {Math.round(shape.confidence * 100)} %
            {shape.shape === 'wide' && (
              <> · Colonnes étalées : <strong>{shape.spreadColumns.join(', ')}</strong></>
            )}
          </p>
        </div>
      )}

      {/* Wide → unpivot form */}
      {shape?.shape === 'wide' && pr && (
        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <p className="font-medium text-gray-800">Paramètres de l'unpivot</p>
          <p className="text-sm text-gray-500">
            Sélectionner les colonnes-identifiants (qui restent) — les autres seront pivotées.
          </p>

          <div className="flex flex-wrap gap-2">
            {pr.headers.map((h) => (
              <label key={h} className="flex items-center gap-1.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={idCols.includes(h)}
                  onChange={() => toggleIdCol(h)}
                  className="rounded"
                />
                <span className={idCols.includes(h) ? 'font-medium' : 'text-gray-500'}>{h}</span>
              </label>
            ))}
          </div>

          <div className="flex gap-4 flex-wrap">
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Nom de la colonne-variable (ex. TIME_PERIOD)
              <input
                type="text" value={varCol} onChange={(e) => setVarCol(e.target.value)}
                className="border rounded px-2 py-1.5 text-sm w-48"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Nom de la colonne-valeur (ex. OBS_VALUE)
              <input
                type="text" value={valCol} onChange={(e) => setValCol(e.target.value)}
                className="border rounded px-2 py-1.5 text-sm w-48"
              />
            </label>
          </div>

          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded p-2">
            ⚠ L'unpivot est irréversible dans ce flux — confirmez avant de continuer.
          </p>
        </div>
      )}

      {/* Preview of tidy result */}
      {preview.length > 0 && (
        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">Aperçu des données tidy</p>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50">
                <tr>
                  {previewHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap border-b">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} className="odd:bg-white even:bg-gray-50">
                    {previewHeaders.map((h) => (
                      <td key={h} className="px-3 py-1.5 text-gray-700 whitespace-nowrap border-b border-gray-100">
                        {String(row[h] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex justify-between pt-2">
        <button
          onClick={() => store.setStep('import')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ← Précédent
        </button>
        <button
          disabled={!canNext}
          onClick={handleNext}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Analyser et suivant →
        </button>
      </div>
    </div>
  );
}
