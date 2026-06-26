// M6: REST adapter for SDMX registry (SDMX REST API)
import type { RegistryConnector } from './types';
import type { Codelist, ConceptScheme } from '../model/types';

export class RestRegistryConnector implements RegistryConnector {
  constructor(_baseUrl: string) {}

  findCodelist(_id: string, _agencyID: string): Promise<Codelist | null> {
    return Promise.reject(new Error('Not implemented — M6'));
  }

  findConceptScheme(_id: string, _agencyID: string): Promise<ConceptScheme | null> {
    return Promise.reject(new Error('Not implemented — M6'));
  }
}
