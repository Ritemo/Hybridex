/* Tests du script de sauvegarde (sauvegarde/Code.gs) avec des services Google simulés : node tests/script.js */
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

// ---------- Services Google simulés ----------
function monde() {
  const proprietes = { CLE_MATHIEU: 'km', CLE_PRIAM: 'kp', CLE_MARION: 'kn' };
  const dossiers = {};
  let uuid = 0;
  const fichier = (nom, contenu) => ({ nom, contenu, getName: () => nom, getBlob: () => ({ getDataAsString: function () { return this.f.contenu; }, f: null }), setContent(c) { this.contenu = c; }, setTrashed() { this.jete = true; } });
  const iterateur = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  const dossier = nom => ({
    fichiers: [],
    getFilesByName(n2) { return iterateur(this.fichiers.filter(f => f.nom === n2 && !f.jete)); },
    getFiles() { return iterateur(this.fichiers.filter(f => !f.jete)); },
    createFile(n2, c) { const f = fichier(n2, c); f.getBlob = () => ({ getDataAsString: () => f.contenu }); this.fichiers.push(f); return f; }
  });
  const ctx = {
    console: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => proprietes[k] || null, setProperty: (k, v) => { proprietes[k] = v; }, getKeys: () => Object.keys(proprietes) }) },
    DriveApp: {
      getFoldersByName: nom => iterateur(dossiers[nom] ? [dossiers[nom]] : []),
      createFolder: nom => (dossiers[nom] = dossier(nom))
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => 'id' + (++uuid) + '-0000', formatDate: () => '2026-12-21' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) }
  };
  ctx.envois = [];
  ctx.UrlFetchApp = { fetch: (url, o) => { ctx.envois.push({ url, o }); return {}; } };
  ctx.ScriptApp = { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/../sauvegarde/Code.gs', 'utf8'), ctx);
  const get = p => ctx.doGet({ parameter: p });
  const post = corps => ctx.doPost({ postData: { contents: JSON.stringify(corps) } });
  return { get, post, dossiers, ctx };
}
const partie = (joueur, maj, creatures, extra) => Object.assign({ joueur, maj, pseudo: joueur, creatures: creatures || [] }, extra || {});
const bete = (id, code) => ({ id, code: code || '4247030000815215556430685477', surnom: '' });

test('version et joueurs sans clé', () => {
  const m = monde();
  const r = m.get({ version: '1' });
  assert.strictEqual(r.version, 6);
  assert.deepStrictEqual(r.joueurs, ['mathieu', 'priam', 'marion']);
});

test('mauvaise clé, joueur inconnu : refusé', () => {
  const m = monde();
  assert.strictEqual(m.get({ joueur: 'priam', cle: 'faux' }).erreur, 'cle');
  assert.strictEqual(m.get({ joueur: 'toto', cle: 'kp' }).erreur, 'joueur');
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'km', profil: partie('priam', 1) }).erreur, 'cle');
});

test('sauvegarde : la plus récente gagne, jamais la partie d\'un autre', () => {
  const m = monde();
  assert.ok(m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 10) }).ecrit);
  assert.ok(!m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 5) }).ecrit);
  assert.strictEqual(m.get({ joueur: 'priam', cle: 'kp' }).donnees.maj, 10);
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', profil: partie('marion', 99) }).erreur, 'profil');
});

test('vitrines : les autres joueurs seulement, avec leur équipe de défense', () => {
  const m = monde();
  m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 1, [bete('c1'), bete('c2')], { defense: ['c2'] }) });
  m.post({ joueur: 'marion', cle: 'kn', profil: partie('marion', 1, [bete('c1')]) });
  const v = m.get({ joueur: 'priam', cle: 'kp', autres: '1' }).autres;
  v.forEach(x => assert.ok(x.stats && typeof x.stats.especes === 'number', 'statistiques pour le classement'));
  assert.deepStrictEqual(v.map(x => x.joueur), ['marion']);
  const v2 = m.get({ joueur: 'marion', cle: 'kn', autres: '1' }).autres;
  assert.strictEqual(v2[0].defense.length, 1);
  assert.strictEqual(v2[0].creatures.length, 2);
});

