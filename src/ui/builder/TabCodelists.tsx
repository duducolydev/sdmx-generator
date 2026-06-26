import { useState } from 'react';
import { useDsdBuilder } from '../../state/dsdBuilderStore';
import type { BuilderCode, RawRow } from '../../state/dsdBuilderStore';
import { fetchSdmxCodelist } from '../../core/api/fetchSdmxCodelist';
import { CodelistBrowser } from './CodelistBrowser';

interface Props { onNext: () => void; onBack: () => void; }

const FREQ_STD = [
  ['A',  'Annuelle',                        'Annual'],
  ['S',  'Semestrielle',                    'Half-yearly, semester'],
  ['Q',  'Trimestrielle',                   'Quarterly'],
  ['M',  'Mensuelle',                       'Monthly'],
  ['W',  'Hebdomadaire',                    'Weekly'],
  ['D',  'Journalière',                     'Daily'],
  ['H',  'Horaire',                         'Hourly'],
  ['B',  'Quotidienne (semaine ouvrable)',   'Daily – business week'],
  ['N',  'Minute',                          'Minutely'],
];

/** Infer codes directly from the tidy rows for a given component.
 *  Uses importColumn (stable tidy-row key) when available, falls back to sdmxId. */
function inferCodesFromData(sdmxId: string, tidyRows: RawRow[], importColumn?: string): BuilderCode[] {
  if (!tidyRows.length || !sdmxId) return [];
  const key = importColumn ?? sdmxId;
  const distinct = new Set<string>();
  for (const row of tidyRows) {
    const v = row[key];
    if (v != null && v !== '') distinct.add(String(v));
  }
  return Array.from(distinct).sort().map((id, i) => ({
    uid: `_inf_${sdmxId}_${i}`,
    codeId: id.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
    parentCode: '',
    nameFr: id,
    nameEn: '',
  }));
}

interface SdmxFetchState {
  url: string;
  loading: boolean;
  error: string | null;
}

