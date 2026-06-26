import { fetchSdmxCodelist, type SdmxCode } from './fetchSdmxCodelist';

export interface CodelistStub {
  agencyID: string;
  id: string;
  version: string;
  nameFr: string;
  nameEn: string;
}

export const KNOWN_REGISTRIES = [
  { label: 'SDMX Global Registry',  url: 'https://registry.sdmx.org/ws/rest' },
  { label: 'OECD',                   url: 'https://sdmx.oecd.org/public/rest' },
  { label: 'BCE / ECB',              url: 'https://sdw-wsrest.ecb.europa.eu/service' },
] as const;

// ── Stub list (no codes, just metadata) ────────────────────────────────────────

export async function listCodelists(baseUrl: string): Promise<CodelistStub[]> {
  const base = baseUrl.replace(/\/$/, '');
  const resp = await fetch(`${base}/codelist?detail=allstubs`, {
    headers: {
      Accept: 'application/vnd.sdmx.structure+json;version=1.0, application/xml;q=0.8',
    },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} — ${resp.statusText}`);
  const ct = resp.headers.get('content-type') ?? '';
  const text = await resp.text();
  return ct.includes('json') ? parseJsonStubs(text) : parseXmlStubs(text);
}

// ── Full codelist fetch (delegates to existing util) ──────────────────────────

export async function fetchFromRegistry(baseUrl: string, stub: CodelistStub): Promise<SdmxCode[]> {
  const base = baseUrl.replace(/\/$/, '');
  const url = `${base}/codelist/${stub.agencyID}/${stub.id}/${stub.version}`;
  return fetchSdmxCodelist(url);
}

// ── XML stubs parser ───────────────────────────────────────────────────────────

function parseXmlStubs(xml: string): CodelistStub[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const stubs: CodelistStub[] = [];

  // Try SDMX-ML 2.1 namespace variants
  const clNodes = [
    ...Array.from(doc.querySelectorAll('Codelist')),
  ];

  for (const node of clNodes) {
    const id       = node.getAttribute('id') ?? '';
    const agencyID = node.getAttribute('agencyID') ?? node.getAttribute('agency') ?? '';
    const version  = node.getAttribute('version') ?? '1.0';
    if (!id) continue;

    const names = Array.from(node.querySelectorAll('Name'));
    const nameFr = names.find((n) => n.getAttribute('xml:lang') === 'fr')?.textContent
                ?? names.find((n) => n.getAttribute('lang') === 'fr')?.textContent
                ?? '';
    const nameEn = names.find((n) => n.getAttribute('xml:lang') === 'en')?.textContent
                ?? names.find((n) => n.getAttribute('lang') === 'en')?.textContent
                ?? names[0]?.textContent ?? id;

    stubs.push({ id, agencyID, version, nameFr, nameEn });
  }

  return stubs;
}

// ── JSON stubs parser (SDMX-JSON 1.0 + 2.0) ───────────────────────────────────

function parseJsonStubs(json: string): CodelistStub[] {
  try {
    const root = JSON.parse(json);
    const lists: unknown[] =
      root?.data?.codelists              // SDMX-JSON 1.0
      ?? root?.Codelists                 // some variant
      ?? root?.data?.structure?.codelists  // alternate path
      ?? [];

    return lists.map((cl: unknown) => {
      const c = cl as Record<string, unknown>;
      const id       = String(c.id ?? '');
      const agencyID = String(c.agencyID ?? c.agencyId ?? '');
      const version  = String(c.version ?? '1.0');

      let nameFr = '';
      let nameEn = String(c.name ?? c.Name ?? id);

      const names = c.names as Record<string, string> | undefined;
      if (names) {
        nameFr = names.fr ?? names.FR ?? '';
        nameEn = names.en ?? names.EN ?? nameEn;
      }

      return { id, agencyID, version, nameFr, nameEn };
    }).filter((s) => s.id);
  } catch {
    return [];
  }
}
