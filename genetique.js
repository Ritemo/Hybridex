/* Hybridex : lecture d'un génome de 28 chiffres (ticket #2).
   Transforme un code en fiche : espèce, nom pseudo-latin, caractères, locomotion exprimée, aptitudes.
   Utilisable dans le navigateur (window.Genetique) et dans Node (tests). */
(function (racine) {
  'use strict';

  // ---------- Tables des gènes (index = dizaine, ou unité pour les nuances) ----------
  const CORPS = ['rond', 'allongé', 'massif', 'serpentin', 'trapu', 'élancé', 'segmenté', 'globuleux', 'aplati', 'cristallin'];
  const CORPS_LATIN = ['rotundus', 'longus', 'robustus', 'serpens', 'brevis', 'gracilis', 'articulatus', 'globosus', 'planus', 'crystallinus'];
  const TEINTES = ['rouge', 'orange', 'jaune', 'vert', 'turquoise', 'bleu', 'violet', 'rose', 'brun', 'gris'];
  const TETES = ['ronde', 'à crête', 'à antennes', 'à bec', 'à corne', 'à museau', 'à trompe', 'à mâchoires', 'à couronne de cornes', 'à œil unique'];
  const TETES_LATIN = ['cephalus', 'crista', 'cera', 'rostra', 'cornis', 'rhina', 'boscis', 'gnathus', 'corona', 'ops'];
  const QUEUES = ['fine', 'touffue', 'plate', 'en dard', 'en massue', 'enroulée', 'en éventail', 'fourchue', 'préhensile', 'lumineuse'];
  const MOTIFS = ['unie', 'rayée', 'tachetée', 'annelée', 'en dégradé', 'écaillée', 'pointillée', 'zébrée', 'marbrée', 'étoilée'];
  const PATTES = ['deux pattes', 'quatre pattes', 'six pattes', 'huit pattes', 'nageoires', 'tentacules', 'griffes fouisseuses', 'sabots', 'palmes', 'pattes-ventouses'];
  const AILES = ['moignons d\'ailes', 'ailes à plumes', 'ailes membraneuses', 'élytres', 'voile planeur', 'ailes de saison', 'ailes de saison', 'ailes de saison', 'ailes de saison', 'ailes de saison'];
  const LOCOMOTIONS = ['marche', 'course', 'saut', 'reptation', 'fouissage', 'nage', 'plongée', 'plané', 'vol', 'lévitation'];
  const REGIMES = ['herbivore', 'frugivore', 'nectarivore', 'insectivore', 'piscivore', 'carnivore', 'omnivore', 'charognard', 'minéralivore', 'photosynthèse'];
  const ELEMENTS = { neutre: { nom: 'Neutre', prefixe: 'Aequi' }, feu: { nom: 'Feu', prefixe: 'Pyro' }, eau: { nom: 'Eau', prefixe: 'Hydro' }, plante: { nom: 'Plante', prefixe: 'Sylva' } };

  // ---------- Espèces et noms communs ----------
  // Une espèce = élément + corps + tête + avec ou sans ailes + avec ou sans queue : 400 × 4 = 1 600 espèces.
  // La forme exacte de la queue et des ailes, la teinte, le motif, les pattes et les aptitudes varient au sein d'une espèce.
  const cleEspece = (corps, tete, el, q, a) => [corps, tete, el, q === null || q === undefined ? 'n' : 'q', a === null || a === undefined ? 'n' : 'a'].join('-');
  const cleValide = cle => /^\d-\d-[a-z]+-[qn]-[an]$/.test(String(cle));

  const DEBUTS = {
    feu: ['Braise', 'Flamme', 'Tison', 'Cendre', 'Brasier', 'Étincelle', 'Fournaise', 'Lave', 'Charbon', 'Volcan'],
    eau: ['Flot', 'Bulle', 'Vague', 'Ondée', 'Ruisseau', 'Écume', 'Perle', 'Marée', 'Goutte', 'Givre'],
    plante: ['Feuille', 'Mousse', 'Ronce', 'Sève', 'Bourgeon', 'Fougère', 'Lierre', 'Pétale', 'Racine', 'Gland'],
    neutre: ['Pierre', 'Brume', 'Galet', 'Nuage', 'Poussière', 'Silex', 'Ombre', 'Sable', 'Cristal', 'Argile']
  };
  const FINS = ['boule', 'crête', 'tenne', 'bec', 'corne', 'museau', 'trompe', 'croc', 'couronne', 'œil'];
  let fondatrices = null; // cle complète -> nom, et base (corps-tête-élément) -> { nom, q, a }
  function chargerFondatrices() {
    if (fondatrices) return fondatrices;
    const C = contenu(); if (!C) return { exactes: {}, bases: {} };
    fondatrices = { exactes: {}, bases: {} };
    C.FONDATRICES.forEach(f => {
      const cle = lire(f.code, { sansNom: true }).espece.cle, [cp, tt, el, q, a] = cle.split('-');
      fondatrices.exactes[cle] = f.nom;
      fondatrices.bases[cp + '-' + tt + '-' + el] = { nom: f.nom, q, a };
    });
    return fondatrices;
  }
  // Nom de base d'une lignée (corps-tête-élément) : la fondatrice, sinon le nom fabriqué
  function nomBase(base) {
    const ref = chargerFondatrices().bases[base], [cp, tt, el] = base.split('-');
    return ref ? ref.nom : DEBUTS[el][+cp] + FINS[+tt];
  }
  // Nom latin : binôme pour les 40 fondatrices, puis un 3e mot pour les autres :
  // caudatus (queue, pas d'ailes), volucer (ailes et queue), pinnatus (ailes, pas de queue), nudus (ni l'un ni l'autre)
  function sousEspece(cle) {
    if (chargerFondatrices().exactes[cle]) return '';
    const [, , , q, a] = cle.split('-');
    return q === 'q' ? (a === 'a' ? 'volucer' : 'caudatus') : (a === 'a' ? 'pinnatus' : 'nudus');
  }
  // Nom commun : Ruisseaucroc, Ruisseaucroc ailé, Ruisseaucroc sans queue ; une variante de fondatrice ne cite que ce qui change
  function nomCommun(cle) {
    const F = chargerFondatrices();
    if (F.exactes[cle]) return F.exactes[cle];
    const [cp, tt, el, q, a] = cle.split('-'), ref = F.bases[cp + '-' + tt + '-' + el] || { nom: DEBUTS[el][+cp] + FINS[+tt], q: 'q', a: 'n' };
    const mots = [ref.nom];
    if (a !== ref.a) mots.push(a === 'a' ? 'ailé' : 'sans ailes');
    if (q !== ref.q) mots.push(q === 'q' ? 'à queue' : 'sans queue');
    return mots.join(' ');
  }

  // ---------- Petits outils ----------
  const d = v => Math.floor(v / 10); // dizaine
  const u = v => v % 10;             // unité
  function palier(v, bornes, noms) { for (let i = 0; i < bornes.length; i++) if (v < bornes[i]) return noms[i]; return noms[noms.length - 1]; }
  const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);

  function element(v) { return v === 0 ? 'neutre' : v <= 33 ? 'feu' : v <= 66 ? 'eau' : 'plante'; }

  // Contenu de la saison (synergies) : chargé automatiquement s'il est présent
  const contenu = () => (typeof module !== 'undefined' && module.exports) ? require('./contenu.js') : racine.Contenu;
  const NOMS_GENES = ['corps', 'tete', 'queue', 'pattes', 'ailes', 'locomotion', 'regime', 'element', 'rythme', 'temperament', 'taille', 'force', 'vitalite', 'vitesse'];

  // Une synergie est active si toutes ses conditions sont vraies sur les gènes bruts
  function condition(c, genes) {
    const v = genes[NOMS_GENES.indexOf(c.gene)];
    if (c.formes) {
      const categoriel = ['queue', 'pattes', 'ailes', 'locomotion', 'regime'].indexOf(c.gene) >= 0;
      if (categoriel && v === 0) return false; // un caractère absent n'a pas de forme
      if (c.formes.indexOf(d(v)) < 0) return false;
    }
    if (c.element && element(v) !== c.element) return false;
    if (c.min !== undefined && v < c.min) return false;
    if (c.max !== undefined && v > c.max) return false;
    return true;
  }
  // Maladies génétiques : se lisent dans les gènes bruts. Renvoie les identifiants (dans l'ordre du contenu).
  // trisomie : deux gènes voisins identiques et présents dans un même chromosome ; pour la Morphologie,
  // la partie en double est celle du second gène de la paire.
  function maladies(g) {
    const out = [];
    const paire = (debut, fin) => { for (let i = debut; i < fin; i++) if (g[i] !== 0 && g[i] === g[i + 1]) return i + 1; return -1; };
    const m = paire(0, 4); if (m >= 0) out.push({ id: 'trisomie-m', partie: ['corps', 'tete', 'queue', 'pattes', 'ailes'][m] });
    if (paire(5, 9) >= 0) out.push({ id: 'trisomie-e' });
    if (paire(10, 13) >= 0) out.push({ id: 'trisomie-a' });
    if (u(g[0]) === 0 && u(g[1]) === 0) out.push({ id: 'albinisme' });
    else if (u(g[0]) === 9 && u(g[1]) === 9) out.push({ id: 'melanisme' });
    if (u(g[1]) === 7 && g[2] !== 0 && u(g[2]) === 7) out.push({ id: 'vairons' });
    // Écologie : insomnie (rythme 99), allergie (Feu nourri de lumière : régime photosynthèse pure, 97 ou plus)
    if (g[8] === 99) out.push({ id: 'insomnie' });
    if (element(g[7]) === 'feu' && g[6] >= 97) out.push({ id: 'allergie' });
    // Aptitudes : nanisme (taille 00, sauf gigantisme), os fragiles (force 95 ou plus, vitalité 09 ou moins)
    if (g[10] === 0 && !out.some(x => x.id === 'trisomie-a')) out.push({ id: 'nanisme' });
    if (g[11] >= 95 && g[12] <= 9) out.push({ id: 'fragilite' });
    return out;
  }

  // Chromosomes du génome : Morphologie (gènes 0 à 4), Écologie (5 à 9), Aptitudes (10 à 13)
  const CHROMOSOMES = [{ nom: 'Morphologie', court: 'Morpho', debut: 0, fin: 5 }, { nom: 'Écologie', court: 'Écolo', debut: 5, fin: 10 }, { nom: 'Aptitudes', court: 'Aptitudes', debut: 10, fin: 14 }];
  const chromosomeDuGene = i => (i < 5 ? 0 : i < 10 ? 1 : 2);
  const LIBELLES_GENES = ['Corps', 'Tête', 'Queue', 'Pattes', 'Ailes', 'Locomotion', 'Régime', 'Élément', 'Rythme', 'Tempérament', 'Taille', 'Force', 'Vitalité', 'Vitesse'];
  // Chromosome touché par une mutation (les anciennes sauvegardes n'ont que le nom du gène)
  function chromosomeMutation(m) {
    if (!m) return -1;
    if (typeof m.chromosome === 'number') return m.chromosome;
    if (typeof m.position === 'number') return chromosomeDuGene(Math.floor(m.position / 2));
    const i = LIBELLES_GENES.indexOf(String(m.gene || '').split(' et ')[0]);
    return i >= 0 ? chromosomeDuGene(i) : -1;
  }
  // Lettre de chaque maladie et chromosome qui la porte ; M est réservée aux mutations
  const LETTRES = {
    'trisomie-m': ['T', 0, 'trisomie'], 'trisomie-e': ['T', 1, 'trisomie'], 'trisomie-a': ['T', 2, 'trisomie'],
    albinisme: ['A', 0, 'albinisme'], melanisme: ['N', 0, 'mélanisme'], vairons: ['V', 0, 'yeux vairons'],
    insomnie: ['I', 1, 'insomnie'], allergie: ['L', 1, 'allergie'], nanisme: ['P', 2, 'nanisme'], fragilite: ['F', 2, 'os fragiles']
  };
  const SENS_LETTRES = { T: 'trisomie', M: 'mutation à la naissance', A: 'albinisme', N: 'mélanisme', V: 'yeux vairons', I: 'insomnie', L: 'allergie', P: 'nanisme', F: 'os fragiles' };
  // Lettres posées sur chaque chromosome : une par maladie, M pour une mutation
  function marques(codeC, mutation) {
    const g = [], c = String(codeC || '');
    for (let i = 0; i < 14; i++) g.push(+c.substr(i * 2, 2) || 0);
    const out = [[], [], []];
    maladies(g).forEach(x => { const l = LETTRES[x.id]; if (l) out[l[1]].push(l[0]); });
    const k = chromosomeMutation(mutation); if (k >= 0) out[k].push('M');
    return out;
  }

  function synergiesActives(genes, liste) {
    return (liste || []).filter(s => s.si.every(c => condition(c, genes)));
  }

  // ---------- Locomotion : le mode codé ne s'exprime que si le corps le permet ----------
  // Mode de secours : on descend cette liste jusqu'au premier mode possible (la reptation l'est toujours)
  const SECOURS = {
    vol: ['plané', 'saut', 'course', 'marche', 'reptation'],
    plané: ['saut', 'marche', 'reptation'],
    plongée: ['nage', 'reptation'],
    nage: ['reptation'],
    fouissage: ['marche', 'reptation'],
    course: ['marche', 'reptation'],
    saut: ['marche', 'reptation'],
    marche: ['reptation']
  };
  function possible(mode, corps) {
    const pattes = corps.pattes, ailes = corps.ailes; // null si absentes (00), sinon dizaine
    const terrestres = pattes !== null && [0, 1, 2, 3, 6, 7, 8, 9].indexOf(pattes) >= 0;
    switch (mode) {
      case 'vol': return ailes !== null && ailes >= 1 && ailes !== 4;        // pas avec des moignons ni un simple voile
      case 'plané': return ailes !== null && ailes >= 1;                     // tout sauf les moignons
      case 'nage': case 'plongée': return pattes === 4 || pattes === 8 || pattes === 5; // nageoires, palmes, tentacules
      case 'fouissage': return pattes === 6;
      case 'marche': case 'course': case 'saut': return terrestres;
      default: return true; // reptation, lévitation, immobile
    }
  }
  function locomotion(v, corps) {
    if (v === 0) return { code: 'immobile', exprime: 'immobile', ok: true };
    const code = LOCOMOTIONS[d(v)];
    if (possible(code, corps)) return { code, exprime: code, ok: true };
    const repli = (SECOURS[code] || ['reptation']).find(m => possible(m, corps)) || 'reptation';
    return { code, exprime: repli, ok: false };
  }

  // ---------- Lecture d'un génome ----------
  // options.traits : traits émergents ajoutés par les synergies (ticket #6), ex. [{ id: 'ailes', latin: 'alatus', ailes: 1 }]
  function lire(code, options) {
    if (typeof code !== 'string' || !/^\d{28}$/.test(code)) return null;
    const g = []; for (let i = 0; i < 28; i += 2) g.push(+code.slice(i, i + 2));
    const [corps, tete, queue, pattes, ailes, loco, regime, elem, rythme, temper, taille, force, vitalite, vitesse] = g;
    options = options || {};
    let traits = options.traits;
    if (!traits) {
      const liste = options.synergies === false ? [] : (options.synergies || (contenu() || {}).SYNERGIES);
      traits = synergiesActives(g, liste);
    }

    // Un trait émergent peut faire apparaître un caractère absent (ex. des ailes malgré Ailes = 00)
    let dAiles = ailes === 0 ? null : d(ailes);
    traits.forEach(t => { if (t.ailes !== undefined && dAiles === null) dAiles = t.ailes; });
    const morpho = { pattes: pattes === 0 ? null : d(pattes), ailes: dAiles };

    const el = element(elem);
    const mouvement = locomotion(loco, morpho);
    const genre = ELEMENTS[el].prefixe + TETES_LATIN[d(tete)];
    const epithete = traits.length ? traits[0].latin : CORPS_LATIN[d(corps)]; // le premier trait (ordre du contenu) donne son nom

    const caracteres = {
      corps: 'Corps ' + CORPS[d(corps)] + ' ' + TEINTES[u(corps)],
      tete: 'Tête ' + TETES[d(tete)],
      queue: queue === 0 ? 'Pas de queue' : 'Queue ' + QUEUES[d(queue)] + ' ' + MOTIFS[u(queue)],
      pattes: pattes === 0 ? 'Pas de pattes' : majuscule(PATTES[d(pattes)]),
      ailes: dAiles === null ? 'Pas d\'ailes' : majuscule(AILES[dAiles]) + (ailes === 0 ? ' (trait émergent)' : '')
    };

    return {
      code,
      espece: (() => {
        const cle = cleEspece(d(corps), d(tete), el, queue === 0 ? null : d(queue), dAiles);
        if (options.sansNom) return { cle, nom: genre + ' ' + epithete, nomCommun: null };
        const sous = sousEspece(cle);
        return { cle, nom: genre + ' ' + epithete + (sous ? ' ' + sous : ''), nomCommun: nomCommun(cle) };
      })(),
      element: ELEMENTS[el].nom,
      caracteres,
      absents: [['queue', queue], ['pattes', pattes], ['ailes', ailes]].filter(x => x[1] === 0 && !(x[0] === 'ailes' && dAiles !== null)).map(x => x[0]),
      locomotion: Object.assign(mouvement, { texte: mouvement.code === 'immobile' ? 'immobile, fixée au sol' : mouvement.ok ? mouvement.code : mouvement.code + ' (non exprimé) : ' + mouvement.exprime }),
      regime: regime === 0 ? 'ne mange pas, vit de son élément' : REGIMES[d(regime)],
      rythme: palier(rythme, [40, 60], ['diurne', 'crépusculaire', 'nocturne']),
      temperament: palier(temper, [20, 40, 60, 80], ['très docile', 'docile', 'curieux', 'plutôt farouche', 'farouche']),
      taille: palier(taille, [20, 40, 60, 80], ['minuscule', 'petite', 'moyenne', 'grande', 'colossale']),
      aptitudes: { taille, force, vitalite, vitesse, temperament: temper, rythme },
      traits: traits.map(t => t.id),
      maladies: maladies(g).map(x => { const def = ((contenu() || {}).MALADIES || []).find(y => y.id === x.id) || {}; return { id: x.id, partie: x.partie || null, nom: def.nom || x.id, texte: def.texte || '', effet: def.effet || '' }; }),
      synergies: traits.map(t => ({ id: t.id, nom: t.nom, effet: t.effet, dessin: t.dessin }))
    };
  }

  // Texte court d'un gène (pour le tableau des chances du labo)
  function decrire(i, v) {
    const absent = { 2: 'pas de queue', 3: 'pas de pattes', 4: 'pas d\'ailes', 5: 'immobile', 6: 'ne mange pas' };
    if (i >= 2 && i <= 6 && v === 0) return absent[i];
    switch (i) {
      case 0: return CORPS[d(v)] + ', ' + TEINTES[u(v)];
      case 1: return TETES[d(v)].replace(/^à /, '');
      case 2: return QUEUES[d(v)];
      case 3: return PATTES[d(v)];
      case 4: return AILES[d(v)].replace(/^ailes /, '');
      case 5: return LOCOMOTIONS[d(v)];
      case 6: return REGIMES[d(v)];
      case 7: return ELEMENTS[element(v)].nom;
      default: return String(v).padStart(2, '0');
    }
  }

  const api = { CHROMOSOMES, SENS_LETTRES, marques, chromosomeMutation, lire, element, decrire, maladies, nomCommun, nomBase, sousEspece, cleValide, synergiesActives, NOMS_GENES, TABLES: { CORPS, TEINTES, TETES, QUEUES, MOTIFS, PATTES, AILES, LOCOMOTIONS, REGIMES } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Genetique = api;
})(typeof self !== 'undefined' ? self : this);