test('échange : proposer, accepter, visible des deux côtés', () => {
  const m = monde();
  m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 1, [bete('c1')]) });
  m.post({ joueur: 'marion', cle: 'kn', profil: partie('marion', 1, [bete('c7')]) });
  const p = m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'proposer', a: 'marion', donne: bete('c1'), demande: bete('c7') } });
  assert.ok(p.ok);
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'proposer', a: 'marion', donne: bete('c1'), demande: bete('c7') } }).erreur, 'deja');
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'repondre', id: p.echange.id, accepte: true } }).erreur, 'interdit');
  const r = m.post({ joueur: 'marion', cle: 'kn', echange: { action: 'repondre', id: p.echange.id, accepte: true } });
  assert.strictEqual(r.echange.etat, 'accepte');
  assert.strictEqual(m.get({ joueur: 'priam', cle: 'kp', echanges: '1' }).echanges[0].etat, 'accepte');
  assert.strictEqual(m.get({ joueur: 'mathieu', cle: 'km', echanges: '1' }).echanges.length, 0);
});

test('échange impossible si une créature a disparu entre-temps', () => {
  const m = monde();
  m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 1, [bete('c1')]) });
  m.post({ joueur: 'marion', cle: 'kn', profil: partie('marion', 1, [bete('c7')]) });
  const p = m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'proposer', a: 'marion', donne: bete('c1'), demande: bete('c7') } });
  m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 2, []) });
  assert.strictEqual(m.post({ joueur: 'marion', cle: 'kn', echange: { action: 'repondre', id: p.echange.id, accepte: true } }).echange.etat, 'impossible');
});

test('refus et annulation', () => {
  const m = monde();
  const p = m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'proposer', a: 'marion', donne: bete('c1'), demande: bete('c7') } });
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'annuler', id: p.echange.id } }).echange.etat, 'annule');
  const q = m.post({ joueur: 'priam', cle: 'kp', echange: { action: 'proposer', a: 'marion', donne: bete('c2'), demande: bete('c7') } });
  assert.strictEqual(m.post({ joueur: 'marion', cle: 'kn', echange: { action: 'repondre', id: q.echange.id, accepte: false } }).echange.etat, 'refuse');
});

test('prêt : arrive chez l\'autre joueur, puis marqué reçu', () => {
  const m = monde();
  const p = m.post({ joueur: 'marion', cle: 'kn', pret: { a: 'priam', code: '4247030000815215556430685477', surnom: 'Bibi' } });
  assert.ok(p.ok);
  assert.strictEqual(m.post({ joueur: 'marion', cle: 'kn', pret: { a: 'priam', code: '12' } }).erreur, 'pret');
  const l = m.get({ joueur: 'priam', cle: 'kp', echanges: '1' }).echanges;
  assert.strictEqual(l[0].type, 'pret'); assert.strictEqual(l[0].etat, 'attente');
  m.post({ joueur: 'priam', cle: 'kp', pretRecu: [l[0].id] });
  assert.strictEqual(m.get({ joueur: 'priam', cle: 'kp', echanges: '1' }).echanges[0].etat, 'recu');
});

test('noms d\'espèces : le premier gagne', () => {
  const m = monde();
  m.post({ joueur: 'priam', cle: 'kp', nommer: { cle: '4-4-feu', nom: 'Dragonou' } });
  m.post({ joueur: 'marion', cle: 'kn', nommer: { cle: '4-4-feu', nom: 'Autre' } });
  const noms = m.get({ joueur: 'mathieu', cle: 'km', noms: '1' }).noms;
  assert.strictEqual(noms['4-4-feu'].nom, 'Dragonou');
  assert.strictEqual(noms['4-4-feu'].par, 'priam');
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', nommer: { cle: 'n\'importe quoi', nom: 'x' } }).erreur, 'nom');
});

test('registre des espèces créées : la première fait foi, visible de tous', () => {
  const m = monde();
  m.post({ joueur: 'priam', cle: 'kp', creer: { cle: '4-4-feu', code: '4247230000815215556430685477', niveau: 2 } });
  m.post({ joueur: 'marion', cle: 'kn', creer: { cle: '4-4-feu', code: '1111111111111111111111111111', niveau: 5 } });
  const e = m.get({ joueur: 'mathieu', cle: 'km', especes: '1' }).especes;
  assert.strictEqual(e['4-4-feu'].par, 'priam');
  assert.strictEqual(e['4-4-feu'].code, '4247230000815215556430685477');
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', creer: { cle: '4-4-feu', code: '12' } }).erreur, 'espece');
});

