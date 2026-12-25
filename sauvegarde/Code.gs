/**
 * Hybridex : sauvegarde commune (téléphone + ordinateur), une partie séparée par joueur,
 * plus ce que les joueurs partagent : vitrines (pour les ombres et les échanges), échanges, prêts, noms d'espèces,
 * et le registre des espèces créées au labo (elles apparaissent ensuite dans la nature pour tout le monde).
 * À coller dans un projet Google Apps Script, puis déployer en « Application Web » (voir le README).
 *
 * Joueurs : une propriété du script par joueur, CLE_MATHIEU, CLE_PRIAM, CLE_MARION (une clé secrète chacun).
 * Fichiers : dossier « Hybridex » du Drive : hybridex-<joueur>.json (une partie par joueur),
 *            hybridex-echanges.json (échanges et prêts), hybridex-noms.json (noms donnés aux espèces),
 *            hybridex-duels.json (duels en famille, version 6).
 * Copies de secours : dossier « Hybridex secours », une copie par jour et par joueur, 7 jours gardés.
 */
const VERSION_SCRIPT = 6;
const JOUEURS = ['mathieu', 'priam', 'marion'];
const COPIES_GARDEES = 7;
const DUREE_ECHANGES = 30 * 24 * 3600 * 1000; // on oublie les échanges terminés au bout de 30 jours

function doGet(e) {
  // Vérification sans clé : <adresse>/exec?version=1 affiche la version et les joueurs configurés
  if (e.parameter.version) return reponse({ ok: true, version: VERSION_SCRIPT, joueurs: joueursConfigures() });
  const joueur = nettoyer(e.parameter.joueur);
  if (!joueur) return reponse({ ok: false, erreur: 'joueur', version: VERSION_SCRIPT });
  if (!cleValide(joueur, e.parameter.cle)) return reponse({ ok: false, erreur: 'cle', version: VERSION_SCRIPT });
  if (e.parameter.autres) return reponse({ ok: true, version: VERSION_SCRIPT, autres: vitrines(joueur) });
  if (e.parameter.echanges) return reponse({ ok: true, version: VERSION_SCRIPT, echanges: lireEchanges().filter(function (x) { return x.de === joueur || x.a === joueur; }) });
  if (e.parameter.noms) return reponse({ ok: true, version: VERSION_SCRIPT, noms: lireJson('hybridex-noms.json', {}) });
  if (e.parameter.especes) return reponse({ ok: true, version: VERSION_SCRIPT, especes: lireJson('hybridex-especes.json', {}) });
  if (e.parameter.duels) return reponse({ ok: true, version: VERSION_SCRIPT, duels: lireDuels().filter(function (d) { return d.de === joueur || d.a === joueur; }), classement: classementDuels() });
  if (e.parameter.duel) return reponse({ ok: true, version: VERSION_SCRIPT, duel: lireDuels().filter(function (d) { return d.id === String(e.parameter.duel) && (d.de === joueur || d.a === joueur); })[0] || null });
  if (e.parameter.raid) return reponse({ ok: true, version: VERSION_SCRIPT, raid: lireJson('hybridex-raid.json', {})[String(e.parameter.raid)] || { total: 0, parJoueur: {} } });
  return reponse({ ok: true, version: VERSION_SCRIPT, donnees: lire(joueur) });
}

function doPost(e) {
  let corps;
  try { corps = JSON.parse(e.postData.contents); } catch (err) { return reponse({ ok: false, erreur: 'format' }); }
  const joueur = nettoyer(corps.joueur);
  if (!joueur) return reponse({ ok: false, erreur: 'joueur' });
  if (!cleValide(joueur, corps.cle)) return reponse({ ok: false, erreur: 'cle' });
  const verrou = LockService.getScriptLock(); verrou.waitLock(20000);
  try {
    if (corps.echange) return reponse(echange(joueur, corps.echange));
    if (corps.pret) return reponse(preter(joueur, corps.pret));
    if (corps.pretRecu) return reponse(pretRecu(joueur, corps.pretRecu));
    if (corps.nommer) return reponse(nommer(joueur, corps.nommer));
    if (corps.creer) return reponse(creer(joueur, corps.creer));
    if (corps.raid) return reponse(raid(joueur, corps.raid));
    if (corps.duel) return reponse(duel(joueur, corps.duel));
    return reponse(sauver(joueur, corps.profil));
  } finally { verrou.releaseLock(); }
}

