/* Hybridex : règles de la partie, sans écran.
   Créatures de départ, incubateurs, éclosion, capture, mode canapé, carnet des synergies, indices,
   équipes de combat, échanges et prêts, objectifs de la semaine et récompenses.
   Chaque fonction renvoie une nouvelle partie (sans modifier celle reçue) ; l'appli se charge de la dater et de l'enregistrer.
   Utilisable dans le navigateur (window.Partie) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const X = () => enNode ? require('./croisement.js') : racine.Croisement;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;
  const O = () => enNode ? require('./objectifs.js') : racine.Objectifs;
  const B = () => enNode ? require('./combat.js') : racine.Combat;
  const H = () => enNode ? require('./core.js') : racine.Hybridex;

  const NB_INCUBATEURS = 3;
  const MINUTE = 60 * 1000;
  const BONUS_INCUBATEUR = 24 * 3600 * 1000;
  const VOLANTS = ['vol', 'plané', 'lévitation'];
  const copie = p => JSON.parse(JSON.stringify(p));

  // Complète une partie (ancienne version ou toute neuve) sans changer sa date : même résultat sur tous les appareils
  function completer(profil) {
    const p = copie(profil);
    p.incubateurs = p.incubateurs || [];
    while (p.incubateurs.length < NB_INCUBATEURS) p.incubateurs.push(null);
    p.croisements = p.croisements || 0;
    p.carnet = p.carnet || {};
    p.carnet.synergies = p.carnet.synergies || [];
    p.reglages = p.reglages || {};
    if (!p.creatures || !p.creatures.length) {
      // Départ : l'œuf du joueur, une Cornebrûle et une Hydrocauda (de quoi découvrir les ailes en les croisant)
      const depart = [{ id: 'c1', code: p.oeuf, origine: 'oeuf', parents: null, ne: p.cree || 0, surnom: '' }];
      C().DEPART.forEach((nom, k) => {
        const f = C().FONDATRICES.find(x => x.nom === nom);
        const code = X().individu(f, X().graine(p.joueur + ':' + nom));
        depart.push({ id: 'c' + (k + 2), code, caches: X().cachesSauvages(code, X().graine(p.joueur + ':caches:' + nom)), origine: 'depart', parents: null, ne: p.cree || 0, surnom: '' });
      });
      p.creatures = depart;
    }
    // Prêts en double (même joueur, même génome) : un seul suffit
    p.prets = (p.prets || []).filter((x, i, l) => l.findIndex(y => y.de === x.de && y.code === x.code) === i);
    // Identifiants : le compteur passe toujours après le plus grand numéro déjà pris
    const numeros = p.creatures.map(c => +String(c.id).slice(1)).filter(n => n > 0);
    p.prochain = Math.max(p.prochain || 0, p.creatures.length + 1, numeros.length ? Math.max.apply(null, numeros) + 1 : 0);
    // Réparation des doublons (versions ≤ 3.2.2) : une copie exacte est fusionnée, une autre créature reçoit un nouveau numéro
    const vusId = {};
    p.creatures = p.creatures.filter(c => {
      const o = vusId[c.id];
      if (!o) { vusId[c.id] = c; return true; }
      if (o.code === c.code && o.ne === c.ne) { o.utilisee = !!(o.utilisee || c.utilisee); o.xp = Math.max(o.xp || 0, c.xp || 0); return false; }
      c.id = 'c' + p.prochain++; vusId[c.id] = c; return true;
    });
    if (!p.especes) p.especes = [];
    // Version 2.0 : une espèce = élément, corps, tête, avec ou sans ailes, avec ou sans queue ; les anciennes clés sont recalculées
    const ancienne = k => !G().cleValide(k);
    if (p.especes.some(ancienne)) p.especes = [];
    if (p.creees && Object.keys(p.creees).some(ancienne)) p.creees = {};
    if (p.nomsEspeces && Object.keys(p.nomsEspeces).some(ancienne)) Object.keys(p.nomsEspeces).filter(ancienne).forEach(k => delete p.nomsEspeces[k]);
    p.creatures.forEach(c => { const k = G().lire(c.code).espece.cle; if (p.especes.indexOf(k) < 0) p.especes.push(k); });
    p.equipe = (p.equipe || []).filter(id => p.creatures.some(c => c.id === id));
    p.defense = (p.defense || []).filter(id => p.creatures.some(c => c.id === id));
    p.semaine = p.semaine || {};
    p.indicesBonus = p.indicesBonus || 0;
    p.appats = p.appats || 0;
    p.incubateurBonus = p.incubateurBonus || 0;
    p.captures = p.captures || { jour: '', ids: [] };
    p.canape = p.canape || { jour: '', utilisees: 0 };
    p.prets = p.prets || [];
    p.echangesAppliques = p.echangesAppliques || [];
    p.objectifsReclames = p.objectifsReclames || {};
    p.combats = p.combats || { victoires: 0, defaites: 0, jourGagne: '' };
    p.nomsEspeces = p.nomsEspeces || {};
    p.creees = p.creees || {};
    // Totaux pour les succès (les parties d'avant la version 2.2 repartent de ce que contient la collection)
    p.totaux = p.totaux || {
      captures: p.creatures.filter(c => c.origine === 'capture').length,
      eclosions: p.creatures.filter(c => c.parents).length, objectifs: 0, contrats: 0
    };
    p.succes = p.succes || [];
    p.adn = p.adn || 0; p.adnTotal = p.adnTotal || 0;
    p.outils = p.outils || {};
    p.creatures.forEach(c => { if (c.parents) { const k = G().lire(c.code).espece.cle; if (!estFondatrice(k) && !p.creees[k]) p.creees[k] = { code: c.code, niveau: c.niveau || 2 }; } });
    p.objets = p.objets || {}; // espèces nouvelles créées par ce joueur : { cle: { code, niveau } }
    // Niveau : 1 pour une créature sauvage ou de départ, niveau du parent le plus élevé + 1 pour un enfant
    const parId = {}; p.creatures.forEach(c => { parId[c.id] = c; });
    const niveau = (c, garde) => {
      if (c.niveau) return c.niveau;
      if (!c.parents || garde > 50) return c.niveau = 1;
      const ps = c.parents.map(id => parId[id]).filter(Boolean);
      return c.niveau = 1 + Math.max.apply(null, ps.map(x => niveau(x, garde + 1)).concat([1]));
    };
    p.creatures.forEach(c => niveau(c, 0));
    return p;
  }

  // Durée d'incubation : 5 min, plus 4 min par gène qui diffère vraiment entre les parents (de 5 min à 1 h environ).
  // Deux créatures proches éclosent vite, deux créatures très différentes prennent leur temps.
  function ecart(codeA, codeB) {
    let n = 0;
    for (let i = 0; i < 28; i += 2) {
      const a = +codeA.slice(i, i + 2), b = +codeB.slice(i, i + 2), g = i / 2;
      if (g <= 7 ? (a === 0) !== (b === 0) || Math.floor(a / 10) !== Math.floor(b / 10) || (g === 7 && G().element(a) !== G().element(b)) : Math.abs(a - b) >= 15) n++;
    }
    return n;
  }
  function duree(p, codeA, codeB) {
    // De l'instantané à 2 h : plus les parents sont différents, plus c'est long, avec une part de surprise
    // (toujours la même pour un couple donné) ; environ un couple sur six éclot tout de suite.
    if (!codeA || !codeB) return 60 * MINUTE;
    const e = ecart(codeA, codeB), alea = X().graine('duree:' + [codeA, codeB].sort().join(':'));
    if (e === 0 || alea() < 0.16) return 0;
    return Math.max(1, Math.min(120, Math.round(Math.pow(e / 14, 1.2) * 120 * (0.55 + 0.6 * alea())))) * MINUTE;
  }
  const creature = (p, id) => p.creatures.find(c => c.id === id);
  let clesFondatrices = null;
  function estFondatrice(cle) {
    if (!clesFondatrices) clesFondatrices = C().FONDATRICES.map(f => G().lire(f.code).espece.cle);
    return clesFondatrices.indexOf(cle) >= 0;
  }
  const disponibles = p => completer(p).creatures.filter(c => !c.utilisee);
  const nbIncubateurs = (p, maintenant) => NB_INCUBATEURS + (p.outils ? p.outils.incubateur || 0 : 0) + ((p.incubateurBonus || 0) > maintenant ? 1 : 0);

  // ---------- ADN : la monnaie du labo ----------
  const GAINS = { capture: [5, 10, 20], chroma: 50, eclosion: 3, espece: 15, victoire: 5, defaite: 1, objectif: 20, contrat: 40, commande: 0 };
  function gagner(p, n) { p.adn = (p.adn || 0) + n; p.adnTotal = (p.adnTotal || 0) + n; return n; }
  function niveauJoueur(profil) {
    const t = (profil && profil.adnTotal) || 0, N = C().NIVEAUX;
    let k = 0; N.forEach((x, i) => { if (t >= x.adn) k = i; });
    const suivant = N[k + 1];
    return { niveau: k + 1, titre: N[k].titre, total: t, prochain: suivant ? suivant.adn : null, part: suivant ? (t - N[k].adn) / (suivant.adn - N[k].adn) : 1 };
  }
  function prixDe(p, article) { return article.id === 'incubateur' ? [300, 800][(p.outils && p.outils.incubateur) || 0] : article.prix; }
  // Objets de combat utilisés pendant un combat : retirés de l'inventaire
  function consommerObjets(profil, utilises) {
    const p = completer(profil);
    Object.keys(utilises || {}).forEach(id => { p.outils[id] = Math.max(0, (p.outils[id] || 0) - utilises[id]); });
    return p;
  }
  function acheter(profil, id) {
    const p = completer(profil), art = C().BOUTIQUE.find(x => x.id === id);
    if (!art) return { erreur: 'Article inconnu.' };
    if (niveauJoueur(p).niveau < art.niveau) return { erreur: 'Il faut être généticien de niveau ' + art.niveau + '.' };
    const deja = (p.outils[id] || 0);
    if (art.max && deja >= art.max) return { erreur: 'Tu as déjà tout acheté.' };
    const prix = prixDe(p, art);
    if ((p.adn || 0) < prix) return { erreur: 'Pas assez d\'ADN (' + prix + ' nécessaires).' };
    p.adn -= prix;
    if (id === 'appat') p.appats++;
    else if (id === 'cendre' || id === 'potion') p.objets[id] = (p.objets[id] || 0) + 1;
    else p.outils[id] = deja + 1;
    return { profil: p, prix };
  }
  // Outils
  function accelerer(profil, k, maintenant) {
    const p = completer(profil);
    if (!p.incubateurs[k]) return { erreur: 'Incubateur vide.' };
    if (!(p.outils.accelerateur > 0)) return { erreur: 'Il te faut un accélérateur (boutique du labo).' };
    p.outils.accelerateur--; p.incubateurs[k].fin = maintenant;
    return { profil: p };
  }
  function sequencer(profil, id) {
    const p = completer(profil), c = creature(p, id);
    if (!c) return { erreur: 'Créature introuvable.' };
    if (!(p.outils.sequenceur > 0)) return { erreur: 'Il te faut un séquenceur (boutique du labo).' };
    p.outils.sequenceur--; c.revele = { q: true, a: true, t: true };
    return { profil: p, genes: genesCaches(c) };
  }
  // ---------- Commandes d'élevage : 3 par semaine, à remplir en planifiant plusieurs générations ----------
  const QUEUES_TXT = ['fine', 'touffue', 'plate', 'en dard', 'en massue', 'enroulée', 'en éventail', 'fourchue', 'préhensile', 'lumineuse'];
  const APTS = { force: 'force', vitalite: 'vitalité', vitesse: 'vitesse', taille: 'taille' };
  const ELEMENTS_TXT = { feu: 'Feu', eau: 'Eau', plante: 'Plante', neutre: 'Neutre' };
  function remplit(code, cmd) {
    const f = G().lire(code); if (!f) return false;
    const [, , , q, a] = f.espece.cle.split('-'), qf = +code.slice(4, 6);
    if (cmd.element && f.espece.cle.split('-')[2] !== cmd.element) return false;
    if (cmd.ailes !== undefined && (a === 'a') !== cmd.ailes) return false;
    if (cmd.queue !== undefined && (cmd.queue === -1 ? q !== 'n' : (qf === 0 || Math.floor(qf / 10) !== cmd.queue))) return false;
    if (cmd.apt && f.aptitudes[cmd.apt.nom] < cmd.apt.min) return false;
    return true;
  }
  function commandes(profil, maintenant) {
    const p = completer(profil), cle = O().semaine(O().jourParis(new Date(maintenant)));
    const facile = !!(H().JOUEURS.find(j => j.id === p.joueur) || {}).facile;
    const out = [];
    for (let k = 0; out.length < 3 && k < 60; k++) {
      const r = X().graine('commande:' + cle + ':' + p.joueur + ':' + k);
      const cmd = { id: cle + ':' + out.length, element: ['feu', 'eau', 'plante', 'neutre'][Math.floor(r() * 4)], ailes: r() < 0.5 };
      if (!facile || out.length > 0) cmd.queue = r() < 0.25 ? -1 : Math.floor(r() * 10);
      if (!facile && out.length === 2) { const n = Object.keys(APTS)[Math.floor(r() * 4)]; cmd.apt = { nom: n, min: 60 + Math.floor(r() * 3) * 5 }; }
      // pas trop facile : aucune fondatrice ne la remplit telle quelle
      if (C().FONDATRICES.some(f => remplit(f.code, cmd))) continue;
      const crit = [ELEMENTS_TXT[cmd.element], cmd.ailes ? 'ailée' : 'sans ailes'];
      if (cmd.queue !== undefined) crit.push(cmd.queue === -1 ? 'sans queue' : 'queue ' + QUEUES_TXT[cmd.queue]);
      if (cmd.apt) crit.push(APTS[cmd.apt.nom] + ' ≥ ' + cmd.apt.min);
      cmd.texte = crit.join(' · ');
      cmd.recompense = [60, 100, 150][out.length];
      cmd.reclamee = (p.commandesReclamees || []).indexOf(cmd.id) >= 0;
      cmd.candidates = p.creatures.filter(c => remplit(c.code, cmd)).map(c => c.id);
      out.push(cmd);
    }
    return out;
  }
  function livrer(profil, idCommande, maintenant) {
    const p = completer(profil), cmd = commandes(p, maintenant).find(c => c.id === idCommande);
    if (!cmd) return { erreur: 'Commande introuvable.' };
    if (cmd.reclamee) return { erreur: 'Déjà livrée.' };
    if (!cmd.candidates.length) return { erreur: 'Aucune créature ne correspond encore.' };
    p.commandesReclamees = (p.commandesReclamees || []).concat([cmd.id]);
    p.totaux.commandes = (p.totaux.commandes || 0) + 1;
    return { profil: p, gain: gagner(p, cmd.recompense) };
  }

  // ---------- Légendaire de la semaine et projet familial ----------
  const numeroSemaine = cle => +cle.split('-S')[1] + 53 * +cle.split('-S')[0];
  function semaineDe(maintenant) { return O().semaine(O().jourParis(new Date(maintenant))); }
  function legendaire(maintenant) {
    const cle = semaineDe(maintenant), L = C().LEGENDAIRES;
    return Object.assign({ semaine: cle }, L[numeroSemaine(cle) % L.length]);
  }
  // Un assaut par jour ; les dégâts sont gardés dans la partie (et envoyés à la famille si la sauvegarde est reliée)
  function noterAssaut(profil, jour, degats, maintenant) {
    const p = completer(profil), cle = semaineDe(maintenant);
    p.raids = p.raids || {};
    const r = p.raids[cle] = p.raids[cle] || { degats: 0, jours: [], recompense: false };
    if (r.jours.indexOf(jour) >= 0) return { erreur: 'Un seul assaut par jour : reviens demain.' };
    r.jours.push(jour); r.degats += degats;
    Object.keys(p.raids).sort().slice(0, -4).forEach(k => { delete p.raids[k]; });
    return { profil: p };
  }
  function assautDuJourFait(profil, jour, maintenant) { const r = (profil.raids || {})[semaineDe(maintenant)]; return !!r && r.jours.indexOf(jour) >= 0; }
  // total : dégâts de toute la famille (ou les siens seuls sans sauvegarde commune, contre un légendaire trois fois moins solide)
  function recompenseLegendaire(profil, total, solo, maintenant) {
    const p = completer(profil), leg = legendaire(maintenant), r = (p.raids || {})[leg.semaine];
    if (!r || !r.degats) return { erreur: 'Participe d\'abord à un assaut.' };
    if (r.recompense) return { erreur: 'Récompense déjà reçue.' };
    if (total < (solo ? Math.round(leg.pv / 3) : leg.pv)) return { erreur: 'Le légendaire tient encore debout.' };
    r.recompense = true;
    const code = X().individu({ code: leg.code }, X().graine('legendaire:' + leg.semaine + ':' + p.joueur));
    const c = { id: nouvelId(p), code, origine: 'legendaire', parents: null, ne: maintenant, surnom: '', niveau: 1, chroma: false };
    obtenir(p, c, maintenant); // obtenir ajoute déjà la créature (elle était ajoutée deux fois)
    p.totaux.legendaires = (p.totaux.legendaires || 0) + 1;
    return { profil: p, creature: c, gain: gagner(p, 200) };
  }
  function projetFamille(maintenant) {
    const cle = semaineDe(maintenant), P2 = C().PROJETS_FAMILLE;
    return Object.assign({ semaine: cle }, P2[(numeroSemaine(cle) + 2) % P2.length]);
  }
  function reclamerFamille(profil, total, maintenant) {
    const p = completer(profil), pr = projetFamille(maintenant);
    p.famille = p.famille || {};
    if (p.famille[pr.semaine]) return { erreur: 'Déjà réclamé.' };
    if (total < pr.cible) return { erreur: 'Pas encore atteint.' };
    p.famille[pr.semaine] = true;
    return { profil: p, gain: gagner(p, 100) };
  }

  // Relâcher une créature : elle retourne dans la nature et rapporte de l'ADN
  function valeurRelache(c) { return 2 + 2 * (c.niveau || 1) + P_RANG(c) * 2 + (c.chroma ? 30 : 0); }
  const P_RANG = c => rang(c.xp);
  function relacher(profil, id) {
    const p = completer(profil), c = creature(p, id);
    if (!c) return { erreur: 'Créature introuvable.' };
    if (p.creatures.length <= 3) return { erreur: 'Garde au moins 3 créatures.' };
    if ((p.equipe || []).indexOf(id) >= 0 || (p.defense || []).indexOf(id) >= 0) return { erreur: 'Elle fait partie de ton équipe de combat.' };
    if (p.incubateurs.some(o => o && (o.parents || []).indexOf(id) >= 0)) return { erreur: 'Son œuf est en train d\'incuber.' };
    const gain = gagner(p, valeurRelache(c));
    p.creatures = p.creatures.filter(x => x.id !== id);
    p.totaux.relaches = (p.totaux.relaches || 0) + 1;
    return { profil: p, gain };
  }

  // ---------- Résumé de la semaine (pour les objectifs) ----------
  function suivre(p, maintenant) {
    const cle = O().semaine(O().jourParis(new Date(maintenant)));
    if (p.semaine.cle !== cle) p.semaine = { cle, captures: 0, biomes: [], eclosions: 0, victoires: 0, especes: [], synergies: 0, meilleur: {}, volants: [] };
    return p.semaine;
  }

  // Ajoute une créature à la collection et tient le carnet et la semaine à jour (modifie p)
  function obtenir(p, c, maintenant) {
    p.creatures.push(c);
    const s = suivre(p, maintenant), f = G().lire(c.code);
    if (p.especes.indexOf(f.espece.cle) < 0) {
      p.especes.push(f.espece.cle); s.especes.push(f.espece.cle);
      // Collection de la saison : les espèces découvertes pendant la saison en cours
      const sn = String(O().saison(O().jourParis(new Date(maintenant))).numero);
      p.collection = p.collection || {}; p.collection[sn] = (p.collection[sn] || []).concat([f.espece.cle]);
    }
    ['force', 'vitalite', 'vitesse'].forEach(g => { s.meilleur[g] = Math.max(s.meilleur[g] || 0, f.aptitudes[g]); });
    if (VOLANTS.indexOf(f.locomotion.exprime) >= 0 && s.volants.indexOf(f.element) < 0) s.volants.push(f.element);
    const nouvelles = noter(p, c.code, maintenant);
    s.synergies += nouvelles.length;
    return nouvelles;
  }
  function nouvelId(p) { const id = 'c' + p.prochain; p.prochain++; return id; }

  // ---------- Incubateurs ----------
  // ---------- Combinaisons impossibles ----------
  function remplit(f, cond) {
    if (cond.element && f.element !== cond.element) return false;
    if (cond.locomotion && cond.locomotion.indexOf(f.locomotion.exprime) < 0) return false;
    if (cond.tailleMax !== undefined && f.aptitudes.taille > cond.tailleMax) return false;
    if (cond.tailleMin !== undefined && f.aptitudes.taille < cond.tailleMin) return false;
    return true;
  }
  function moment(nom, heure) { const m = C().MOMENTS[nom]; return m.de > m.a ? (heure >= m.de || heure < m.a) : (heure >= m.de && heure < m.a); }
  // contexte : { heure (Paris), biome (où se trouve le joueur, ou null) }.
  // Renvoie { ok: true } ; { ok: true, regle, par: 'objet'|'moment'|'lieu', objet } (débloqué) ; ou { ok: false, regle, manque }
  function compatibilite(profil, codeA, codeB, contexte) {
    const p = completer(profil), fa = G().lire(codeA), fb = G().lire(codeB);
    contexte = contexte || {};
    for (const r of C().INCOMPATIBILITES) {
      if (!((remplit(fa, r.a) && remplit(fb, r.b)) || (remplit(fb, r.a) && remplit(fa, r.b)))) continue;
      if (r.sauf.objet) {
        if ((p.objets[r.sauf.objet] || 0) > 0) return { ok: true, regle: r, par: 'objet', objet: r.sauf.objet };
        return { ok: false, regle: r, manque: 'Il faut l\'objet ' + C().OBJETS[r.sauf.objet].nom + '.' };
      }
      if (r.sauf.moment) {
        if (moment(r.sauf.moment, contexte.heure)) return { ok: true, regle: r, par: 'moment' };
        return { ok: false, regle: r, manque: 'Possible seulement ' + C().MOMENTS[r.sauf.moment].nom + '.' };
      }
      if (r.sauf.lieu) {
        if (contexte.biome === r.sauf.lieu) return { ok: true, regle: r, par: 'lieu' };
        return { ok: false, regle: r, manque: 'Possible seulement si tu te trouves en zone ' + C().BIOMES[r.sauf.lieu].nom + ' (vérifié avec la carte).' };
      }
    }
    return { ok: true };
  }
  // Objet gagné : la plupart des captures n'en donnent pas (environ 1 sur 5)
  function gagnerObjet(p, graine) {
    const r = X().graine('objet:' + graine)();
    if (r >= 0.2) return null;
    const ids = Object.keys(C().OBJETS), id = ids[Math.floor(r / 0.2 * ids.length) % ids.length];
    p.objets[id] = (p.objets[id] || 0) + 1;
    return id;
  }

  // Lance un croisement dans le premier incubateur libre. Un parent peut être un génome prêté ('pret:<id>').
  function lancer(profil, idA, idB, maintenant, rand, contexte) {
    rand = rand || Math.random; // l'appli n'en fournit pas : sans ça, le sérum plantait le lancement
    const p = completer(profil);
    if (idA === idB) return { erreur: 'Il faut deux créatures différentes.' };
    const parent = id => {
      if (String(id).indexOf('pret:') === 0) { const x = p.prets.find(y => 'pret:' + y.id === id); return x ? { code: x.code, pretDe: x.de } : null; }
      return creature(p, id);
    };
    const a = parent(idA), b = parent(idB);
    if (!a || !b) return { erreur: 'Créature introuvable.' };
    if (a.utilisee || b.utilisee) return { erreur: 'Une créature ne se croise qu\'une fois.', dejaCroisees: [a.utilisee ? idA : null, b.utilisee ? idB : null].filter(Boolean) };
    const compat = compatibilite(p, a.code, b.code, contexte || { heure: 12, biome: null });
    if (!compat.ok) return { erreur: compat.regle.nom + ' : ' + compat.manque, compat };
    if (compat.par === 'objet') p.objets[compat.objet]--; // l'objet est utilisé
    const nb = nbIncubateurs(p, maintenant);
    while (p.incubateurs.length < nb) p.incubateurs.push(null);
    const k = p.incubateurs.findIndex((x, i) => !x && i < nb);
    if (k < 0) return { erreur: 'Tous les incubateurs sont occupés.' };
    const r = X().croiser(a.code, b.code, rand, a.caches, b.caches);
    const ctx = contexte || {};
    // Fixateur : le caractère choisi vient du parent choisi
    if (ctx.fixer && p.outils.fixateur > 0) {
      const i = X().NOMS.indexOf(ctx.fixer.gene), source = ctx.fixer.parent === 'B' ? b.code : a.code;
      if (i >= 0) { r.code = r.code.slice(0, i * 2) + source.slice(i * 2, i * 2 + 2) + r.code.slice(i * 2 + 2); p.outils.fixateur--; }
    }
    // Sérum : mutation assurée
    if (ctx.serum && p.outils.serum > 0 && !r.mutation) { const m = X().muter(r.code, rand); r.code = m.code; r.mutation = m.mutation; p.outils.serum--; }
    p.incubateurs[k] = { parents: [idA, idB], codesParents: [a.code, b.code], caches: r.caches, code: r.code, mutation: r.mutation, debut: maintenant, fin: maintenant + duree(p, a.code, b.code), pretDe: a.pretDe || b.pretDe || null,
      niveau: 1 + Math.max(a.niveau || 1, b.niveau || 1),
      // Chromatique : 1 chance sur 150, 1 sur 40 si un parent l'est déjà (tirage propre à l'œuf)
      chroma: X().graine('chroma:' + r.code + ':' + maintenant)() < (a.chroma || b.chroma ? 1 / 40 : 1 / 150) };
    // Les parents restent dans la collection (bestiaire, combats, échanges) mais ne peuvent plus être croisés
    [a, b].forEach(x => { if (!x.pretDe) x.utilisee = true; });
    // Un génome prêté ne sert qu'une fois
    p.prets = p.prets.filter(x => 'pret:' + x.id !== idA && 'pret:' + x.id !== idB);
    p.croisements++;
    return { profil: p, incubateur: k, compat };
  }

  // Fait éclore l'œuf d'un incubateur s'il est prêt. Renvoie { profil, creature, nouvelles, nouvelleEspece } ou { erreur }.
  function eclore(profil, k, maintenant) {
    const p = completer(profil), oeuf = p.incubateurs[k];
    if (!oeuf) return { erreur: 'Incubateur vide.' };
    if (maintenant < oeuf.fin) return { erreur: 'L\'œuf n\'est pas encore prêt.' };
    const avant = p.especes.length;
    const c0 = { id: nouvelId(p), code: oeuf.code, origine: 'croisement', parents: oeuf.parents, codesParents: oeuf.codesParents || null, pretDe: oeuf.pretDe || null, mutation: oeuf.mutation || null, ne: maintenant, surnom: '', niveau: oeuf.niveau || 2, chroma: !!oeuf.chroma };
    const c = c0;
    if (oeuf.caches) c.caches = oeuf.caches;
    // Mythique : l'œuf qui remplit une recette devient la créature mythique (une seule fois par joueur)
    const mythique = mythiqueDe(p, c);
    if (mythique) { c.code = mythique.code; c.mythique = mythique.id; delete c.caches; c.chroma = false; p.mythiques = (p.mythiques || []).concat([mythique.id]); gagner(p, 150); }
    const nouvelles = obtenir(p, c, maintenant);
    p.totaux.eclosions++;
    const revelations = reveler(p, c, oeuf);
    gagner(p, GAINS.eclosion);
    // Espèce jamais vue et qui n'est pas une fondatrice : elle entre au registre et pourra vivre dans la nature
    const cle = G().lire(c.code).espece.cle;
    if (p.especes.length > avant && !estFondatrice(cle) && !p.creees[cle] && !c.mythique) p.creees[cle] = { code: c.code, niveau: c.niveau };
    if (p.especes.length > avant) gagner(p, GAINS.espece);
    p.incubateurs[k] = null;
    if (k >= NB_INCUBATEURS && nbIncubateurs(p, maintenant) <= k) p.incubateurs.splice(k, 1); // le 4e incubateur disparaît une fois vidé
    suivre(p, maintenant).eclosions++;
    return { profil: p, creature: c, nouvelles, revelations, mythique, nouvelleEspece: p.especes.length > avant ? G().lire(c.code).espece.cle : null };
  }

  // ---------- Mythiques ----------
  // Éléments présents dans la lignée d'une créature (elle-même, ses parents, ses ancêtres de la collection)
  function elementsLignee(p, c) {
    const vus = {}, out = {}, parId = {};
    p.creatures.forEach(x => { parId[x.id] = x; });
    const pile = [c];
    while (pile.length) {
      const x = pile.pop(); if (!x || vus[x.id || x.code]) continue; vus[x.id || x.code] = true;
      const fx = G().lire(x.code); if (fx) out[fx.element] = true;
      (x.codesParents || []).forEach(cp => { const fp = G().lire(cp); if (fp) out[fp.element] = true; });
      (x.parents || []).forEach(id => pile.push(parId[id]));
    }
    return out;
  }
  // La recette m est-elle remplie par la créature c, sans tenir compte de la génération ?
  function recette(p, c, m) {
    const f = G().lire(c.code); if (!f) return false;
    const k = m.cond, g = i => +c.code.slice(i * 2, i * 2 + 2);
    if (k.element && f.element !== k.element) return false;
    if (k.ailes && g(4) === 0) return false;
    if (k.pattes === false && g(3) !== 0) return false;
    if (k.vitalite && f.aptitudes.vitalite < k.vitalite) return false;
    if (k.troisElements) { const e = elementsLignee(p, c); if (!e.Feu || !e.Eau || !e.Plante) return false; }
    return true;
  }
  function mythiqueDe(p, c) {
    return C().MYTHIQUES.find(m => (p.mythiques || []).indexOf(m.id) < 0 && (c.niveau || 1) >= m.cond.niveau && recette(p, c, m)) || null;
  }
  // Progrès vers chaque mythique : obtenue, ou meilleure génération atteinte par une créature qui remplit la recette
  function progresMythiques(profil) {
    const p = profil;
    return C().MYTHIQUES.map(m => {
      const obtenue = (p.mythiques || []).indexOf(m.id) >= 0;
      const meilleur = (p.creatures || []).filter(c => !c.mythique && recette(p, c, m)).reduce((n, c) => Math.max(n, c.niveau || 1), 0);
      return { id: m.id, nom: m.nom, code: m.code, indice: m.indice, texte: m.texte, obtenue, meilleur, cible: m.cond.niveau };
    });
  }
  // Collection de chaque saison : espèces découvertes et médaille (bronze 10, argent 25, or 50)
  const MEDAILLES = [{ n: 50, nom: 'or', sym: '🥇' }, { n: 25, nom: 'argent', sym: '🥈' }, { n: 10, nom: 'bronze', sym: '🥉' }];
  function collections(profil) {
    const c = (profil && profil.collection) || {};
    return Object.keys(c).sort((a, b) => b - a).map(sn => {
      const nb = c[sn].length, med = MEDAILLES.find(m => nb >= m.n) || null, suivante = MEDAILLES.slice().reverse().find(m => nb < m.n) || null;
      return { saison: +sn, especes: c[sn], nb, medaille: med, suivante };
    });
  }

  // ---------- Gènes cachés ----------
  const GENES_CACHES = { q: { i: 2, nom: 'queue' }, a: { i: 4, nom: 'ailes' }, t: { i: 0, nom: 'couleur' } };
  const valeur = (code, k) => { const v = +code.slice(GENES_CACHES[k].i * 2, GENES_CACHES[k].i * 2 + 2); return k === 't' ? v % 10 : v; };
  // Exemplaires visible et caché d'une créature, et si le caché est connu du joueur
  function genesCaches(c) {
    const r = {};
    Object.keys(GENES_CACHES).forEach(k => {
      const vis = valeur(c.code, k), cache = c.caches && c.caches[k] !== undefined ? c.caches[k] : vis;
      r[k] = { nom: GENES_CACHES[k].nom, visible: vis, cache, connu: !!(c.revele && c.revele[k]), porteur: k === 't' ? cache !== vis : (cache === 0) !== (vis === 0) || (cache !== vis && cache !== 0 && vis !== 0) };
    });
    return r;
  }
  // Quand un bébé montre un caractère qu'aucun parent n'affiche, le gène caché d'un parent est révélé (modifie p)
  function reveler(p, c, oeuf) {
    const out = [];
    (oeuf.parents || []).forEach((pid, n) => {
      const parent = p.creatures.find(x => x.id === pid); if (!parent) return;
      Object.keys(GENES_CACHES).forEach(k => {
        const vb = valeur(c.code, k), vp = valeur(parent.code, k), autre = oeuf.codesParents && oeuf.codesParents[1 - n] ? valeur(oeuf.codesParents[1 - n], k) : null;
        const pres = v => k === 't' ? v : v === 0 ? 0 : Math.floor(v / 10);
        if (pres(vb) === pres(vp) || (autre !== null && pres(vb) === pres(autre))) return;
        if (!parent.caches || parent.caches[k] === undefined || pres(parent.caches[k]) !== pres(vb)) return;
        parent.revele = parent.revele || {};
        if (!parent.revele[k]) { parent.revele[k] = true; out.push({ id: pid, gene: GENES_CACHES[k].nom }); }
      });
    });
    return out;
  }

  // Inscrit au carnet les synergies d'une créature qui n'y sont pas encore (modifie p). Renvoie les nouvelles.
  function noter(p, code, maintenant) {
    const connues = p.carnet.synergies.map(s => s.id);
    const nouvelles = G().lire(code).traits.filter(t => connues.indexOf(t) < 0);
    nouvelles.forEach(id => p.carnet.synergies.push({ id, date: maintenant }));
    return nouvelles;
  }

  // Indices visibles : un au départ, un de plus tous les 3 croisements, plus ceux gagnés avec les objectifs
  function indices(profil) {
    const p = completer(profil);
    const connues = p.carnet.synergies.map(s => s.id);
    const restantes = C().SYNERGIES.filter(s => connues.indexOf(s.id) < 0);
    return restantes.slice(0, 1 + Math.floor(p.croisements / 3) + p.indicesBonus).map(s => ({ id: s.id, indice: s.indice }));
  }

  function renommer(profil, id, surnom) {
    const p = completer(profil), c = creature(p, id);
    if (c) c.surnom = String(surnom || '').trim().slice(0, 20);
    return p;
  }

  // ---------- Capture (carte et mode canapé) ----------
  function dejaVue(profil, id, jour) { const c = profil.captures || {}; return c.jour === jour && (c.ids || []).indexOf(id) >= 0; }
  function marquer(p, id, jour) { if (p.captures.jour !== jour) p.captures = { jour, ids: [] }; p.captures.ids.push(id); }

  // Capture réussie : la créature rejoint la collection et peut aller au labo
  function capturer(profil, a, jour, maintenant) {
    const p = completer(profil);
    if (dejaVue(p, a.id, jour)) return { erreur: 'Cette créature n\'est plus là.' };
    marquer(p, a.id, jour);
    const avant = p.especes.length;
    const c = { id: nouvelId(p), code: a.code, origine: 'capture', biome: a.biome, parents: null, ne: maintenant, surnom: '', niveau: a.niveau || 1, chroma: !!a.chroma,
      caches: a.caches || X().cachesSauvages(a.code, X().graine('caches:' + a.id)) };
    const nouvelles = obtenir(p, c, maintenant);
    const s = suivre(p, maintenant); s.captures++; if (s.biomes.indexOf(a.biome) < 0) s.biomes.push(a.biome);
    p.totaux.captures++;
    gagner(p, GAINS.capture[(a.rarete || 1) - 1] + (a.chroma ? GAINS.chroma : 0));
    const objet = gagnerObjet(p, p.joueur + ':' + a.id);
    return { profil: p, creature: c, nouvelles, objet, nouvelleEspece: p.especes.length > avant ? G().lire(c.code).espece.cle : null };
  }
  // Capture ratée : la créature s'enfuit pour la journée
  function rater(profil, a, jour) { const p = completer(profil); marquer(p, a.id, jour); return p; }

  // Mode canapé : 3 rencontres par jour au maximum ; un appât rend une rencontre plus rare mais compte quand même
  const CANAPE_PAR_JOUR = 3;
  function rencontresDuJour(profil, jour) {
    const p = completer(profil);
    const total = CANAPE_PAR_JOUR;
    const utilisees = p.canape.jour === jour ? p.canape.utilisees : 0;
    return { total, restantes: Math.max(0, total - utilisees), appats: p.appats };
  }
  function rencontre(profil, biome, jour, avecAppat) {
    const p = completer(profil);
    const k = (p.canape.jour === jour ? p.canape.utilisees : 0) + (avecAppat ? 100 + p.appats : 0);
    const rand = X().graine('canape:' + p.joueur + ':' + jour + ':' + k + ':' + biome);
    const liste = C().FONDATRICES.filter(f => f.biome === biome && (!avecAppat || f.rarete >= 2));
    const poids = liste.map(f => C().POIDS_RARETE[f.rarete]);
    let r = rand() * poids.reduce((s, x) => s + x, 0), espece = liste[liste.length - 1];
    for (let i = 0; i < liste.length; i++) { r -= poids[i]; if (r < 0) { espece = liste[i]; break; } }
    return { id: 'canape:' + jour + ':' + k, biome, espece: espece.nom, rarete: espece.rarete, code: X().individu(espece, rand), appat: !!avecAppat, chroma: rand() < 1 / 200 };
  }
  // Une rencontre est consommée qu'elle soit capturée ou non
  function consommer(profil, jour, avecAppat) {
    const p = completer(profil);
    if (avecAppat && p.appats > 0) p.appats--;
    if (p.canape.jour !== jour) p.canape = { jour, utilisees: 0 };
    p.canape.utilisees++;
    return p;
  }

  // ---------- Équipes de combat ----------
  function choisirEquipe(profil, champ, ids) {
    const p = completer(profil);
    p[champ] = ids.filter((id, i) => ids.indexOf(id) === i && creature(p, id)).slice(0, 3);
    return p;
  }
  // Résultat d'un combat. La première victoire du jour contre l'ordi rapporte un appât.
  // Rangs gagnés en combat : chaque combat rapporte de l'expérience aux créatures de l'équipe (8 si victoire, 3 sinon)
  const RANGS = [{ nom: 'Novice', xp: 0 }, { nom: 'Aguerrie', xp: 15 }, { nom: 'Experte', xp: 40 }, { nom: 'Championne', xp: 80 }, { nom: 'Légende', xp: 150 }];
  function rang(xp) { let r = 0; RANGS.forEach((x, i) => { if ((xp || 0) >= x.xp) r = i; }); return r; }
  // Où en est une créature : rang, nom du rang, expérience dans le palier
  function progression(c) {
    const xp = (c && c.xp) || 0, r = rang(xp), suivant = RANGS[r + 1];
    return { rang: r, nom: RANGS[r].nom, xp, prochain: suivant ? suivant.xp : null, part: suivant ? (xp - RANGS[r].xp) / (suivant.xp - RANGS[r].xp) : 1 };
  }
  function resultatCombat(profil, victoire, jour, maintenant, quotidien, ids) {
    const p = completer(profil);
    let recompense = null;
    const montees = [];
    gagner(p, victoire ? GAINS.victoire : GAINS.defaite);
    (ids || []).forEach(id => {
      const c = p.creatures.find(x => x.id === id); if (!c) return;
      const avant = rang(c.xp); c.xp = (c.xp || 0) + (victoire ? 8 : 3);
      if (rang(c.xp) > avant) montees.push({ id, rang: rang(c.xp), nom: RANGS[rang(c.xp)].nom });
    });
    if (victoire) {
      p.combats.victoires++; suivre(p, maintenant).victoires++;
      if (quotidien && p.combats.jourGagne !== jour) { p.combats.jourGagne = jour; p.appats++; recompense = 'appat'; }
    } else p.combats.defaites++;
    return { profil: p, recompense, montees };
  }

  // ---------- Échanges et prêts ----------
  function retirer(p, id) {
    p.creatures = p.creatures.filter(c => c.id !== id);
    p.equipe = p.equipe.filter(x => x !== id); p.defense = p.defense.filter(x => x !== id);
  }
  // Applique un échange accepté (une seule fois, de chaque côté)
  function appliquerEchange(profil, ech, moi, maintenant) {
    const p = completer(profil);
    if (p.echangesAppliques.indexOf(ech.id) >= 0) return { profil: p, applique: false };
    p.echangesAppliques.push(ech.id);
    const donne = moi === ech.de ? ech.donne : ech.demande, recu = moi === ech.de ? ech.demande : ech.donne;
    retirer(p, donne.id);
    const c = { id: nouvelId(p), code: recu.code, origine: 'echange', de: moi === ech.de ? ech.a : ech.de, parents: null, ne: maintenant, surnom: recu.surnom || '', niveau: recu.niveau || 1 };
    const nouvelles = obtenir(p, c, maintenant);
    return { profil: p, applique: true, creature: c, nouvelles };
  }
  // Un génome prêté arrive dans le labo : il servira une fois de parent
  function recevoirPret(profil, pret) {
    const p = completer(profil);
    // Déjà reçu une fois (même s'il a servi depuis) : le serveur peut le montrer encore « en attente » un moment
    p.pretsRecus = p.pretsRecus || [];
    if (p.pretsRecus.indexOf(pret.id) >= 0) return Object.assign(p, { nouveauPret: false });
    p.pretsRecus = p.pretsRecus.concat([pret.id]).slice(-60);
    // Même génome du même joueur déjà en attente : c'est un doublon (bouton touché plusieurs fois)
    const doublon = p.prets.some(x => x.id === pret.id || (x.de === pret.de && x.code === pret.code));
    if (!doublon) p.prets.push({ id: pret.id, code: pret.code, de: pret.de, surnom: pret.surnom || '' });
    p.nouveauPret = !doublon;
    return p;
  }

  // ---------- Objectifs de la semaine ----------
  function objectifsDeLaSemaine(profil, maintenant) {
    const p = completer(profil);
    const cle = O().semaine(O().jourParis(new Date(maintenant)));
    const s = p.semaine.cle === cle ? p.semaine : {};
    const reclames = p.objectifsReclames[cle] || [];
    const t = O().tirer(cle, !!(H().JOUEURS.find(j => j.id === p.joueur) || {}).facile);
    return { cle, contrat: t.contrat, objectifs: t.objectifs, tous: t.tous.map(o => Object.assign({}, o, { progres: O().progres(o, s), reclame: reclames.indexOf(o.id) >= 0 })) };
  }
  function reclamer(profil, id, maintenant) {
    const p = completer(profil);
    const semaine = objectifsDeLaSemaine(p, maintenant), o = semaine.tous.find(x => x.id === id);
    if (!o) return { erreur: 'Objectif inconnu.' };
    if (o.reclame) return { erreur: 'Récompense déjà reçue.' };
    if (!o.progres.fait) return { erreur: 'Objectif pas encore atteint.' };
    p.objectifsReclames = { [semaine.cle]: (p.objectifsReclames[semaine.cle] || []).concat([id]) }; // on ne garde que la semaine en cours
    p.totaux.objectifs++; if (o.id === semaine.contrat.id) p.totaux.contrats++;
    gagner(p, o.id === semaine.contrat.id ? GAINS.contrat : GAINS.objectif);
    if (o.recompense === 'indice') p.indicesBonus++;
    if (o.recompense === 'appat') p.appats++;
    let objet = null;
    if (o.recompense === 'objet') { const ids = Object.keys(C().OBJETS); objet = ids[Math.floor(X().graine(semaine.cle + id + p.joueur)() * ids.length)]; p.objets[objet] = (p.objets[objet] || 0) + 1; }
    if (o.recompense === 'incubateur') p.incubateurBonus = maintenant + BONUS_INCUBATEUR;
    return { profil: p, recompense: o.recompense, objet };
  }

  // Premier œuf : le joueur tape 28 chiffres au hasard, ils deviennent le code de sa première bestiole
  function doitChoisirOeuf(profil) {
    const p = completer(profil);
    return !p.oeufChoisi && p.croisements === 0 && p.creatures.length <= 3;
  }
  function choisirOeuf(profil, code) {
    const propre = String(code || '').replace(/\D/g, '');
    if (propre.length !== 28) return { erreur: 'Il faut 28 chiffres.' };
    const p = completer(profil);
    p.oeuf = propre; p.oeufChoisi = true;
    const c = p.creatures.find(x => x.origine === 'oeuf');
    if (c) c.code = propre;
    p.especes = [];
    return { profil: completer(p), creature: c };
  }

  // Nom donné à une espèce nouvelle (en local ; la sauvegarde commune le partage avec les autres)
  function nommerEspece(profil, cle, nom) {
    const p = completer(profil);
    const n = String(nom || '').trim().slice(0, 24);
    if (n && !p.nomsEspeces[cle]) p.nomsEspeces[cle] = n;
    return p;
  }

  // Journal d'équilibrage : ce qui a changé entre deux sauvegardes, cumulé par jour (30 jours gardés)
  const CHAMPS_JOURNAL = ['adnGagne', 'adnDepense', 'captures', 'eclosions', 'victoires', 'defaites', 'commandes', 'relaches'];
  function noterJournal(avant, apres, jour) {
    if (!avant || !apres) return apres;
    const p = apres, ta = avant.totaux || {}, tb = p.totaux || {}, ca = avant.combats || {}, cb = p.combats || {};
    const gagne = Math.max(0, (p.adnTotal || 0) - (avant.adnTotal || 0));
    const depense = Math.max(0, gagne - ((p.adn || 0) - (avant.adn || 0)));
    const d = { adnGagne: gagne, adnDepense: depense,
      captures: (tb.captures || 0) - (ta.captures || 0), eclosions: (tb.eclosions || 0) - (ta.eclosions || 0),
      victoires: (cb.victoires || 0) - (ca.victoires || 0), defaites: (cb.defaites || 0) - (ca.defaites || 0),
      commandes: (tb.commandes || 0) - (ta.commandes || 0), relaches: (tb.relaches || 0) - (ta.relaches || 0) };
    if (!CHAMPS_JOURNAL.some(k => d[k] > 0)) return p;
    const j = Object.assign({}, p.journal || {}), ligne = Object.assign({}, j[jour] || {});
    CHAMPS_JOURNAL.forEach(k => { if (d[k] > 0) ligne[k] = (ligne[k] || 0) + d[k]; });
    j[jour] = ligne;
    Object.keys(j).sort().reverse().slice(30).forEach(k => { delete j[k]; });
    return Object.assign({}, p, { journal: j });
  }

  // Déblocage progressif pour les plus jeunes (profil « facile ») : les fonctions arrivent avec le niveau de généticien
  const DEBLOCAGES = [
    { id: 'boutique', niveau: 2, nom: 'la boutique du labo' },
    { id: 'commandes', niveau: 3, nom: 'les commandes d\'élevage' },
    { id: 'genesCaches', niveau: 4, nom: 'les gènes cachés' }
  ];
  const estFacile = p => !!(H().JOUEURS.find(j => j.id === (p && p.joueur)) || {}).facile;
  function debloque(p, id) {
    if (!estFacile(p)) return true;
    const d = DEBLOCAGES.find(x => x.id === id);
    return !d || niveauJoueur(p).niveau >= d.niveau;
  }
  // Ce que le passage du niveau a au niveau b débloque pour ce joueur
  function nouveautes(p, a, b) { return estFacile(p) ? DEBLOCAGES.filter(d => d.niveau > a && d.niveau <= b) : []; }
  function prochainDeblocage(p) { const n = niveauJoueur(p).niveau; return estFacile(p) ? DEBLOCAGES.find(d => d.niveau > n) || null : null; }

  // Équipes proposées : les plus fortes, une équipe équilibrée (3 éléments différents), une équipe à faire progresser
  function equipesProposees(profil) {
    const p = completer(profil);
    const toutes = p.creatures.map(c => ({ id: c.id, el: B().stats(c.code).element, f: B().puissance(c.code, rang(c.xp)), rang: rang(c.xp) }))
      .sort((a, b) => b.f - a.f);
    if (!toutes.length) return [];
    const total = l => l.reduce((s, x) => s + x.f, 0);
    const out = [];
    const fortes = toutes.slice(0, 3);
    out.push({ id: 'fortes', nom: 'Les plus fortes', texte: 'Tes 3 créatures les plus puissantes.', ids: fortes.map(x => x.id), puissance: total(fortes) });
    // Équilibrée : la meilleure de chaque élément, pour toujours avoir une attaque « super efficace »
    const parElement = [];
    toutes.forEach(x => { if (parElement.length < 3 && !parElement.some(y => y.el === x.el)) parElement.push(x); });
    toutes.forEach(x => { if (parElement.length < 3 && parElement.indexOf(x) < 0) parElement.push(x); });
    out.push({ id: 'equilibree', nom: 'Équilibrée', texte: 'Des éléments différents : une réponse à chaque adversaire.', ids: parElement.map(x => x.id), puissance: total(parElement) });
    // À faire progresser : les plus fortes qui ne sont pas encore Championnes (elles gagnent de l'expérience en combat)
    const jeunes = toutes.filter(x => x.rang < 3).slice(0, 3);
    if (jeunes.length) out.push({ id: 'progresser', nom: 'À faire progresser', texte: 'De bonnes créatures qui ne sont pas encore Championnes : elles gagnent des rangs.', ids: jeunes.map(x => x.id), puissance: total(jeunes) });
    // Pas deux propositions identiques
    return out.filter((e, i) => !out.slice(0, i).some(o => o.ids.slice().sort().join() === e.ids.slice().sort().join()));
  }

  // ---------- Arène à paliers ----------
  function semaineDe(maintenant) { return O().semaine(O().jourParis(new Date(maintenant))); }
  function etatArene(profil, maintenant) {
    const p = completer(profil), sem = semaineDe(maintenant), jour = O().jourParis(new Date(maintenant));
    const a = p.arene && p.arene.semaine === sem ? p.arene : { semaine: sem, etage: 1, meilleur: 0 };
    const defaites = a.defaites && a.defaites.jour === jour ? a.defaites.n : 0;
    return { semaine: sem, etage: a.etage, meilleur: a.meilleur || 0, defaites, reste: Math.max(0, C().ARENE.defaitesParJour - defaites), fini: a.etage > C().ARENE.etages };
  }
  // Adversaires d'un étage : les mêmes pour tout le monde la même semaine
  function adversairesArene(etage, maintenant) {
    const A = C().ARENE, rand = X().graine('arene:' + semaineDe(maintenant) + ':' + etage);
    const boss = A.boss[etage];
    if (boss) {
      const code = boss === 'legendaire' ? legendaire(maintenant).code : C().MYTHIQUES.find(m => m.id === boss).code;
      const nom = boss === 'legendaire' ? legendaire(maintenant).nom : C().MYTHIQUES.find(m => m.id === boss).nom;
      const f = 2.2 + etage * 0.12;
      return { codes: [code], noms: [nom], rangs: [Math.min(4, Math.floor(etage / 5))], boss: { pv: f, attaque: 1 + etage * 0.035 }, estBoss: true };
    }
    const fond = C().FONDATRICES.filter(x => etage >= 8 || x.rarete < 3);
    const codes = [0, 1, 2].map(() => X().individu(fond[Math.floor(rand() * fond.length)], rand));
    const rang = Math.min(3, Math.floor((etage - 1) / 5));
    return { codes, noms: codes.map(c => G().lire(c).espece.nom), rangs: [rang, rang, rang], renfort: { pv: 1 + etage * 0.022, attaque: 1 + etage * 0.014 }, estBoss: false };
  }
  // Résultat d'un combat d'arène : étage suivant et récompense, ou une défaite comptée
  function resultatArene(profil, victoire, etage, maintenant) {
    const p = completer(profil), et = etatArene(p, maintenant), A = C().ARENE;
    if (etage !== et.etage) return { erreur: 'Cet étage n\'est pas le bon.' };
    const jour = O().jourParis(new Date(maintenant));
    const a = Object.assign({ semaine: et.semaine, etage: 1, meilleur: 0 }, p.arene && p.arene.semaine === et.semaine ? p.arene : {});
    const gains = { adn: 0 };
    if (victoire) {
      gains.adn = 8 + 2 * etage;
      const r = A.recompenses[etage] || {};
      Object.keys(r).forEach(k => { gains[k] = (gains[k] || 0) + r[k]; });
      gagner(p, gains.adn);
      ['baie', 'elixir', 'serum'].forEach(k => { if (gains[k]) p.outils[k] = (p.outils[k] || 0) + gains[k]; });
      if (gains.appat) p.appats += gains.appat;
      a.etage = etage + 1; a.meilleur = Math.max(a.meilleur || 0, etage);
      p.totaux.areneMeilleur = Math.max(p.totaux.areneMeilleur || 0, etage);
      if (etage === A.etages) p.totaux.areneFinie = (p.totaux.areneFinie || 0) + 1;
    } else {
      a.defaites = { jour, n: (a.defaites && a.defaites.jour === jour ? a.defaites.n : 0) + 1 };
    }
    p.arene = a;
    return { profil: p, gains };
  }

  // ---------- Suggestions de croisements (version 3.5) ----------
  // Gènes cachés connus du joueur (révélés) : les seuls pris en compte dans les prévisions
  const cachesConnus = c => { if (!c || !c.caches || !c.revele) return null; const r = {}; Object.keys(c.revele).forEach(k => { if (c.revele[k]) r[k] = c.caches[k]; }); return r; };
  // Parents possibles : créatures pas encore croisées et prêts reçus
  function parentsDisponibles(profil) {
    const p = completer(profil);
    return p.creatures.filter(c => !c.utilisee).map(c => ({ id: c.id, code: c.code, niveau: c.niveau || 1, caches: cachesConnus(c) }))
      .concat((p.prets || []).map(x => ({ id: 'pret:' + x.id, code: x.code, niveau: 1, caches: null, pret: true })));
  }
  // Paires croisables (compatibilité, contexte : heure, biome, objets)
  function pairesPossibles(profil, contexte) {
    const p = completer(profil), l = parentsDisponibles(p), out = [];
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      if (l[i].pret && l[j].pret) continue;
      const c = compatibilite(p, l[i].code, l[j].code, contexte || {});
      if (c.ok) out.push([l[i], l[j]]);
    }
    return out;
  }
  // Évalue une paire par n tirages : chance d'une espèce nouvelle, de remplir chaque commande, d'éveiller une mythique,
  // et puissance moyenne du bébé
  function evaluerPaire(profil, a, b, n, contexte) {
    const p = profil, rand = X().graine('suggestion:' + a.code + b.code + n), niveau = 1 + Math.max(a.niveau || 1, b.niveau || 1);
    const cmds = (contexte && contexte.commandes) || [], myth = C().MYTHIQUES.filter(m => (p.mythiques || []).indexOf(m.id) < 0 && niveau >= m.cond.niveau);
    const r = { a: a.id, b: b.id, n, nouvelle: 0, nouvelles: {}, commandes: cmds.map(() => 0), mythiques: {}, puissance: 0 };
    for (let i = 0; i < n; i++) {
      const code = X().croiser(a.code, b.code, rand, a.caches, b.caches).code, f = G().lire(code);
      if (!f) continue;
      if ((p.especes || []).indexOf(f.espece.cle) < 0) { r.nouvelle++; r.nouvelles[f.espece.cle] = r.nouvelles[f.espece.cle] || code; }
      cmds.forEach((cmd, k) => { if (remplit(code, cmd)) r.commandes[k]++; });
      const bebe = { id: '?', code, niveau, parents: [a.id, b.id], codesParents: [a.code, b.code] };
      myth.forEach(m => { if (recette(p, bebe, m)) r.mythiques[m.id] = (r.mythiques[m.id] || 0) + 1; });
      r.puissance += B().puissance(code, 0);
    }
    r.nouvelle /= n; r.commandes = r.commandes.map(x => x / n); r.puissance = Math.round(r.puissance / n);
    Object.keys(r.mythiques).forEach(k => { r.mythiques[k] /= n; });
    r.nbNouvelles = Object.keys(r.nouvelles).length;
    return r;
  }
  // Classe des évaluations en suggestions : les meilleures paires par objectif, sans réutiliser deux fois le même parent
  function classerSuggestions(evals, contexte) {
    const pris = new Set(), cmds = (contexte && contexte.commandes) || [];
    const meilleures = (score, nb, min) => {
      const out = [];
      evals.slice().sort((x, y) => score(y) - score(x)).forEach(e => {
        if (out.length >= nb || score(e) < (min || 0.0001) || pris.has(e.a) || pris.has(e.b)) return;
        out.push(e); pris.add(e.a); pris.add(e.b); // un parent ne sert qu'à une suggestion
      });
      return out;
    };
    const res = [];
    C().MYTHIQUES.forEach(m => meilleures(e => e.mythiques[m.id] || 0, 1, 0.01).forEach(e => res.push({ type: 'mythique', id: m.id, nom: m.nom, p: e.mythiques[m.id], e })));
    cmds.forEach((cmd, k) => { if (!cmd.reclamee) meilleures(e => e.commandes[k], 1, 0.01).forEach(e => res.push({ type: 'commande', id: cmd.id, nom: cmd.texte, p: e.commandes[k], e })); });
    meilleures(e => e.nouvelle + e.nbNouvelles * 0.02, 3, 0.05).forEach(e => res.push({ type: 'nouvelle', p: e.nouvelle, e }));
    meilleures(e => e.puissance, 2).forEach(e => res.push({ type: 'forte', p: e.puissance, e }));
    return res;
  }

  // ---------- Doublons (version 3.6) ----------
  // Pour chaque espèce sauvage (fondatrice) possédée en plus de 2 exemplaires : on garde les 2 plus puissantes et toutes les
  // créatures protégées (chromatiques, équipe, défense, parents d'un œuf, séquencées, rang Experte ou plus), on propose le reste.
  // Cochées d'office : les espèces communes (1 étoile).
  function doublons(profil) {
    const p = completer(profil), groupes = {};
    const rareteDe = {}; C().FONDATRICES.forEach(f => { rareteDe[G().lire(f.code).espece.cle] = f.rarete || 1; });
    const protegee = c => c.chroma || c.mythique || c.origine === 'legendaire' || (p.equipe || []).indexOf(c.id) >= 0 || (p.defense || []).indexOf(c.id) >= 0
      || p.incubateurs.some(o => o && (o.parents || []).indexOf(c.id) >= 0) || (c.revele && Object.keys(c.revele).some(k => c.revele[k])) || rang(c.xp) >= 2;
    p.creatures.forEach(c => { const f = G().lire(c.code); if (!f || !estFondatrice(f.espece.cle)) return; (groupes[f.espece.cle] = groupes[f.espece.cle] || []).push(c); });
    const out = [];
    Object.keys(groupes).forEach(cle => {
      const l = groupes[cle]; if (l.length <= 2) return;
      const tries = l.slice().sort((a, b) => B().puissance(b.code, rang(b.xp)) - B().puissance(a.code, rang(a.xp)));
      tries.slice(2).filter(c => !protegee(c)).forEach(c => out.push({ id: c.id, cle, rarete: rareteDe[cle], valeur: valeurRelache(c), puissance: B().puissance(c.code, rang(c.xp)), garde: l.length - 1, coche: rareteDe[cle] === 1 }));
    });
    return out;
  }
  // Relâche plusieurs créatures d'un coup (en gardant toujours au moins 3 créatures)
  function relacherPlusieurs(profil, ids) {
    let p = completer(profil), gain = 0, n = 0;
    ids.forEach(id => { const r = relacher(p, id); if (!r.erreur) { p = r.profil; gain += r.gain; n++; } });
    return { profil: p, gain, n };
  }
  // ---------- Astuce séquenceur ----------
  // Une créature vaut la peine d'être séquencée si ses gènes cachés ne sont pas tous connus et qu'elle peut servir :
  // recette d'une mythique, commande de la semaine, ou lignée avancée (génération 3 ou plus). Renvoie la raison, ou null.
  function interetSequencage(profil, c, maintenant) {
    const p = completer(profil);
    if (!c || c.utilisee || (c.revele && c.revele.q && c.revele.a && c.revele.t)) return null;
    const f = G().lire(c.code); if (!f) return null;
    // Seules la queue, les ailes et la teinte ont un exemplaire caché : une mythique qui demande des ailes est concernée
    const m = C().MYTHIQUES.find(x => (p.mythiques || []).indexOf(x.id) < 0 && x.cond.ailes && (!x.cond.element || x.cond.element === f.element));
    if (m) return { raison: 'mythique', texte: m.nom + ' demande une créature de ' + m.cond.element + ' avec des ailes : savoir si celle-ci porte des ailes cachées t\'évite des croisements pour rien.' };
    if (debloque(p, 'commandes')) {
      const cmd = commandes(p, maintenant || Date.now()).find(x => !x.reclamee && ELEMENTS_TXT[x.element] === f.element);
      if (cmd) return { raison: 'commande', texte: 'Elle a le bon élément pour ta commande « ' + cmd.texte + ' » : ses gènes cachés peuvent donner la queue ou les ailes demandées.' };
    }
    if ((c.niveau || 1) >= 3) return { raison: 'lignee', texte: 'C\'est une lignée avancée (génération ' + c.niveau + ') : connaître ses gènes cachés rend tes prévisions exactes.' };
    return null;
  }

  const api = { doublons, relacherPlusieurs, interetSequencage, cachesConnus, parentsDisponibles, pairesPossibles, evaluerPaire, classerSuggestions, etatArene, adversairesArene, resultatArene, consommerObjets, equipesProposees, mythiqueDe, progresMythiques, collections, MEDAILLES, DEBLOCAGES, debloque, nouveautes, prochainDeblocage, CHAMPS_JOURNAL, noterJournal, RANGS, rang, progression, genesCaches, niveauJoueur, legendaire, noterAssaut, assautDuJourFait, recompenseLegendaire, projetFamille, reclamerFamille, commandes, livrer, remplit, acheter, prixDe, accelerer, sequencer, relacher, valeurRelache, GAINS, completer, lancer, eclore, noter, indices, renommer, duree, nbIncubateurs, dejaVue, capturer, rater, rencontresDuJour, rencontre, consommer,
    choisirEquipe, resultatCombat, appliquerEchange, recevoirPret, objectifsDeLaSemaine, reclamer, nommerEspece, doitChoisirOeuf, choisirOeuf, ecart, estFondatrice, disponibles, compatibilite, NB_INCUBATEURS, MINUTE };
  if (enNode) module.exports = api;
  else racine.Partie = api;
})(typeof self !== 'undefined' ? self : this);
