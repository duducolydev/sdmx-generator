// Stub: SDMX-ML 3.0 serializer — same interface, raises "not implemented" in v1
// Exists to prove the architecture does not block a future 3.0 adapter.
import type { SerializeInput } from './sdmxml21';

export function serialize(_input: SerializeInput): string {
  throw new Error('SDMX-ML 3.0 serialization is out of scope for v1');
}
