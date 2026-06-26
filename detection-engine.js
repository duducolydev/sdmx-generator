/**
 * Moteur de détection SDMX — prototype.
 *
 * Entrée  : des lignes déjà tabulées (array d'objets {colonne: valeur}).
 *           Le parsing Excel/CSV est un souci SÉPARÉ, volontairement hors scope ici.
 * Sortie  : pour chaque colonne, des SUGGESTIONS CLASSÉES (rôle + score + justification),
 *           plus un squelette de DSD et des codelists candidates.
 *
 * Principe directeur : on ne produit JAMAIS une vérité, on produit des suggestions
 * classées avec un score de confiance. Tout reste corrigeable par l'humain.
 *
 * Portable navigateur : JS pur, aucune dépendance.
 */

// ---------------------------------------------------------------------------
// 1. PROFILAGE — statistiques par colonne
// ---------------------------------------------------------------------------

const TIME_FORMATS = [
  { re: /^\d{4}$/,            freq: 'A', label: 'annuelle',     fmt: 'YYYY' },
  { re: /^\d{4}-S[12]$/,      freq: 'S', label: 'semestrielle', fmt: 'YYYY-Sn' },
  { re: /^\d{4}-Q[1-4]$/,     freq: 'Q', label: 'trimestrielle',fmt: 'YYYY-Qn' },
  { re: /^\d{4}-\d{2}$/,      freq: 'M', label: 'mensuelle',    fmt: 'YYYY-MM' },
  { re: /^\d{4}-W\d{2}$/,     freq: 'W', label: 'hebdomadaire', fmt: 'YYYY-Www' },
  { re: /^\d{4}-\d{2}-\d{2}$/,freq: 'D', label: 'quotidienne',  fmt: 'YYYY-MM-DD' },
];

const TIME_NAME_TOKENS = ['TIME_PERIOD', 'TIME', 'PERIOD', 'PERIODE', 'DATE', 'ANNEE', 'YEAR', 'MOIS'];
const MEASURE_NAME_TOKENS = ['OBS_VALUE', 'VALUE', 'VALEUR', 'MONTANT', 'AMOUNT'];
const ATTR_NAME_TOKENS = ['OBS_STATUS', 'STATUS', 'STATUT', 'UNIT', 'UNITE', 'UNIT_MULT', 'CONF', 'FLAG', 'OBS_CONF', 'DECIMALS'];
// Concepts cross-domain SDMX fréquents -> indice fort de DIMENSION même si données ambiguës
const DIM_NAME_TOKENS = ['FREQ', 'REF_AREA', 'AREA', 'INDICATOR', 'INDICATEUR', 'SEX', 'SEXE', 'AGE', 'CURRENCY', 'COUNTERPART', 'SECTOR'];

function detectTimeFormat(value) {
  const s = String(value).trim();
  for (const f of TIME_FORMATS) if (f.re.test(s)) return f;
  return null;
}

function looksCoded(value) {
  const s = String(value).trim();
  // un code : majuscules/chiffres/séparateurs, court, sans minuscule ni espace
  return s.length > 0 && s.length <= 12 && /^[A-Z0-9_.\-]+$/.test(s);
}

function looksLabel(value) {
  const s = String(value).trim();
  // un libellé : contient au moins une lettre minuscule (donc pas un pur code)
  return /[a-zà-ÿ]/.test(s);
}

function nameMatches(name, tokens) {
  const up = name.toUpperCase();
  return tokens.some(t => up === t || up.includes(t));
}

function profileColumn(rows, name) {
  const values = rows.map(r => r[name]);
  const nonNull = values.filter(v => v !== '' && v !== null && v !== undefined);
  const distinct = new Set(nonNull.map(String));
  const total = values.length;

  const allDate = nonNull.length > 0 && nonNull.every(v => detectTimeFormat(v));
  const allNumeric = nonNull.length > 0 && nonNull.every(v => /^-?\d+(\.\d+)?$/.test(String(v)));

  let type;
  if (allDate) type = 'date';
  else if (allNumeric) type = 'numeric';
  else type = 'categorical';

  const timeFmt = allDate ? detectTimeFormat(nonNull[0]) : null;

  return {
    name,
    type,
    total,
    distinctCount: distinct.size,
    nullCount: total - nonNull.length,
    cardinalityRatio: total ? distinct.size / total : 0,
    sample: [...distinct].slice(0, 5),
    timeFmt,
    codedRatio: nonNull.length ? nonNull.filter(looksCoded).length / nonNull.length : 0,
    labelRatio: nonNull.length ? nonNull.filter(looksLabel).length / nonNull.length : 0,
  };
}