// ---------- Parties ----------
function sauver(joueur, recu) {
  if (!recu || typeof recu.maj !== 'number' || recu.joueur !== joueur) return { ok: false, erreur: 'profil' };
  const actuel = lire(joueur);
  // On garde toujours la version la plus récente (champ maj, en millisecondes)
  if (actuel && actuel.maj && recu.maj < actuel.maj) return { ok: true, ecrit: false, donnees: actuel };
  try { copieDuJour(joueur, actuel); } catch (err) { console.log('copie de secours impossible : ' + err); }
  ecrire(joueur, recu);
  return { ok: true, ecrit: true, donnees: recu };
}

// Ce que les autres joueurs voient : pseudo, équipe de défense (leur « ombre ») et créatures (pour proposer un échange)
function vitrines(joueur) {
  return JOUEURS.filter(function (j) { return j !== joueur; }).map(function (j) {
    const p = lire(j); if (!p) return null;
    const parId = {}; (p.creatures || []).forEach(function (c) { parId[c.id] = c; });
    const ids = (p.defense && p.defense.length ? p.defense : p.equipe) || [];
    return {
      joueur: j, pseudo: p.pseudo || j,
      defense: ids.map(function (id) { return parId[id]; }).filter(function (c) { return c; }).map(function (c) { return { code: c.code, surnom: c.surnom || '', xp: c.xp || 0, chroma: !!c.chroma }; }),
      creatures: (p.creatures || []).slice(-60).map(function (c) { return { id: c.id, code: c.code, surnom: c.surnom || '', chroma: !!c.chroma }; }),
      // Pour le classement de la famille (version 4)
      stats: { especes: (p.especes || []).length, victoires: (p.combats || {}).victoires || 0, semaine: p.semaine || {} }
    };
  }).filter(function (x) { return x; });
}

// ---------- Légendaire de la semaine : les dégâts de toute la famille s'additionnent ----------
// { semaine: '2026-S52', degats, jour: 'AAAA-MM-JJ' } ; un assaut par joueur et par jour
function raid(joueur, m) {
  const semaine = String(m.semaine || ''), jour = String(m.jour || ''), degats = Math.max(0, Math.min(3000, Math.round(Number(m.degats) || 0)));
  if (!/^\d{4}-S\d{2}$/.test(semaine) || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) return { ok: false, erreur: 'raid' };
  const tout = lireJson('hybridex-raid.json', {}), r = tout[semaine] || { total: 0, parJoueur: {}, jours: {} };
  r.jours = r.jours || {};
  const cleJour = joueur + ':' + jour;
  if (r.jours[cleJour]) return { ok: true, deja: true, raid: { total: r.total, parJoueur: r.parJoueur } };
  r.jours[cleJour] = degats; r.total += degats; r.parJoueur[joueur] = (r.parJoueur[joueur] || 0) + degats;
  tout[semaine] = r;
  Object.keys(tout).sort().slice(0, -6).forEach(function (k) { delete tout[k]; }); // on garde 6 semaines
  ecrireJson('hybridex-raid.json', tout);
  return { ok: true, raid: { total: r.total, parJoueur: r.parJoueur } };
}

// ---------- Notifications : un message ntfy quand un œuf a éclos ----------
// À lancer une fois à la main (menu Exécuter) : vérifie les œufs toutes les 15 minutes.
function installerRappels() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'verifierOeufs') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('verifierOeufs').timeBased().everyMinutes(15).create();
  console.log('Rappels installés : les œufs sont vérifiés toutes les 15 minutes.');
}
function verifierOeufs() {
  const props = PropertiesService.getScriptProperties(), maintenant = Date.now();
  JOUEURS.forEach(function (j) {
    const p = lire(j); if (!p || !p.reglages || !p.reglages.ntfy) return;
    const deja = JSON.parse(props.getProperty('NOTIFIE_' + j.toUpperCase()) || '[]');
    const prets = (p.incubateurs || []).filter(function (o) { return o && o.fin <= maintenant && o.fin > maintenant - 2 * 86400000 && deja.indexOf(String(o.debut)) < 0; });
    if (!prets.length) return;
    try {
      UrlFetchApp.fetch('https://ntfy.sh/' + encodeURIComponent(p.reglages.ntfy), {
        method: 'post', payload: prets.length > 1 ? prets.length + ' œufs sont prêts à éclore dans ton labo !' : 'Un œuf est prêt à éclore dans ton labo !',
        headers: { Title: 'Hybridex', Tags: 'egg', Click: 'https://ritemo.github.io/Hybridex/' }, muteHttpExceptions: true
      });
    } catch (err) { console.log('ntfy : ' + err); return; }
    const garde = deja.concat(prets.map(function (o) { return String(o.debut); })).slice(-40);
    props.setProperty('NOTIFIE_' + j.toUpperCase(), JSON.stringify(garde));
  });
}

