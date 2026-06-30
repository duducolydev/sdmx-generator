import { useRef, useState } from 'react';
import { useSettings } from '../../state/settingsStore';
import { parseCodelistFile } from '../../core/api/parseCodelistExcel';
import { BUILTIN_CODELISTS, type BuiltinCode, type BuiltinCodelist } from '../../core/api/builtinCodelists';
import { ANSD_CODELISTS } from '../../core/api/ansdCodelists';

interface Props { onBack: () => void; }

// ── Draft (import review) ─────────────────────────────────────────────────────
interface Draft {
  key: string;
  id: string;
  nameFr: string;
  nameEn: string;
  codes: BuiltinCodelist['codes'];
}

// ── Code-row state (edit mode) ────────────────────────────────────────────────
interface CodeRow {
  rowKey: string;
  id: string;
  nameFr: string;
  nameEn: string;
  parent: string;
}

interface EditingCL {
  sourceId: string;        // original CL id (for replace)
  meta: { id: string; nameFr: string; nameEn: string };
  rows: CodeRow[];
}

let _rkCounter = 0;
const newRowKey = () => `cr_${++_rkCounter}`;

const makeCodeRow = (c?: BuiltinCode): CodeRow => ({
  rowKey: newRowKey(),
  id: c?.id ?? '',
  nameFr: c?.nameFr ?? '',
  nameEn: c?.nameEn ?? '',
  parent: c?.parent ?? '',
});

function toEditRows(codes: BuiltinCode[]): CodeRow[] { return codes.map(makeCodeRow); }

function fromEditRows(rows: CodeRow[]): BuiltinCode[] {
  return rows
    .filter((r) => r.id.trim())
    .map((r) => ({
      id: r.id.trim(),
      nameFr: r.nameFr,
      nameEn: r.nameEn,
      ...(r.parent.trim() ? { parent: r.parent.trim() } : {}),
    }));
}

const sanitizeId = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1').replace(/_{2,}/g, '_').replace(/^_+|_+$/g, '');

// ── Badge ─────────────────────────────────────────────────────────────────────
function Badge({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-ansd-frost text-ansd-blue tabular-nums border border-ansd-mist">
      {n}
    </span>
  );
}

// ── Meta field ────────────────────────────────────────────────────────────────
function Field({ label, value, onChange, mono = false, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; mono?: boolean; placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-ansd-sky">{label}</span>
      <input
        type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className={`border border-ansd-mist rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ansd-sky focus:border-transparent transition bg-white ${mono ? 'font-mono text-ansd-navy' : 'text-slate-700'}`}
      />
    </label>
  );
}