// ---------------------------------------------------------------------------
// 2. ANALYSE STRUCTURELLE — clé candidate & dépendances fonctionnelles
// ---------------------------------------------------------------------------

const SEP = '\u00A7'; // séparateur improbable pour composer une clé

function isUnique(rows, cols) {
  const seen = new Set();
  for (const r of rows) {
    const k = cols.map(c => r[c]).join(SEP);
    if (seen.has(k)) return false;
    seen.add(k);
  }
  return true;
}

/**
 * Priorité de RETRAIT d'une colonne lors de la minimisation de la clé.
 * Score élevé = « à éjecter en premier ». C'est ici qu'on injecte l'a priori
 * métier : un attribut/libellé doit quitter la clé avant une vraie dimension,
 * sinon une colonne à forte variabilité (ex. OBS_STATUS) usurpe la place d'une
 * dimension et fausse toute la détection.
 */
function removalPriority(prof, labelCols) {
  let p = 0;
  if (labelCols.has(prof.name)) p += 100;                          // libellé apparié
  if (prof.distinctCount <= 1) p += 80;                            // constante : inutile à la clé
  if (nameMatches(prof.name, ATTR_NAME_TOKENS)) p += 60;           // nom d'attribut
  if (prof.codedRatio < 0.5) p += 20;                              // non codée
  if (prof.cardinalityRatio > 0.8) p += 15;                        // quasi-identifiant suspect
  if (nameMatches(prof.name, DIM_NAME_TOKENS)) p -= 50;            // concept dimension : garder
  if (prof.codedRatio > 0.7 && prof.cardinalityRatio < 0.5) p -= 20;
  return p;
}

/**
 * Découverte de la clé candidate MINIMALE parmi les colonnes éligibles.
 * Si l'ensemble complet est unique, on retire les colonnes une à une — mais
 * dans l'ordre de `removalPriority` (attributs/libellés d'abord), pour que la
 * clé finale soit composée des colonnes les plus « dimension ».
 */
function findCandidateKey(rows, eligibleCols, profiles, labelCols) {
  if (!isUnique(rows, eligibleCols)) return null; // pas au grain "observation"
  let key = [...eligibleCols];
  const prio = c => removalPriority(profiles.find(p => p.name === c), labelCols);
  let changed = true;
  while (changed) {
    changed = false;
    const ordered = [...key].sort((a, b) => prio(b) - prio(a)); // plus "attribut" d'abord
    for (const c of ordered) {
      const trial = key.filter(x => x !== c);
      if (trial.length && isUnique(rows, trial)) { key = trial; changed = true; break; }
    }
  }
  return key;
}

/** targetCol est-il constant à l'intérieur de chaque groupe défini par groupCols ? */
function constantWithin(rows, groupCols, targetCol) {
  const map = new Map();
  for (const r of rows) {
    const g = groupCols.map(c => r[c]).join(SEP);
    if (!map.has(g)) map.set(g, r[targetCol]);
    else if (map.get(g) !== r[targetCol]) return false;
  }
  return true;
}

/** Sous-ensemble minimal de dimensions dont targetCol dépend fonctionnellement. */
function minimalDependency(rows, dims, targetCol) {
  if (constantWithin(rows, [], targetCol)) return [];          // constante globale
  // on part de toutes les dimensions, puis on minimise
  let dep = [...dims];
  if (!constantWithin(rows, dep, targetCol)) return null;       // ne dépend pas des seules dims
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of [...dep]) {
      const trial = dep.filter(x => x !== c);
      if (constantWithin(rows, trial, targetCol)) { dep = trial; changed = true; break; }
    }
  }
  return dep;
}