// ---------- Duels en famille (version 6) ----------
// Le serveur ne fait pas tourner le combat : il garde les deux équipes, une graine de hasard commune et la liste des
// coups. Chaque téléphone rejoue le combat à partir de ces données et obtient exactement le même résultat.
// proposer : { action, a, equipe: [{code, rang, nom}], nuit } ; accepter : { action, id, equipe } ; refuser / annuler : { action, id }
// jouer : { action, id, n, camp, coup: {type, k, id} } (n = nombre de coups déjà joués, pour ne jamais compter deux fois un coup)
// finir : { action, id, gagnant } (camp gagnant, 0 = celui qui a proposé)
const DUREE_DUELS = 14 * 24 * 3600 * 1000;
function lireDuels() { return lireJson('hybridex-duels.json', []) || []; }
function equipeValide(l) {
  return Array.isArray(l) && l.length >= 1 && l.length <= 3 && l.every(function (c) { return c && /^\d{28}$/.test(String(c.code)); });
}
function duel(joueur, m) {
  const liste = lireDuels().filter(function (d) { return d.etat === 'propose' || d.etat === 'encours' || Date.now() - d.maj < DUREE_DUELS; });
  const maintenant = Date.now();
  let d = m.id ? liste.filter(function (x) { return x.id === String(m.id); })[0] : null;
  if (m.action === 'proposer') {
    const a = nettoyer(m.a);
    if (!a || a === joueur || !equipeValide(m.equipe)) return { ok: false, erreur: 'duel' };
    if (liste.some(function (x) { return x.de === joueur && x.a === a && (x.etat === 'propose' || x.etat === 'encours'); })) return { ok: false, erreur: 'deja' };
    d = { id: Utilities.getUuid(), de: joueur, a: a, etat: 'propose', cree: maintenant, maj: maintenant, graine: Utilities.getUuid(), nuit: !!m.nuit,
      equipeA: m.equipe.map(propre), equipeB: null, coups: [], gagnant: null };
    liste.push(d); ecrireJson('hybridex-duels.json', liste);
    prevenir(a, nomDe(joueur) + ' te défie en duel !');
    return { ok: true, duel: d };
  }
  if (!d) return { ok: false, erreur: 'introuvable' };
  if (d.de !== joueur && d.a !== joueur) return { ok: false, erreur: 'duel' };
  if (m.action === 'accepter') {
    if (d.a !== joueur || d.etat !== 'propose' || !equipeValide(m.equipe)) return { ok: false, erreur: 'etat' };
    d.equipeB = m.equipe.map(propre); d.etat = 'encours';
  } else if (m.action === 'refuser' || m.action === 'annuler') {
    if (d.etat !== 'propose') return { ok: false, erreur: 'etat' };
    d.etat = m.action === 'refuser' ? 'refuse' : 'annule';
  } else if (m.action === 'jouer') {
    if (d.etat !== 'encours') return { ok: false, erreur: 'etat' };
    const camp = m.camp === 1 ? 1 : 0;
    if ((camp === 0 ? d.de : d.a) !== joueur) return { ok: false, erreur: 'camp' };
    if (Number(m.n) !== d.coups.length) return { ok: true, duel: d, ignore: true }; // coup déjà reçu (envoi répété)
    const c = m.coup || {};
    d.coups.push({ camp: camp, type: c.type === 'objet' ? 'objet' : 'attaque', k: Math.max(0, Math.min(2, Number(c.k) || 0)), id: String(c.id || 'frappe').slice(0, 20) });
    prevenir(camp === 0 ? d.a : d.de, 'À toi de jouer contre ' + nomDe(joueur) + ' !');
  } else if (m.action === 'finir') {
    if (d.etat === 'encours') { d.etat = 'fini'; d.gagnant = m.gagnant === 1 ? 1 : 0; d.fin = maintenant; }
  } else if (m.action === 'abandonner') {
    if (d.etat !== 'encours') return { ok: false, erreur: 'etat' };
    d.etat = 'fini'; d.gagnant = d.de === joueur ? 1 : 0; d.fin = maintenant; d.abandon = joueur;
    prevenir(d.de === joueur ? d.a : d.de, nomDe(joueur) + ' abandonne le duel : victoire !');
  } else return { ok: false, erreur: 'action' };
  d.maj = maintenant;
  ecrireJson('hybridex-duels.json', liste);
  return { ok: true, duel: d };
}
function propre(c) { return { code: String(c.code), rang: Math.max(0, Math.min(4, Number(c.rang) || 0)), nom: String(c.nom || '').slice(0, 40) }; }
function nomDe(j) { const p = lire(j); return (p && p.pseudo) || (j.charAt(0).toUpperCase() + j.slice(1)); }
// Classement : victoires et défaites de chacun sur tous les duels finis gardés
function classementDuels() {
  const t = {};
  JOUEURS.forEach(function (j) { t[j] = { victoires: 0, defaites: 0 }; });
  lireDuels().filter(function (d) { return d.etat === 'fini'; }).forEach(function (d) {
    const g = d.gagnant === 0 ? d.de : d.a, p = d.gagnant === 0 ? d.a : d.de;
    if (t[g]) t[g].victoires++; if (t[p]) t[p].defaites++;
  });
  return t;
}
// Notification ntfy (si le joueur a choisi un sujet dans ses réglages)
function prevenir(j, texte) {
  try {
    const p = lire(j); if (!p || !p.reglages || !p.reglages.ntfy) return;
    UrlFetchApp.fetch('https://ntfy.sh/' + encodeURIComponent(p.reglages.ntfy), { method: 'post', payload: texte, headers: { Title: 'Hybridex', Tags: 'crossed_swords', Click: 'https://ritemo.github.io/Hybridex/' }, muteHttpExceptions: true });
  } catch (err) { console.log('ntfy : ' + err); }
}

