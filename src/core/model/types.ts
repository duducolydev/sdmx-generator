// M1: SDMX information model — no XML, no serialization
export type LangMap = Record<string, string>;

export interface Maintainable {
  agencyID: string;
  id: string;
  version: string;
  names: LangMap;
  descriptions?: LangMap;
}

export type TextType =
  | 'String'
  | 'Integer'
  | 'Double'
  | 'ObservationalTimePeriod'
  | 'BasicTimePeriod';

export interface Facets {
  textType: TextType;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  isSequence?: boolean;
}

export type LocalRepresentation =
  | { kind: 'codelist'; urn: string }
  | { kind: 'facets'; facets: Facets };

export interface Code {
  id: string;
  names: LangMap;
  parent?: string;
}

export interface Codelist extends Maintainable {
  codes: Code[];
}

export interface Concept extends Maintainable {
  // no extra fields required at model level
}

export interface ConceptScheme extends Maintainable {
  concepts: Concept[];
}

export interface Dimension {
  id: string;
  position: number;
  conceptIdentity: string; // URN
  localRepresentation: LocalRepresentation;
}

export interface TimeDimension {
  id: string;
  conceptIdentity: string;
  localRepresentation: { kind: 'facets'; facets: Facets };
}

export interface PrimaryMeasure {
  id: string;
  conceptIdentity: string;
  localRepresentation?: LocalRepresentation; // optional in SDMX 2.1 spec
}

export type AttributeRelationship =
  | { kind: 'none' }
  | { kind: 'dimensions'; dimensionIds: string[] }
  | { kind: 'primaryMeasure' }
  | { kind: 'group'; groupId: string };

export type AssignmentStatus = 'Mandatory' | 'Conditional';

export interface Attribute {
  id: string;
  conceptIdentity: string;
  localRepresentation: LocalRepresentation;
  assignmentStatus: AssignmentStatus;
  attributeRelationship: AttributeRelationship;
}

export interface GroupDimensionDescriptor {
  id: string;
  dimensionIds: string[];
}

export interface DataStructureDefinition extends Maintainable {
  dimensionList: Dimension[];
  timeDimension?: TimeDimension;
  measureList: PrimaryMeasure;
  attributeList: Attribute[];
  groups?: GroupDimensionDescriptor[];
}
