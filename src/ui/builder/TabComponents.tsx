import { useDsdBuilder } from '../../state/dsdBuilderStore';
import type { BuilderComp } from '../../state/dsdBuilderStore';

interface Props { onNext: () => void; onBack: () => void; }

const ROLE_BADGE: Record<string, string> = {
  FREQ:     'bg-blue-100 text-blue-700',
  DIM:      'bg-indigo-100 text-indigo-700',
  FOOTNOTE: 'bg-amber-100 text-amber-700',
  TIME:     'bg-sky-100 text-sky-700',
  VALUE:    'bg-green-100 text-green-700',
};

function SectionHeader({ label, color }: { label: string; color: string }) {
  return (
    <tr className={`${color}`}>
      <td colSpan={7} className="px-4 py-1.5 text-xs font-bold text-gray-600 uppercase tracking-wider">
        {label}
      </td>
    </tr>
  );
}

function CompRow({ comp }: { comp: BuilderComp }) {
  const { updateComp, removeComp, moveComp } = useDsdBuilder();
  const sanitize = (v: string) => v.toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');

  return (
    <tr className="border-t border-gray-100 hover:bg-gray-50/50">
      {/* Role badge */}
      <td className="px-3 py-2 w-24 shrink-0">
        <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold font-mono ${ROLE_BADGE[comp.role] ?? ''}`}>
          {comp.role}
        </span>
      </td>

      {/* ID SDMX */}
      <td className="px-2 py-1.5 w-36">
        <input
          type="text"
          value={comp.sdmxId}
          placeholder={comp.fixed ? '' : 'ID_SDMX'}
          onChange={(e) => updateComp(comp.uid, { sdmxId: sanitize(e.target.value) })}
          className={`border rounded px-2 py-1 text-xs font-mono w-full focus:outline-none focus:ring-1 focus:ring-blue-400 ${comp.fixed ? 'bg-gray-50 text-gray-500' : ''}`}
        />
      </td>

      {/* Nom FR */}
      <td className="px-2 py-1.5">
        <input
          type="text"
          value={comp.nameFr}
          placeholder="Nom français"
          onChange={(e) => updateComp(comp.uid, { nameFr: e.target.value })}
          className="border rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>

      {/* Nom EN */}
      <td className="px-2 py-1.5">
        <input
          type="text"
          value={comp.nameEn}
          placeholder="English name"
          onChange={(e) => updateComp(comp.uid, { nameEn: e.target.value })}
          className="border rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </td>

      {/* Codelist toggle */}
      <td className="px-2 py-1.5 w-20 text-center">
        {(comp.role === 'DIM' || comp.role === 'FOOTNOTE') && (
          <label className="flex items-center justify-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={comp.hasCodelist}
              onChange={(e) => updateComp(comp.uid, { hasCodelist: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span className="text-xs text-gray-500">Liste</span>
          </label>
        )}
      </td>

      {/* Dimension relation (FOOTNOTE only) */}
      <td className="px-2 py-1.5 w-36">
        {comp.role === 'FOOTNOTE' && (
          <input
            type="text"
            value={comp.dimRelation}
            placeholder="DATASET"
            title="DATASET, ou IDs de dimensions séparés par ; (ex: SEXE;AGE)"
            onChange={(e) => updateComp(comp.uid, { dimRelation: e.target.value.toUpperCase() })}
            className="border rounded px-2 py-1 text-xs font-mono w-full focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
        )}
      </td>

      {/* Actions */}
      <td className="px-2 py-1.5 w-20">
        {comp.fixed ? (
          <span className="text-xs text-gray-300 italic">fixe</span>
        ) : (
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => moveComp(comp.uid, 'up')}
              title="Monter"
              className="px-1.5 py-0.5 text-xs text-gray-400 hover:text-gray-700 rounded hover:bg-gray-100"
            >↑</button>
            <button
              onClick={() => moveComp(comp.uid, 'down')}
              title="Descendre"
              className="px-1.5 py-0.5 text-xs text-gray-400 hover:text-gray-700 rounded hover:bg-gray-100"
            >↓</button>
            <button
              onClick={() => removeComp(comp.uid)}
              title="Supprimer"
              className="px-1.5 py-0.5 text-xs text-red-400 hover:text-red-600 rounded hover:bg-red-50"
            >×</button>
          </div>
        )}
      </td>
    </tr>
  );
}

export function TabComponents({ onNext, onBack }: Props) {
  const { components, addDim, addAttr } = useDsdBuilder();

  const freq     = components.filter((c) => c.role === 'FREQ');
  const dims     = components.filter((c) => c.role === 'DIM');
  const attrs    = components.filter((c) => c.role === 'FOOTNOTE');
  const timeVal  = components.filter((c) => c.role === 'TIME' || c.role === 'VALUE');

  const hasDim = dims.some((c) => c.sdmxId.trim());

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Composants du DSD</h2>
        <p className="text-sm text-gray-500 mt-1">
          Définissez les dimensions, attributs et mesures. Les composants FREQ, TIME_PERIOD et OBS_VALUE sont toujours présents.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <table className="min-w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 w-24">Rôle</th>
              <th className="px-2 py-2.5 text-left text-xs font-semibold text-gray-500 w-36">ID SDMX</th>
              <th className="px-2 py-2.5 text-left text-xs font-semibold text-gray-500">Nom français</th>
              <th className="px-2 py-2.5 text-left text-xs font-semibold text-gray-500">Nom anglais</th>
              <th className="px-2 py-2.5 text-center text-xs font-semibold text-gray-500 w-20">Codelist</th>
              <th className="px-2 py-2.5 text-left text-xs font-semibold text-gray-500 w-36">
                Relation
                <span className="text-gray-400 font-normal ml-1">(FOOTNOTE)</span>
              </th>
              <th className="px-2 py-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {/* ── Fréquence */}
            <SectionHeader label="Fréquence" color="bg-blue-50/40" />
            {freq.map((c) => <CompRow key={c.uid} comp={c} />)}

            {/* ── Dimensions */}
            <SectionHeader label="Dimensions" color="bg-indigo-50/40" />
            {dims.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-2 text-xs text-gray-400 italic">
                  Aucune dimension — cliquez sur "+ Ajouter une dimension"
                </td>
              </tr>
            )}
            {dims.map((c) => <CompRow key={c.uid} comp={c} />)}
            <tr>
              <td colSpan={7} className="px-3 py-2 border-t border-dashed border-gray-200">
                <button
                  onClick={addDim}
                  className="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                >
                  <span className="text-base leading-none font-bold">+</span> Ajouter une dimension (DIM)
                </button>
              </td>
            </tr>

            {/* ── Attributs / FOOTNOTE */}
            <SectionHeader label="Attributs / FOOTNOTE" color="bg-amber-50/40" />
            {attrs.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-2 text-xs text-gray-400 italic">
                  Aucun attribut
                </td>
              </tr>
            )}
            {attrs.map((c) => <CompRow key={c.uid} comp={c} />)}
            <tr>
              <td colSpan={7} className="px-3 py-2 border-t border-dashed border-gray-200">
                <button
                  onClick={addAttr}
                  className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-800 font-medium"
                >
                  <span className="text-base leading-none font-bold">+</span> Ajouter un attribut (FOOTNOTE)
                </button>
              </td>
            </tr>

            {/* ── Temps & Valeur */}
            <SectionHeader label="Temps & Valeur" color="bg-gray-50" />
            {timeVal.map((c) => <CompRow key={c.uid} comp={c} />)}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-400">
        <strong>Relation (FOOTNOTE)</strong> : <code className="bg-gray-100 px-1 rounded">DATASET</code> = niveau jeu de données,
        <code className="bg-gray-100 px-1 rounded ml-1">SEXE;AGE</code> = lié à ces dimensions,
        vide = niveau observation.
      </p>

      <div className="flex justify-between">
        <button onClick={onBack} className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm transition-colors">
          ← Métadonnées
        </button>
        <button
          onClick={onNext}
          disabled={!hasDim}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium text-sm disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Codelists →
        </button>
      </div>
    </div>
  );
}
