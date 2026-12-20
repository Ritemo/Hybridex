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
  // Une espèce = élément + corps + tête + queue + ailes (forme de chaque partie, ou absente).
  // Teinte, motif, pattes et aptitudes varient au sein d'une même espèce.
  // Les ailes 5 à 9 sont toutes des « ailes de saison » : une seule classe.
  const classeAiles = a => a === null || a === undefined ? 'x' : String(Math.min(a, 5));
  const cleEspece = (corps, tete, el, q, a) => [corps, tete, el, q === null || q === undefined ? 'x' : q, classeAiles(a)].join('-');

  const DEBUTS = {
    feu: ['Braise', 'Flamme', 'Tison', 'Cendre', 'Brasier', 'Étincelle', 'Fournaise', 'Lave', 'Charbon', 'Volcan'],
    eau: ['Flot', 'Bulle', 'Vague', 'Ondée', 'Ruisseau', 'Écume', 'Perle', 'Marée', 'Goutte', 'Givre'],
    plante: ['Feuille', 'Mousse', 'Ronce', 'Sève', 'Bourgeon', 'Fougère', 'Lierre', 'Pétale', 'Racine', 'Gland'],
    neutre: ['Pierre', 'Brume', 'Galet', 'Nuage', 'Poussière', 'Silex', 'Ombre', 'Sable', 'Cristal', 'Argile']
  };
  const FINS = ['boule', 'crête', 'tenne', 'bec', 'corne', 'museau', 'trompe', 'croc', 'couronne', 'œil'];
  const AILES_NOM = ['manchot', 'plumé', 'membraneux', 'cuirassé', 'planeur', 'saisonnier'];
  const QUEUES_NOM = ['fine', 'touffue', 'plate', 'en dard', 'en massue', 'enroulée', 'en éventail', 'fourchue', 'préhensile', 'lumineuse'];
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
  // Nom latin de sous-espèce (3e mot) : ailes et queue. Les 40 fondatrices gardent leur binôme (Hydrorhina longus).
  // Chaque forme a sa propre terminaison : -atus, -urus, -ifer, -alis, -iger, -ilis...
  const QUEUES_LAT = ['flagellatus', 'comatus', 'planurus', 'aculeatus', 'claviger', 'spiralis', 'flabellifer', 'furcatus', 'prehensilis', 'lucifer'];
  const AILES_SEULES = ['brachypterus', 'pennatus', 'membranaceus', 'elytratus', 'velifer', 'vernalis'];
  const AILES_PREFIXE = ['brachy', 'penni', 'membrani', 'elytri', 'veli', 'verni'];
  function sousEspece(cle) {
    if (chargerFondatrices().exactes[cle]) return '';
    const [, , , q, a] = cle.split('-');
    if (q === 'x' && a === 'x') return 'nudus';
    if (q === 'x') return AILES_SEULES[+a];
    if (a === 'x') return QUEUES_LAT[+q];
    return AILES_PREFIXE[+a] + QUEUES_LAT[+q];
  }

  // Ruisseaucroc plumé à queue plate ; une variante de fondatrice ne cite que ce qui change (Hydrocauda plumé, Cornebrûle sans queue)
  function nomCommun(cle) {
    const F = chargerFondatrices();
    if (F.exactes[cle]) return F.exactes[cle];
    const [cp, tt, el, q, a] = cle.split('-'), ref = F.bases[cp + '-' + tt + '-' + el];
    const mots = [ref ? ref.nom : DEBUTS[el][+cp] + FINS[+tt]];
    const montrerA = !ref || ref.a !== a, montrerQ = !ref || ref.q !== q;
    if (montrerA) { if (a !== 'x') mots.push(AILES_NOM[+a]); else if (ref) mots.push('sans ailes'); }
    if (montrerQ) { if (q !== 'x') mots.push('à queue ' + QUEUES_NOM[+q]); else if (ref) mots.push('sans queue'); }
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

  const api = { lire, element, decrire, maladies, nomCommun, sousEspece, synergiesActives, NOMS_GENES, TABLES: { CORPS, TEINTES, TETES, QUEUES, MOTIFS, PATTES, AILES, LOCOMOTIONS, REGIMES } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Genetique = api;
})(typeof self !== 'undefined' ? self : this);