/** Détecte les paires code <-> libellé (bijection, l'un codé, l'autre texte). */
function detectCodeLabelPairs(rows, profiles) {
  const cats = profiles.filter(p => p.type === 'categorical').map(p => p.name);
  const pairs = [];
  for (let i = 0; i < cats.length; i++) {
    for (let j = 0; j < cats.length; j++) {
      if (i === j) continue;
      const a = cats[i], b = cats[j];
      const pa = profiles.find(p => p.name === a), pb = profiles.find(p => p.name === b);
      // bijection : même nb de valeurs distinctes + dépendance dans les deux sens
      const bijection = pa.distinctCount === pb.distinctCount &&
        constantWithin(rows, [a], b) && constantWithin(rows, [b], a);
      if (bijection && pa.codedRatio >= 0.8 && pb.labelRatio >= 0.5) {
        pairs.push({ code: a, label: b });
      }
    }
  }
  // dédoublonnage (a,b) vs (b,a)
  return pairs.filter((p, idx) =>
    pairs.findIndex(q => q.code === p.code && q.label === p.label) === idx);
}

// ---------------------------------------------------------------------------
// 3. CLASSIFICATION — suggestions classées par colonne
// ---------------------------------------------------------------------------

const ROLE = {
  TIME: 'TimeDimension',
  DIM: 'Dimension',
  MEASURE: 'PrimaryMeasure',
  ATTR: 'Attribute',
  LABEL: 'Label (codelist)',
};

function scoreColumn(rows, prof, ctx) {
  const { key, dims, labelCols, pairs } = ctx;
  const inKey = key && key.includes(prof.name);
  const sugg = [];
  const push = (role, score, reason) => sugg.push({ role, score: Math.min(1, score), reason });

  // -- colonne libellé déjà appariée -> ce n'est pas un composant du DSD
  if (labelCols.has(prof.name)) {
    const pair = pairs.find(p => p.label === prof.name);
    push(ROLE.LABEL, 0.9, `Libellé en bijection avec la dimension codée « ${pair.code} » → alimente les noms de sa codelist, pas un composant séparé`);
    push(ROLE.DIM, 0.15, 'Pourrait être traité comme dimension distincte si le code et le libellé doivent coexister');
    return finalize(prof, sugg);
  }

  // -- dimension temps
  if (prof.type === 'date' || nameMatches(prof.name, TIME_NAME_TOKENS)) {
    const byName = nameMatches(prof.name, TIME_NAME_TOKENS);
    const byData = prof.type === 'date';
    let s = 0.5 + (byName ? 0.25 : 0) + (byData ? 0.25 : 0);
    const freqTxt = prof.timeFmt ? ` (format ${prof.timeFmt.fmt} → FREQ=${prof.timeFmt.freq}, ${prof.timeFmt.label})` : '';
    push(ROLE.TIME, s, `${byData ? 'Valeurs de type date' : 'Nom évocateur'}${freqTxt}`);
    return finalize(prof, sugg);
  }

  // -- mesure : numérique, forte cardinalité, hors clé
  if (prof.type === 'numeric') {
    let s = 0.3;
    if (!inKey) s += 0.3;
    if (prof.cardinalityRatio > 0.5) s += 0.2;
    if (nameMatches(prof.name, MEASURE_NAME_TOKENS)) s += 0.25;
    push(ROLE.MEASURE, s, `Numérique${prof.cardinalityRatio > 0.5 ? ', forte cardinalité' : ''}${nameMatches(prof.name, MEASURE_NAME_TOKENS) ? ', nom de mesure standard' : ''}`);
    if (inKey) push(ROLE.DIM, 0.35, 'Présente dans la clé → pourrait être un code numérique (dimension), à confirmer');
    return finalize(prof, sugg);
  }

  // -- catégorielle : dimension vs attribut, via clé + dépendances
  const nameDim = nameMatches(prof.name, DIM_NAME_TOKENS);
  const nameAttr = nameMatches(prof.name, ATTR_NAME_TOKENS);
  const dep = minimalDependency(rows, dims, prof.name);
  const isGlobalConstant = prof.distinctCount <= 1;

  // score DIMENSION
  if (inKey) {
    let s = 0.6 + (prof.cardinalityRatio < 0.5 ? 0.15 : 0) + (prof.codedRatio > 0.7 ? 0.1 : 0) + (nameDim ? 0.1 : 0);
    push(ROLE.DIM, s, `Fait partie de la clé minimale${prof.codedRatio > 0.7 ? ', valeurs codées' : ''}${nameDim ? ', concept SDMX usuel' : ''}`);
  } else if (nameDim && isGlobalConstant) {
    // cas piège : nom de dimension (ex. FREQ) mais constante dans l'échantillon
    push(ROLE.DIM, 0.6, `Concept SDMX usuel (« ${prof.name} ») → conventionnellement une dimension, même si constante dans cet échantillon`);
  } else if (nameDim) {
    push(ROLE.DIM, 0.5, 'Concept SDMX usuel, mais absente de la clé minimale — à vérifier');
  }

  // score ATTRIBUT (avec niveau d'attachement déduit de la dépendance)
  if (!inKey) {
    let level = 'observation';
    let levelReason = 'varie par observation';
    if (dep && dep.length === 0) { level = 'dataset'; levelReason = 'constante sur tout le jeu'; }
    else if (dep && dep.length > 0) {
      const seriesDims = dims.filter(d => !ctx.timeCols.has(d));
      const isSeriesLevel = dep.every(d => seriesDims.includes(d));
      level = isSeriesLevel ? 'série/groupe' : 'observation';
      levelReason = `constante par { ${dep.join(', ')} }`;
    }
    let s = 0.35 + (nameAttr ? 0.3 : 0) + (dep && dep.length === 0 ? 0.2 : 0) + (dep && dep.length > 0 && level !== 'observation' ? 0.15 : 0);
    push(ROLE.ATTR, s, `Hors clé${nameAttr ? ', nom d\'attribut standard' : ''} → attachement ${level} (${levelReason})`);
  }

  if (sugg.length === 0) push(ROLE.DIM, 0.3, 'Catégorielle sans signal fort — à classer manuellement');
  return finalize(prof, sugg);
}