test('légendaire : les dégâts de la famille s\'additionnent, un assaut par jour', () => {
  const m = monde();
  let r = m.post({ joueur: 'mathieu', cle: 'km', raid: { semaine: '2026-S52', jour: '2026-12-22', degats: 300 } });
  assert.strictEqual(r.raid.total, 300);
  r = m.post({ joueur: 'mathieu', cle: 'km', raid: { semaine: '2026-S52', jour: '2026-12-22', degats: 300 } });
  assert.ok(r.deja); assert.strictEqual(r.raid.total, 300);
  m.post({ joueur: 'priam', cle: 'kp', raid: { semaine: '2026-S52', jour: '2026-12-22', degats: 120 } });
  r = m.get({ joueur: 'marion', cle: 'kn', raid: '2026-S52' });
  assert.strictEqual(r.raid.total, 420); assert.strictEqual(r.raid.parJoueur.priam, 120);
});
test('notifications : un message ntfy par œuf prêt, une seule fois', () => {
  const m = monde();
  const maintenant = Date.now();
  m.post({ joueur: 'priam', cle: 'kp', profil: partie('priam', 1, [bete('c1')], { reglages: { ntfy: 'hybridex-priam-test' }, incubateurs: [{ debut: 5, fin: maintenant - 1000 }, null, { debut: 6, fin: maintenant + 3600e3 }] }) });
  m.ctx.verifierOeufs();
  assert.strictEqual(m.ctx.envois.length, 1);
  assert.ok(/hybridex-priam-test/.test(m.ctx.envois[0].url));
  m.ctx.verifierOeufs();
  assert.strictEqual(m.ctx.envois.length, 1, 'pas deux fois');
});
test('duel : proposer, accepter, coups dans l\'ordre, fin et classement', () => {
  const m = monde(), eq = [{ code: '4247230000815215556430685477', rang: 1, nom: 'A' }];
  const d = m.post({ joueur: 'mathieu', cle: 'km', duel: { action: 'proposer', a: 'marion', equipe: eq } }).duel;
  assert.strictEqual(d.etat, 'propose');
  assert.strictEqual(m.post({ joueur: 'mathieu', cle: 'km', duel: { action: 'proposer', a: 'marion', equipe: eq } }).erreur, 'deja');
  assert.strictEqual(m.post({ joueur: 'priam', cle: 'kp', duel: { action: 'accepter', id: d.id, equipe: eq } }).erreur, 'duel', 'un autre joueur ne peut pas accepter');
  assert.strictEqual(m.post({ joueur: 'marion', cle: 'kn', duel: { action: 'accepter', id: d.id, equipe: eq } }).duel.etat, 'encours');
  assert.strictEqual(m.post({ joueur: 'marion', cle: 'kn', duel: { action: 'jouer', id: d.id, n: 0, camp: 0, coup: { type: 'attaque', k: 0, id: 'frappe' } } }).erreur, 'camp', 'pas le camp de l\'autre');
  m.post({ joueur: 'mathieu', cle: 'km', duel: { action: 'jouer', id: d.id, n: 0, camp: 0, coup: { type: 'attaque', k: 0, id: 'frappe' } } });
  const r = m.post({ joueur: 'mathieu', cle: 'km', duel: { action: 'jouer', id: d.id, n: 0, camp: 0, coup: { type: 'attaque', k: 0, id: 'frappe' } } });
  assert.ok(r.ignore, 'coup envoyé deux fois : compté une fois'); assert.strictEqual(r.duel.coups.length, 1);
  m.post({ joueur: 'marion', cle: 'kn', duel: { action: 'finir', id: d.id, gagnant: 1 } });
  const g = m.get({ joueur: 'mathieu', cle: 'km', duels: 1 });
  assert.strictEqual(g.duels[0].etat, 'fini');
  assert.strictEqual(g.classement.marion.victoires, 1); assert.strictEqual(g.classement.mathieu.defaites, 1);
  assert.strictEqual(m.get({ joueur: 'priam', cle: 'kp', duel: d.id }).duel, null, 'un duel n\'est visible que par ses deux joueurs');
});
console.log(n + ' tests réussis');
