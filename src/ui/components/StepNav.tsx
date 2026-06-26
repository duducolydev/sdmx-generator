import type { WizardStep } from '../../state/wizardStore';

const STEPS: { id: WizardStep; label: string }[] = [
  { id: 'import', label: 'Import' },
  { id: 'shape', label: 'Forme' },
  { id: 'review', label: 'Révision' },
  { id: 'configure', label: 'Configuration' },
  { id: 'registry', label: 'Registre' },
  { id: 'validate', label: 'Validation' },
  { id: 'export', label: 'Export' },
];

interface Props {
  current: WizardStep;
}

export function StepNav({ current }: Props) {
  const currentIdx = STEPS.findIndex((s) => s.id === current);

  return (
    <nav className="flex items-center gap-0 overflow-x-auto">
      {STEPS.map((s, idx) => {
        const done = idx < currentIdx;
        const active = idx === currentIdx;

        return (
          <div key={s.id} className="flex items-center">
            <div className="flex flex-col items-center px-3 py-2 min-w-0">
              <span
                className={[
                  'flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold mb-1',
                  done
                    ? 'bg-green-500 text-white'
                    : active
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-500',
                ].join(' ')}
              >
                {done ? '✓' : idx + 1}
              </span>
              <span
                className={[
                  'text-xs whitespace-nowrap',
                  active ? 'font-semibold text-blue-700' : done ? 'text-green-700' : 'text-gray-400',
                ].join(' ')}
              >
                {s.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={['h-px w-6 flex-shrink-0', done ? 'bg-green-400' : 'bg-gray-200'].join(' ')}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
