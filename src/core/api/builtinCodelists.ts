/**
 * Standard SDMX cross-domain codelists bundled into the app.
 * No network call needed — available instantly.
 *
 * Sources: SDMX cross-domain concepts 2021, ISO 3166-1 alpha-2, UN M.49
 */

export interface BuiltinCode {
  id: string;
  nameFr: string;
  nameEn: string;
  parent?: string;
}

export interface BuiltinCodelist {
  id: string;
  nameFr: string;
  nameEn: string;
  codes: BuiltinCode[];
}

// ─── CL_AREA — Zones géographiques (ISO 3166-1 alpha-2 + agrégats SDMX) ─────
const CL_AREA_CODES: BuiltinCode[] = [
  // ── Agrégats régionaux ──────────────────────────────────────────────────────
  { id: '_T',   nameFr: 'Total',                   nameEn: 'Total' },
  { id: 'W0',   nameFr: 'Monde',                   nameEn: 'World' },
  { id: 'A0',   nameFr: 'Afrique',                 nameEn: 'Africa' },
  { id: 'A1',   nameFr: 'Afrique du Nord',         nameEn: 'Northern Africa' },
  { id: 'A2',   nameFr: "Afrique de l'Ouest",     nameEn: 'Western Africa' },
  { id: 'A3',   nameFr: 'Afrique centrale',        nameEn: 'Middle Africa' },
  { id: 'A4',   nameFr: "Afrique de l'Est",       nameEn: 'Eastern Africa' },
  { id: 'A5',   nameFr: 'Afrique australe',        nameEn: 'Southern Africa' },
  { id: 'CEDEAO', nameFr: 'CEDEAO',               nameEn: 'ECOWAS' },
  { id: 'UEMOA', nameFr: 'UEMOA',                  nameEn: 'WAEMU' },
  // ── Afrique de l'Ouest (CEDEAO) ─────────────────────────────────────────────
  { id: 'BJ',   nameFr: 'Bénin',                   nameEn: 'Benin',            parent: 'A2' },
  { id: 'BF',   nameFr: 'Burkina Faso',            nameEn: 'Burkina Faso',     parent: 'A2' },
  { id: 'CV',   nameFr: 'Cabo Verde',              nameEn: 'Cabo Verde',       parent: 'A2' },
  { id: 'CI',   nameFr: "Côte d'Ivoire",           nameEn: "Côte d'Ivoire",   parent: 'A2' },
  { id: 'GM',   nameFr: 'Gambie',                  nameEn: 'Gambia',           parent: 'A2' },
  { id: 'GH',   nameFr: 'Ghana',                   nameEn: 'Ghana',            parent: 'A2' },
  { id: 'GN',   nameFr: 'Guinée',                  nameEn: 'Guinea',           parent: 'A2' },
  { id: 'GW',   nameFr: 'Guinée-Bissau',           nameEn: 'Guinea-Bissau',    parent: 'A2' },
  { id: 'LR',   nameFr: 'Libéria',                 nameEn: 'Liberia',          parent: 'A2' },
  { id: 'ML',   nameFr: 'Mali',                    nameEn: 'Mali',             parent: 'A2' },
  { id: 'MR',   nameFr: 'Mauritanie',              nameEn: 'Mauritania',       parent: 'A2' },
  { id: 'NE',   nameFr: 'Niger',                   nameEn: 'Niger',            parent: 'A2' },
  { id: 'NG',   nameFr: 'Nigéria',                 nameEn: 'Nigeria',          parent: 'A2' },
  { id: 'SN',   nameFr: 'Sénégal',                 nameEn: 'Senegal',          parent: 'A2' },
  { id: 'SL',   nameFr: 'Sierra Leone',            nameEn: 'Sierra Leone',     parent: 'A2' },
  { id: 'TG',   nameFr: 'Togo',                    nameEn: 'Togo',             parent: 'A2' },
  // ── Afrique centrale ─────────────────────────────────────────────────────────
  { id: 'AO',   nameFr: 'Angola',                  nameEn: 'Angola',           parent: 'A3' },
  { id: 'CM',   nameFr: 'Cameroun',                nameEn: 'Cameroon',         parent: 'A3' },
  { id: 'CF',   nameFr: 'Rép. centrafricaine',     nameEn: 'Central African Republic', parent: 'A3' },
  { id: 'TD',   nameFr: 'Tchad',                   nameEn: 'Chad',             parent: 'A3' },
  { id: 'CG',   nameFr: 'Congo',                   nameEn: 'Congo',            parent: 'A3' },
  { id: 'CD',   nameFr: 'Rép. dém. du Congo',     nameEn: 'DR Congo',         parent: 'A3' },
  { id: 'GQ',   nameFr: 'Guinée équatoriale',      nameEn: 'Equatorial Guinea', parent: 'A3' },
  { id: 'GA',   nameFr: 'Gabon',                   nameEn: 'Gabon',            parent: 'A3' },
  { id: 'ST',   nameFr: 'Sao Tomé-et-Principe',   nameEn: 'São Tomé and Príncipe', parent: 'A3' },
  // ── Afrique du Nord ───────────────────────────────────────────────────────────
  { id: 'DZ',   nameFr: 'Algérie',                 nameEn: 'Algeria',          parent: 'A1' },
  { id: 'EG',   nameFr: 'Égypte',                  nameEn: 'Egypt',            parent: 'A1' },
  { id: 'LY',   nameFr: 'Libye',                   nameEn: 'Libya',            parent: 'A1' },
  { id: 'MA',   nameFr: 'Maroc',                   nameEn: 'Morocco',          parent: 'A1' },
  { id: 'SD',   nameFr: 'Soudan',                  nameEn: 'Sudan',            parent: 'A1' },
  { id: 'TN',   nameFr: 'Tunisie',                 nameEn: 'Tunisia',          parent: 'A1' },
  { id: 'EH',   nameFr: 'Sahara occidental',       nameEn: 'Western Sahara',   parent: 'A1' },
  // ── Afrique de l'Est ──────────────────────────────────────────────────────────
  { id: 'BI',   nameFr: 'Burundi',                 nameEn: 'Burundi',          parent: 'A4' },
  { id: 'KM',   nameFr: 'Comores',                 nameEn: 'Comoros',          parent: 'A4' },
  { id: 'DJ',   nameFr: 'Djibouti',                nameEn: 'Djibouti',         parent: 'A4' },
  { id: 'ER',   nameFr: 'Érythrée',                nameEn: 'Eritrea',          parent: 'A4' },
  { id: 'ET',   nameFr: 'Éthiopie',                nameEn: 'Ethiopia',         parent: 'A4' },
  { id: 'KE',   nameFr: 'Kenya',                   nameEn: 'Kenya',            parent: 'A4' },
  { id: 'MG',   nameFr: 'Madagascar',              nameEn: 'Madagascar',       parent: 'A4' },
  { id: 'MW',   nameFr: 'Malawi',                  nameEn: 'Malawi',           parent: 'A4' },
  { id: 'MU',   nameFr: 'Maurice',                 nameEn: 'Mauritius',        parent: 'A4' },
  { id: 'MZ',   nameFr: 'Mozambique',              nameEn: 'Mozambique',       parent: 'A4' },
  { id: 'RW',   nameFr: 'Rwanda',                  nameEn: 'Rwanda',           parent: 'A4' },
  { id: 'SC',   nameFr: 'Seychelles',              nameEn: 'Seychelles',       parent: 'A4' },
  { id: 'SO',   nameFr: 'Somalie',                 nameEn: 'Somalia',          parent: 'A4' },
  { id: 'SS',   nameFr: 'Soudan du Sud',           nameEn: 'South Sudan',      parent: 'A4' },
  { id: 'TZ',   nameFr: 'Tanzanie',                nameEn: 'Tanzania',         parent: 'A4' },
  { id: 'UG',   nameFr: 'Ouganda',                 nameEn: 'Uganda',           parent: 'A4' },
  { id: 'ZM',   nameFr: 'Zambie',                  nameEn: 'Zambia',           parent: 'A4' },
  { id: 'ZW',   nameFr: 'Zimbabwe',                nameEn: 'Zimbabwe',         parent: 'A4' },
  // ── Afrique australe ──────────────────────────────────────────────────────────
  { id: 'BW',   nameFr: 'Botswana',                nameEn: 'Botswana',         parent: 'A5' },
  { id: 'LS',   nameFr: 'Lesotho',                 nameEn: 'Lesotho',          parent: 'A5' },
  { id: 'NA',   nameFr: 'Namibie',                 nameEn: 'Namibia',          parent: 'A5' },
  { id: 'ZA',   nameFr: 'Afrique du Sud',          nameEn: 'South Africa',     parent: 'A5' },
  { id: 'SZ',   nameFr: 'Eswatini',                nameEn: 'Eswatini',         parent: 'A5' },
  // ── Îles africaines ───────────────────────────────────────────────────────────
  { id: 'SH',   nameFr: 'Sainte-Hélène',           nameEn: 'Saint Helena',     parent: 'A0' },
  { id: 'RE',   nameFr: 'La Réunion',              nameEn: 'Réunion',          parent: 'A0' },
  { id: 'YT',   nameFr: 'Mayotte',                 nameEn: 'Mayotte',          parent: 'A0' },
  // ── Europe ────────────────────────────────────────────────────────────────────
  { id: 'DE',   nameFr: 'Allemagne',               nameEn: 'Germany' },
  { id: 'AT',   nameFr: 'Autriche',                nameEn: 'Austria' },
  { id: 'BE',   nameFr: 'Belgique',                nameEn: 'Belgium' },
  { id: 'DK',   nameFr: 'Danemark',                nameEn: 'Denmark' },
  { id: 'ES',   nameFr: 'Espagne',                 nameEn: 'Spain' },
  { id: 'FI',   nameFr: 'Finlande',                nameEn: 'Finland' },
  { id: 'FR',   nameFr: 'France',                  nameEn: 'France' },
  { id: 'GR',   nameFr: 'Grèce',                   nameEn: 'Greece' },
  { id: 'IE',   nameFr: 'Irlande',                 nameEn: 'Ireland' },
  { id: 'IT',   nameFr: 'Italie',                  nameEn: 'Italy' },
  { id: 'LU',   nameFr: 'Luxembourg',              nameEn: 'Luxembourg' },
  { id: 'NL',   nameFr: 'Pays-Bas',                nameEn: 'Netherlands' },
  { id: 'PL',   nameFr: 'Pologne',                 nameEn: 'Poland' },
  { id: 'PT',   nameFr: 'Portugal',                nameEn: 'Portugal' },
  { id: 'RO',   nameFr: 'Roumanie',                nameEn: 'Romania' },
  { id: 'RU',   nameFr: 'Russie',                  nameEn: 'Russia' },
  { id: 'SE',   nameFr: 'Suède',                   nameEn: 'Sweden' },
  { id: 'CH',   nameFr: 'Suisse',                  nameEn: 'Switzerland' },
  { id: 'UA',   nameFr: 'Ukraine',                 nameEn: 'Ukraine' },
  { id: 'GB',   nameFr: 'Royaume-Uni',             nameEn: 'United Kingdom' },
  { id: 'TR',   nameFr: 'Türkiye',                 nameEn: 'Türkiye' },
  { id: 'NO',   nameFr: 'Norvège',                 nameEn: 'Norway' },
  // ── Amériques ─────────────────────────────────────────────────────────────────
  { id: 'US',   nameFr: 'États-Unis',              nameEn: 'United States' },
  { id: 'CA',   nameFr: 'Canada',                  nameEn: 'Canada' },
  { id: 'MX',   nameFr: 'Mexique',                 nameEn: 'Mexico' },
  { id: 'BR',   nameFr: 'Brésil',                  nameEn: 'Brazil' },
  { id: 'AR',   nameFr: 'Argentine',               nameEn: 'Argentina' },
  { id: 'CO',   nameFr: 'Colombie',                nameEn: 'Colombia' },
  { id: 'CL',   nameFr: 'Chili',                   nameEn: 'Chile' },
  { id: 'PE',   nameFr: 'Pérou',                   nameEn: 'Peru' },
  { id: 'VE',   nameFr: 'Venezuela',               nameEn: 'Venezuela' },
  { id: 'EC',   nameFr: 'Équateur',                nameEn: 'Ecuador' },
  { id: 'BO',   nameFr: 'Bolivie',                 nameEn: 'Bolivia' },
  { id: 'HT',   nameFr: 'Haïti',                   nameEn: 'Haiti' },
  { id: 'DO',   nameFr: 'Rép. dominicaine',        nameEn: 'Dominican Republic' },
  { id: 'CU',   nameFr: 'Cuba',                    nameEn: 'Cuba' },
  // ── Asie ──────────────────────────────────────────────────────────────────────
  { id: 'CN',   nameFr: 'Chine',                   nameEn: 'China' },
  { id: 'IN',   nameFr: 'Inde',                    nameEn: 'India' },
  { id: 'JP',   nameFr: 'Japon',                   nameEn: 'Japan' },
  { id: 'KR',   nameFr: 'Corée du Sud',            nameEn: 'Republic of Korea' },
  { id: 'ID',   nameFr: 'Indonésie',               nameEn: 'Indonesia' },
  { id: 'SA',   nameFr: 'Arabie saoudite',         nameEn: 'Saudi Arabia' },
  { id: 'PK',   nameFr: 'Pakistan',                nameEn: 'Pakistan' },
  { id: 'BD',   nameFr: 'Bangladesh',              nameEn: 'Bangladesh' },
  { id: 'VN',   nameFr: 'Viêt Nam',                nameEn: 'Viet Nam' },
  { id: 'TH',   nameFr: 'Thaïlande',               nameEn: 'Thailand' },
  { id: 'MY',   nameFr: 'Malaisie',                nameEn: 'Malaysia' },
  { id: 'PH',   nameFr: 'Philippines',             nameEn: 'Philippines' },
  { id: 'AE',   nameFr: 'Émirats arabes unis',     nameEn: 'United Arab Emirates' },
  { id: 'QA',   nameFr: 'Qatar',                   nameEn: 'Qatar' },
  { id: 'IR',   nameFr: 'Iran',                    nameEn: 'Iran' },
  { id: 'IQ',   nameFr: 'Irak',                    nameEn: 'Iraq' },
  { id: 'SY',   nameFr: 'Syrie',                   nameEn: 'Syria' },
  { id: 'IL',   nameFr: 'Israël',                  nameEn: 'Israel' },
  // ── Océanie ───────────────────────────────────────────────────────────────────
  { id: 'AU',   nameFr: 'Australie',               nameEn: 'Australia' },
  { id: 'NZ',   nameFr: 'Nouvelle-Zélande',        nameEn: 'New Zealand' },
];

