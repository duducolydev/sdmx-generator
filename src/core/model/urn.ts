// M1: deterministic URN construction and parsing for SDMX artefacts
export type ArtifactClass =
  | 'DataStructure'
  | 'Codelist'
  | 'ConceptScheme'
  | 'Concept'
  | 'Code';

export interface UrnParts {
  artifactClass: ArtifactClass;
  agencyID: string;
  id: string;
  version: string;
  itemId?: string;
}

const PREFIX = 'urn:sdmx:org.sdmx.infomodel';

const CLASS_PACKAGE: Record<ArtifactClass, string> = {
  DataStructure: 'datastructure',
  Codelist: 'codelist',
  ConceptScheme: 'conceptscheme',
  Concept: 'conceptscheme',
  Code: 'codelist',
};

export function buildUrn(parts: UrnParts): string {
  const pkg = CLASS_PACKAGE[parts.artifactClass];
  const base = `${PREFIX}.${pkg}.${parts.artifactClass}=${parts.agencyID}:${parts.id}(${parts.version})`;
  return parts.itemId ? `${base}.${parts.itemId}` : base;
}

const URN_RE =
  /^urn:sdmx:org\.sdmx\.infomodel\.(\w+)\.(\w+)=([^:]+):([^(]+)\(([^)]+)\)(?:\.(.+))?$/;

export function parseUrn(urn: string): UrnParts {
  const m = URN_RE.exec(urn);
  if (!m) throw new Error(`Invalid SDMX URN: ${urn}`);
  return {
    artifactClass: m[2] as ArtifactClass,
    agencyID: m[3],
    id: m[4],
    version: m[5],
    itemId: m[6],
  };
}
