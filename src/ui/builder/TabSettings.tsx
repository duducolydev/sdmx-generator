import { useRef, useState } from 'react';
import { useSettings } from '../../state/settingsStore';
import { parseCodelistFile } from '../../core/api/parseCodelistExcel';
import type { BuiltinCodelist } from '../../core/api/builtinCodelists';

interface Props { onBack: () => void; }

interface Draft {
  key: string;
  id: string;
  nameFr: string;
  nameEn: string;
  codes: BuiltinCodelist['codes'];
}

interface EditState { id: string; nameFr: string; nameEn: string; }

const sanitizeId = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1').replace(/_{2,}/g, '_').replace(/^_+|_+$/g, '');

// ── Badge ─────────────────────────────────────────────────────────────────────
function Badge({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-ansd-frost text-ansd-blue tabular-nums border border-ansd-mist">
      {n} codes
    </span>
  );
}

// ── Code chips ────────────────────────────────────────────────────────────────
function CodeChips({ codes }: { codes: BuiltinCodelist['codes'] }) {
  const shown = codes.slice(0, 5);
  const rest  = codes.length - shown.length;
  return (
    <span className="flex flex-wrap gap-1 mt-1.5">
      {shown.map((c) => (
        <span key={c.id} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ansd-frost border border-ansd-mist text-ansd-blue">
          {c.id}
        </span>
      ))}
      {rest > 0 && <span className="text-[10px] text-slate-400 self-center">+{rest}</span>}
    </span>
  );
}

// ── Field ─────────────────────────────────────────────────────────────────────
function Field({ label, value, onChange, mono = false, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; mono?: boolean; placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-ansd-sky">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`border border-ansd-mist rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ansd-sky focus:border-transparent transition bg-white ${mono ? 'font-mono tracking-wide text-ansd-navy' : 'text-slate-700'}`}
      />
    </label>
  );
}

// ── Review card ───────────────────────────────────────────────────────────────
function ReviewCard({ draft, onChange }: {
  draft: Draft;
  onChange: (patch: Partial<Pick<Draft, 'id' | 'nameFr' | 'nameEn'>>) => void;
}) {
  return (
    <div className="rounded-xl border border-ansd-mist bg-white shadow-sm overflow-hidden">
      <div className="px-5 pt-3.5 pb-3 border-b border-ansd-mist bg-ansd-frost flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-5 rounded-full bg-ansd-navy flex-shrink-0" />
          <span className="text-xs font-semibold text-ansd-sky uppercase tracking-widest">
            Feuille : <span className="text-ansd-navy">{draft.key}</span>
          </span>
        </div>
        <Badge n={draft.codes.length} />
      </div>
      <div className="px-5 py-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Identifiant SDMX" value={draft.id} onChange={(v) => onChange({ id: sanitizeId(v) })} mono placeholder="CL_NOM" />
          <Field label="Nom français"     value={draft.nameFr} onChange={(v) => onChange({ nameFr: v })} placeholder="Libellé FR" />
          <Field label="Nom anglais"      value={draft.nameEn} onChange={(v) => onChange({ nameEn: v })} placeholder="Label EN" />
        </div>
        <CodeChips codes={draft.codes} />
      </div>
    </div>
  );
}

