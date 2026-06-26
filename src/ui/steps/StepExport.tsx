import { useState } from 'react';
import { useWizardStore } from '../../state/wizardStore';
import { serialize } from '../../core/serialize/sdmxml21';
import { downloadExcel } from '../../core/export/excel';

type LastDownload = 'xlsx' | 'xml' | null;

export function StepExport() {
  const { dsd, codelists, conceptScheme, meta, tidy, configs, setStep, reset } = useWizardStore();
  const [last, setLast] = useState<LastDownload>(null);

  const handleExcel = () => {
    if (!dsd || !conceptScheme) return;
    downloadExcel(
      { dsd, codelists, conceptScheme, tidyRows: tidy?.rows ?? [], configs, cubeCategory: meta.cubeCategory },
      `${meta.dsdId}_v${meta.version}.xlsx`,
    );
    setLast('xlsx');
  };

  const handleXml = () => {
    if (!dsd || !conceptScheme) return;
    const xml = serialize({ dsd, codelists, conceptSchemes: [conceptScheme] });
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meta.dsdId}_v${meta.version}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setLast('xml');
  };

  const ready = !!(dsd && conceptScheme);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-800">7 — Export</h2>

      {ready ? (
        <div className="space-y-4">
          {/* DSD summary */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-5 py-4 text-sm space-y-1">
            <p>
              <span className="font-medium text-gray-700">DSD :</span>{' '}
              {meta.agency}:{meta.dsdId} v{meta.version}
            </p>
            <p>
              <span className="font-medium text-gray-700">Dimensions :</span>{' '}
              {dsd.dimensionList.length} régulière{dsd.dimensionList.length !== 1 ? 's' : ''}
              {dsd.timeDimension ? ' + 1 temporelle' : ''}
            </p>
            <p>
              <span className="font-medium text-gray-700">Mesure :</span> {dsd.measureList.id}
            </p>
            {dsd.attributeList.length > 0 && (
              <p>
                <span className="font-medium text-gray-700">Attributs :</span>{' '}
                {dsd.attributeList.length}
              </p>
            )}
            {codelists.length > 0 && (
              <p>
                <span className="font-medium text-gray-700">Codelists :</span>{' '}
                {codelists.length} ({codelists.map((cl) => cl.id).join(', ')})
              </p>
            )}
          </div>

          {/* Workbook description */}
          <div className="rounded-lg border border-blue-100 bg-blue-50 px-5 py-3 text-sm text-blue-800 space-y-1">
            <p className="font-medium">Feuilles générées (format M&D Manager) :</p>
            <ul className="list-disc list-inside space-y-0.5 text-blue-700 font-mono text-xs">
              <li>métadonnées</li>
              <li>STRUCTURE — CUBE{meta.cubeCategory ? ' / CUBE_CATEGORY' : ''} / FREQ / DIM / FOOTNOTE / TIME / VALUE / DATASET / DATAFLOW</li>
              <li>FREQ — codes standard (A/S/Q/M/W/D/H…)</li>
              {codelists.map((cl) => {
                const compId = cl.id.replace(/^CL_/, '');
                return (
                  <li key={cl.id}>{compId} — {cl.codes.length} code{cl.codes.length !== 1 ? 's' : ''} (alias)</li>
                );
              })}
              <li>{dsd.id}_DATA — données tidy (une ligne par observation)</li>
              <li>DF_{dsd.id}</li>
            </ul>
          </div>

          {/* Download feedback */}
          {last && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-5 py-3 text-green-800 text-sm font-medium">
              ✓ Téléchargé : {meta.dsdId}_v{meta.version}.{last}
            </div>
          )}

          {/* Primary: Excel */}
          <button
            onClick={handleExcel}
            className="w-full py-3 rounded-lg bg-green-600 text-white font-semibold text-base hover:bg-green-700 transition-colors"
          >
            ↓ Télécharger classeur Excel (.xlsx)
          </button>

          {/* Secondary: XML */}
          <button
            onClick={handleXml}
            className="w-full py-2 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
          >
            ↓ Télécharger SDMX-ML 2.1 (.xml)
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">
          Aucun modèle DSD disponible. Revenez à l'étape Configuration.
        </p>
      )}

      <div className="flex justify-between pt-2">
        <button
          onClick={() => setStep('validate')}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ← Précédent
        </button>
        <button
          onClick={reset}
          className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Recommencer
        </button>
      </div>
    </div>
  );
}