// ---------- Échanges 1 contre 1 ----------
// proposer : { action, a, donne: {id, code, surnom}, demande: {id, code, surnom} }
// repondre : { action, id, accepte } (par celui qui reçoit) ; annuler : { action, id } (par celui qui propose)
function echange(joueur, m) {
  const liste = lireEchanges(), maintenant = Date.now();
  if (m.action === 'proposer') {
    const a = nettoyer(m.a);
    if (!a || a === joueur || !m.donne || !m.demande) return { ok: false, erreur: 'echange' };
    const enCours = liste.some(function (x) { return x.type === 'echange' && x.etat === 'attente' && ((x.de === joueur && x.donne.id === m.donne.id) || (x.a === joueur && x.demande.id === m.donne.id)); });
    if (enCours) return { ok: false, erreur: 'deja' };
    const x = { id: Utilities.getUuid(), type: 'echange', de: joueur, a: a, donne: m.donne, demande: m.demande, etat: 'attente', date: maintenant };
    liste.push(x); ecrireEchanges(liste);
    return { ok: true, echange: x };
  }
  const x = liste.filter(function (y) { return y.id === m.id; })[0];
  if (!x || x.etat !== 'attente') return { ok: false, erreur: 'introuvable' };
  if (m.action === 'annuler' && x.de === joueur) x.etat = 'annule';
  else if (m.action === 'repondre' && x.a === joueur) {
    if (!m.accepte) x.etat = 'refuse';
    else {
      // Les deux créatures doivent encore exister chez leur propriétaire
      const chez = function (j, id) { const p = lire(j); return !!p && (p.creatures || []).some(function (c) { return c.id === id; }); };
      x.etat = chez(x.de, x.donne.id) && chez(x.a, x.demande.id) ? 'accepte' : 'impossible';
    }
  } else return { ok: false, erreur: 'interdit' };
  x.fin = maintenant;
  ecrireEchanges(liste);
  return { ok: true, echange: x };
}

// ---------- Prêts pour reproduction : { a, code, surnom } ----------
function preter(joueur, m) {
  const a = nettoyer(m.a);
  if (!a || a === joueur || !/^\d{28}$/.test(String(m.code))) return { ok: false, erreur: 'pret' };
  const liste = lireEchanges();
  // Même prêt déjà en attente (bouton touché plusieurs fois) : on renvoie le premier
  const deja = liste.filter(function (y) { return y.type === 'pret' && y.etat === 'attente' && y.de === joueur && y.a === a && y.code === String(m.code); })[0];
  if (deja) return { ok: true, pret: deja };
  const x = { id: Utilities.getUuid(), type: 'pret', de: joueur, a: a, code: String(m.code), surnom: String(m.surnom || '').slice(0, 20), etat: 'attente', date: Date.now() };
  liste.push(x); ecrireEchanges(liste);
  return { ok: true, pret: x };
}
function pretRecu(joueur, ids) {
  const liste = lireEchanges();
  liste.forEach(function (x) { if (x.type === 'pret' && x.a === joueur && ids.indexOf(x.id) >= 0) { x.etat = 'recu'; x.fin = Date.now(); } });
  ecrireEchanges(liste);
  return { ok: true };
}

