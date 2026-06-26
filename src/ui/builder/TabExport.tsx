import { useState } from 'react';
import { useDsdBuilder } from '../../state/dsdBuilderStore';
import { builderToExport } from '../../core/export/builderAdapter';
import { downloadExcel } from '../../core/export/excel';
import { serialize } from '../../core/serialize/sdmxml21';

interface Props { onBack: () => void; }

export function TabExport({ onBack }: Props) {
  const state = useDsdBuilder();
  const { meta, components, datasetName, dataflowName, dataflowNameFr, dataflowNameEn, setExportMeta } = state;
  const [last, setLast] = useState<'xlsx' | 'xml' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effDataset  = datasetName  || `${meta.dsdId}_DATA`;
  const effDataflow = dataflowName || `DF_${meta.dsdId}`;

  const { tidyRows, importFormat, wideTimeCols } = state;
  const dimCount  = components.filter((c) => c.role === 'DIM'      && c.sdmxId).length;
  const attrCount = components.filter((c) => c.role === 'FOOTNOTE' && c.sdmxId).length;
  const clComps   = components.filter((c) => (c.role === 'DIM' || c.role === 'FOOTNOTE') && c.hasCodelist && c.sdmxId);

  const handleExcel = () => {
    setError(null);
    try {
      const input = builderToExport(state);
      downloadExcel(input, `${meta.dsdId}_v${meta.version}.xlsx`);
      setLast('xlsx');
    } catch (e) {
      setError(String(e));
    }
  };

  const handleXml = () => {
    setError(null);
    try {
      const input = builderToExport(state);
      const xml = serialize({ dsd: input.dsd, codelists: input.codelists, conceptSchemes: [input.conceptScheme] });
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
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Export & nommage</h2>
        <p className="text-sm text-gray-500 mt-1">
          Personnalisez les noms des feuilles, puis téléchargez le classeur. Il ne restera plus qu'à saisir les données.
        </p>
      </div>

      {/* Naming */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
        <p className="font-medium text-gray-800 text-sm">Noms des feuilles & dataflow</p>
        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-gray-600">Feuille données (DATASET)</span>
            <input
              type="text"
              value={datasetName}
              placeholder={effDataset}
              onChange={(e) => setExportMeta({ datasetName: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-xs text-gray-400">Par défaut : {meta.dsdId}_DATA</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-gray-600">Feuille dataflow (DATAFLOW)</span>
            <input
              type="text"
              value={dataflowName}
              placeholder={effDataflow}
              onChange={(e) => setExportMeta({ dataflowName: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-xs text-gray-400">Par défaut : DF_{meta.dsdId}</span>
          </label>
          <label className="flex flex-col gap-1 col-span-2">
            <span className="text-xs font-medium text-gray-600">Intitulé du dataflow (français)</span>
            <input
              type="text"
              value={dataflowNameFr}
              placeholder={meta.nameFr || meta.dsdId}
              onChange={(e) => setExportMeta({ dataflowNameFr: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          <label className="flex flex-col gap-1 col-span-2">
            <span className="text-xs font-medium text-gray-600">Intitulé du dataflow (anglais)</span>
            <input
              type="text"
              value={dataflowNameEn}
              placeholder={meta.nameEn || meta.dsdId}
              onChange={(e) => setExportMeta({ dataflowNameEn: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 px-5 py-4 space-y-3">
        <p className="font-medium text-sm text-gray-800">Récapitulatif</p>
        <div className="text-xs text-gray-600 space-y-1">
          <p><span className="font-medium">DSD :</span> <code className="font-mono">{meta.agency}:{meta.dsdId} v{meta.version}</code></p>
          {meta.cubeCategory && <p><span className="font-medium">Catégorie :</span> {meta.cubeCategory}</p>}
          <p><span className="font-medium">Composants :</span> FREQ + {dimCount} dimension{dimCount !== 1 ? 's' : ''} + {attrCount} attribut{attrCount !== 1 ? 's' : ''} + TIME_PERIOD + OBS_VALUE</p>
          <p><span className="font-medium">Codelists :</span> FREQ (standard){clComps.length > 0 ? ` + ${clComps.map((c) => c.sdmxId).join(', ')}` : ''}</p>
          {tidyRows.length > 0 && (
            <p>
              <span className="font-medium">Données importées :</span>{' '}
              {tidyRows.length} observations
              {importFormat === 'wide' && wideTimeCols.length > 0 && (
                <span className="text-gray-400 ml-1">(pivotées depuis format large — {wideTimeCols.join(', ')})</span>
              )}
            </p>
          )}
          {tidyRows.length === 0 && (
            <p className="text-gray-400">Aucune donnée importée — la feuille dataset sera vide (en-têtes seuls).</p>
          )}
        </div>

        <p className="font-medium text-xs text-gray-700 pt-1">Feuilles qui seront générées :</p>
        <ul className="font-mono text-xs text-gray-500 space-y-0.5 list-disc list-inside">
          <li>métadonnées</li>
          <li>STRUCTURE</li>
          <li>FREQ</li>
          {clComps.map((c) => <li key={c.uid}>{c.sdmxId}</li>)}
          <li>{effDataset} <span className="font-sans text-gray-400">(en-têtes — à remplir)</span></li>
          <li>{effDataflow}</li>
        </ul>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-5 py-3 text-red-700 text-sm">
          ✗ Erreur : {error}
        </div>
      )}

      {/* Success feedback */}
      {last && !error && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-5 py-3 text-green-800 text-sm font-medium">
          ✓ Téléchargé : {meta.dsdId}_v{meta.version}.{last}
        </div>
      )}

      {/* Download buttons */}
      <div className="space-y-3">
        <button
          onClick={handleExcel}
          className="w-full py-3.5 rounded-xl bg-green-600 text-white font-semibold text-base hover:bg-green-700 transition-colors shadow-sm"
        >
          ↓ Télécharger classeur Excel (.xlsx)
        </button>
        <button
          onClick={handleXml}
          className="w-full py-2.5 rounded-xl border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
        >
          ↓ Télécharger SDMX-ML 2.1 (.xml)
        </button>
      </div>

      <div className="flex justify-start pt-2">
        <button onClick={onBack} className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm transition-colors">
          ← Codelists
        </button>
      </div>
    </div>
  );
}
