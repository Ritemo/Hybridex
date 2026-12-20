/* Robot du lundi : annonce les objectifs de la semaine par une notification ntfy.
   Lancé par .github/workflows/objectifs.yml. Sujet ntfy : secret NTFY_SUJET (le même pour toute la famille).
   Essai à la main : node outils/objectifs.js (affiche le message sans l'envoyer si NTFY_SUJET est vide). */
const O = require('../objectifs.js');

const jour = O.jourParis(new Date());
const cle = O.semaine(jour), t = O.tirer(cle), s = O.saison(jour);
const lignes = t.objectifs.map(o => '• ' + o.texte).concat(['★ Contrat : ' + t.contrat.texte]);
lignes.push('(Objectifs allégés pour Priam dans son appli.)');
const titre = 'Hybridex : objectifs de la semaine';
const message = 'Saison ' + s.numero + ' (' + s.nom + '), semaine ' + s.semaine + ' sur 8\n' + lignes.join('\n');
console.log(titre + '\n' + message);

const sujet = process.env.NTFY_SUJET;
if (!sujet) { console.log('\n(NTFY_SUJET vide : rien envoyé)'); process.exit(0); }
fetch('https://ntfy.sh/', {
  method: 'POST',
  body: JSON.stringify({ topic: sujet, title: titre, message, tags: ['dna'], click: 'https://ritemo.github.io/Hybridex/' })
}).then(r => { if (!r.ok) throw new Error('ntfy a répondu ' + r.status); console.log('Notification envoyée.'); })
  .catch(e => { console.error(e.message); process.exit(1); });
