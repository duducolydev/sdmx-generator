import { useRef, useState } from 'react';
import { parseBuffer } from '../../core/ingest/parse';
import { analyze } from '../../core/detection/index';
import { detectWide, wideToTidy } from '../../core/detection/wideDetect';
import { useDsdBuilder } from '../../state/dsdBuilderStore';
import { useSettings } from '../../state/settingsStore';
import { BUILTIN_CODELISTS } from '../../core/api/builtinCodelists';
import type { RawRow } from '../../state/dsdBuilderStore';

interface Props { onApplied: () => void; }

type UserRole = 'DIM' | 'FOOTNOTE' | 'FLAG' | 'IGNORE';

interface ColDecision {
  original: string;    // original column name
  sdmxId: string;      // sanitized SDMX ID (editable)
  role: UserRole;
  detectedRole: string; // human-readable detected role
  conflict: boolean;
  matchedCodelistId?: string; // set when values matched an existing codelist
}

interface AnalysisState {
  format: 'tidy' | 'wide';
  timeCols: string[];
  decisions: ColDecision[];
  tidyRows: RawRow[];
  rowCount: number;
}

const sanitize = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');

const ROLE_LABELS: Record<UserRole, string> = {
  DIM: 'Dimension',
  FOOTNOTE: 'Attribut / FOOTNOTE',
  FLAG: 'Flag qualité (OBS_STATUS…)',
  IGNORE: 'Ignorer',
};

