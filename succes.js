/* Hybridex : succès à collectionner.
   Chaque succès se calcule à partir de la partie (rien d'autre à enregistrer que la date d'obtention).
   Utilisable dans le navigateur (window.Succes) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;
  const P = () => enNode ? require('./partie.js') : racine.Partie;

  // Quelques mesures sur la partie
  function mesures(p) {
    const especes = (p.especes || []).filter(G().cleValide);
    const fond = C().FONDATRICES.map(f => ({ f, cle: G().lire(f.code).espece.cle }));
    const vues = fond.filter(x => especes.indexOf(x.cle) >= 0);
    const parBiome = {};
    fond.forEach(x => { parBiome[x.f.biome] = parBiome[x.f.biome] || { vues: 0, total: 0 }; parBiome[x.f.biome].total++; if (especes.indexOf(x.cle) >= 0) parBiome[x.f.biome].vues++; });
    const bases = {};
    especes.forEach(cle => { const b = cle.split('-').slice(0, 3).join('-'); bases[b] = (bases[b] || 0) + 1; });
    const creatures = p.creatures || [];
    return {
      captures: (p.totaux || {}).captures || 0, eclosions: (p.totaux || {}).eclosions || 0,
      objectifs: (p.totaux || {}).objectifs || 0, contrats: (p.totaux || {}).contrats || 0,
      fondatrices: vues.length, biomeComplet: Math.max(0, ...Object.keys(parBiome).map(b => parBiome[b].vues / parBiome[b].total)),
      especes: especes.length, ligneeComplete: Math.max(0, ...Object.keys(bases).map(b => bases[b])),
      synergies: ((p.carnet || {}).synergies || []).length,
      victoires: (p.combats || {}).victoires || 0,
      niveau: Math.max(1, ...creatures.map(c => c.niveau || 1)),
      rang: Math.max(0, ...creatures.map(c => P().rang(c.xp))),
      malade: creatures.some(c => (G().lire(c.code).maladies || []).length) ? 1 : 0,
      echanges: creatures.filter(c => c.origine === 'echange').length,
      prets: creatures.filter(c => c.pretDe).length,
      surnoms: creatures.filter(c => c.surnom).length,
      chroma: creatures.filter(c => c.chroma).length,
      commandes: (p.totaux || {}).commandes || 0,
      niveauJoueur: P().niveauJoueur(p).niveau,
      legendaires: (p.totaux || {}).legendaires || 0,
      revele: creatures.filter(c => c.revele && Object.keys(c.revele).length).length,
      mythiques: (p.mythiques || []).length,
      arene: (p.totaux && p.totaux.areneMeilleur) || 0
    };
  }

  // id, symbole, nom, ce qu'il faut faire, mesure et cible
  const LISTE = [
    ['capture1', '🎯', 'Premier filet', 'Capturer une créature', 'captures', 1],
    ['capture10', '🥅', 'Chasseur', 'Capturer 10 créatures', 'captures', 10],
    ['capture50', '🏹', 'Grand chasseur', 'Capturer 50 créatures', 'captures', 50],
    ['fond5', '🔍', 'Explorateur', 'Rencontrer 5 fondatrices', 'fondatrices', 5],
    ['fond20', '🧭', 'Naturaliste', 'Rencontrer 20 fondatrices', 'fondatrices', 20],
    ['fond40', '🌍', 'Encyclopédie vivante', 'Rencontrer les 40 fondatrices', 'fondatrices', 40],
    ['biome', '🏞️', 'Tour du biome', 'Rencontrer toutes les fondatrices d\'un biome', 'biomeComplet', 1],
    ['oeuf1', '🥚', 'Premier œuf', 'Faire éclore un œuf', 'eclosions', 1],
    ['oeuf10', '🧪', 'Généticien', 'Faire éclore 10 œufs', 'eclosions', 10],
    ['oeuf50', '🧬', 'Maître généticien', 'Faire éclore 50 œufs', 'eclosions', 50],
    ['niv3', '🌱', 'Petits-enfants', 'Obtenir une créature de niveau 3', 'niveau', 3],
    ['niv5', '🌳', 'Grande famille', 'Obtenir une créature de niveau 5', 'niveau', 5],
    ['esp10', '📗', 'Collectionneur', 'Découvrir 10 espèces', 'especes', 10],
    ['esp50', '📚', 'Bibliothèque', 'Découvrir 50 espèces', 'especes', 50],
    ['esp100', '🏛️', 'Muséum', 'Découvrir 100 espèces', 'especes', 100],
    ['lignee', '🧩', 'Lignée complète', 'Obtenir les 4 variantes d\'une lignée', 'ligneeComplete', 4],
    ['syn1', '✨', 'Première synergie', 'Découvrir une synergie', 'synergies', 1],
    ['syn10', '💫', 'Alchimiste', 'Découvrir 10 synergies', 'synergies', 10],
    ['syn25', '🌟', 'Grand alchimiste', 'Découvrir 25 synergies', 'synergies', 25],
    ['vic1', '⚔️', 'Première victoire', 'Gagner un combat', 'victoires', 1],
    ['vic10', '🛡️', 'Guerrier', 'Gagner 10 combats', 'victoires', 10],
    ['vic50', '🏆', 'Invincible', 'Gagner 50 combats', 'victoires', 50],
    ['rang3', '🥇', 'Championne', 'Faire d\'une créature une Championne', 'rang', 3],
    ['rang4', '👑', 'Légende', 'Faire d\'une créature une Légende', 'rang', 4],
    ['obj1', '📅', 'Au rapport', 'Réussir un objectif de la semaine', 'objectifs', 1],
    ['obj15', '📆', 'Régulier', 'Réussir 15 objectifs de la semaine', 'objectifs', 15],
    ['contrat', '📜', 'Contrat rempli', 'Réussir un contrat de la semaine', 'contrats', 1],
    ['malade', '🩹', 'Drôle de génome', 'Obtenir une créature avec une maladie génétique', 'malade', 1],
    ['echange', '🤝', 'Troc', 'Faire un échange avec un autre joueur', 'echanges', 1],
    ['pret', '🎁', 'Coup de main', 'Croiser avec un génome prêté', 'prets', 1],
    ['chroma', '✨', 'Chromatique !', 'Obtenir une créature chromatique', 'chroma', 1],
    ['commande1', '📦', 'Livraison', 'Remplir une commande d\'élevage', 'commandes', 1],
    ['commande10', '🚚', 'Fournisseur officiel', 'Remplir 10 commandes d\'élevage', 'commandes', 10],
    ['cache', '🧬', 'Gène caché', 'Découvrir un gène caché', 'revele', 1],
    ['legendaire', '🐉', 'Tueur de légende', 'Vaincre un légendaire de la semaine', 'legendaires', 1],
    ['niveau5', '🎓', 'Généticien', 'Atteindre le niveau 5 de généticien', 'niveauJoueur', 5],
    ['mythique1', '🌟', 'Éveil', 'Éveiller une créature mythique', 'mythiques', 1],
    ['mythique4', '🏛️', 'Panthéon', 'Éveiller les 4 créatures mythiques', 'mythiques', 4],
    ['arene10', '🏟️', 'Gladiateur', 'Atteindre l\'étage 10 de l\'arène', 'arene', 10],
    ['arene20', '🏆', 'Maître de l\'arène', 'Vaincre les 20 étages de l\'arène', 'arene', 20]
  ].map(([id, symbole, nom, texte, mesure, cible]) => ({ id, symbole, nom, texte, mesure, cible }));

  // État de tous les succès : obtenu, date, progression
  function etat(p) {
    const m = mesures(p), dates = {};
    (p.succes || []).forEach(s => { dates[s.id] = s.date; });
    return LISTE.map(s => {
      const v = m[s.mesure] || 0, cible = s.mesure === 'biomeComplet' ? 1 : s.cible;
      return Object.assign({}, s, { valeur: Math.min(v, cible), cible, obtenu: v >= cible || !!dates[s.id], date: dates[s.id] || null });
    });
  }
  // Succès tout juste obtenus : on les note dans la partie (copie) pour ne les fêter qu'une fois
  function nouveaux(profil, maintenant) {
    const p = JSON.parse(JSON.stringify(profil));
    p.succes = p.succes || [];
    const deja = p.succes.map(s => s.id);
    const neufs = etat(p).filter(s => s.obtenu && deja.indexOf(s.id) < 0);
    neufs.forEach(s => p.succes.push({ id: s.id, date: maintenant }));
    return { profil: p, neufs };
  }

  const api = { LISTE, etat, nouveaux, mesures };
  if (enNode) module.exports = api; else racine.Succes = api;
})(typeof window !== 'undefined' ? window : this);
