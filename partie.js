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
  // Deux créatures proches éclosent vite, deux créatures très différentes prennent leur temps. Mode test : instantané.
  function ecart(codeA, codeB) {
    let n = 0;
    for (let i = 0; i < 28; i += 2) {
      const a = +codeA.slice(i, i + 2), b = +codeB.slice(i, i + 2), g = i / 2;
      if (g <= 7 ? (a === 0) !== (b === 0) || Math.floor(a / 10) !== Math.floor(b / 10) || (g === 7 && G().element(a) !== G().element(b)) : Math.abs(a - b) >= 15) n++;
    }
    return n;
  }
  function duree(p, codeA, codeB) {
    if (p.reglages && p.reglages.rapide) return 0;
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
  const nbIncubateurs = (p, maintenant) => NB_INCUBATEURS + ((p.incubateurBonus || 0) > maintenant ? 1 : 0);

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
    if (p.especes.indexOf(f.espece.cle) < 0) { p.especes.push(f.espece.cle); s.especes.push(f.espece.cle); }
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
    const p = completer(profil);
    if (idA === idB) return { erreur: 'Il faut deux créatures différentes.' };
    const parent = id => {
      if (String(id).indexOf('pret:') === 0) { const x = p.prets.find(y => 'pret:' + y.id === id); return x ? { code: x.code, pretDe: x.de } : null; }
      return creature(p, id);
    };
    const a = parent(idA), b = parent(idB);
    if (!a || !b) return { erreur: 'Créature introuvable.' };
    if (a.utilisee || b.utilisee) return { erreur: 'Une créature ne se croise qu\'une fois.' };
    const compat = compatibilite(p, a.code, b.code, contexte || { heure: 12, biome: null });
    if (!compat.ok) return { erreur: compat.regle.nom + ' : ' + compat.manque, compat };
    if (compat.par === 'objet') p.objets[compat.objet]--; // l'objet est utilisé
    const nb = nbIncubateurs(p, maintenant);
    while (p.incubateurs.length < nb) p.incubateurs.push(null);
    const k = p.incubateurs.findIndex((x, i) => !x && i < nb);
    if (k < 0) return { erreur: 'Tous les incubateurs sont occupés.' };
    const r = X().croiser(a.code, b.code, rand);
    p.incubateurs[k] = { parents: [idA, idB], codesParents: [a.code, b.code], code: r.code, mutation: r.mutation, debut: maintenant, fin: maintenant + duree(p, a.code, b.code), pretDe: a.pretDe || b.pretDe || null,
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
    const c = { id: nouvelId(p), code: oeuf.code, origine: 'croisement', parents: oeuf.parents, codesParents: oeuf.codesParents || null, pretDe: oeuf.pretDe || null, mutation: oeuf.mutation || null, ne: maintenant, surnom: '', niveau: oeuf.niveau || 2, chroma: !!oeuf.chroma };
    const nouvelles = obtenir(p, c, maintenant);
    p.totaux.eclosions++;
    // Espèce jamais vue et qui n'est pas une fondatrice : elle entre au registre et pourra vivre dans la nature
    const cle = G().lire(c.code).espece.cle;
    if (p.especes.length > avant && !estFondatrice(cle) && !p.creees[cle]) p.creees[cle] = { code: c.code, niveau: c.niveau };
    p.incubateurs[k] = null;
    if (k >= NB_INCUBATEURS && nbIncubateurs(p, maintenant) <= k) p.incubateurs.splice(k, 1); // le 4e incubateur disparaît une fois vidé
    suivre(p, maintenant).eclosions++;
    return { profil: p, creature: c, nouvelles, nouvelleEspece: p.especes.length > avant ? G().lire(c.code).espece.cle : null };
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
    const c = { id: nouvelId(p), code: a.code, origine: 'capture', biome: a.biome, parents: null, ne: maintenant, surnom: '', niveau: a.niveau || 1, chroma: !!a.chroma };
    const nouvelles = obtenir(p, c, maintenant);
    const s = suivre(p, maintenant); s.captures++; if (s.biomes.indexOf(a.biome) < 0) s.biomes.push(a.biome);
    p.totaux.captures++;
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
    if (!p.prets.some(x => x.id === pret.id)) p.prets.push({ id: pret.id, code: pret.code, de: pret.de, surnom: pret.surnom || '' });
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

  const api = { RANGS, rang, progression, completer, lancer, eclore, noter, indices, renommer, duree, nbIncubateurs, dejaVue, capturer, rater, rencontresDuJour, rencontre, consommer,
    choisirEquipe, resultatCombat, appliquerEchange, recevoirPret, objectifsDeLaSemaine, reclamer, nommerEspece, doitChoisirOeuf, choisirOeuf, ecart, estFondatrice, disponibles, compatibilite, NB_INCUBATEURS, MINUTE };
  if (enNode) module.exports = api;
  else racine.Partie = api;
})(typeof self !== 'undefined' ? self : this);
