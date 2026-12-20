/* Hybridex : règles de la partie (tickets #5 et #6), sans écran.
   Créatures de départ, incubateurs, éclosion, carnet des synergies et indices.
   Chaque fonction renvoie une nouvelle partie (sans modifier celle reçue) ; l'appli se charge de la dater et de l'enregistrer.
   Utilisable dans le navigateur (window.Partie) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const X = () => enNode ? require('./croisement.js') : racine.Croisement;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;

  const NB_INCUBATEURS = 3;
  const DUREE = 4 * 3600 * 1000;      // 4 heures
  const DUREE_RAPIDE = 60 * 1000;     // 1 minute, pour tester
  const copie = p => JSON.parse(JSON.stringify(p));

  // Complète une partie (ancienne version ou toute neuve) sans changer sa date : même résultat sur tous les appareils
  function completer(profil) {
    const p = copie(profil);
    p.incubateurs = p.incubateurs || [];
    while (p.incubateurs.length < NB_INCUBATEURS) p.incubateurs.push(null);
    p.croisements = p.croisements || 0;
    p.carnet = p.carnet || {};
    p.carnet.synergies = p.carnet.synergies || [];
    p.reglages = p.reglages || { rapide: false };
    if (!p.creatures || !p.creatures.length) {
      // Départ : l'œuf du joueur, une Cornebrûle et une Hydrocauda (de quoi découvrir les ailes en les croisant)
      const depart = [{ id: 'c1', code: p.oeuf, origine: 'oeuf', parents: null, ne: p.cree || 0, surnom: '' }];
      C().DEPART.forEach((nom, k) => {
        const f = C().FONDATRICES.find(x => x.nom === nom);
        depart.push({ id: 'c' + (k + 2), code: X().individu(f, X().graine(p.joueur + ':' + nom)), origine: 'depart', parents: null, ne: p.cree || 0, surnom: '' });
      });
      p.creatures = depart;
    }
    p.prochain = Math.max(p.prochain || 0, p.creatures.length + 1);
    return p;
  }

  const duree = p => (p.reglages && p.reglages.rapide) ? DUREE_RAPIDE : DUREE;
  const creature = (p, id) => p.creatures.find(c => c.id === id);
  const libre = p => p.incubateurs.findIndex(x => !x);

  // Lance un croisement dans le premier incubateur libre. Renvoie { profil } ou { erreur }.
  function lancer(profil, idA, idB, maintenant, rand) {
    const p = completer(profil);
    if (idA === idB) return { erreur: 'Il faut deux créatures différentes.' };
    const a = creature(p, idA), b = creature(p, idB);
    if (!a || !b) return { erreur: 'Créature introuvable.' };
    const k = libre(p);
    if (k < 0) return { erreur: 'Les 3 incubateurs sont occupés.' };
    const r = X().croiser(a.code, b.code, rand);
    p.incubateurs[k] = { parents: [idA, idB], code: r.code, mutation: r.mutation, debut: maintenant, fin: maintenant + duree(p) };
    p.croisements++;
    return { profil: p, incubateur: k };
  }

  // Fait éclore l'œuf d'un incubateur s'il est prêt. Renvoie { profil, creature, nouvelles } ou { erreur }.
  function eclore(profil, k, maintenant) {
    const p = completer(profil), oeuf = p.incubateurs[k];
    if (!oeuf) return { erreur: 'Incubateur vide.' };
    if (maintenant < oeuf.fin) return { erreur: 'L\'œuf n\'est pas encore prêt.' };
    const c = { id: 'c' + p.prochain, code: oeuf.code, origine: 'croisement', parents: oeuf.parents, mutation: oeuf.mutation || null, ne: maintenant, surnom: '' };
    p.prochain++;
    p.creatures.push(c);
    p.incubateurs[k] = null;
    const nouvelles = noter(p, c.code, maintenant);
    return { profil: p, creature: c, nouvelles };
  }

  // Inscrit au carnet les synergies d'une créature qui n'y sont pas encore (modifie p). Renvoie les nouvelles.
  function noter(p, code, maintenant) {
    const connues = p.carnet.synergies.map(s => s.id);
    const nouvelles = G().lire(code).traits.filter(t => connues.indexOf(t) < 0);
    nouvelles.forEach(id => p.carnet.synergies.push({ id, date: maintenant }));
    return nouvelles;
  }

  // Indices visibles : un au départ, puis un de plus tous les 3 croisements (jusqu'aux objectifs du ticket #12)
  function indices(profil) {
    const p = completer(profil);
    const connues = p.carnet.synergies.map(s => s.id);
    const restantes = C().SYNERGIES.filter(s => connues.indexOf(s.id) < 0);
    return restantes.slice(0, 1 + Math.floor(p.croisements / 3)).map(s => ({ id: s.id, indice: s.indice }));
  }

  function renommer(profil, id, surnom) {
    const p = completer(profil), c = creature(p, id);
    if (c) c.surnom = String(surnom || '').trim().slice(0, 20);
    return p;
  }

  const api = { completer, lancer, eclore, noter, indices, renommer, duree, NB_INCUBATEURS, DUREE, DUREE_RAPIDE };
  if (enNode) module.exports = api;
  else racine.Partie = api;
})(typeof self !== 'undefined' ? self : this);
