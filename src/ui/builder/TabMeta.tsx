import { useDsdBuilder } from '../../state/dsdBuilderStore';
import type { DsdBuilderMeta } from '../../state/dsdBuilderStore';

interface Props { onNext: () => void; }

const FIELDS: [string, keyof DsdBuilderMeta, string, string][] = [
  ['Agence *',                  'agency',       'w-36', 'Ex : ANSD'],
  ['Identifiant DSD *',         'dsdId',        'w-44', 'Ex : SN_POP'],
  ['Version *',                 'version',      'w-24', '1.0'],
  ['Nom (français)',             'nameFr',       'w-80', 'Ex : Données de population du Sénégal'],
  ['Nom (anglais)',              'nameEn',       'w-80', 'Ex : Population data for Senegal'],
  ['Catégorie (CUBE_CATEGORY)', 'cubeCategory', 'w-44', 'Ex : BSSEC (optionnel)'],
];

export function TabMeta({ onNext }: Props) {
  const { meta, setMeta } = useDsdBuilder();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Métadonnées du DSD</h2>
        <p className="text-sm text-gray-500 mt-1">
          Ces informations identifient le DSD dans le registre SDMX.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
        {FIELDS.map(([label, key, w, placeholder]) => (
          <div key={key} className="flex items-center gap-4 px-5 py-3">
            <label className="w-56 text-sm font-medium text-gray-700 shrink-0">{label}</label>
            <input
              type="text"
              value={meta[key]}
              placeholder={placeholder}
              onChange={(e) => setMeta({ [key]: e.target.value })}
              className={`border rounded-lg px-3 py-2 text-sm font-mono ${w} focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
            />
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          onClick={onNext}
          disabled={!meta.agency || !meta.dsdId || !meta.version}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium text-sm disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Composants →
        </button>
      </div>
    </div>
  );
}
