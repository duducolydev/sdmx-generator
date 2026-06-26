// M6: registry connector interface — reuse vs create artefacts
import type { Codelist, ConceptScheme } from '../model/types';

export interface RegistryConnector {
  findCodelist(id: string, agencyID: string): Promise<Codelist | null>;
  findConceptScheme(id: string, agencyID: string): Promise<ConceptScheme | null>;
}