function finalize(prof, sugg) {
  sugg.sort((a, b) => b.score - a.score);
  const top = sugg[0];
  const conflict = sugg.length > 1 && (top.score - sugg[1].score) < 0.2;
  return { column: prof.name, suggestions: sugg, top, conflict };
}

// ---------------------------------------------------------------------------
// 4. ORCHESTRATION
// ---------------------------------------------------------------------------

function analyze(rows) {
  const cols = Object.keys(rows[0]);
  const profiles = cols.map(c => profileColumn(rows, c));

  // paires code/libellé d'abord : un libellé n'est jamais éligible à la clé
  const pairs = detectCodeLabelPairs(rows, profiles);
  const labelCols = new Set(pairs.map(p => p.label));

  // colonnes éligibles : ni mesure numérique à forte cardinalité, ni libellé apparié
  const eligible = profiles
    .filter(p => !(p.type === 'numeric' && p.cardinalityRatio > 0.5))
    .filter(p => !labelCols.has(p.name))
    .map(p => p.name);
  const key = findCandidateKey(rows, eligible, profiles, labelCols);

  const timeCols = new Set(profiles.filter(p => p.type === 'date' || nameMatches(p.name, TIME_NAME_TOKENS)).map(p => p.name));
  const dims = (key || []).filter(c => !timeCols.has(c));

  const ctx = { key, dims, timeCols, labelCols, pairs };
  const results = profiles.map(p => scoreColumn(rows, p, ctx));

  // squelette DSD
  const skeleton = {
    dimensions: results.filter(r => r.top.role === ROLE.DIM).map(r => r.column),
    timeDimension: results.find(r => r.top.role === ROLE.TIME)?.column || null,
    primaryMeasure: results.find(r => r.top.role === ROLE.MEASURE)?.column || null,
    attributes: results.filter(r => r.top.role === ROLE.ATTR).map(r => ({
      id: r.column,
      level: /attachement (\S+)/.exec(r.top.reason)?.[1] || '?',
    })),
  };

  // codelists candidates
  const codelists = results
    .filter(r => r.top.role === ROLE.DIM)
    .map(r => {
      const prof = profiles.find(p => p.name === r.column);
      const pair = pairs.find(p => p.code === r.column);
      return {
        forColumn: r.column,
        suggestedId: 'CL_' + r.column,
        size: prof.distinctCount,
        labelColumn: pair ? pair.label : null,
        standardHint: standardCodelistHint(r.column),
      };
    });

  return { profiles, key, pairs, results, skeleton, codelists };
}