// ─── CL_SEX ────────────────────────────────────────────────────────────────────
const CL_SEX_CODES: BuiltinCode[] = [
  { id: 'M',  nameFr: 'Masculin',  nameEn: 'Male' },
  { id: 'F',  nameFr: 'Féminin',   nameEn: 'Female' },
  { id: '_T', nameFr: 'Total',     nameEn: 'Total' },
  { id: 'U',  nameFr: 'Inconnu',   nameEn: 'Unknown' },
];

// ─── CL_OBS_STATUS ─────────────────────────────────────────────────────────────
const CL_OBS_STATUS_CODES: BuiltinCode[] = [
  { id: 'A', nameFr: 'Valeur normale',                  nameEn: 'Normal value' },
  { id: 'B', nameFr: 'Rupture de série',                nameEn: 'Time series break' },
  { id: 'D', nameFr: 'Défini manquant',                 nameEn: 'Definition missing' },
  { id: 'E', nameFr: 'Valeur estimée',                  nameEn: 'Estimated value' },
  { id: 'F', nameFr: 'Valeur prévue',                   nameEn: 'Forecast value' },
  { id: 'I', nameFr: 'Valeur imputée',                  nameEn: 'Imputed value' },
  { id: 'M', nameFr: 'Valeur manquante',                nameEn: 'Missing value' },
  { id: 'N', nameFr: 'Non significatif',                nameEn: 'Not significant' },
  { id: 'O', nameFr: 'Manquant — non collecté',         nameEn: 'Missing — not collected' },
  { id: 'P', nameFr: 'Valeur provisoire',               nameEn: 'Provisional value' },
  { id: 'Q', nameFr: 'Manquant — confidentiel',         nameEn: 'Missing — confidential' },
  { id: 'S', nameFr: 'Grève',                           nameEn: 'Strike' },
  { id: 'U', nameFr: 'Faible fiabilité',                nameEn: 'Low reliability' },
];

