import type { DataStructureDefinition, Codelist, ConceptScheme } from '../model/types';
import { parseUrn } from '../model/urn';

export type Severity = 'error' | 'warning';

export interface ValidationIssue {
  severity: Severity;
  code: string;
  message: string;
  field?: string;
}

export interface ValidationContext {
  dsd: DataStructureDefinition;
  codelists: Codelist[];
  conceptSchemes: ConceptScheme[];
}

export function validate(ctx: ValidationContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { dsd, codelists, conceptSchemes } = ctx;

  // ── 1. Complétude
  if (dsd.dimensionList.length === 0 && !dsd.timeDimension) {
    issues.push({
      severity: 'error',
      code: 'NO_DIMENSION',
      message: 'Le DSD doit contenir au moins une dimension (régulière ou temporelle).',
    });
  }

  // ── 2. Unicité des IDs
  interface CompRef { id: string; kind: string; }
  const allComps: CompRef[] = [
    ...dsd.dimensionList.map((d) => ({ id: d.id, kind: 'Dimension' })),
    ...(dsd.timeDimension ? [{ id: dsd.timeDimension.id, kind: 'TimeDimension' }] : []),
    { id: dsd.measureList.id, kind: 'PrimaryMeasure' },
    ...dsd.attributeList.map((a) => ({ id: a.id, kind: 'Attribute' })),
  ];

  const seenIds = new Map<string, string>();
  for (const { id, kind } of allComps) {
    const prior = seenIds.get(id);
    if (prior) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_ID',
        message: `ID « ${id} » utilisé à la fois par ${prior} et ${kind}.`,
        field: id,
      });
    } else {
      seenIds.set(id, kind);
    }
  }

  // ── 3. Format des IDs SDMX (doit commencer par lettre ou _)
  const SDMX_ID = /^[A-Za-z_][A-Za-z0-9_]*$/;
  for (const { id, kind } of allComps) {
    if (!SDMX_ID.test(id)) {
      issues.push({
        severity: 'error',
        code: 'INVALID_ID_FORMAT',
        message: `ID « ${id} » (${kind}) invalide : doit commencer par une lettre ou _ et ne contenir que A-Z, 0-9, _.`,
        field: id,
      });
    }
  }

  // ── 4. Résolution des concepts (conceptIdentity → concept dans le CS)
  const conceptIdSet = new Set(
    conceptSchemes.flatMap((cs) => cs.concepts.map((c) => c.id)),
  );

  const checkConcept = (compId: string, urn: string, kind: string) => {
    try {
      const { itemId } = parseUrn(urn);
      if (itemId && !conceptIdSet.has(itemId)) {
        issues.push({
          severity: 'warning',
          code: 'UNRESOLVED_CONCEPT',
          message: `Concept « ${itemId} » (${kind} ${compId}) absent du ConceptScheme.`,
          field: compId,
        });
      }
    } catch {
      issues.push({
        severity: 'warning',
        code: 'MALFORMED_URN',
        message: `URN de conceptIdentity invalide pour ${kind} « ${compId} ».`,
        field: compId,
      });
    }
  };

  dsd.dimensionList.forEach((d) => checkConcept(d.id, d.conceptIdentity, 'Dimension'));
  if (dsd.timeDimension) {
    checkConcept(dsd.timeDimension.id, dsd.timeDimension.conceptIdentity, 'TimeDimension');
  }
  checkConcept(dsd.measureList.id, dsd.measureList.conceptIdentity, 'PrimaryMeasure');
  dsd.attributeList.forEach((a) => checkConcept(a.id, a.conceptIdentity, 'Attribute'));

  // ── 5. Résolution des codelists (localRepresentation.urn → codelist connue)
  const clIdSet = new Set(codelists.map((cl) => cl.id));

  const checkCodelist = (compId: string, urn: string, kind: string) => {
    try {
      const { id } = parseUrn(urn);
      if (!clIdSet.has(id)) {
        issues.push({
          severity: 'warning',
          code: 'UNRESOLVED_CODELIST',
          message: `Codelist « ${id} » (${kind} ${compId}) non trouvée.`,
          field: compId,
        });
      }
    } catch {
      // URN malformed already flagged above
    }
  };

  for (const d of dsd.dimensionList) {
    if (d.localRepresentation.kind === 'codelist') {
      checkCodelist(d.id, d.localRepresentation.urn, 'Dimension');
    }
  }
  for (const a of dsd.attributeList) {
    if (a.localRepresentation.kind === 'codelist') {
      checkCodelist(a.id, a.localRepresentation.urn, 'Attribute');
    }
  }

  // ── 6. Cohérence des attributeRelationship (dimension refs doivent exister)
  const dimIdSet = new Set([
    ...dsd.dimensionList.map((d) => d.id),
    ...(dsd.timeDimension ? [dsd.timeDimension.id] : []),
  ]);

  for (const a of dsd.attributeList) {
    if (a.attributeRelationship.kind === 'dimensions') {
      for (const dimRef of a.attributeRelationship.dimensionIds) {
        if (!dimIdSet.has(dimRef)) {
          issues.push({
            severity: 'error',
            code: 'INVALID_ATTR_REL',
            message: `Attribut « ${a.id} » : référence la dimension « ${dimRef} » qui n'existe pas dans le DSD.`,
            field: a.id,
          });
        }
      }
    }
  }

  return issues;
}
