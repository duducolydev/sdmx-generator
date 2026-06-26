import { useState, useMemo } from 'react';
import { BUILTIN_CODELISTS, type BuiltinCodelist } from '../../core/api/builtinCodelists';
import { ANSD_CODELISTS } from '../../core/api/ansdCodelists';
import { KNOWN_REGISTRIES, listCodelists, fetchFromRegistry, type CodelistStub } from '../../core/api/sdmxRegistryBrowser';
import { useSettings } from '../../state/settingsStore';
import type { BuilderCode } from '../../state/dsdBuilderStore';

interface Props {
  compUid: string;
  compLabel: string;
  onImport: (codes: BuilderCode[]) => void;
  onClose: () => void;
}

type TabId = 'builtin' | 'ansd' | 'user' | 'registry';

function sanitize(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');
}

function clToCodes(cl: BuiltinCodelist, compUid: string): BuilderCode[] {
  return cl.codes.map((c, i) => ({
    uid: `_b_${compUid}_${i}`,
    codeId: sanitize(c.id),
    parentCode: c.parent ?? '',
    nameFr: c.nameFr,
    nameEn: c.nameEn,
  }));
}

// ── Search box ────────────────────────────────────────────────────────────────
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ansd-sky pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? 'Rechercher…'}
        className="w-full pl-9 pr-3 py-2 text-sm border border-ansd-mist rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-ansd-sky focus:border-transparent transition"
      />
      {value && (
        <button onClick={() => onChange('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ansd-mist hover:text-ansd-sky transition">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

// ── Shared Browse panel ───────────────────────────────────────────────────────
interface BrowsePanelProps {
  lists: BuiltinCodelist[];
  query: string;
  compUid: string;
  onImport: (codes: BuilderCode[]) => void;
  onClose: () => void;
  emptyLabel?: string;
}

function BrowsePanel({ lists, query, compUid, onImport, onClose, emptyLabel }: BrowsePanelProps) {
  const [selected, setSelected] = useState<BuiltinCodelist | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return lists;
    return lists.filter(
      (cl) =>
        cl.id.toLowerCase().includes(q) ||
        cl.nameFr.toLowerCase().includes(q) ||
        cl.nameEn.toLowerCase().includes(q),
    );
  }, [lists, query]);

  const handleImport = () => {
    if (!selected) return;
    onImport(clToCodes(selected, compUid));
    onClose();
  };

  if (lists.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-12 h-12 rounded-2xl bg-ansd-frost border border-ansd-mist flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-ansd-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p className="text-sm text-slate-500">{emptyLabel ?? 'Aucune codelist disponible.'}</p>
      </div>
    );
  }

  return (
    <div className="flex gap-4 h-full min-h-0">
      {/* Left: list */}
      <div className="flex-1 min-w-0 flex flex-col gap-2 min-h-0">
        <p className="text-[11px] text-ansd-sky font-medium tabular-nums">
          {filtered.length === lists.length
            ? `${lists.length} codelist${lists.length !== 1 ? 's' : ''}`
            : `${filtered.length} / ${lists.length}`}
        </p>
        <div className="flex-1 overflow-y-auto rounded-xl border border-ansd-mist bg-white divide-y divide-ansd-mist/60">
          {filtered.length === 0 ? (
            <p className="p-6 text-sm text-slate-400 text-center">Aucun résultat.</p>
          ) : (
            filtered.map((cl) => {
              const isSel = selected?.id === cl.id;
              return (
                <button
                  key={cl.id}
                  onClick={() => setSelected(cl)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                    isSel
                      ? 'bg-ansd-frost border-l-2 border-l-ansd-navy'
                      : 'hover:bg-ansd-frost/50 border-l-2 border-l-transparent'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className={`font-mono text-sm font-bold leading-tight ${isSel ? 'text-ansd-navy' : 'text-slate-700'}`}>
                      {cl.id}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{cl.nameFr || cl.nameEn}</p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 tabular-nums ${
                    isSel ? 'bg-ansd-navy text-white' : 'bg-ansd-frost border border-ansd-mist text-ansd-blue'
                  }`}>
                    {cl.codes.length}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: preview */}
      <div className="w-56 flex-shrink-0 flex flex-col gap-2 min-h-0">
        {selected ? (
          <>
            <p className="text-[11px] text-ansd-sky font-medium">Aperçu</p>
            <div className="flex-1 overflow-y-auto rounded-xl border border-ansd-mist bg-ansd-frost p-3 space-y-1">
              {selected.codes.map((c) => (
                <div key={c.id} className="flex items-baseline gap-2">
                  <span className="font-mono text-[11px] font-bold text-ansd-navy w-16 flex-shrink-0 truncate">{c.id}</span>
                  <span className="text-[11px] text-slate-500 truncate leading-snug">{c.nameFr || c.nameEn}</span>
                </div>
              ))}
            </div>
            <button
              onClick={handleImport}
              className="w-full py-2.5 rounded-xl bg-ansd-navy text-white text-sm font-semibold hover:bg-ansd-blue transition shadow-sm"
            >
              Importer {selected.codes.length} codes
            </button>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed border-ansd-mist p-4">
            <svg className="w-8 h-8 text-ansd-mist mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" />
            </svg>
            <p className="text-xs text-ansd-sky/70">Sélectionnez<br/>une codelist</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Registry state ─────────────────────────────────────────────────────────────
interface RegistryState {
  baseUrl: string;
  stubs: CodelistStub[];
  loading: boolean;
  fetchingStub: boolean;
  error: string | null;
  selected: CodelistStub | null;
}
const defaultRegistry = (): RegistryState => ({
  baseUrl: KNOWN_REGISTRIES[0].url,
  stubs: [], loading: false, fetchingStub: false, error: null, selected: null,
});

// ── Tab definitions ───────────────────────────────────────────────────────────
const TAB_META: Record<TabId, { label: string; icon: string }> = {
  builtin:  { label: 'SDMX Standard', icon: '📦' },
  ansd:     { label: 'Sénégal',        icon: '🇸🇳' },
  user:     { label: 'Perso',         icon: '📁' },
  registry: { label: 'Registre',      icon: '🌐' },
};

// ── Main component ─────────────────────────────────────────────────────────────
export function CodelistBrowser({ compUid, compLabel, onImport, onClose }: Props) {
  const { userCodelists } = useSettings();
  const [tab, setTab]             = useState<TabId>('builtin');
  const [query, setQuery]         = useState('');
  const [reg, setReg]             = useState<RegistryState>(defaultRegistry);
  const [customUrl, setCustomUrl] = useState('');
  const [useCustom, setUseCustom] = useState(false);

  const effectiveUrl = useCustom ? customUrl : reg.baseUrl;
  const patchReg = (patch: Partial<RegistryState>) => setReg((s) => ({ ...s, ...patch }));

  const filteredStubs = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return reg.stubs;
    return reg.stubs.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.nameFr.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.agencyID.toLowerCase().includes(q),
    );
  }, [reg.stubs, query]);

  const loadStubs = async () => {
    if (!effectiveUrl) return;
    patchReg({ loading: true, error: null, stubs: [], selected: null });
    try {
      const stubs = await listCodelists(effectiveUrl);
      patchReg({ loading: false, stubs });
      if (stubs.length === 0) patchReg({ error: 'Aucune codelist retournée.' });
    } catch (e) {
      patchReg({ loading: false, error: String(e) });
    }
  };

  const handleImportRegistry = async () => {
    if (!reg.selected) return;
    patchReg({ fetchingStub: true, error: null });
    try {
      const sdmxCodes = await fetchFromRegistry(effectiveUrl, reg.selected);
      onImport(sdmxCodes.map((c, i) => ({
        uid: `_r_${compUid}_${i}`,
        codeId: sanitize(c.id),
        parentCode: '',
        nameFr: c.nameFr || c.id,
        nameEn: c.nameEn || '',
      })));
      onClose();
    } catch (e) {
      patchReg({ fetchingStub: false, error: String(e) });
    }
  };

  const tabs: { id: TabId; badge?: number }[] = [
    { id: 'builtin' },
    { id: 'ansd' },
    { id: 'user', badge: userCodelists.length > 0 ? userCodelists.length : undefined },
    { id: 'registry' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ansd-navy/50 backdrop-blur-[2px]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 flex flex-col"
        style={{ maxHeight: 'min(90vh, 640px)' }}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-0 flex-shrink-0">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ansd-navy leading-tight">Parcourir les codelists</h2>
              <p className="text-xs text-slate-400 mt-1">
                Composant : <span className="font-mono text-ansd-navy font-semibold">{compLabel}</span>
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 -mr-1 text-slate-400 hover:text-ansd-navy hover:bg-ansd-frost rounded-xl transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex gap-1 border-b border-ansd-mist">
            {tabs.map(({ id, badge }) => {
              const { label, icon } = TAB_META[id];
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => { setTab(id); setQuery(''); }}
                  className={`relative flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-colors ${
                    active
                      ? 'border-ansd-navy text-ansd-navy bg-ansd-frost/60'
                      : 'border-transparent text-slate-400 hover:text-ansd-blue hover:border-ansd-mist'
                  }`}
                >
                  <span>{icon}</span>
                  <span>{label}</span>
                  {badge !== undefined && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-ansd-navy text-white' : 'bg-ansd-frost border border-ansd-mist text-ansd-blue'
                    }`}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col p-6 gap-4 min-h-0">

          {/* Search (not registry) */}
          {tab !== 'registry' && (
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder={
                tab === 'builtin' ? 'Filtrer (CL_AREA, sexe, statut…)' :
                tab === 'ansd'    ? 'Filtrer (CL_UNIT, CL_AGE, CL_REF_AREA…)' :
                'Filtrer par ID ou nom…'
              }
            />
          )}

          <div className="flex-1 min-h-0 overflow-auto">
            {tab === 'builtin' && (
              <BrowsePanel lists={BUILTIN_CODELISTS} query={query} compUid={compUid} onImport={onImport} onClose={onClose} />
            )}
            {tab === 'ansd' && (
              <BrowsePanel lists={ANSD_CODELISTS} query={query} compUid={compUid} onImport={onImport} onClose={onClose} />
            )}
            {tab === 'user' && (
              <BrowsePanel
                lists={userCodelists}
                query={query}
                compUid={compUid}
                onImport={onImport}
                onClose={onClose}
                emptyLabel="Aucune codelist personnalisée. Ajoutez-en depuis ⚙ Paramétrage."
              />
            )}

            {tab === 'registry' && (
              <div className="space-y-4">
                <SearchBox value={query} onChange={setQuery} placeholder="Filtrer les codelists du registre…" />

                {/* Registry selector */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-ansd-sky uppercase tracking-widest">Registre</p>
                  <div className="flex flex-wrap gap-2">
                    {KNOWN_REGISTRIES.map((r) => (
                      <button
                        key={r.url}
                        onClick={() => { setUseCustom(false); patchReg({ baseUrl: r.url, stubs: [], selected: null, error: null }); }}
                        className={`px-3 py-1.5 text-xs rounded-lg border font-medium transition ${
                          !useCustom && reg.baseUrl === r.url
                            ? 'border-ansd-navy bg-ansd-navy text-white'
                            : 'border-ansd-mist text-ansd-blue hover:border-ansd-sky bg-white'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                    <button
                      onClick={() => setUseCustom(true)}
                      className={`px-3 py-1.5 text-xs rounded-lg border font-medium transition ${
                        useCustom
                          ? 'border-ansd-navy bg-ansd-navy text-white'
                          : 'border-ansd-mist text-ansd-blue hover:border-ansd-sky bg-white'
                      }`}
                    >
                      + URL personnalisée
                    </button>
                  </div>

                  {useCustom && (
                    <input
                      type="url"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      placeholder="https://nsi.exemple.sn/rest"
                      className="w-full border border-ansd-mist rounded-xl px-3 py-2 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-ansd-sky focus:border-transparent transition text-ansd-navy"
                    />
                  )}

                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-ansd-frost border border-ansd-mist px-3 py-2 rounded-xl text-ansd-blue truncate">
                      {effectiveUrl || '—'}/codelist?detail=allstubs
                    </code>
                    <button
                      onClick={loadStubs}
                      disabled={reg.loading || !effectiveUrl}
                      className="px-4 py-2 text-xs rounded-xl bg-ansd-navy text-white font-semibold hover:bg-ansd-blue disabled:opacity-50 transition shadow-sm"
                    >
                      {reg.loading ? '⟳ Chargement…' : 'Charger'}
                    </button>
                  </div>

                  {reg.error && (
                    <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-2.5 text-xs text-red-600">
                      {reg.error}
                      {(reg.error.includes('fetch') || reg.error.includes('Failed')) && (
                        <p className="mt-1 text-red-400">Un proxy CORS peut être nécessaire.</p>
                      )}
                    </div>
                  )}
                </div>

                {reg.stubs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-ansd-sky tabular-nums">{filteredStubs.length} / {reg.stubs.length} codelists</p>
                    <div className="rounded-xl border border-ansd-mist overflow-hidden max-h-48 overflow-y-auto divide-y divide-ansd-mist/60">
                      {filteredStubs.map((stub) => {
                        const isSel = reg.selected?.id === stub.id && reg.selected?.agencyID === stub.agencyID;
                        return (
                          <button
                            key={`${stub.agencyID}:${stub.id}:${stub.version}`}
                            onClick={() => patchReg({ selected: stub })}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                              isSel
                                ? 'bg-ansd-frost border-l-2 border-l-ansd-navy'
                                : 'hover:bg-ansd-frost/50 border-l-2 border-l-transparent'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className={`font-mono text-xs font-bold ${isSel ? 'text-ansd-navy' : 'text-slate-700'}`}>
                                {stub.agencyID}:{stub.id}
                              </span>
                              <span className="text-ansd-sky/60 text-[10px] ml-1">v{stub.version}</span>
                              {(stub.nameFr || stub.nameEn) && (
                                <span className="ml-2 text-xs text-slate-500">{stub.nameFr || stub.nameEn}</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={handleImportRegistry}
                      disabled={!reg.selected || reg.fetchingStub}
                      className="w-full py-2.5 rounded-xl bg-ansd-navy text-white text-sm font-semibold hover:bg-ansd-blue disabled:opacity-40 transition shadow-sm"
                    >
                      {reg.fetchingStub
                        ? '⟳ Récupération…'
                        : reg.selected
                          ? `Importer ${reg.selected.agencyID}:${reg.selected.id}`
                          : 'Sélectionnez une codelist'}
                    </button>
                  </div>
                )}

                {reg.stubs.length === 0 && !reg.loading && !reg.error && (
                  <div className="rounded-xl border-2 border-dashed border-ansd-mist p-8 text-center">
                    <p className="text-sm text-ansd-sky/70">Cliquez sur « Charger » pour voir les codelists disponibles.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-ansd-mist flex justify-end flex-shrink-0 bg-ansd-frost/60 rounded-b-2xl">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-ansd-sky hover:text-ansd-navy rounded-xl hover:bg-ansd-mist/40 transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