// ── Inline code grid ──────────────────────────────────────────────────────────
function CodeGrid({ rows, onChange }: { rows: CodeRow[]; onChange: (r: CodeRow[]) => void }) {
  const patch = (key: string, field: keyof Omit<CodeRow, 'rowKey'>, val: string) =>
    onChange(rows.map((r) => r.rowKey === key ? { ...r, [field]: val } : r));
  const del = (key: string) => onChange(rows.filter((r) => r.rowKey !== key));
  const add = () => onChange([...rows, makeCodeRow()]);

  return (
    <div className="border border-ansd-mist rounded-xl overflow-hidden bg-white">
      <div className="overflow-y-auto" style={{ maxHeight: '260px' }}>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-ansd-frost sticky top-0 z-10">
              {['ID *', 'Libellé FR', 'Libellé EN', 'Parent', ''].map((h, i) => (
                <th key={i} className={`text-left px-2 py-1.5 font-semibold text-ansd-sky border-b border-ansd-mist whitespace-nowrap ${i === 0 ? 'w-28' : i === 3 ? 'w-24' : i === 4 ? 'w-8' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ansd-mist/40">
            {rows.map((row) => (
              <tr key={row.rowKey} className="group hover:bg-ansd-frost/50">
                <td className="px-1 py-0.5">
                  <input value={row.id} onChange={(e) => patch(row.rowKey, 'id', e.target.value)} placeholder="CODE"
                    className="w-full font-mono text-ansd-navy bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-ansd-sky rounded px-1 py-0.5 placeholder-slate-300" />
                </td>
                <td className="px-1 py-0.5">
                  <input value={row.nameFr} onChange={(e) => patch(row.rowKey, 'nameFr', e.target.value)} placeholder="Libellé FR"
                    className="w-full text-slate-700 bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-ansd-sky rounded px-1 py-0.5 placeholder-slate-300" />
                </td>
                <td className="px-1 py-0.5">
                  <input value={row.nameEn} onChange={(e) => patch(row.rowKey, 'nameEn', e.target.value)} placeholder="English"
                    className="w-full text-slate-700 bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-ansd-sky rounded px-1 py-0.5 placeholder-slate-300" />
                </td>
                <td className="px-1 py-0.5">
                  <input value={row.parent} onChange={(e) => patch(row.rowKey, 'parent', e.target.value)} placeholder="—"
                    className="w-full font-mono text-slate-400 bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-ansd-sky rounded px-1 py-0.5 placeholder-slate-300" />
                </td>
                <td className="px-1 py-0.5 text-center">
                  <button onClick={() => del(row.rowKey)} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-400 transition text-base leading-none">×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-ansd-mist bg-ansd-frost/50 px-3 py-1.5 flex items-center justify-between">
        <button onClick={add} className="text-xs text-ansd-sky hover:text-ansd-navy flex items-center gap-1 transition font-medium">
          <span className="text-base leading-none">+</span> Ajouter un code
        </button>
        <span className="text-[10px] text-slate-400 tabular-nums">{rows.filter((r) => r.id).length} codes</span>
      </div>
    </div>
  );
}

// ── Read-only code list ───────────────────────────────────────────────────────
function ReadOnlyCodes({ codes }: { codes: BuiltinCode[] }) {
  return (
    <div className="border border-ansd-mist rounded-xl overflow-hidden bg-white">
      <div className="overflow-y-auto" style={{ maxHeight: '200px' }}>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-ansd-frost sticky top-0 z-10">
              <th className="text-left px-2 py-1.5 font-semibold text-ansd-sky border-b border-ansd-mist w-28">ID</th>
              <th className="text-left px-2 py-1.5 font-semibold text-ansd-sky border-b border-ansd-mist">Libellé FR</th>
              <th className="text-left px-2 py-1.5 font-semibold text-ansd-sky border-b border-ansd-mist">Libellé EN</th>
              <th className="text-left px-2 py-1.5 font-semibold text-ansd-sky border-b border-ansd-mist w-20">Parent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ansd-mist/40">
            {codes.map((c) => (
              <tr key={c.id} className="hover:bg-ansd-frost/50">
                <td className="px-2 py-1 font-mono font-bold text-ansd-navy">{c.id}</td>
                <td className="px-2 py-1 text-slate-600">{c.nameFr}</td>
                <td className="px-2 py-1 text-slate-500">{c.nameEn}</td>
                <td className="px-2 py-1 font-mono text-slate-400 text-[10px]">{c.parent ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Codelist Row — user (editable) ────────────────────────────────────────────
interface UserRowProps {
  cl: BuiltinCodelist;
  isExpanded: boolean;
  isEditing: boolean;
  editState: EditingCL | null;
  onToggleExpand: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onPatchMeta: (patch: Partial<EditingCL['meta']>) => void;
  onSetRows: (rows: CodeRow[]) => void;
  onSave: () => void;
  onDelete: () => void;
}

function UserCodelistRow({
  cl, isExpanded, isEditing, editState,
  onToggleExpand, onStartEdit, onCancelEdit, onPatchMeta, onSetRows, onSave, onDelete,
}: UserRowProps) {
  return (
    <div className="group">
      {/* Header row */}
      <div
        className="flex items-center gap-3 px-5 py-3.5 hover:bg-ansd-frost cursor-pointer transition-colors"
        onClick={() => !isEditing && onToggleExpand()}
      >
        <div className="w-1 h-8 rounded-full bg-ansd-sky flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="font-mono text-sm font-bold text-ansd-navy">{cl.id}</span>
          {(cl.nameFr || cl.nameEn) && (
            <span className="ml-2 text-sm text-slate-400 truncate">{cl.nameFr || cl.nameEn}</span>
          )}
        </div>
        <Badge n={cl.codes.length} />
        <div className="hidden sm:flex gap-1">
          {cl.codes.slice(0, 3).map((c) => (
            <span key={c.id} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ansd-frost border border-ansd-mist text-ansd-blue">{c.id}</span>
          ))}
          {cl.codes.length > 3 && <span className="text-[10px] text-slate-400 self-center">+{cl.codes.length - 3}</span>}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={(e) => { e.stopPropagation(); onStartEdit(); }} title="Modifier" className="p-1.5 rounded-lg hover:bg-ansd-frost text-slate-400 hover:text-ansd-navy transition">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
          </button>
          <button onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Supprimer" className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </div>

      {/* Edit mode */}
      {isEditing && editState && (
        <div className="px-5 pb-5 pt-3 bg-ansd-frost border-t border-ansd-mist space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Field label="Identifiant SDMX" value={editState.meta.id}     onChange={(v) => onPatchMeta({ id: sanitizeId(v) })} mono />
            <Field label="Nom français"     value={editState.meta.nameFr} onChange={(v) => onPatchMeta({ nameFr: v })} />
            <Field label="Nom anglais"      value={editState.meta.nameEn} onChange={(v) => onPatchMeta({ nameEn: v })} />
          </div>
          <CodeGrid rows={editState.rows} onChange={onSetRows} />
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onCancelEdit} className="px-4 py-1.5 text-xs rounded-lg text-slate-500 hover:bg-slate-100 transition">Annuler</button>
            <button onClick={onSave} disabled={!editState.meta.id} className="px-5 py-1.5 text-xs rounded-lg bg-ansd-navy text-white hover:bg-ansd-blue disabled:opacity-40 transition font-medium">
              Enregistrer
            </button>
          </div>
        </div>
      )}

      {/* Expand view (non-edit) */}
      {isExpanded && !isEditing && (
        <div className="px-5 pb-4 pt-2 bg-ansd-frost/50 border-t border-ansd-mist/60">
          <ReadOnlyCodes codes={cl.codes} />
        </div>
      )}
    </div>
  );
}

// ── Codelist Row — built-in (view + fork) ─────────────────────────────────────
function BuiltinCodelistRow({
  cl, isExpanded, onToggleExpand, onFork, alreadyForked,
}: {
  cl: BuiltinCodelist;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onFork: (cl: BuiltinCodelist) => void;
  alreadyForked: boolean;
}) {
  return (
    <div className="group">
      <div className="flex items-center gap-3 px-5 py-3 hover:bg-ansd-frost/50 cursor-pointer transition-colors" onClick={onToggleExpand}>
        <div className="w-1 h-7 rounded-full bg-ansd-mist flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="font-mono text-sm font-semibold text-slate-600">{cl.id}</span>
          {(cl.nameFr || cl.nameEn) && (
            <span className="ml-2 text-xs text-slate-400">{cl.nameFr || cl.nameEn}</span>
          )}
        </div>
        <Badge n={cl.codes.length} />
        {alreadyForked ? (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-ansd-navy/10 text-ansd-navy font-semibold">Personnalisé</span>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onFork(cl); }}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] px-3 py-1 rounded-lg border border-ansd-mist text-ansd-sky hover:border-ansd-sky hover:text-ansd-navy bg-white font-medium"
          >
            + Personnaliser
          </button>
        )}
      </div>
      {isExpanded && (
        <div className="px-5 pb-4 pt-2 bg-ansd-frost/30 border-t border-ansd-mist/40">
          <ReadOnlyCodes codes={cl.codes} />
        </div>
      )}
    </div>
  );
}

// ── Review card (import step) ─────────────────────────────────────────────────
function ReviewCard({ draft, onChange }: {
  draft: Draft;
  onChange: (p: Partial<Pick<Draft, 'id' | 'nameFr' | 'nameEn'>>) => void;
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
          <Field label="Identifiant SDMX" value={draft.id}     onChange={(v) => onChange({ id: sanitizeId(v) })} mono placeholder="CL_NOM" />
          <Field label="Nom français"     value={draft.nameFr} onChange={(v) => onChange({ nameFr: v })} placeholder="Libellé FR" />
          <Field label="Nom anglais"      value={draft.nameEn} onChange={(v) => onChange({ nameEn: v })} placeholder="Label EN" />
        </div>
        <div className="flex flex-wrap gap-1">
          {draft.codes.slice(0, 6).map((c) => (
            <span key={c.id} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-ansd-frost border border-ansd-mist text-ansd-blue">{c.id}</span>
          ))}
          {draft.codes.length > 6 && <span className="text-[10px] text-slate-400 self-center">+{draft.codes.length - 6}</span>}
        </div>
      </div>
    </div>
  );
}

// ── Section heading ───────────────────────────────────────────────────────────
function SectionHead({ label, count, open, onToggle }: { label: string; count: number; open: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="w-full flex items-center gap-2 px-1 py-2 text-left hover:bg-ansd-frost rounded-lg transition">
      <svg className={`w-3.5 h-3.5 text-ansd-sky transition-transform flex-shrink-0 ${open ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
      <span className="text-sm font-bold text-ansd-navy">{label}</span>
      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-ansd-navy text-white tabular-nums">{count}</span>
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function TabSettings({ onBack }: Props) {
  const { userCodelists, addUserCodelists, removeUserCodelist, replaceUserCodelist, clearUserCodelists } = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  // Import review
  const [pending, setPending]         = useState<Draft[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);

  // Library state
  const [expandedId, setExpandedId]   = useState<string | null>(null);
  const [editing, setEditing]         = useState<EditingCL | null>(null);

  // Section open/closed
  const [openUser,     setOpenUser]     = useState(true);
  const [openSenegal,  setOpenSenegal]  = useState(false);
  const [openStandard, setOpenStandard] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const showToast = (text: string, ok = true) => { setToast({ text, ok }); setTimeout(() => setToast(null), 3000); };

  // File handling
  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPending([]); setParseErrors([]);
    const allDrafts: Draft[] = [];
    const allErrors: string[] = [];
    for (const file of Array.from(files)) {
      const buf = await file.arrayBuffer();
      const { codelists, errors } = parseCodelistFile(buf, file.name);
      for (const cl of codelists) allDrafts.push({ key: cl.id, id: cl.id, nameFr: cl.nameFr, nameEn: cl.nameEn, codes: cl.codes });
      allErrors.push(...errors);
    }
    setPending(allDrafts); setParseErrors(allErrors);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); handleFiles(e.dataTransfer.files); };

  const confirmImport = () => {
    const cls: BuiltinCodelist[] = pending.map((d) => ({ id: d.id || d.key, nameFr: d.nameFr, nameEn: d.nameEn, codes: d.codes }));
    addUserCodelists(cls);
    showToast(`${cls.length} codelist${cls.length > 1 ? 's' : ''} enregistrée${cls.length > 1 ? 's' : ''}.`);
    setPending([]);
    setOpenUser(true);
  };

  const patchDraft = (key: string, patch: Partial<Pick<Draft, 'id' | 'nameFr' | 'nameEn'>>) =>
    setPending((prev) => prev.map((d) => d.key === key ? { ...d, ...patch } : d));

  // Editing helpers
  const startEdit = (cl: BuiltinCodelist) => {
    setEditing({ sourceId: cl.id, meta: { id: cl.id, nameFr: cl.nameFr, nameEn: cl.nameEn }, rows: toEditRows(cl.codes) });
    setExpandedId(null);
  };

  const saveEdit = () => {
    if (!editing) return;
    const updated: BuiltinCodelist = {
      id: editing.meta.id || editing.sourceId,
      nameFr: editing.meta.nameFr,
      nameEn: editing.meta.nameEn,
      codes: fromEditRows(editing.rows),
    };
    if (editing.sourceId === updated.id) {
      replaceUserCodelist(editing.sourceId, updated);
    } else {
      removeUserCodelist(editing.sourceId);
      addUserCodelists([updated]);
    }
    showToast(`${updated.id} enregistrée.`);
    setEditing(null);
  };

  const forkBuiltin = (cl: BuiltinCodelist) => {
    const copy: BuiltinCodelist = { ...cl, codes: [...cl.codes] };
    addUserCodelists([copy]);
    showToast(`${cl.id} ajoutée à votre bibliothèque.`);
    setOpenUser(true);
  };

  const userIds = new Set(userCodelists.map((c) => c.id));
  const inReview = pending.length > 0;

  return (
    <div className="space-y-0 max-w-3xl">

      {/* Page header */}
      <div className="pb-6 border-b border-ansd-mist">
        <div className="flex items-center gap-2 mb-1">
          <button onClick={onBack} className="text-ansd-sky hover:text-ansd-navy transition p-1 -ml-1 rounded-lg hover:bg-ansd-frost">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h2 className="text-base font-bold text-ansd-navy">Bibliothèque de codelists</h2>
        </div>
        <p className="text-sm text-slate-500 ml-7">
          Gérez vos codelists et personnalisez les standards.
          Vos codelists sont disponibles dans le navigateur sous l'onglet <span className="font-semibold text-ansd-navy">📁 Perso</span>.
        </p>
      </div>

      <div className="pt-6 space-y-6">

        {/* Toast */}
        {toast && (
          <div className={`rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2 ${toast.ok ? 'bg-ansd-frost border border-ansd-mist text-ansd-navy' : 'bg-red-50 border border-red-200 text-red-700'}`}>
            <span className={toast.ok ? 'text-ansd-sky' : 'text-red-400'}>{toast.ok ? '✓' : '✕'}</span>
            {toast.text}
          </div>
        )}

        {/* ── REVIEW STEP ──────────────────────────────────────────────────── */}
        {inReview ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-ansd-navy">{pending.length} codelist{pending.length > 1 ? 's' : ''} détectée{pending.length > 1 ? 's' : ''}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Révisez les identifiants avant d'enregistrer.</p>
              </div>
              <button onClick={() => { setPending([]); setParseErrors([]); }} className="text-xs text-slate-400 hover:text-slate-600 transition">✕ Annuler</button>
            </div>
            {parseErrors.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700 space-y-0.5">
                {parseErrors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}
            <div className="space-y-3">{pending.map((d) => <ReviewCard key={d.key} draft={d} onChange={(p) => patchDraft(d.key, p)} />)}</div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setPending([])} className="px-5 py-2.5 text-sm rounded-xl text-slate-500 hover:bg-slate-100 transition">Annuler</button>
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
              onDrop={handleDrop} onDragOver={(e) => e.preventDefault()} onClick={() => fileRef.current?.click()}
              className="group relative border-2 border-dashed border-ansd-mist rounded-2xl p-8 text-center cursor-pointer hover:border-ansd-sky hover:bg-ansd-frost transition-all duration-200"
            >
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-ansd-frost group-hover:bg-ansd-mist/40 border border-ansd-mist flex items-center justify-center transition-colors">
                  <svg className="w-5 h-5 text-ansd-sky group-hover:text-ansd-navy transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-bold text-ansd-navy">Glissez des fichiers Excel ici</p>
                  <p className="text-xs text-slate-400 mt-0.5">ou <span className="underline underline-offset-2 text-ansd-sky">cliquez pour parcourir</span></p>
                </div>
                <p className="text-[11px] text-ansd-sky bg-ansd-frost px-3 py-1 rounded-full border border-ansd-mist">.xlsx · .xls — une codelist par feuille</p>
              </div>
              <input ref={fileRef} type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            </div>

            {/* Format hint */}
            <details className="group">
              <summary className="flex items-center gap-2 text-xs text-ansd-sky cursor-pointer select-none hover:text-ansd-navy transition list-none">
                <svg className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                Format de fichier attendu
              </summary>
              <div className="mt-3 rounded-xl border border-ansd-mist bg-ansd-frost px-4 py-3 text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-ansd-navy">Colonnes (insensible à la casse) :</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[['ID', 'identifiant (obligatoire)'], ['NAME_FR', 'libellé français'], ['NAME_EN', 'libellé anglais'], ['PARENTCODE', 'hiérarchie (optionnel)']].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <code className="font-mono bg-white border border-ansd-mist px-1.5 py-0.5 rounded text-ansd-navy flex-shrink-0">{k}</code>
                      <span className="text-slate-500">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </details>

            {/* ── SECTION: Bibliothèque personnelle ──────────────────────────── */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <SectionHead label="Bibliothèque personnelle" count={userCodelists.length} open={openUser} onToggle={() => setOpenUser((v) => !v)} />
                {userCodelists.length > 0 && (
                  <button
                    onClick={() => { clearUserCodelists(); setEditing(null); setExpandedId(null); showToast('Bibliothèque vidée.', false); }}
                    className="text-[11px] text-slate-400 hover:text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-red-200 transition"
                  >
                    Tout supprimer
                  </button>
                )}
              </div>

              {openUser && (
                <div className="rounded-2xl border border-ansd-mist bg-white overflow-hidden divide-y divide-ansd-mist/60 shadow-sm">
                  {userCodelists.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm text-ansd-sky/70">Aucune codelist personnelle.</p>
                      <p className="text-xs text-slate-400 mt-1">Importez un fichier ou personnalisez un codelist standard ci-dessous.</p>
                    </div>
                  ) : (
                    userCodelists.map((cl) => {
                      const isEditing = editing?.sourceId === cl.id;
                      const isExpanded = expandedId === cl.id && !isEditing;
                      return (
                        <UserCodelistRow
                          key={cl.id}
                          cl={cl}
                          isExpanded={isExpanded}
                          isEditing={isEditing}
                          editState={isEditing ? editing : null}
                          onToggleExpand={() => setExpandedId(isExpanded ? null : cl.id)}
                          onStartEdit={() => startEdit(cl)}
                          onCancelEdit={() => setEditing(null)}
                          onPatchMeta={(p) => setEditing((e) => e ? { ...e, meta: { ...e.meta, ...p } } : e)}
                          onSetRows={(rows) => setEditing((e) => e ? { ...e, rows } : e)}
                          onSave={saveEdit}
                          onDelete={() => {
                            removeUserCodelist(cl.id);
                            if (editing?.sourceId === cl.id) setEditing(null);
                            if (expandedId === cl.id) setExpandedId(null);
                          }}
                        />
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* ── SECTION: Codelists Sénégal ─────────────────────────────────── */}
            <div className="space-y-2">
              <SectionHead label="🇸🇳 Codelists Sénégal" count={ANSD_CODELISTS.length} open={openSenegal} onToggle={() => setOpenSenegal((v) => !v)} />
              {openSenegal && (
                <div className="rounded-2xl border border-ansd-mist bg-white overflow-hidden divide-y divide-ansd-mist/60 shadow-sm">
                  {ANSD_CODELISTS.map((cl) => (
                    <BuiltinCodelistRow
                      key={cl.id}
                      cl={cl}
                      isExpanded={expandedId === cl.id}
                      onToggleExpand={() => setExpandedId(expandedId === cl.id ? null : cl.id)}
                      onFork={forkBuiltin}
                      alreadyForked={userIds.has(cl.id)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ── SECTION: Codelists Standard SDMX ──────────────────────────── */}
            <div className="space-y-2">
              <SectionHead label="📦 Standard SDMX" count={BUILTIN_CODELISTS.length} open={openStandard} onToggle={() => setOpenStandard((v) => !v)} />
              {openStandard && (
                <div className="rounded-2xl border border-ansd-mist bg-white overflow-hidden divide-y divide-ansd-mist/60 shadow-sm">
                  {BUILTIN_CODELISTS.map((cl) => (
                    <BuiltinCodelistRow
                      key={cl.id}
                      cl={cl}
                      isExpanded={expandedId === cl.id}
                      onToggleExpand={() => setExpandedId(expandedId === cl.id ? null : cl.id)}
                      onFork={forkBuiltin}
                      alreadyForked={userIds.has(cl.id)}
                    />
                  ))}
                </div>
              )}
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
