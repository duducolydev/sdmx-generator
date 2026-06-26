import { useWizardStore } from '../../state/wizardStore';
import { validate, type ValidationIssue } from '../../core/validate/structural';

function IssueRow({ issue }: { issue: ValidationIssue }) {
  const isError = issue.severity === 'error';
  return (
    <div
      className={`flex items-start gap-3 rounded-md px-4 py-3 text-sm ${
        isError ? 'bg-red-50 text-red-800' : 'bg-yellow-50 text-yellow-800'
      }`}
    >
      <span className="mt-0.5 shrink-0 font-bold">{isError ? '✗' : '⚠'}</span>
      <div>
        <span className="font-medium">[{issue.code}]</span> {issue.message}
      </div>
    </div>
  );
}

export function StepValidate() {
  const { dsd, codelists, conceptScheme, setStep } = useWizardStore();

  if (!dsd || !conceptScheme) {
    return (
      <div className="space-y-6">
        <h2 className="text-xl font-semibold text-gray-800">6 — Validation</h2>
        <p className="text-gray-500 text-sm">
          Aucun modèle DSD en mémoire. Revenez à l'étape Configuration.
        </p>
        <div className="flex justify-between pt-2">
          <button
            onClick={() => setStep('registry')}
            className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
          >
            ← Précédent
          </button>
        </div>
      </div>
    );
  }

  const issues = validate({ dsd, codelists, conceptSchemes: [conceptScheme] });
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const canProceed = errors.length === 0;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">6 — Validation</h2>

      {issues.length === 0 && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-5 py-4 text-green-800 font-medium">
          ✓ DSD valide — aucune erreur détectée.
        </div>
      )}

      {errors.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-red-700">
            {errors.length} erreur{errors.length > 1 ? 's' : ''} bloquante{errors.length > 1 ? 's' : ''}
          </p>
          {errors.map((e, i) => (
            <IssueRow key={i} issue={e} />
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-yellow-700">
            {warnings.length} avertissement{warnings.length > 1 ? 's' : ''}
          </p>
          {warnings.map((w, i) => (
            <IssueRow key={i} issue={w} />
          ))}
        </div>
      )}

      <div className="flex justify-between pt-2">
        <button
          onClick={() => setStep('registry')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ← Précédent
        </button>
        <button
          onClick={() => setStep('export')}
          disabled={!canProceed}
          className={`px-5 py-2 rounded-lg font-medium transition-colors ${
            canProceed
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
        >
          Suivant →
        </button>
      </div>
    </div>
  );
}
