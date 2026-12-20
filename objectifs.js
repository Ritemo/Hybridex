/* Hybridex : objectifs de la semaine et saisons (ticket #12), sans écran.
   Chaque lundi : 3 objectifs et un gros contrat, les mêmes pour tous les joueurs (tirés à partir du numéro de semaine).
   Saisons de 8 semaines. Utilisable dans le navigateur (window.Objectifs), dans Node (tests) et par le robot du lundi. */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const X = () => enNode ? require('./croisement.js') : racine.Croisement;

  // ---------- Semaines (lundi, heure de Paris) ----------
  function jourParis(t) { return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t || new Date()); }
  // Semaine ISO d'une date AAAA-MM-JJ : '2026-S52'
  function semaine(jour) {
    const d = new Date(jour + 'T12:00:00Z');
    const j = (d.getUTCDay() + 6) % 7; // lundi = 0
    d.setUTCDate(d.getUTCDate() - j + 3); // jeudi de la semaine
    const an = d.getUTCFullYear(), premier = new Date(Date.UTC(an, 0, 4));
    const n = 1 + Math.round(((d - premier) / 864e5 - 3 + ((premier.getUTCDay() + 6) % 7)) / 7);
    return an + '-S' + String(n).padStart(2, '0');
  }
  function lundi(jour) { const d = new Date(jour + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }

  // ---------- Saisons : 8 semaines chacune à partir du lundi 21 décembre 2026 ----------
  const DEBUT = '2026-12-21';
  const SAISONS = [
    { id: 's1', nom: 'Les Pionniers', texte: '40 espèces fondatrices, 20 synergies à découvrir.' }
  ];
  function saison(jour) {
    const semaines = Math.max(0, Math.floor((new Date(lundi(jour)) - new Date(DEBUT)) / (7 * 864e5)));
    const numero = Math.floor(semaines / 8) + 1;
    const def = SAISONS[Math.min(numero, SAISONS.length) - 1];
    return { numero, id: def.id, nom: def.nom, texte: def.texte, semaine: (semaines % 8) + 1, prochaine: numero > SAISONS.length ? null : numero };
  }

  // ---------- Catalogue ----------
  const GENES = { force: 'Force', vitalite: 'Vitalité', vitesse: 'Vitesse' };
  const ELEMENTS = ['Feu', 'Eau', 'Plante'];
  function objectif(type, rand) {
    const entre = (a, b) => a + Math.floor(rand() * (b - a + 1));
    switch (type) {
      case 'captures': { const n = entre(3, 8); return { type, n, texte: 'Capturer ' + n + ' créatures' }; }
      case 'biomes': { const n = entre(2, 4); return { type, n, texte: 'Capturer dans ' + n + ' biomes différents' }; }
      case 'eclosions': { const n = entre(3, 6); return { type, n, texte: 'Faire éclore ' + n + ' œufs' }; }
      case 'victoires': { const n = entre(3, 6); return { type, n, texte: 'Gagner ' + n + ' combats' }; }
      case 'record': { const g = Object.keys(GENES)[entre(0, 2)], s = [75, 80, 85][entre(0, 2)]; return { type, gene: g, n: s, texte: 'Obtenir une créature avec ' + GENES[g] + ' ≥ ' + s }; }
      case 'especes': { const n = entre(1, 3); return { type, n, texte: 'Découvrir ' + n + ' espèce' + (n > 1 ? 's' : '') + ' nouvelle' + (n > 1 ? 's' : '') }; }
      // Contrats : plus difficiles
      case 'synergie': return { type, n: 1, texte: 'Découvrir une synergie' };
      case 'volant': { const e = ELEMENTS[entre(0, 2)]; return { type, element: e, n: 1, texte: 'Obtenir une créature volante de type ' + e }; }
      case 'grandesVictoires': return { type: 'victoires', n: 10, texte: 'Gagner 10 combats' };
      case 'grandesEspeces': return { type: 'especes', n: 4, texte: 'Découvrir 4 espèces nouvelles' };
      default: return null;
    }
  }
  const RECOMPENSES = { indice: 'Un indice de synergie', appat: 'Un appât (rencontre rare en mode canapé)', objet: 'Un objet pour une combinaison impossible', incubateur: 'Un 4e incubateur pendant 24 h' };

  // Les objectifs d'une semaine : 3 types différents + 1 contrat
  function tirer(cleSemaine) {
    const rand = X().graine('objectifs:' + cleSemaine);
    const types = ['captures', 'biomes', 'eclosions', 'victoires', 'record', 'especes'];
    for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
    const recompenses = ['indice', 'appat', 'objet'];
    const objectifs = types.slice(0, 3).map((t, k) => Object.assign(objectif(t, rand), { id: 'o' + (k + 1), recompense: recompenses[k] }));
    const contrats = ['synergie', 'volant', 'grandesVictoires', 'grandesEspeces'];
    const contrat = Object.assign(objectif(contrats[Math.floor(rand() * contrats.length)], rand), { id: 'contrat', recompense: 'incubateur', contrat: true });
    return { semaine: cleSemaine, objectifs, contrat, tous: objectifs.concat([contrat]) };
  }

  // ---------- Progression : à partir du résumé de la semaine tenu par la partie ----------
  function progres(o, s) {
    s = s || {};
    let v = 0;
    switch (o.type) {
      case 'captures': v = s.captures || 0; break;
      case 'biomes': v = (s.biomes || []).length; break;
      case 'eclosions': v = s.eclosions || 0; break;
      case 'victoires': v = s.victoires || 0; break;
      case 'especes': v = (s.especes || []).length; break;
      case 'synergie': v = s.synergies || 0; break;
      case 'record': v = ((s.meilleur || {})[o.gene] || 0) >= o.n ? 1 : 0; return { valeur: v, cible: 1, fait: v >= 1 };
      case 'volant': v = (s.volants || []).indexOf(o.element) >= 0 ? 1 : 0; break;
      default: v = 0;
    }
    return { valeur: Math.min(v, o.n), cible: o.n, fait: v >= o.n };
  }

  const api = { jourParis, semaine, lundi, saison, tirer, progres, RECOMPENSES, SAISONS, DEBUT };
  if (enNode) module.exports = api;
  else racine.Objectifs = api;
})(typeof self !== 'undefined' ? self : this);