export function TabImport({ onApplied }: Props) {
  const store = useDsdBuilder();
  const settings = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysing, setAnalysing] = useState(false);

  // ── File upload ────────────────────────────────────────────────────────────
  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setAnalysis(null);

    for (const file of Array.from(files)) {
      try {
        const buf = await file.arrayBuffer();
        const result = parseBuffer(buf);
        store.addImportedFile(file.name, result.rows);
      } catch (e) {
        setError(`Erreur lors de la lecture de « ${file.name} » : ${String(e)}`);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  // ── Analysis ───────────────────────────────────────────────────────────────
  const runAnalysis = () => {
    setAnalysis(null);
    setError(null);
    setAnalysing(true);

    try {
      // Merge all files (union rows; assume same column structure)
      const allRows: RawRow[] = store.importedFiles.flatMap((f) => f.rows);
      if (allRows.length === 0) { setError('Aucune donnée à analyser.'); setAnalysing(false); return; }

      const headers = Object.keys(allRows[0]);
      const wideInfo = detectWide(headers);

      // Build tidy rows for analysis
      const tidyRows = wideInfo.isWide
        ? wideToTidy(allRows, wideInfo.timeCols, wideInfo.dataCols)
        : allRows;

      const knownCodelists = [...BUILTIN_CODELISTS, ...settings.userCodelists];
      const result = analyze(tidyRows.length > 0 ? tidyRows : allRows, { knownCodelists });

      // Map detection results to decisions — exclude TIME and VALUE (fixed)
      const decisions: ColDecision[] = result.results
        .filter((r) => r.top.role !== 'TimeDimension' && r.top.role !== 'PrimaryMeasure')
        .filter((r) => r.top.role !== 'Label (codelist)')
        .map((r) => {
          const sdmxId = sanitize(r.column);
          let role: UserRole =
            r.top.role === 'Dimension' ? 'DIM'
            : r.top.role === 'Attribute' ? 'FOOTNOTE'
            : r.top.role === 'Flag' ? 'FLAG'
            : 'IGNORE';
          // FREQ column: always DIM (special fixed component)
          if (sdmxId === 'FREQ') role = 'DIM';
          return {
            original: r.column,
            sdmxId,
            role,
            detectedRole: r.top.role,
            conflict: r.conflict,
            matchedCodelistId: r.top.matchedCodelistId,
          };
        });

      setAnalysis({
        format: wideInfo.isWide ? 'wide' : 'tidy',
        timeCols: wideInfo.timeCols,
        decisions,
        tidyRows,
        rowCount: tidyRows.length,
      });
    } catch (e) {
      setError(`Erreur d'analyse : ${String(e)}`);
    } finally {
      setAnalysing(false);
    }
  };

  const updateDecision = (idx: number, patch: Partial<ColDecision>) =>
    setAnalysis((prev) =>
      prev ? { ...prev, decisions: prev.decisions.map((d, i) => i === idx ? { ...d, ...patch } : d) } : null,
    );

  // ── Apply ──────────────────────────────────────────────────────────────────
  const apply = () => {
    if (!analysis) return;
    const active = analysis.decisions.filter((d) => d.role !== 'IGNORE');
    const detectedDims  = active.filter((d) => d.role === 'DIM'      && d.sdmxId !== 'FREQ').map((d) => d.original);
    const detectedAttrs = active.filter((d) => d.role === 'FOOTNOTE' || d.role === 'FLAG').map((d) => d.original);

    store.applyDetection({
      detectedDims,
      detectedAttrs,
      tidyRows: analysis.tidyRows,
      format: analysis.format,
      timeCols: analysis.timeCols,
    });
    onApplied();
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Import de données</h2>
        <p className="text-sm text-gray-500 mt-1">
          Chargez un ou plusieurs fichiers Excel / CSV. L'application détecte automatiquement les dimensions,
          attributs et le format (tidy ou large). Vous pouvez ajuster les rôles avant d'appliquer.
        </p>
      </div>

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors"
      >
        <div className="text-3xl mb-2">📂</div>
        <p className="text-sm font-medium text-gray-700">Glissez des fichiers ici ou cliquez pour parcourir</p>
        <p className="text-xs text-gray-400 mt-1">Excel (.xlsx, .xls), CSV — plusieurs fichiers acceptés</p>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {/* File list */}
      {store.importedFiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Fichiers chargés</p>
          {store.importedFiles.map((f) => (
            <div key={f.name} className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-green-500 font-bold">✓</span>
                <span className="text-sm font-medium text-gray-700">{f.name}</span>
                <span className="text-xs text-gray-400">{f.rows.length} lignes · {Object.keys(f.rows[0] ?? {}).length} colonnes</span>
              </div>
              <button
                onClick={() => { store.removeImportedFile(f.name); setAnalysis(null); }}
                className="text-gray-400 hover:text-red-500 text-sm"
              >×</button>
            </div>
          ))}
          <button
            onClick={runAnalysis}
            disabled={analysing}
            className="mt-2 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {analysing ? 'Analyse…' : '→ Analyser la structure'}
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-red-700 text-sm">{error}</div>
      )}

      {/* Analysis results */}
      {analysis && (
        <div className="space-y-4">
          {/* Format badge */}
          <div className={`rounded-lg px-4 py-3 text-sm flex items-center gap-3 ${
            analysis.format === 'wide'
              ? 'bg-amber-50 border border-amber-200 text-amber-800'
              : 'bg-green-50 border border-green-200 text-green-800'
          }`}>
            {analysis.format === 'wide' ? (
              <>
                <span className="font-bold">⚠ Format LARGE</span> — colonnes temporelles détectées :
                <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">
                  {analysis.timeCols.join(', ')}
                </code>
                <span className="text-xs">→ pivotage en {analysis.rowCount} observations</span>
              </>
            ) : (
              <>
                <span className="font-bold">✓ Format TIDY</span> — {analysis.rowCount} observations
              </>
            )}
          </div>

          {/* Column table */}
          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-40">Colonne source</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-36">ID SDMX</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-44">Rôle</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Détection</th>
                </tr>
              </thead>
              <tbody>
                {/* Time pivot row (wide only) */}
                {analysis.format === 'wide' && (
                  <tr className="bg-amber-50 border-t border-gray-100">
                    <td className="px-4 py-2 font-mono text-xs text-amber-700">
                      {analysis.timeCols.slice(0, 3).join(', ')}{analysis.timeCols.length > 3 ? `… (+${analysis.timeCols.length - 3})` : ''}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-gray-500">TIME_PERIOD / OBS_VALUE</td>
                    <td className="px-4 py-2">
                      <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium">Pivot temporel</span>
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-400">Colonnes converties en TIME_PERIOD + OBS_VALUE</td>
                  </tr>
                )}

                {analysis.decisions.map((d, idx) => (
                  <tr key={d.original} className="border-t border-gray-100 hover:bg-gray-50/40">
                    <td className="px-4 py-2 font-mono text-xs font-medium text-gray-700">
                      {d.original}
                      {d.conflict && <span className="ml-1 text-amber-500" title="Rôle ambigu">⚠</span>}
                    </td>
                    <td className="px-4 py-2">
                      {d.sdmxId === 'FREQ' ? (
                        <span className="font-mono text-xs text-gray-400">FREQ</span>
                      ) : (
                        <input
                          type="text"
                          value={d.sdmxId}
                          onChange={(e) => updateDecision(idx, { sdmxId: sanitize(e.target.value) })}
                          className="border rounded px-2 py-0.5 text-xs font-mono w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                        />
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {d.sdmxId === 'FREQ' ? (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">FREQ (fixe)</span>
                      ) : (
                        <select
                          value={d.role}
                          onChange={(e) => updateDecision(idx, { role: e.target.value as UserRole })}
                          className="border rounded px-2 py-0.5 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                        >
                          {(Object.entries(ROLE_LABELS) as [UserRole, string][]).map(([v, l]) => (
                            <option key={v} value={v}>{l}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-400">
                      {d.detectedRole}
                      {d.matchedCodelistId && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700">
                          ✓ {d.matchedCodelistId}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}

                {/* TIME + VALUE — always fixed */}
                <tr className="border-t border-gray-100 bg-gray-50/30">
                  <td className="px-4 py-2 font-mono text-xs text-gray-400">TIME_PERIOD</td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-400">TIME_PERIOD</td>
                  <td className="px-4 py-2"><span className="text-xs bg-sky-100 text-sky-700 px-2 py-0.5 rounded">TIME (fixe)</span></td>
                  <td className="px-4 py-2 text-xs text-gray-400">Dimension temporelle SDMX</td>
                </tr>
                <tr className="border-t border-gray-100 bg-gray-50/30">
                  <td className="px-4 py-2 font-mono text-xs text-gray-400">OBS_VALUE</td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-400">OBS_VALUE</td>
                  <td className="px-4 py-2"><span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">VALUE (fixe)</span></td>
                  <td className="px-4 py-2 text-xs text-gray-400">Mesure primaire SDMX</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Apply */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setAnalysis(null)}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700"
            >
              Annuler
            </button>
            <button
              onClick={apply}
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 transition-colors shadow-sm"
            >
              Appliquer → Métadonnées
            </button>
          </div>
        </div>
      )}

      {/* Skip option */}
      {store.importedFiles.length === 0 && !analysis && (
        <div className="text-center">
          <button
            onClick={onApplied}
            className="text-sm text-gray-400 hover:text-gray-600 underline underline-offset-2"
          >
            Ignorer — saisir manuellement
          </button>
        </div>
      )}
    </div>
  );
}
