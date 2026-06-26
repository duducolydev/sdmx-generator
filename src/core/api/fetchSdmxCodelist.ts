/**
 * Fetch and parse a codelist from a SDMX REST endpoint.
 *
 * Supports:
 *   - SDMX-ML 2.1 XML  (Content-Type: application/xml or text/xml)
 *   - SDMX-JSON 1.0    (Content-Type: application/json)
 *
 * The caller is responsible for handling CORS errors — many public registries
 * require a server-side proxy.  Wrap in try/catch at the call site.
 */

export interface SdmxCode {
  id: string;
  nameFr: string;
  nameEn: string;
}

export async function fetchSdmxCodelist(url: string): Promise<SdmxCode[]> {
  const resp = await fetch(url, {
    headers: {
      Accept:
        'application/vnd.sdmx.structure+xml;version=2.1, application/xml;q=0.9, application/json;q=0.8',
    },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} ${resp.statusText}`);

  const ct = resp.headers.get('content-type') ?? '';
  const text = await resp.text();

  if (ct.includes('json')) return parseSdmxJson(text);
  return parseSdmxXml(text);
}

// ─── XML ──────────────────────────────────────────────────────────────────────

function parseSdmxXml(xml: string): SdmxCode[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error(`XML parse error: ${err.textContent?.slice(0, 120)}`);

  const codes: SdmxCode[] = [];
  for (const el of Array.from(doc.querySelectorAll('Code'))) {
    const id = el.getAttribute('id') ?? '';
    if (!id) continue;
    codes.push({
      id,
      nameFr: xmlName(el, 'fr'),
      nameEn: xmlName(el, 'en'),
    });
  }
  return codes;
}

function xmlName(el: Element, lang: string): string {
  // Try xml:lang first, then lang attribute
  for (const child of Array.from(el.children)) {
    const tag = child.localName.toLowerCase();
    if (tag === 'name' || tag === 'description') {
      const l = child.getAttribute('xml:lang') ?? child.getAttribute('lang') ?? '';
      if (l === lang) return child.textContent?.trim() ?? '';
    }
  }
  return '';
}

// ─── JSON (SDMX-JSON 1.0 / 2.0) ──────────────────────────────────────────────

type AnyObj = Record<string, unknown>;

function parseSdmxJson(json: string): SdmxCode[] {
  const data: AnyObj = JSON.parse(json);

  // SDMX-JSON 1.0: data.codelists[] / 2.0 structures.codelists[]
  const cl: AnyObj[] =
    (data?.data as AnyObj)?.codelists as AnyObj[] ??
    (data?.structures as AnyObj)?.codelists as AnyObj[] ??
    [];

  if (!cl.length) return [];

  const codes: AnyObj[] = (cl[0].codes ?? cl[0].Code ?? []) as AnyObj[];

  return codes.map((c) => ({
    id: String(c.id ?? c['@id'] ?? ''),
    nameFr: jsonName(c, 'fr'),
    nameEn: jsonName(c, 'en'),
  }));
}

function jsonName(obj: AnyObj, lang: string): string {
  const ns = obj.names ?? obj.Name ?? obj.name;
  if (typeof ns === 'object' && ns !== null && !Array.isArray(ns)) {
    const m = ns as Record<string, string>;
    return m[lang] ?? '';
  }
  if (Array.isArray(ns)) {
    const n = (ns as AnyObj[]).find((x) => x.lang === lang || x['@lang'] === lang);
    if (n) return String(n['#text'] ?? n.value ?? '');
  }
  return '';
}
