import { useState } from 'react';
import { TabImport } from './TabImport';
import { TabMeta } from './TabMeta';
import { TabComponents } from './TabComponents';
import { TabCodelists } from './TabCodelists';
import { TabExport } from './TabExport';
import { TabSettings } from './TabSettings';

type TabId = 'import' | 'meta' | 'components' | 'codelists' | 'export' | 'settings';

const MAIN_TABS: { id: TabId; label: string; step: string }[] = [
  { id: 'import',     step: '①', label: 'Import'      },
  { id: 'meta',       step: '②', label: 'Métadonnées' },
  { id: 'components', step: '③', label: 'Composants'  },
  { id: 'codelists',  step: '④', label: 'Codelists'   },
  { id: 'export',     step: '⑤', label: 'Export'      },
];

export function BuilderLayout() {
  const [tab, setTab] = useState<TabId>('import');

  return (
    <div className="min-h-screen bg-ansd-frost flex flex-col">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="bg-ansd-navy shadow-md">
        <div className="max-w-5xl mx-auto px-6 py-0 flex items-stretch justify-between">
          {/* Brand */}
          <div className="flex items-center gap-4 py-3">
            {/* ANSD logo mark */}
            <div className="flex items-end gap-0.5 select-none" aria-hidden>
              <div className="w-4 h-4 bg-ansd-sky opacity-60 rounded-sm" />
              <div className="w-4 h-5 bg-ansd-blue rounded-sm" />
              <div className="w-4 h-6 bg-white/90 rounded-sm" />
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] text-ansd-mist uppercase leading-none">
                SDMX-ML 2.1
              </p>
              <h1 className="text-base font-bold text-white leading-tight mt-0.5">
                Générateur DSD
              </h1>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('settings')}
              title="Bibliothèque de codelists"
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-all ${
                tab === 'settings'
                  ? 'bg-white text-ansd-navy'
                  : 'text-ansd-mist hover:text-white hover:bg-white/10'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M10.343 3.94c.09-.542.56-.94 1.11-.94h1.093c.55 0 1.02.398 1.11.94l.149.894c.07.424.384.764.78.93.398.164.855.142 1.205-.108l.737-.527a1.125 1.125 0 011.45.12l.773.774c.39.389.44 1.002.12 1.45l-.527.737c-.25.35-.272.806-.107 1.204.165.397.505.71.93.78l.893.15c.543.09.94.56.94 1.109v1.094c0 .55-.397 1.02-.94 1.11l-.893.149c-.425.07-.765.383-.93.78-.165.398-.143.854.107 1.204l.527.738c.32.447.269 1.06-.12 1.45l-.774.773a1.125 1.125 0 01-1.449.12l-.738-.527c-.35-.25-.806-.272-1.203-.107-.397.165-.71.505-.781.929l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.019-.398-1.11-.94l-.148-.894c-.071-.424-.384-.764-.781-.93-.398-.164-.854-.142-1.204.108l-.738.527c-.447.32-1.06.269-1.45-.12l-.773-.774a1.125 1.125 0 01-.12-1.45l.527-.737c.25-.35.273-.806.108-1.204-.165-.397-.505-.71-.93-.78l-.894-.15c-.542-.09-.94-.56-.94-1.109v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.765-.383.93-.78.165-.398.143-.854-.108-1.204l-.526-.738a1.125 1.125 0 01.12-1.45l.773-.773a1.125 1.125 0 011.45-.12l.737.527c.35.25.807.272 1.204.107.397-.165.71-.505.78-.929l.15-.894z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Paramétrage
            </button>
          </div>
        </div>
      </header>

      {/* ── Tab bar ────────────────────────────────────────────────────────── */}
      {tab !== 'settings' && (
        <div className="bg-white border-b border-ansd-mist sticky top-0 z-10 shadow-sm">
          <div className="max-w-5xl mx-auto px-6">
            <div className="flex">
              {MAIN_TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition-all ${
                      active
                        ? 'border-ansd-navy text-ansd-navy bg-ansd-frost/60'
                        : 'border-transparent text-slate-500 hover:text-ansd-blue hover:border-ansd-mist'
                    }`}
                  >
                    <span className={`text-base leading-none ${active ? 'text-ansd-navy' : 'text-slate-300'}`}>
                      {t.step}
                    </span>
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Settings breadcrumb ─────────────────────────────────────────────── */}
      {tab === 'settings' && (
        <div className="bg-white border-b border-ansd-mist">
          <div className="max-w-5xl mx-auto px-6 py-2 flex items-center gap-2 text-xs text-slate-500">
            <svg className="w-3 h-3 text-ansd-sky" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
            </svg>
            <span className="text-ansd-sky font-medium">Générateur DSD</span>
            <span className="text-slate-300">/</span>
            <span className="text-ansd-navy font-semibold">Paramétrage</span>
          </div>
        </div>
      )}

      {/* ── Content ────────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8">
        <div className="bg-white rounded-2xl shadow-sm border border-ansd-mist/60 p-8">
          {tab === 'import'     && <TabImport      onApplied={() => setTab('meta')} />}
          {tab === 'meta'       && <TabMeta         onNext={() => setTab('components')} />}
          {tab === 'components' && <TabComponents   onNext={() => setTab('codelists')}  onBack={() => setTab('meta')} />}
          {tab === 'codelists'  && <TabCodelists    onNext={() => setTab('export')}     onBack={() => setTab('components')} />}
          {tab === 'export'     && <TabExport       onBack={() => setTab('codelists')} />}
          {tab === 'settings'   && <TabSettings     onBack={() => setTab('export')} />}
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="py-4 text-center text-[11px] text-ansd-sky/60 tracking-wide">
        DSD Generator · SDMX-ML 2.1
      </footer>
    </div>
  );
}
