/* Hybridex : synchronisation de la sauvegarde entre appareils (via Google Apps Script). */
(function (racine) {
  'use strict';
  const CLE_CONF = 'hbx_sync';
  const lireConf = () => { try { return JSON.parse(localStorage.getItem(CLE_CONF) || 'null'); } catch (e) { return null; } };
  const ecrireConf = c => { try { c ? localStorage.setItem(CLE_CONF, JSON.stringify(c)) : localStorage.removeItem(CLE_CONF); } catch (e) { /* rien */ } };
  const adresse = c => c.url + '?joueur=' + encodeURIComponent(c.joueur) + '&cle=' + encodeURIComponent(c.cle);

  let etat = 'local'; // local | ok | envoi | horsligne | erreur
  let minuterie = null;
  let surEtat = () => {};
  function changer(e) { etat = e; surEtat(e); }

  async function telecharger() {
    const c = lireConf(); if (!c) { changer('local'); return null; }
    try {
      const r = await fetch(adresse(c), { cache: 'no-store' });
      const j = await r.json();
      if (!j.ok) { changer('erreur'); return null; }
      changer('ok');
      return j.donnees || null;
    } catch (e) { changer('horsligne'); return null; }
  }

  // Envoi groupé : on attend un court instant pour ne pas envoyer à chaque frappe
  function envoyer(profil, immediat) {
    const c = lireConf(); if (!c || !profil || !profil.maj) return;
    clearTimeout(minuterie);
    minuterie = setTimeout(async () => {
      changer('envoi');
      try {
        // text/plain évite la requête préalable CORS, refusée par Apps Script
        const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ joueur: c.joueur, cle: c.cle, profil }) });
        const j = await r.json();
        changer(j.ok ? 'ok' : 'erreur');
      } catch (e) { changer('horsligne'); }
    }, immediat ? 0 : 800);
  }

  // Vérifie une adresse et une clé avant de les enregistrer
  async function tester(url, joueur, cle) {
    try {
      const r = await fetch(adresse({ url, joueur, cle }), { cache: 'no-store' });
      const j = await r.json();
      if (j.ok) return 'ok';
      return j.erreur === 'joueur' ? 'joueur' : j.erreur === 'cle' ? 'cle' : 'erreur';
    } catch (e) { return 'reseau'; }
  }

  // Services partagés (script version 2) : vitrines des autres joueurs, échanges, prêts, noms d'espèces.
  // Renvoient null si l'appareil n'est pas relié, si le réseau manque ou si le script est trop ancien.
  async function lire(param, champ) {
    const c = lireConf(); if (!c) return null;
    try {
      const r = await fetch(adresse(c) + '&' + param + '=1', { cache: 'no-store' });
      const j = await r.json();
      return j.ok && j[champ] !== undefined ? j[champ] : null;
    } catch (e) { return null; }
  }
  // Réponse complète (duels : la liste et le classement)
  async function lireTout(param) {
    const c = lireConf(); if (!c) return null;
    try { const r = await fetch(adresse(c) + '&' + param + '=1', { cache: 'no-store' }); const j = await r.json(); return j.ok ? j : null; } catch (e) { return null; }
  }
  async function poster(corps) {
    const c = lireConf(); if (!c) return null;
    try {
      const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ joueur: c.joueur, cle: c.cle }, corps)) });
      return await r.json();
    } catch (e) { return null; }
  }
  const relie = joueur => { const c = lireConf(); return !!c && c.joueur === joueur; };

  racine.Sync = {
    conf: lireConf, configurer: ecrireConf, telecharger, envoyer, tester, relie,
    autres: () => lire('autres', 'autres'), echanges: () => lire('echanges', 'echanges'), noms: () => lire('noms', 'noms'), especes: () => lire('especes', 'especes'), raid: semaine => lire('raid=' + encodeURIComponent(semaine) + '&x', 'raid'), poster,
    duels: () => lireTout('duels'), duel: id => lire('duel=' + encodeURIComponent(id) + '&x', 'duel'),
    etat: () => etat, surChangement: f => { surEtat = f; }
  };
})(typeof self !== 'undefined' ? self : this);