// ─── CL_UNIT_MEASURE ───────────────────────────────────────────────────────────
const CL_UNIT_MEASURE_CODES: BuiltinCode[] = [
  // Counts
  { id: 'NBR',     nameFr: 'Nombre',                        nameEn: 'Number' },
  { id: 'K_NBR',   nameFr: 'Milliers',                      nameEn: 'Thousands' },
  { id: 'M_NBR',   nameFr: 'Millions',                      nameEn: 'Millions' },
  { id: 'MRD',     nameFr: 'Milliards',                     nameEn: 'Billions' },
  { id: 'PERSON',  nameFr: 'Personne',                      nameEn: 'Person' },
  { id: 'K_PERSON',nameFr: 'Milliers de personnes',         nameEn: 'Thousands of persons' },
  { id: 'HOUSE',   nameFr: 'Ménage',                        nameEn: 'Household' },
  // Ratios & percentages
  { id: 'PCT',     nameFr: 'Pourcentage',                   nameEn: 'Percentage' },
  { id: 'PCPT',    nameFr: '% de la population totale',     nameEn: '% of total population' },
  { id: 'RATIO',   nameFr: 'Ratio',                         nameEn: 'Ratio' },
  { id: 'RATE',    nameFr: 'Taux',                          nameEn: 'Rate' },
  { id: 'RATE_K',  nameFr: 'Taux pour 1 000',              nameEn: 'Rate per 1,000' },
  // Mass & weight
  { id: 'KG',      nameFr: 'Kilogramme',                    nameEn: 'Kilogram' },
  { id: 'T',       nameFr: 'Tonne',                         nameEn: 'Tonne' },
  { id: 'K_T',     nameFr: 'Milliers de tonnes',            nameEn: 'Thousands of tonnes' },
  { id: 'G',       nameFr: 'Gramme',                        nameEn: 'Gram' },
  // Volume
  { id: 'L',       nameFr: 'Litre',                         nameEn: 'Litre' },
  { id: 'HL',      nameFr: 'Hectolitre',                    nameEn: 'Hectolitre' },
  { id: 'M3',      nameFr: 'Mètre cube',                    nameEn: 'Cubic metre' },
  // Area
  { id: 'HA',      nameFr: 'Hectare',                       nameEn: 'Hectare' },
  { id: 'K_HA',    nameFr: "Milliers d'hectares",           nameEn: 'Thousands of hectares' },
  { id: 'KM2',     nameFr: 'Kilomètre carré',               nameEn: 'Square kilometre' },
  { id: 'M2',      nameFr: 'Mètre carré',                   nameEn: 'Square metre' },
  // Length
  { id: 'M',       nameFr: 'Mètre',                         nameEn: 'Metre' },
  { id: 'KM',      nameFr: 'Kilomètre',                     nameEn: 'Kilometre' },
  // Currency
  { id: 'XOF',     nameFr: 'Franc CFA (UEMOA)',             nameEn: 'CFA Franc (WAEMU)' },
  { id: 'XAF',     nameFr: 'Franc CFA (CEMAC)',             nameEn: 'CFA Franc (CEMAC)' },
  { id: 'USD',     nameFr: 'Dollar américain',              nameEn: 'US Dollar' },
  { id: 'EUR',     nameFr: 'Euro',                          nameEn: 'Euro' },
  { id: 'K_USD',   nameFr: 'Milliers de dollars',           nameEn: 'Thousands of US dollars' },
  { id: 'M_USD',   nameFr: 'Millions de dollars',           nameEn: 'Millions of US dollars' },
  // Vital stats
  { id: 'BIRTH',   nameFr: 'Naissance',                     nameEn: 'Birth' },
  { id: 'DEATH',   nameFr: 'Décès',                         nameEn: 'Death' },
  // Other
  { id: 'PT_YR',   nameFr: 'Années-personnes',              nameEn: 'Person-years' },
  { id: 'DOSE',    nameFr: 'Dose',                          nameEn: 'Dose' },
];