export function TabCodelists({ onNext, onBack }: Props) {
  const { components, codelists, tidyRows, addCode, updateCode, removeCode, moveCode, setCodesForComp } = useDsdBuilder();
  const [open, setOpen] = useState<Set<string>>(new Set(['__freq']));
  const [fetch, setFetch] = useState<Record<string, SdmxFetchState>>({});
  const [browserFor, setBrowserFor] = useState<string | null>(null);

  const toggle = (uid: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(uid)) { n.delete(uid); } else { n.add(uid); }
      return n;
    });

  const codedComps = components.filter(
    (c) => c.uid === '__freq' || ((c.role === 'DIM' || c.role === 'FOOTNOTE') && c.hasCodelist),
  );

  const sanitizeCode = (v: string) =>
    v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');

  // ── SDMX fetch helpers ────────────────────────────────────────────────────
  const setFetchField = (uid: string, patch: Partial<SdmxFetchState>) =>
    setFetch((s) => {
      const prev: SdmxFetchState = s[uid] ?? { url: '', loading: false, error: null };
      return { ...s, [uid]: { ...prev, ...patch } };
    });

  const doSdmxFetch = async (uid: string) => {
    const state = fetch[uid];
    if (!state?.url) return;
    setFetchField(uid, { loading: true, error: null });
    try {
      const sdmxCodes = await fetchSdmxCodelist(state.url);
      const codes: BuilderCode[] = sdmxCodes.map((c, i) => ({
        uid: `_sdmx_${uid}_${i}`,
        codeId: sanitizeCode(c.id),
        parentCode: '',
        nameFr: c.nameFr || c.id,
        nameEn: c.nameEn || '',
      }));
      setCodesForComp(uid, codes);
      setFetchField(uid, { loading: false });
    } catch (e) {
      setFetchField(uid, { loading: false, error: String(e) });
    }
  };

  // ── Infer codes from imported data ────────────────────────────────────────
  const inferFromData = (uid: string, sdmxId: string, importColumn?: string) => {
    const inferred = inferCodesFromData(sdmxId, tidyRows, importColumn);
    if (inferred.length > 0) setCodesForComp(uid, inferred);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Codelists</h2>
        <p className="text-sm text-gray-500 mt-1">
          Pour chaque dimension ou attribut avec codelist, définissez les codes et leurs significations FR / EN.
          Vous pouvez les saisir manuellement, les inférer depuis les données importées, ou les récupérer depuis un registre SDMX.
        </p>
      </div>

      {codedComps.length === 0 && (
        <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-400">
          Aucun composant avec codelist. Activez l'option "Liste" dans l'onglet Composants.
        </div>
      )}

      {codedComps.map((comp) => {
        const isOpen = open.has(comp.uid);
        const isFreq = comp.uid === '__freq';
        const codes = codelists[comp.uid] ?? [];
        const label = comp.sdmxId ? `${comp.sdmxId}${comp.nameFr ? ' — ' + comp.nameFr : ''}` : '(sans ID)';
        const fs = fetch[comp.uid] ?? { url: '', loading: false, error: null };
        const hasData = tidyRows.length > 0 && comp.sdmxId;

        return (
          <div key={comp.uid} className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
            {/* Accordion header */}
            <button
              onClick={() => toggle(comp.uid)}
              className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono ${
                  comp.role === 'FREQ'     ? 'bg-blue-100 text-blue-700' :
                  comp.role === 'DIM'      ? 'bg-indigo-100 text-indigo-700' :
                  'bg-amber-100 text-amber-700'
                }`}>{comp.role}</span>
                <span className="font-semibold text-sm text-gray-800">{label}</span>
                {isFreq
                  ? <span className="text-xs text-gray-400 italic">prédéfinie — {FREQ_STD.length} codes</span>
                  : <span className="text-xs text-gray-400">{codes.length} code{codes.length !== 1 ? 's' : ''}</span>
                }
              </div>
              <span className="text-gray-400 text-sm ml-4">{isOpen ? '▲' : '▼'}</span>
            </button>

            {/* Accordion body */}
            {isOpen && (
              <div className="border-t border-gray-100">
                {isFreq ? (
                  <div className="p-4">
                    <table className="min-w-full text-xs">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="px-3 py-1.5 text-left font-semibold text-gray-500 w-16">ID</th>
                          <th className="px-3 py-1.5 text-left font-semibold text-gray-500">Nom FR</th>
                          <th className="px-3 py-1.5 text-left font-semibold text-gray-500">Nom EN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {FREQ_STD.map(([id, fr, en]) => (
                          <tr key={id} className="border-t border-gray-50">
                            <td className="px-3 py-1.5 font-mono font-bold text-blue-600">{id}</td>
                            <td className="px-3 py-1.5 text-gray-600">{fr}</td>
                            <td className="px-3 py-1.5 text-gray-400">{en}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-3 text-xs text-gray-400 italic">Codes standard SDMX — inclus automatiquement.</p>
                  </div>
                ) : (
                  <div className="p-4 space-y-3">
                    {!comp.sdmxId && (
                      <p className="text-xs text-amber-600 bg-amber-50 rounded px-3 py-2">
                        ⚠ Définissez d'abord l'ID SDMX dans l'onglet Composants.
                      </p>
                    )}

                    {/* Quick-action buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setBrowserFor(comp.uid)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors font-medium"
                      >
                        📚 Parcourir les codelists SDMX
                      </button>
                      {hasData && (
                        <button
                          onClick={() => inferFromData(comp.uid, comp.sdmxId, comp.importColumn)}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
                        >
                          ⚡ Inférer depuis les données ({(() => {
                            const key = comp.importColumn ?? comp.sdmxId;
                            const s = new Set(tidyRows.map(r => r[key]).filter(Boolean));
                            return s.size;
                          })()} valeurs)
                        </button>
                      )}
                    </div>

                    {/* SDMX fetch zone */}
                    <details className="rounded-lg border border-gray-200 overflow-hidden">
                      <summary className="px-3 py-2 text-xs cursor-pointer text-blue-600 hover:bg-blue-50 select-none font-medium">
                        🌐 Récupérer depuis un registre SDMX…
                      </summary>
                      <div className="px-3 pb-3 pt-2 space-y-2 bg-blue-50/30">
                        <p className="text-xs text-gray-500">
                          URL REST SDMX d'une codelist (ex&nbsp;:{' '}
                          <code className="bg-gray-100 px-1 rounded text-xs">
                            https://registry.sdmx.org/ws/rest/codelist/SDMX/CL_AREA/1.0
                          </code>)
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={fs.url}
                            placeholder="https://..."
                            onChange={(e) => setFetchField(comp.uid, { url: e.target.value })}
                            className="border rounded px-2 py-1 text-xs flex-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                          <button
                            onClick={() => doSdmxFetch(comp.uid)}
                            disabled={!fs.url || fs.loading}
                            className="px-3 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                          >
                            {fs.loading ? '…' : 'Récupérer'}
                          </button>
                        </div>
                        {fs.error && (
                          <p className="text-xs text-red-600 bg-red-50 rounded px-2 py-1">
                            ✗ {fs.error}
                          </p>
                        )}
                        <p className="text-xs text-gray-400">
                          Note : un proxy peut être nécessaire si le registre ne supporte pas CORS depuis un navigateur.
                        </p>
                      </div>
                    </details>

                    {/* Codes table */}
                    {codes.length > 0 && (
                      <table className="min-w-full text-xs">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-100">
                            <th className="px-2 py-1.5 text-left font-semibold text-gray-500 w-32">ID (alias) *</th>
                            <th className="px-2 py-1.5 text-left font-semibold text-gray-500 w-28">Code parent</th>
                            <th className="px-2 py-1.5 text-left font-semibold text-gray-500">Signification FR</th>
                            <th className="px-2 py-1.5 text-left font-semibold text-gray-500">Signification EN</th>
                            <th className="px-2 py-1.5 w-20"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {codes.map((code) => (
                            <tr key={code.uid} className="border-t border-gray-50">
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={code.codeId}
                                  placeholder="EX_CODE"
                                  onChange={(e) => updateCode(comp.uid, code.uid, { codeId: sanitizeCode(e.target.value) })}
                                  className="border rounded px-2 py-1 font-mono w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                                />
                              </td>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={code.parentCode}
                                  onChange={(e) => updateCode(comp.uid, code.uid, { parentCode: e.target.value })}
                                  className="border rounded px-2 py-1 font-mono w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                                />
                              </td>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={code.nameFr}
                                  placeholder="Signification en français"
                                  onChange={(e) => updateCode(comp.uid, code.uid, { nameFr: e.target.value })}
                                  className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                                />
                              </td>
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={code.nameEn}
                                  placeholder="Meaning in English"
                                  onChange={(e) => updateCode(comp.uid, code.uid, { nameEn: e.target.value })}
                                  className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                                />
                              </td>
                              <td className="px-2 py-1.5">
                                <div className="flex gap-0.5">
                                  <button onClick={() => moveCode(comp.uid, code.uid, 'up')} className="px-1.5 py-0.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100">↑</button>
                                  <button onClick={() => moveCode(comp.uid, code.uid, 'down')} className="px-1.5 py-0.5 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100">↓</button>
                                  <button onClick={() => removeCode(comp.uid, code.uid)} className="px-1.5 py-0.5 text-red-400 hover:text-red-600 rounded hover:bg-red-50">×</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    <button
                      onClick={() => addCode(comp.uid)}
                      className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <span className="text-base font-bold">+</span> Ajouter un code
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <div className="flex justify-between pt-2">
        <button onClick={onBack} className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm transition-colors">
          ← Composants
        </button>
        <button
          onClick={onNext}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 transition-colors"
        >
          Export →
        </button>
      </div>

      {/* Codelist browser modal */}
      {browserFor && (() => {
        const comp = components.find((c) => c.uid === browserFor);
        if (!comp) return null;
        const label = comp.sdmxId
          ? `${comp.sdmxId}${comp.nameFr ? ' — ' + comp.nameFr : ''}`
          : '(sans ID)';
        return (
          <CodelistBrowser
            compUid={browserFor}
            compLabel={label}
            onImport={(codes) => setCodesForComp(browserFor, codes)}
            onClose={() => setBrowserFor(null)}
          />
        );
      })()}
    </div>
  );
}
