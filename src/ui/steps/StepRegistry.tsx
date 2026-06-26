import { useWizardStore } from '../../state/wizardStore';

export function StepRegistry() {
  const store = useWizardStore();
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">5 — Réutilisation depuis un registre</h2>
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center text-gray-500">
        <p className="text-lg">Disponible en M6</p>
        <p className="text-sm mt-2">Connexion au registre SDMX REST pour réutiliser CL_FREQ, zones ISO, etc.</p>
      </div>
      <div className="flex justify-between pt-2">
        <button onClick={() => store.setStep('configure')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors">
          ← Précédent
        </button>
        <button onClick={() => store.setStep('validate')}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors">
          Suivant →
        </button>
      </div>
    </div>
  );
}
