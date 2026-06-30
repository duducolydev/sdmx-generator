import { useWizardStore } from '../../state/wizardStore';
import type { SdmxRole } from '../../core/detection/classify';
import { effectiveRole } from '../../core/model/build';

const ROLE_OPTIONS: { value: SdmxRole; label: string }[] = [
  { value: 'TimeDimension', label: 'Dimension-temps' },
  { value: 'Dimension', label: 'Dimension' },
  { value: 'PrimaryMeasure', label: 'Mesure principale' },
  { value: 'Attribute', label: 'Attribut' },
  { value: 'Flag', label: 'Flag qualité' },
  { value: 'Label (codelist)', label: 'Libellé de codelist' },
];

const ROLE_BADGE: Record<SdmxRole, string> = {
  TimeDimension: 'bg-blue-100 text-blue-800',
  Dimension: 'bg-indigo-100 text-indigo-800',
  PrimaryMeasure: 'bg-green-100 text-green-800',
  Attribute: 'bg-amber-100 text-amber-800',
  Flag: 'bg-rose-100 text-rose-700',
  'Label (codelist)': 'bg-gray-100 text-gray-500',
};

function scoreBadge(score: number) {
  if (score >= 0.8) return 'bg-green-100 text-green-800';
  if (score >= 0.6) return 'bg-blue-100 text-blue-800';
  if (score >= 0.4) return 'bg-yellow-100 text-yellow-800';
  return 'bg-red-100 text-red-800';
}

export function StepReview() {
  const store = useWizardStore();
  const { analysisResult, overrides } = store;

  if (!analysisResult) {
    return <p className="text-gray-500">Veuillez d'abord compléter l'étape 2.</p>;
  }

  const { results } = analysisResult;

  const countRole = (r: SdmxRole) =>
    results.filter((c) => effectiveRole(c.column, analysisResult, overrides) === r).length;

  const conflictCount = results.filter((r) => r.conflict).length;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">3 — Révision des suggestions</h2>

      {/* Summary */}
      <div className="flex flex-wrap gap-3 text-sm">
        {([
          ['Dimension-temps', 'TimeDimension', 'blue'],
          ['Dimensions', 'Dimension', 'indigo'],
          ['Mesure', 'PrimaryMeasure', 'green'],
          ['Attributs', 'Attribute', 'amber'],
        ] as [string, SdmxRole, string][]).map(([label, role, color]) => (
          <span key={role} className={`px-3 py-1 rounded-full bg-${color}-50 text-${color}-700 border border-${color}-100`}>
            {countRole(role)} {label}
          </span>
        ))}
        {conflictCount > 0 && (
          <span className="px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-100">
            ⚠ {conflictCount} à trancher
          </span>
        )}
      </div>

      {/* Grid */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-gray-600">Colonne</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-600 w-48">Rôle</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-600 w-20">Score</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-600">Justification</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const role = effectiveRole(r.column, analysisResult, overrides);
              const isOverridden = overrides.some((o) => o.column === r.column);

              return (
                <tr
                  key={r.column}
                  className={[
                    'border-b last:border-0',
                    r.conflict && !isOverridden ? 'bg-orange-50' : 'odd:bg-white even:bg-gray-50',
                  ].join(' ')}
                >
                  {/* Column name */}
                  <td className="px-4 py-3 font-mono font-semibold text-gray-800">
                    {r.column}
                    {r.conflict && !isOverridden && (
                      <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">
                        à trancher
                      </span>
                    )}
                    {isOverridden && (
                      <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                        modifié
                      </span>
                    )}
                  </td>

                  {/* Role selector */}
                  <td className="px-4 py-3">
                    <select
                      value={role}
                      onChange={(e) => store.setOverride(r.column, e.target.value as SdmxRole)}
                      className={[
                        'text-xs font-medium rounded px-2 py-1 border-0 cursor-pointer w-full',
                        ROLE_BADGE[role],
                      ].join(' ')}
                    >
                      {ROLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </td>

                  {/* Score */}
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold rounded px-2 py-0.5 ${scoreBadge(r.top.score)}`}>
                      {Math.round(r.top.score * 100)} %
                    </span>
                  </td>

                  {/* Justification */}
                  <td className="px-4 py-3 text-gray-600 text-xs leading-relaxed">
                    {r.top.reason}
                    {r.suggestions.length > 1 && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-gray-400 hover:text-gray-600">
                          autres suggestions
                        </summary>
                        <ul className="mt-1 space-y-0.5 pl-2 border-l border-gray-200">
                          {r.suggestions.slice(1).map((s) => (
                            <li key={s.role} className="text-gray-500">
                              <span className={`text-xs font-medium px-1.5 py-0.5 rounded mr-1 ${ROLE_BADGE[s.role]}`}>
                                {ROLE_OPTIONS.find((o) => o.value === s.role)?.label ?? s.role}
                              </span>
                              {Math.round(s.score * 100)} % — {s.reason}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between pt-2">
        <button
          onClick={() => store.setStep('shape')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ← Précédent
        </button>
        <button
          onClick={() => store.setStep('configure')}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
        >
          Suivant →
        </button>
      </div>
    </div>
  );
}