// ── Edit inline panel ─────────────────────────────────────────────────────────
function EditPanel({ cl, onSave, onCancel }: {
  cl: BuiltinCodelist;
  onSave: (oldId: string, updated: BuiltinCodelist) => void;
  onCancel: () => void;
}) {
  const [s, setS] = useState<EditState>({ id: cl.id, nameFr: cl.nameFr, nameEn: cl.nameEn });
  const p = (patch: Partial<EditState>) => setS((prev) => ({ ...prev, ...patch }));
  return (
    <div className="px-5 py-4 bg-ansd-frost border-t border-ansd-mist space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Field label="Identifiant SDMX" value={s.id}     onChange={(v) => p({ id: sanitizeId(v) })} mono />
        <Field label="Nom français"     value={s.nameFr} onChange={(v) => p({ nameFr: v })} />
        <Field label="Nom anglais"      value={s.nameEn} onChange={(v) => p({ nameEn: v })} />
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="px-4 py-1.5 text-xs rounded-lg text-slate-500 hover:bg-slate-100 transition">
          Annuler
        </button>
        <button
          onClick={() => onSave(cl.id, { ...cl, ...s })}
          disabled={!s.id}
          className="px-4 py-1.5 text-xs rounded-lg bg-ansd-navy text-white hover:bg-ansd-blue disabled:opacity-40 transition font-medium"
        >
          Enregistrer
        </button>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function TabSettings({ onBack }: Props) {
  const { userCodelists, addUserCodelists, removeUserCodelist, replaceUserCodelist, clearUserCodelists } = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pending, setPending]         = useState<Draft[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [editingId, setEditingId]     = useState<string | null>(null);
  const [expandedId, setExpandedId]   = useState<string | null>(null);
  const [toast, setToast]             = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPending([]); setParseErrors([]);
    const allDrafts: Draft[] = [];
    const allErrors: string[] = [];
    for (const file of Array.from(files)) {
      const buf = await file.arrayBuffer();
      const { codelists, errors } = parseCodelistFile(buf, file.name);
      for (const cl of codelists)
        allDrafts.push({ key: cl.id, id: cl.id, nameFr: cl.nameFr, nameEn: cl.nameEn, codes: cl.codes });
      allErrors.push(...errors);
    }
    setPending(allDrafts); setParseErrors(allErrors);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); handleFiles(e.dataTransfer.files); };

  const confirmImport = () => {
    const codelists: BuiltinCodelist[] = pending.map((d) => ({ id: d.id || d.key, nameFr: d.nameFr, nameEn: d.nameEn, codes: d.codes }));
    addUserCodelists(codelists);
    showToast(`${codelists.length} codelist${codelists.length > 1 ? 's' : ''} enregistrée${codelists.length > 1 ? 's' : ''}.`);
    setPending([]);
  };

  const patchDraft = (key: string, patch: Partial<Pick<Draft, 'id' | 'nameFr' | 'nameEn'>>) =>
    setPending((prev) => prev.map((d) => d.key === key ? { ...d, ...patch } : d));

  const inReview = pending.length > 0;

  return (
    <div className="space-y-0 max-w-3xl">

      {/* Page header */}
      <div className="pb-6 border-b border-ansd-mist">
        <div className="flex items-center gap-2 mb-1">
          <button onClick={onBack} className="text-ansd-sky hover:text-ansd-navy transition p-1 -ml-1 rounded-lg hover:bg-ansd-frost">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-base font-bold text-ansd-navy">Bibliothèque de codelists</h2>
        </div>
        <p className="text-sm text-slate-500 ml-7">
          Chargez vos codelists SDMX depuis des fichiers Excel.
          Elles seront disponibles dans le navigateur sous l'onglet{' '}
          <span className="font-semibold text-ansd-navy">📁 Perso</span>.
        </p>
      </div>

      <div className="pt-6 space-y-6">

        {/* Toast */}
        {toast && (
          <div className={`rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2 ${
            toast.ok
              ? 'bg-ansd-frost border border-ansd-mist text-ansd-navy'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}>
            <span className={toast.ok ? 'text-ansd-sky' : 'text-red-400'}>{toast.ok ? '✓' : '✕'}</span>
            {toast.text}
          </div>
        )}

        {/* ── REVIEW STEP ──────────────────────────────────────────────────── */}
        {inReview ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-ansd-navy">
                  {pending.length} codelist{pending.length > 1 ? 's' : ''} détectée{pending.length > 1 ? 's' : ''}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Révisez les identifiants et noms avant d'enregistrer.</p>
              </div>
              <button onClick={() => { setPending([]); setParseErrors([]); }} className="text-xs text-slate-400 hover:text-slate-600 transition">
                ✕ Annuler
              </button>
            </div>

            {parseErrors.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700 space-y-0.5">
                {parseErrors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}

            <div className="space-y-3">
              {pending.map((draft) => (
                <ReviewCard key={draft.key} draft={draft} onChange={(patch) => patchDraft(draft.key, patch)} />
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setPending([])} className="px-5 py-2.5 text-sm rounded-xl text-slate-500 hover:bg-slate-100 transition">
                Annuler
              </button>
              <button
                onClick={confirmImport}
                disabled={pending.some((d) => !d.id)}
                className="px-6 py-2.5 text-sm rounded-xl bg-ansd-navy text-white font-semibold hover:bg-ansd-blue disabled:opacity-40 transition shadow-sm"
              >
                Enregistrer dans la bibliothèque →
              </button>
            </div>
          </div>

        ) : (
          <div className="space-y-6">

            {/* Drop zone */}
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
              className="group relative border-2 border-dashed border-ansd-mist rounded-2xl p-10 text-center cursor-pointer hover:border-ansd-sky hover:bg-ansd-frost transition-all duration-200"
            >
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-ansd-frost group-hover:bg-ansd-mist/40 border border-ansd-mist flex items-center justify-center transition-colors">
                  <svg className="w-6 h-6 text-ansd-sky group-hover:text-ansd-navy transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-bold text-ansd-navy">Glissez des fichiers Excel ici</p>
                  <p className="text-xs text-slate-400 mt-0.5">ou <span className="underline underline-offset-2 text-ansd-sky">cliquez pour parcourir</span></p>
                </div>
                <p className="text-[11px] text-ansd-sky bg-ansd-frost px-3 py-1 rounded-full border border-ansd-mist">
                  .xlsx · .xls — une codelist par feuille
                </p>
              </div>
              <input ref={fileRef} type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            </div>

            {/* Format hint */}
            <details className="group">
              <summary className="flex items-center gap-2 text-xs text-ansd-sky cursor-pointer select-none hover:text-ansd-navy transition list-none">
                <svg className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                Format de fichier attendu
              </summary>
              <div className="mt-3 rounded-xl border border-ansd-mist bg-ansd-frost px-4 py-3 text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-ansd-navy">Colonnes reconnues (insensible à la casse) :</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ['ID', 'ou Id — identifiant code (obligatoire)'],
                    ['NAME_FR', 'libellé français'],
                    ['NAME_EN', 'libellé anglais'],
                    ['PARENTCODE', 'ou ParentCode — hiérarchie (optionnel)'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <code className="font-mono bg-white border border-ansd-mist px-1.5 py-0.5 rounded text-ansd-navy flex-shrink-0">{k}</code>
                      <span className="text-slate-500">{v}</span>
                    </div>
                  ))}
                </div>
                <p className="text-slate-400 pt-1">Le nom de la feuille devient l'identifiant — modifiable à l'étape suivante.</p>
              </div>
            </details>

            {/* ── Library ──────────────────────────────────────────────────── */}
            {userCodelists.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-ansd-navy">Bibliothèque</h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-ansd-navy text-white tabular-nums">
                      {userCodelists.length}
                    </span>
                  </div>
                  <button
                    onClick={() => { clearUserCodelists(); setEditingId(null); setExpandedId(null); showToast('Bibliothèque vidée.', false); }}
                    className="text-[11px] text-slate-400 hover:text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-red-200 transition"
                  >
                    Tout supprimer
                  </button>
                </div>

                <div className="rounded-2xl border border-ansd-mist bg-white overflow-hidden divide-y divide-ansd-mist/60 shadow-sm">
                  {userCodelists.map((cl) => {
                    const isEditing  = editingId  === cl.id;
                    const isExpanded = expandedId === cl.id;

                    return (
                      <div key={cl.id} className="group">
                        <div
                          className="flex items-center gap-3 px-5 py-3.5 hover:bg-ansd-frost cursor-pointer transition-colors"
                          onClick={() => setExpandedId(isExpanded ? null : cl.id)}
                        >
                          <div className="w-1 h-8 rounded-full bg-ansd-sky flex-shrink-0" />

                          <div className="flex-1 min-w-0">
                            <span className="font-mono text-sm font-bold text-ansd-navy">{cl.id}</span>
                            {(cl.nameFr || cl.nameEn) && (
                              <span className="ml-2 text-sm text-slate-400">{cl.nameFr || cl.nameEn}</span>
                            )}
                          </div>

                          <Badge n={cl.codes.length} />

                          <div className="hidden sm:flex gap-1">
                            {cl.codes.slice(0, 3).map((c) => (
                              <span key={c.id} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ansd-frost border border-ansd-mist text-ansd-blue">
                                {c.id}
                              </span>
                            ))}
                            {cl.codes.length > 3 && (
                              <span className="text-[10px] text-slate-400 self-center">+{cl.codes.length - 3}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => { e.stopPropagation(); setEditingId(isEditing ? null : cl.id); setExpandedId(null); }}
                              title="Renommer"
                              className="p-1.5 rounded-lg hover:bg-ansd-frost text-slate-400 hover:text-ansd-navy transition"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                              </svg>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeUserCodelist(cl.id);
                                if (editingId === cl.id) setEditingId(null);
                                if (expandedId === cl.id) setExpandedId(null);
                              }}
                              title="Supprimer"
                              className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <EditPanel
                            cl={cl}
                            onSave={(oldId, updated) => { replaceUserCodelist(oldId, updated); setEditingId(null); showToast(`${updated.id} mis à jour.`); }}
                            onCancel={() => setEditingId(null)}
                          />
                        )}

                        {isExpanded && !isEditing && (
                          <div className="px-5 pb-4 pt-2 bg-ansd-frost border-t border-ansd-mist/60">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5">
                              {cl.codes.map((c) => (
                                <div key={c.id} className="flex items-baseline gap-2">
                                  <span className="font-mono text-xs font-bold text-ansd-navy w-20 flex-shrink-0 truncate">{c.id}</span>
                                  <span className="text-xs text-slate-500 truncate">{c.nameFr || c.nameEn}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {userCodelists.length === 0 && (
              <div className="rounded-2xl border-2 border-dashed border-ansd-mist p-10 text-center">
                <p className="text-sm text-ansd-sky/70">Aucune codelist dans la bibliothèque.</p>
                <p className="text-xs text-slate-400 mt-1">Importez un fichier Excel ci-dessus pour commencer.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