// ---------- Noms d'espèces : le premier qui crée une espèce lui donne son nom ----------
function nommer(joueur, m) {
  const noms = lireJson('hybridex-noms.json', {});
  const cle = String(m.cle || ''), nom = String(m.nom || '').trim().slice(0, 24);
  if (!/^\d-\d-(feu|eau|plante|neutre)$/.test(cle) || !nom) return { ok: false, erreur: 'nom' };
  if (!noms[cle]) { noms[cle] = { nom: nom, par: joueur, date: Date.now() }; ecrireJson('hybridex-noms.json', noms); }
  return { ok: true, noms: noms };
}

// ---------- Registre des espèces créées : { cle, code, niveau } (la première créée fait foi) ----------
function creer(joueur, m) {
  const especes = lireJson('hybridex-especes.json', {});
  const cle = String(m.cle || '');
  if (!/^\d-\d-(feu|eau|plante|neutre)$/.test(cle) || !/^\d{28}$/.test(String(m.code))) return { ok: false, erreur: 'espece' };
  if (!especes[cle]) { especes[cle] = { code: String(m.code), niveau: Math.max(2, Math.min(99, +m.niveau || 2)), par: joueur, date: Date.now() }; ecrireJson('hybridex-especes.json', especes); }
  return { ok: true, especes: especes };
}

function lireEchanges() {
  const limite = Date.now() - DUREE_ECHANGES;
  return lireJson('hybridex-echanges.json', []).filter(function (x) { return x.etat === 'attente' || (x.fin || x.date) > limite; });
}
function ecrireEchanges(liste) { ecrireJson('hybridex-echanges.json', liste); }

// ---------- Joueurs et clés ----------
function nettoyer(joueur) {
  const j = String(joueur || '').toLowerCase();
  return JOUEURS.indexOf(j) >= 0 ? j : '';
}
function cleValide(joueur, cle) {
  const attendue = PropertiesService.getScriptProperties().getProperty('CLE_' + joueur.toUpperCase());
  return !!attendue && cle === attendue;
}
function joueursConfigures() {
  const p = PropertiesService.getScriptProperties();
  return JOUEURS.filter(function (j) { return !!p.getProperty('CLE_' + j.toUpperCase()); });
}

// ---------- Fichiers du Drive ----------
function dossier(nom) {
  const l = DriveApp.getFoldersByName(nom);
  return l.hasNext() ? l.next() : DriveApp.createFolder(nom);
}
function fichierNomme(nom, vide) {
  const d = dossier('Hybridex'), l = d.getFilesByName(nom);
  return l.hasNext() ? l.next() : d.createFile(nom, vide, 'application/json');
}
function lireJson(nom, defaut) {
  try { const v = JSON.parse(fichierNomme(nom, JSON.stringify(defaut)).getBlob().getDataAsString()); return v === null ? defaut : v; }
  catch (err) { return defaut; }
}
function ecrireJson(nom, valeur) { fichierNomme(nom, '{}').setContent(JSON.stringify(valeur)); }
function lire(joueur) { const p = lireJson('hybridex-' + joueur + '.json', {}); return p && p.maj ? p : null; }
function ecrire(joueur, profil) { ecrireJson('hybridex-' + joueur + '.json', profil); }

// Avant la première écriture du jour, on garde la partie telle qu'elle était la veille
function copieDuJour(joueur, actuel) {
  if (!actuel || !actuel.maj) return;
  const jour = Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
  const d = dossier('Hybridex secours'), nom = joueur + '-' + jour + '.json';
  if (d.getFilesByName(nom).hasNext()) return;
  d.createFile(nom, JSON.stringify(actuel), 'application/json');
  const copies = [], it = d.getFiles();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(joueur + '-') === 0) copies.push(f); }
  copies.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  copies.slice(COPIES_GARDEES).forEach(function (f) { f.setTrashed(true); });
}

function reponse(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

// À lancer une fois depuis l'éditeur (bouton Exécuter) : crée les 3 clés si elles manquent et les affiche dans le journal
function creerLesCles() {
  const p = PropertiesService.getScriptProperties();
  JOUEURS.forEach(function (j) {
    const nom = 'CLE_' + j.toUpperCase();
    if (!p.getProperty(nom)) p.setProperty(nom, Utilities.getUuid().replace(/-/g, '').slice(0, 12));
    console.log(j + ' : ' + p.getProperty(nom));
  });
}