// ─── CL_DECIMALS ───────────────────────────────────────────────────────────────
const CL_DECIMALS_CODES: BuiltinCode[] = Array.from({ length: 10 }, (_, i) => ({
  id: String(i),
  nameFr: `${i} décimale${i !== 1 ? 's' : ''}`,
  nameEn: `${i} decimal place${i !== 1 ? 's' : ''}`,
}));

// ─── CL_CONF_STATUS — Statut de confidentialité ─────────────────────────────
const CL_CONF_STATUS_CODES: BuiltinCode[] = [
  { id: 'C', nameFr: 'Confidentiel',      nameEn: 'Confidential' },
  { id: 'D', nameFr: 'Diffusable',        nameEn: 'Disseminable' },
  { id: 'F', nameFr: 'Libre',             nameEn: 'Free' },
  { id: 'N', nameFr: 'Non confidentiel',  nameEn: 'Not confidential' },
  { id: 'S', nameFr: 'Secret',            nameEn: 'Secret' },
];

// ─── CL_MILIEU — Milieu de résidence ─────────────────────────────────────────
const CL_MILIEU_CODES: BuiltinCode[] = [
  { id: 'U',  nameFr: 'Urbain',   nameEn: 'Urban' },
  { id: 'R',  nameFr: 'Rural',    nameEn: 'Rural' },
  { id: '_T', nameFr: 'Total',    nameEn: 'Total' },
];

