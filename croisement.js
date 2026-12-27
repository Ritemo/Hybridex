/* Hybridex : croisements et individus (tickets #3 et #5).
   - individu : une créature sauvage tirée d'une espèce fondatrice
   - chances : ce que deux parents peuvent transmettre, gène par gène
   - croiser : le génome d'un enfant (dominance, moyenne ± 5, mutation 5 %)
   Utilisable dans le navigateur (window.Croisement) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;

  const NOMS = ['corps', 'tete', 'queue', 'pattes', 'ailes', 'locomotion', 'regime', 'element', 'rythme', 'temperament', 'taille', 'force', 'vitalite', 'vitesse'];
  const LIBELLES = ['Corps', 'Tête', 'Queue', 'Pattes', 'Ailes', 'Locomotion', 'Régime', 'Élément', 'Rythme', 'Tempérament', 'Taille', 'Force', 'Vitalité', 'Vitesse'];
  const CATEGORIES = [0, 1, 2, 3, 4, 5, 6]; // transmis en entier par un parent
  const CHIFFRES = [8, 9, 10, 11, 12, 13];  // moyenne des parents ± 5
  const ELEMENT = 7;                        // transmis en entier, 50/50
  const MUTATION = 0.05;

  const genes = code => { const g = []; for (let i = 0; i < 28; i += 2) g.push(+code.slice(i, i + 2)); return g; };
  const code = g => g.map(v => String(Math.max(0, Math.min(99, v))).padStart(2, '0')).join('');
  const borne = v => Math.max(0, Math.min(99, v));
  const entier = (rand, a, b) => a + Math.floor(rand() * (b - a + 1)); // entier entre a et b inclus

  // Générateur pseudo-aléatoire reproductible à partir d'un texte (même graine, même suite)
  function graine(texte) {
    let h = 1779033703 ^ texte.length;
    for (let i = 0; i < texte.length; i++) { h = Math.imul(h ^ texte.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // ---------- Individus sauvages ----------
  // Même espèce que la fondatrice (corps, tête, élément), nuances et aptitudes qui varient
  function individu(fondatrice, rand) {
    rand = rand || Math.random;
    const g = genes(fondatrice.code);
    // La dizaine (la forme) ne change pas. Un caractère présent ne doit jamais tomber sur 00 (absent).
    const nuance = i => {
      if (i >= 2 && g[i] === 0) return;
      const dz = Math.floor(g[i] / 10);
      g[i] = dz * 10 + (i >= 2 && dz === 0 ? entier(rand, 1, 9) : entier(rand, 0, 9));
    };
    [0, 1, 2, 3, 4, 5, 6].forEach(nuance);
    const el = G().element(g[ELEMENT]);
    g[ELEMENT] = el === 'neutre' ? 0 : el === 'feu' ? entier(rand, 1, 33) : el === 'eau' ? entier(rand, 34, 66) : entier(rand, 67, 99);
    CHIFFRES.forEach(i => { g[i] = borne(g[i] + entier(rand, -12, 12)); });
    // le rythme reste dans sa plage (une espèce nocturne ne devient pas diurne)
    const plage = v => v < 40 ? [0, 39] : v < 60 ? [40, 59] : [60, 99];
    const [lo, hi] = plage(+fondatrice.code.slice(16, 18));
    g[8] = Math.max(lo, Math.min(hi, g[8]));
    return code(g);
  }

  // ---------- Dominance ----------
  function forme(i, v) { return (CATEGORIES.indexOf(i) >= 0 && i >= 2 && v === 0) ? null : Math.floor(v / 10); }
  function dominant(i, v) {
    const f = forme(i, v); if (f === null) return false;
    return ((C().DOMINANTS || {})[NOMS[i]] || []).indexOf(f) >= 0;
  }
  // Probabilité que l'enfant reçoive la valeur du parent A pour le gène i
  function partA(i, va, vb) {
    if (va === vb) return 1;
    if (i === ELEMENT) return 0.5;
    const da = dominant(i, va), db = dominant(i, vb);
    if (forme(i, va) === forme(i, vb)) return 0.5; // même forme, nuances différentes
    return da && !db ? 0.75 : db && !da ? 0.25 : 0.5;
  }

  // ---------- Ce que les parents peuvent transmettre ----------
  function chances(codeA, codeB) {
    const a = genes(codeA), b = genes(codeB);
    return NOMS.map((nom, i) => {
      if (CHIFFRES.indexOf(i) >= 0) {
        const m = Math.round((a[i] + b[i]) / 2);
        return { nom, libelle: LIBELLES[i], type: 'chiffre', min: borne(m - 5), max: borne(m + 5), a: a[i], b: b[i] };
      }
      const p = partA(i, a[i], b[i]);
      return { nom, libelle: LIBELLES[i], type: 'categorie', a: a[i], b: b[i], pA: p, pB: 1 - p };
    });
  }

  // ---------- Croisement ----------
  // cachesA, cachesB : exemplaires cachés des parents { q, a, t } (queue, ailes : 2 chiffres ; teinte : 1 chiffre).
  // Sans exemplaire caché connu, le parent est « pur » : son exemplaire caché est le même que le visible.
  function croiser(codeA, codeB, rand, cachesA, cachesB) {
    rand = rand || Math.random;
    const a = genes(codeA), b = genes(codeB), e = [];
    NOMS.forEach((_, i) => {
      if (CHIFFRES.indexOf(i) >= 0) e[i] = borne(Math.round((a[i] + b[i]) / 2) + entier(rand, -5, 5));
      else e[i] = rand() < partA(i, a[i], b[i]) ? a[i] : b[i];
    });
    const caches = mendel(a, b, cachesA, cachesB, rand, e);
    let enfant = code(e), mutation = null;
    if (rand() < MUTATION) { const r = muter(enfant, rand); enfant = r.code; mutation = r.mutation; }
    return { code: enfant, mutation, caches };
  }

  // ---------- Gènes cachés (hérédité de Mendel) ----------
  // Pour la queue, les ailes et la teinte, chaque créature a deux exemplaires : un visible, un caché.
  // Chaque parent en transmet un au hasard. « Avec queue » domine « sans queue » ; « sans ailes » domine « avec ailes » ;
  // pour la teinte, la couleur la plus foncée (chiffre le plus petit) domine.
  const pur = (g, c) => ({ q: c && c.q !== undefined ? c.q : g[2], a: c && c.a !== undefined ? c.a : g[4], t: c && c.t !== undefined ? c.t : g[0] % 10 });
  function mendel(a, b, cachesA, cachesB, rand, e) {
    const ca = pur(a, cachesA), cb = pur(b, cachesB);
    const deux = (va, ha, vb, hb) => [rand() < 0.5 ? va : ha, rand() < 0.5 ? vb : hb];
    // queue
    let [x, y] = deux(a[2], ca.q, b[2], cb.q);
    let vis = x === 0 ? y : y === 0 ? x : (rand() < 0.5 ? x : y), cache = vis === x ? y : x;
    e[2] = vis; const q = cache;
    // ailes (l'absence domine)
    [x, y] = deux(a[4], ca.a, b[4], cb.a);
    vis = x === 0 || y === 0 ? 0 : (rand() < 0.5 ? x : y); cache = vis === x ? y : x;
    e[4] = vis; const al = cache;
    // teinte (le chiffre des unités du corps)
    [x, y] = deux(a[0] % 10, ca.t, b[0] % 10, cb.t);
    vis = Math.min(x, y); cache = Math.max(x, y);
    e[0] = Math.floor(e[0] / 10) * 10 + vis;
    return { q, a: al, t: cache };
  }
  // Exemplaires cachés d'une créature sauvage : le plus souvent identiques au visible, parfois « porteuse »
  function cachesSauvages(codeC, rand) {
    rand = rand || Math.random;
    const g = genes(codeC), c = { q: g[2], a: g[4], t: g[0] % 10 };
    if (g[2] !== 0 && rand() < 0.25) c.q = rand() < 0.6 ? 0 : entier(rand, 0, 9) * 10 + entier(rand, 1, 9); // sans queue : forcément pur (récessif)
    if (rand() < 0.3) c.a = g[4] === 0 ? entier(rand, 1, 4) * 10 + entier(rand, 0, 9) : (rand() < 0.5 ? g[4] : entier(rand, 1, 4) * 10 + entier(rand, 0, 9));
    if (rand() < 0.3) c.t = entier(rand, 0, 9);
    return c;
  }

  // ---------- Mutations, de la plus légère à la plus forte ----------
  // légère (60 %) : un chiffre bouge de 1 à 3 crans ; effacement (15 %) : un caractère disparaît (00) ;
  // inversion (15 %) : deux aptitudes échangent leurs valeurs ; doublon (10 %) : une aptitude doublée (+25), une autre affaiblie (-15)
  const APTITUDES = [10, 11, 12, 13]; // taille, force, vitalité, vitesse
  function muter(enfant, rand) {
    rand = rand || Math.random;
    const g = genes(enfant), t = rand();
    if (t < 0.15) {
      const presents = [2, 3, 4].filter(i => g[i] !== 0);
      if (presents.length) {
        const i = presents[entier(rand, 0, presents.length - 1)], avant = g[i]; g[i] = 0;
        return { code: code(g), mutation: { type: 'effacement', gravite: 'moyenne', chromosome: 0, gene: LIBELLES[i], avant, apres: 0, texte: 'Effacement : ' + LIBELLES[i].toLowerCase() + ' disparu' + (i === 2 ? 'e' : 'es') } };
      }
    } else if (t < 0.30) {
      const i = APTITUDES[entier(rand, 0, 3)];
      let j = APTITUDES[entier(rand, 0, 2)]; if (j >= i) j = APTITUDES[APTITUDES.indexOf(j) + 1];
      if (g[i] !== g[j]) {
        const avant = g[i]; [g[i], g[j]] = [g[j], g[i]];
        return { code: code(g), mutation: { type: 'inversion', gravite: 'moyenne', chromosome: 2, gene: LIBELLES[i] + ' et ' + LIBELLES[j], avant, apres: g[i], texte: 'Inversion : ' + LIBELLES[i].toLowerCase() + ' et ' + LIBELLES[j].toLowerCase() + ' échangées' } };
      }
    } else if (t < 0.40) {
      const i = APTITUDES[entier(rand, 1, 3)], j = APTITUDES.filter(x => x !== i)[entier(rand, 0, 2)];
      const avant = g[i]; g[i] = borne(g[i] + 25); g[j] = borne(g[j] - 15);
      return { code: code(g), mutation: { type: 'doublon', gravite: 'forte', chromosome: 2, gene: LIBELLES[i], avant, apres: g[i], texte: 'Doublon : ' + LIBELLES[i].toLowerCase() + ' +25, ' + LIBELLES[j].toLowerCase() + ' -15' } };
    }
    // Mutation légère (aussi quand les autres ne peuvent pas s'appliquer)
    const pos = entier(rand, 0, 27), c = code(g), avant = +c[pos];
    const pas = entier(rand, 1, 3) * (rand() < 0.5 ? -1 : 1);
    let apres = avant + pas; if (apres < 0 || apres > 9) apres = avant - pas;
    return { code: c.slice(0, pos) + apres + c.slice(pos + 1), mutation: { type: 'legere', gravite: 'légère', position: pos, chromosome: Math.floor(pos / 2) < 5 ? 0 : Math.floor(pos / 2) < 10 ? 1 : 2, gene: LIBELLES[Math.floor(pos / 2)], avant, apres, texte: 'Mutation légère : ' + LIBELLES[Math.floor(pos / 2)].toLowerCase() + ' (' + avant + ' → ' + apres + ')' } };
  }

  const api = { individu, chances, croiser, muter, graine, partA, mendel, cachesSauvages, NOMS, LIBELLES, MUTATION };
  if (enNode) module.exports = api;
  else racine.Croisement = api;
})(typeof self !== 'undefined' ? self : this);
