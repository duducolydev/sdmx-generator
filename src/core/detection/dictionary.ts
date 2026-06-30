// Token arrays for name-based detection (bilingual FR/EN tokens already included)
export const TIME_NAME_TOKENS = [
  'TIME_PERIOD', 'TIME', 'PERIOD', 'PERIODE', 'DATE', 'ANNEE', 'YEAR', 'MOIS',
] as const;

export const MEASURE_NAME_TOKENS = [
  'OBS_VALUE', 'VALUE', 'VALEUR', 'MONTANT', 'AMOUNT',
] as const;

export const ATTR_NAME_TOKENS = [
  'UNIT', 'UNITE', 'UNIT_MULT', 'DECIMALS',
] as const;

// Observation-level quality flags — distinct from descriptive footnotes (ATTR_NAME_TOKENS)
export const FLAG_NAME_TOKENS = [
  'OBS_STATUS', 'STATUS', 'STATUT', 'FLAG', 'OBS_CONF', 'CONF',
] as const;

// Cross-domain SDMX concepts → strong prior for Dimension even when data is ambiguous
export const DIM_NAME_TOKENS = [
  'FREQ', 'REF_AREA', 'AREA', 'INDICATOR', 'INDICATEUR', 'SEX', 'SEXE',
  'AGE', 'CURRENCY', 'COUNTERPART', 'SECTOR',
  // ANSD / domain vocabulary observed in real DSDs
  'INDIC', 'GROUP_AGE', 'GROUPE_AGE', 'SECT_SOC', 'SECTEUR', 'MILIEU',
  'REGION', 'DEPARTEMENT', 'COMMUNE', 'ZONE',
] as const;

export function nameMatches(name: string, tokens: readonly string[]): boolean {
  const up = name.toUpperCase();
  return tokens.some((t) => up === t || up.includes(t));
}

// ---------------------------------------------------------------------------
// Bilingual concept registry — UI display + codelist standard hints
// ---------------------------------------------------------------------------

export interface ConceptMeta {
  nameFr: string;
  nameEn: string;
  standardCl?: string;
}

export const CONCEPT_META: Readonly<Record<string, ConceptMeta>> = {
  FREQ: { nameFr: 'Fréquence', nameEn: 'Frequency', standardCl: 'CL_FREQ (SDMX cross-domain)' },
  REF_AREA: {
    nameFr: 'Zone de référence',
    nameEn: 'Reference Area',
    standardCl: 'CL_AREA / ISO 3166 (réutilisable depuis un registre)',
  },
  AREA: {
    nameFr: 'Zone',
    nameEn: 'Area',
    standardCl: 'CL_AREA / ISO 3166 (réutilisable depuis un registre)',
  },
  INDICATOR: { nameFr: 'Indicateur', nameEn: 'Indicator' },
  INDICATEUR: { nameFr: 'Indicateur', nameEn: 'Indicator' },
  SEX: { nameFr: 'Sexe', nameEn: 'Sex', standardCl: 'CL_SEX (SDMX cross-domain)' },
  SEXE: { nameFr: 'Sexe', nameEn: 'Sex', standardCl: 'CL_SEX (SDMX cross-domain)' },
  AGE: { nameFr: 'Âge', nameEn: 'Age' },
  CURRENCY: { nameFr: 'Devise', nameEn: 'Currency', standardCl: 'CL_CURRENCY / ISO 4217' },
  COUNTERPART: { nameFr: 'Contrepartie', nameEn: 'Counterpart Area' },
  SECTOR: { nameFr: 'Secteur', nameEn: 'Sector' },
  TIME_PERIOD: { nameFr: 'Période', nameEn: 'Time Period' },
  OBS_VALUE: { nameFr: 'Valeur observée', nameEn: 'Observed Value' },
  OBS_STATUS: {
    nameFr: "Statut d'observation",
    nameEn: 'Observation Status',
    standardCl: 'CL_OBS_STATUS (SDMX cross-domain)',
  },
  UNIT: { nameFr: 'Unité', nameEn: 'Unit' },
  UNITE: { nameFr: 'Unité', nameEn: 'Unit' },
  UNIT_MULT: { nameFr: 'Multiplicateur', nameEn: 'Unit Multiplier' },
  DECIMALS: { nameFr: 'Décimales', nameEn: 'Decimals' },
  CONF: { nameFr: 'Confidentialité', nameEn: 'Confidentiality' },
  FLAG: { nameFr: 'Indicateur qualité', nameEn: 'Quality Flag' },
  POP_INDIC: { nameFr: 'Indicateur de population', nameEn: 'Population Indicator' },
  INDIC: { nameFr: 'Indicateur', nameEn: 'Indicator' },
  GROUP_AGE: { nameFr: "Groupe d'âges", nameEn: 'Age Group' },
  GROUPE_AGE: { nameFr: "Groupe d'âges", nameEn: 'Age Group' },
  SECT_SOC: { nameFr: 'Secteur social', nameEn: 'Social Sector' },
  SECTEUR: { nameFr: 'Secteur', nameEn: 'Sector' },
  MILIEU: { nameFr: 'Milieu de résidence', nameEn: 'Area of Residence' },
  REGION: { nameFr: 'Région', nameEn: 'Region' },
  DEPARTEMENT: { nameFr: 'Département', nameEn: 'Department' },
  COMMUNE: { nameFr: 'Commune', nameEn: 'Commune' },
  ZONE: { nameFr: 'Zone', nameEn: 'Zone' },
};
