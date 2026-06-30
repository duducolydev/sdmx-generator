import { useWizardStore } from '../../state/wizardStore';
import type { ComponentConfig, DsdMetadata } from '../../state/wizardStore';
import { buildDsd, effectiveRole } from '../../core/model/build';
import type { SdmxRole } from '../../core/detection/classify';

const ROLE_LABEL: Record<SdmxRole, string> = {
  TimeDimension: 'Dimension-temps',
  Dimension: 'Dimension',
  PrimaryMeasure: 'Mesure principale',
  Attribute: 'Attribut',
  Flag: 'Flag qualité',
  'Label (codelist)': 'Libellé de codelist',
};

const ROLE_HEADER_COLOR: Record<SdmxRole, string> = {
  TimeDimension: 'bg-blue-50 border-blue-200 text-blue-800',
  Dimension: 'bg-indigo-50 border-indigo-200 text-indigo-800',
  PrimaryMeasure: 'bg-green-50 border-green-200 text-green-800',
  Attribute: 'bg-amber-50 border-amber-200 text-amber-800',
  Flag: 'bg-rose-50 border-rose-200 text-rose-700',
  'Label (codelist)': 'bg-gray-50 border-gray-200 text-gray-500',
};

const ACTIVE_ROLES: SdmxRole[] = ['TimeDimension', 'Dimension', 'PrimaryMeasure', 'Attribute', 'Flag'];

export function StepConfigure() {
  const store = useWizardStore();
  const { analysisResult, overrides, configs, meta, tidy, dsd } = store;

  if (!analysisResult || !tidy) {
    return <p className="text-gray-500">Veuillez d'abord compléter l'étape 3.</p>;
  }

  const colsByRole = (role: SdmxRole) =>
    analysisResult.results
      .map((r) => r.column)
      .filter((c) => effectiveRole(c, analysisResult, overrides) === role);

  const cfg = (column: string): ComponentConfig =>
    configs.find((c) => c.column === column) ?? {
      column,
      id: column,
      nameFr: column,
      nameEn: column,
    };

  const update = (column: string, patch: Partial<ComponentConfig>) => {
    const current = cfg(column);
    store.setConfig({ ...current, ...patch });
  };

  const handleBuild = () => {
    try {
      const output = buildDsd({
        rows: tidy.rows,
        analysis: analysisResult,
        overrides,
        configs,
        meta,
      });
      store.setModel(output.dsd, output.codelists, output.conceptScheme);
    } catch (e) {
      alert(`Erreur lors de la construction du modèle : ${String(e)}`);
    }
  };

  const updateMeta = (patch: Partial<DsdMetadata>) => store.setMeta({ ...meta, ...patch });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">4 — Configuration des composants</h2>

      {/* DSD Metadata */}
      <div className="rounded-lg border border-gray-200 p-4">
        <p className="font-medium text-gray-800 mb-3">Métadonnées du DSD</p>
        <div className="flex flex-wrap gap-4">
          {(
            [
              ['Agence', 'agency', 'w-28'],
              ['Identifiant DSD', 'dsdId', 'w-32'],
              ['Version', 'version', 'w-20'],
              ['Catégorie (CUBE_CATEGORY)', 'cubeCategory', 'w-28'],
            ] as [string, keyof DsdMetadata, string][]
          ).map(([label, key, w]) => (
            <label key={key} className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {label}
              <input
                type="text"
                value={meta[key] ?? ''}
                onChange={(e) => updateMeta({ [key]: e.target.value || undefined })}
                className={`border rounded px-2 py-1.5 text-sm font-mono ${w}`}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Components by role */}
      {ACTIVE_ROLES.map((role) => {
        const cols = colsByRole(role);
        if (cols.length === 0) return null;
        return (
          <div key={role} className={`rounded-lg border p-4 ${ROLE_HEADER_COLOR[role]}`}>
            <p className="font-semibold mb-3">{ROLE_LABEL[role]}</p>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm bg-white rounded-md overflow-hidden">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Colonne source</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">ID SDMX</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Nom FR</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Nom EN</th>
                    {role === 'Dimension' && (
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 w-20">Position</th>
                    )}
                    {role === 'Attribute' && (
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 w-32">Statut</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {cols.map((col, idx) => {
                    const c = cfg(col);
                    return (
                      <tr key={col} className="border-t">
                        <td className="px-3 py-2 font-mono text-gray-500 text-xs">{col}</td>
                        <td className="px-3 py-2">
                          <input
                            type="text" value={c.id}
                            onChange={(e) => update(col, { id: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
                            className="border rounded px-2 py-1 text-xs font-mono w-full"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text" value={c.nameFr}
                            onChange={(e) => update(col, { nameFr: e.target.value })}
                            className="border rounded px-2 py-1 text-xs w-full"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text" value={c.nameEn}
                            onChange={(e) => update(col, { nameEn: e.target.value })}
                            className="border rounded px-2 py-1 text-xs w-full"
                          />
                        </td>
                        {role === 'Dimension' && (
                          <td className="px-3 py-2">
                            <input
                              type="number" min={1} value={c.position ?? idx + 1}
                              onChange={(e) => update(col, { position: parseInt(e.target.value, 10) || idx + 1 })}
                              className="border rounded px-2 py-1 text-xs w-16"
                            />
                          </td>
                        )}
                        {role === 'Attribute' && (
                          <td className="px-3 py-2">
                            <select
                              value={c.assignmentStatus ?? 'Conditional'}
                              onChange={(e) => update(col, { assignmentStatus: e.target.value as 'Mandatory' | 'Conditional' })}
                              className="border rounded px-2 py-1 text-xs"
                            >
                              <option value="Mandatory">Mandatory</option>
                              <option value="Conditional">Conditional</option>
                            </select>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* Build button */}
      <div className="flex justify-center">
        <button
          onClick={handleBuild}
          className="px-8 py-3 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-colors shadow"
        >
          Construire le modèle DSD
        </button>
      </div>

      {/* Model summary */}
      {dsd && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-2">
          <p className="font-semibold text-green-800">✓ Modèle DSD construit en mémoire</p>
          <ul className="text-sm text-green-700 space-y-1">
            <li>
              <strong>{dsd.dimensionList.length}</strong> dimension(s) :{' '}
              {dsd.dimensionList.map((d) => d.id).join(', ')}
            </li>
            {dsd.timeDimension && (
              <li>Dimension-temps : <strong>{dsd.timeDimension.id}</strong></li>
            )}
            <li>Mesure principale : <strong>{dsd.measureList.id}</strong></li>
            <li><strong>{dsd.attributeList.length}</strong> attribut(s)</li>
          </ul>
        </div>
      )}

      <div className="flex justify-between pt-2">
        <button
          onClick={() => store.setStep('review')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ← Précédent
        </button>
        <button
          disabled={!dsd}
          onClick={() => store.setStep('registry')}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Suivant →
        </button>
      </div>
    </div>
  );
}
