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

  // ---------- Petits outils ----------
  const d = v => Math.floor(v / 10); // dizaine
  const u = v => v % 10;             // unité
  function palier(v, bornes, noms) { for (let i = 0; i < bornes.length; i++) if (v < bornes[i]) return noms[i]; return noms[noms.length - 1]; }
  const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);

  function element(v) { return v === 0 ? 'neutre' : v <= 33 ? 'feu' : v <= 66 ? 'eau' : 'plante'; }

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
    const traits = (options && options.traits) || [];

    // Un trait émergent peut faire apparaître un caractère absent (ex. des ailes malgré Ailes = 00)
    let dAiles = ailes === 0 ? null : d(ailes);
    traits.forEach(t => { if (t.ailes !== undefined && dAiles === null) dAiles = t.ailes; });
    const morpho = { pattes: pattes === 0 ? null : d(pattes), ailes: dAiles };

    const el = element(elem);
    const mouvement = locomotion(loco, morpho);
    const genre = ELEMENTS[el].prefixe + TETES_LATIN[d(tete)];
    const epithete = traits.length ? traits[traits.length - 1].latin : CORPS_LATIN[d(corps)];

    const caracteres = {
      corps: 'Corps ' + CORPS[d(corps)] + ' ' + TEINTES[u(corps)],
      tete: 'Tête ' + TETES[d(tete)],
      queue: queue === 0 ? 'Pas de queue' : 'Queue ' + QUEUES[d(queue)] + ' ' + MOTIFS[u(queue)],
      pattes: pattes === 0 ? 'Pas de pattes' : majuscule(PATTES[d(pattes)]),
      ailes: dAiles === null ? 'Pas d\'ailes' : majuscule(AILES[dAiles]) + (ailes === 0 ? ' (trait émergent)' : '')
    };

    return {
      code,
      espece: { cle: d(corps) + '-' + d(tete) + '-' + el, nom: genre + ' ' + epithete },
      element: ELEMENTS[el].nom,
      caracteres,
      absents: [['queue', queue], ['pattes', pattes], ['ailes', ailes]].filter(x => x[1] === 0 && !(x[0] === 'ailes' && dAiles !== null)).map(x => x[0]),
      locomotion: Object.assign(mouvement, { texte: mouvement.code === 'immobile' ? 'immobile, fixée au sol' : mouvement.ok ? mouvement.code : mouvement.code + ' (non exprimé) : ' + mouvement.exprime }),
      regime: regime === 0 ? 'ne mange pas, vit de son élément' : REGIMES[d(regime)],
      rythme: palier(rythme, [40, 60], ['diurne', 'crépusculaire', 'nocturne']),
      temperament: palier(temper, [20, 40, 60, 80], ['très docile', 'docile', 'curieux', 'plutôt farouche', 'farouche']),
      taille: palier(taille, [20, 40, 60, 80], ['minuscule', 'petite', 'moyenne', 'grande', 'colossale']),
      aptitudes: { taille, force, vitalite, vitesse, temperament: temper, rythme },
      traits: traits.map(t => t.id)
    };
  }

  const api = { lire, element, TABLES: { CORPS, TEINTES, TETES, QUEUES, MOTIFS, PATTES, AILES, LOCOMOTIONS, REGIMES } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Genetique = api;
})(typeof self !== 'undefined' ? self : this);
