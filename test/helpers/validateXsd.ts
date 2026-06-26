import { spawnSync } from 'child_process';
import { writeFileSync, unlinkSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { tmpdir } from 'os';

const SCHEMA = resolve(process.cwd(), 'schemas', 'sdmx-2.1', 'SDMXMessage.xsd');

export interface XsdResult {
  valid: boolean;
  error: string;
}

export function validateSdmxXml(xml: string): XsdResult {
  if (!existsSync(SCHEMA)) {
    throw new Error(`XSD schemas not found at ${SCHEMA}. Vendor them first.`);
  }

  const tmp = join(tmpdir(), `sdmx_${Date.now()}.xml`);
  try {
    writeFileSync(tmp, xml, 'utf-8');
    const r = spawnSync('xmllint', ['--schema', SCHEMA, '--noout', tmp], {
      encoding: 'utf-8',
      timeout: 30_000,
    });
    if (r.status === 0) return { valid: true, error: '' };
    return { valid: false, error: (r.stderr ?? r.stdout ?? '').trim() };
  } finally {
    try {
      unlinkSync(tmp);
    } catch {
      // ignore cleanup failure
    }
  }
}
