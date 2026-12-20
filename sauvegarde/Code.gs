/**
 * Hybridex : sauvegarde commune (téléphone + ordinateur), une partie séparée par joueur.
 * À coller dans un projet Google Apps Script, puis déployer en « Application Web » (voir le README).
 *
 * Joueurs : une propriété du script par joueur, CLE_MATHIEU, CLE_PRIAM, CLE_MARION (une clé secrète chacun).
 * Fichiers : dossier « Hybridex » du Drive, un fichier hybridex-<joueur>.json par joueur.
 * Copies de secours : dossier « Hybridex secours », une copie par jour et par joueur, 7 jours gardés.
 */
const VERSION_SCRIPT = 1;
const JOUEURS = ['mathieu', 'priam', 'marion'];
const COPIES_GARDEES = 7;

function doGet(e) {
  // Vérification sans clé : <adresse>/exec?version=1 affiche la version et les joueurs configurés
  if (e.parameter.version) return reponse({ ok: true, version: VERSION_SCRIPT, joueurs: joueursConfigures() });
  const joueur = nettoyer(e.parameter.joueur);
  if (!joueur) return reponse({ ok: false, erreur: 'joueur', version: VERSION_SCRIPT });
  if (!cleValide(joueur, e.parameter.cle)) return reponse({ ok: false, erreur: 'cle', version: VERSION_SCRIPT });
  return reponse({ ok: true, version: VERSION_SCRIPT, donnees: lire(joueur) });
}

function doPost(e) {
  let corps;
  try { corps = JSON.parse(e.postData.contents); } catch (err) { return reponse({ ok: false, erreur: 'format' }); }
  const joueur = nettoyer(corps.joueur);
  if (!joueur) return reponse({ ok: false, erreur: 'joueur' });
  if (!cleValide(joueur, corps.cle)) return reponse({ ok: false, erreur: 'cle' });
  const recu = corps.profil;
  if (!recu || typeof recu.maj !== 'number' || recu.joueur !== joueur) return reponse({ ok: false, erreur: 'profil' });
  // Verrou : deux envois simultanés (téléphone et ordinateur) ne s'écrasent pas
  const verrou = LockService.getScriptLock(); verrou.waitLock(20000);
  try {
    const actuel = lire(joueur);
    // On garde toujours la version la plus récente (champ maj, en millisecondes)
    if (actuel && actuel.maj && recu.maj < actuel.maj) return reponse({ ok: true, ecrit: false, donnees: actuel });
    try { copieDuJour(joueur, actuel); } catch (err) { console.log('copie de secours impossible : ' + err); }
    ecrire(joueur, recu);
    return reponse({ ok: true, ecrit: true, donnees: recu });
  } finally { verrou.releaseLock(); }
}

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
function fichier(joueur) {
  const d = dossier('Hybridex'), nom = 'hybridex-' + joueur + '.json';
  const l = d.getFilesByName(nom);
  return l.hasNext() ? l.next() : d.createFile(nom, '{}', 'application/json');
}
function lire(joueur) {
  try { const p = JSON.parse(fichier(joueur).getBlob().getDataAsString()); return p && p.maj ? p : null; }
  catch (err) { return null; }
}
function ecrire(joueur, profil) { fichier(joueur).setContent(JSON.stringify(profil)); }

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