// ─── Master list ──────────────────────────────────────────────────────────────

export const BUILTIN_CODELISTS: BuiltinCodelist[] = [
  {
    id: 'CL_AREA',
    nameFr: 'Zones géographiques (ISO 3166 + agrégats)',
    nameEn: 'Geographical areas (ISO 3166 + aggregates)',
    codes: CL_AREA_CODES,
  },
  {
    id: 'CL_SEX',
    nameFr: 'Sexe',
    nameEn: 'Sex',
    codes: CL_SEX_CODES,
  },
  {
    id: 'CL_OBS_STATUS',
    nameFr: "Statut d'observation",
    nameEn: 'Observation status',
    codes: CL_OBS_STATUS_CODES,
  },
  {
    id: 'CL_UNIT_MEASURE',
    nameFr: 'Unité de mesure',
    nameEn: 'Unit of measure',
    codes: CL_UNIT_MEASURE_CODES,
  },
  {
    id: 'CL_DECIMALS',
    nameFr: 'Nombre de décimales',
    nameEn: 'Number of decimal places',
    codes: CL_DECIMALS_CODES,
  },
  {
    id: 'CL_CONF_STATUS',
    nameFr: 'Statut de confidentialité',
    nameEn: 'Confidentiality status',
    codes: CL_CONF_STATUS_CODES,
  },
  {
    id: 'CL_MILIEU',
    nameFr: 'Milieu de résidence',
    nameEn: 'Place of residence',
    codes: CL_MILIEU_CODES,
  },
];