function standardCodelistHint(name) {
  const up = name.toUpperCase();
  if (up.includes('FREQ')) return 'CL_FREQ (SDMX cross-domain)';
  if (up.includes('AREA') || up.includes('COUNTRY')) return 'CL_AREA / ISO 3166 (réutilisable depuis un registre)';
  if (up.includes('CURRENCY')) return 'CL_CURRENCY / ISO 4217';
  if (up.includes('SEX')) return 'CL_SEX (SDMX cross-domain)';
  return 'local (aucun standard évident — à créer)';
}

module.exports = { analyze, profileColumn, findCandidateKey, ROLE };

// ---------------------------------------------------------------------------
// 5. DÉMO sur un échantillon SDMX réaliste
// ---------------------------------------------------------------------------

if (require.main === module) {
  const AREAS = [['SN', 'Sénégal'], ['ML', 'Mali'], ['CI', "Côte d'Ivoire"]];
  const INDS  = [['GDP', 'XOF'], ['POP', 'NUMBER']];
  const YEARS = ['2019', '2020'];
  const STATUS = ['A', 'E', 'P'];
  const rows = [];
  let i = 0;
  for (const [area, alabel] of AREAS)
    for (const [ind, unit] of INDS)
      for (const y of YEARS) {
        rows.push({
          FREQ: 'A',
          REF_AREA: area,
          REF_AREA_LABEL: alabel,
          INDICATOR: ind,
          TIME_PERIOD: y,
          OBS_VALUE: (1000 + i * 137.5).toFixed(1),
          UNIT: unit,            // dépend de INDICATOR -> attribut niveau série
          OBS_STATUS: STATUS[i % 3], // varie par observation
        });
        i++;
      }

  const out = analyze(rows);
  const pct = s => (s * 100).toFixed(0) + '%';
  const line = '─'.repeat(74);

  console.log('\n' + line + '\nÉCHANTILLON : ' + rows.length + ' lignes, ' + Object.keys(rows[0]).length + ' colonnes\n' + line);

  console.log('\n▸ CLÉ CANDIDATE MINIMALE (= dimensions pressenties)\n  { ' + out.key.join(', ') + ' }');

  if (out.pairs.length) {
    console.log('\n▸ PAIRES CODE ↔ LIBELLÉ');
    out.pairs.forEach(p => console.log(`  ${p.code}  ↔  ${p.label}`));
  }

  console.log('\n▸ SUGGESTIONS CLASSÉES PAR COLONNE');
  for (const r of out.results) {
    const flag = r.conflict ? '  ⚠ à trancher (suggestions proches)' : '';
    console.log(`\n  ${r.column}${flag}`);
    r.suggestions.forEach((s, idx) => {
      const bullet = idx === 0 ? '►' : ' ';
      console.log(`    ${bullet} ${pct(s.score).padStart(4)}  ${s.role.padEnd(18)} ${s.reason}`);
    });
  }

  console.log('\n' + line + '\n▸ SQUELETTE DSD PROPOSÉ\n' + line);
  console.log('  Dimensions     : ' + out.skeleton.dimensions.join(', '));
  console.log('  Dim. temps     : ' + out.skeleton.timeDimension);
  console.log('  Mesure primaire: ' + out.skeleton.primaryMeasure);
  console.log('  Attributs      :');
  out.skeleton.attributes.forEach(a => console.log(`     - ${a.id}  (niveau ${a.level})`));

  console.log('\n▸ CODELISTS CANDIDATES');
  out.codelists.forEach(c => {
    console.log(`  ${c.suggestedId}  (${c.size} codes${c.labelColumn ? ', libellés ← ' + c.labelColumn : ''})`);
    console.log(`     standard : ${c.standardHint}`);
  });
  console.log('');
}
