/* Hybridex : l'appli (joueurs, labo, carnet, carte et sauvegarde commune). */
(function () {
  'use strict';
  const H = window.Hybridex, S = window.Sync, G = window.Genetique, C = window.Contenu;
  const X = window.Croisement, D = window.Dessin, P = window.Partie, K = window.Carte, B = window.Combat, O = window.Objectifs;
  const VERSION_APPLI = '1.6.0';
  const COULEURS = { mathieu: '#b6f23c', priam: '#39d0ff', marion: '#ff5fa2' };
  const $ = id => document.getElementById(id);

  let joueur = null, profil = null;

  // ---------- Outils ----------
  function el(tag, classe, texte) { const e = document.createElement(tag); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }
  function svgEl(code, id) { const t = document.createElement('template'); t.innerHTML = D.svg(code, { id: id || '' }); return t.content.firstChild; }
  let minuterieToast = null;
  function toast(texte) {
    const t = $('toast'); t.textContent = texte; t.classList.add('visible');
    clearTimeout(minuterieToast); minuterieToast = setTimeout(() => t.classList.remove('visible'), 2600);
  }
  const reduit = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Léger retour haptique seulement : une impulsion courte, jamais de série
  function vibrer(ms) { if (!reduit() && navigator.vibrate) navigator.vibrate(Math.min(ms || 8, 20)); }
  const date = ms => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(ms));
  const nomJoueur = j => (H.JOUEURS.find(x => x.id === j) || {}).nom || j;
  const espace = c => c.replace(/(\d{2})(?=\d)/g, '$1 ');
  function avatar(e, j) { e.textContent = nomJoueur(j).charAt(0); e.style.background = COULEURS[j]; }

  // Nom affiché : surnom, sinon nom de la fondatrice de la même espèce, sinon nom latin.
  // Une créature qui porte une synergie garde son nom latin, qui la distingue (Pyrocornis alatus).
  const NOM_COMMUN = {};
  C.FONDATRICES.forEach(f => { NOM_COMMUN[G.lire(f.code).espece.cle] = f.nom; });
  let especesPartagees = {};
  try { especesPartagees = JSON.parse(localStorage.getItem('hbx_especes') || '{}'); } catch (e) { especesPartagees = {}; }
  // Espèces créées au labo (par tous les joueurs si la sauvegarde commune est reliée) : elles vivent aussi dans la nature
  function especesCreees() {
    const toutes = Object.assign({}, (profil && profil.creees) || {}, especesPartagees);
    return Object.keys(toutes).filter(cle => cle.split('-').length === 5).map(cle => ({ cle, code: toutes[cle].code, niveau: toutes[cle].niveau || 2, nom: nomEspece(cle) }));
  }
  let nomsPartages = {};
  try { nomsPartages = JSON.parse(localStorage.getItem('hbx_noms') || '{}'); } catch (e) { nomsPartages = {}; }
  const nomEspece = cle => (nomsPartages[cle] && nomsPartages[cle].nom) || (profil && profil.nomsEspeces && profil.nomsEspeces[cle]) || null;
  // Nom commun : celui donné par un joueur, sinon celui de la fondatrice, sinon le nom fabriqué (Braisecorne...)
  const nomCommun = f => nomEspece(f.espece.cle) || f.espece.nomCommun;
  function nomDe(code, surnom) {
    return surnom || nomCommun(G.lire(code));
  }
  // Titre d'une créature : nom latin en grand, nom commun dessous
  function titre(code) {
    const f = G.lire(code), z = document.createDocumentFragment();
    z.append(el('p', 'nom-espece', f.espece.nom), el('p', 'nom-commun', nomCommun(f)));
    return z;
  }
  const estFondatrice = cle => !!NOM_COMMUN[cle];
  const jourIci = () => K.jourParis();
  // Parent d'un croisement : une de mes créatures ou un génome prêté ('pret:<id>')
  function parentDe(id) {
    if (String(id).indexOf('pret:') === 0) {
      const x = (profil.prets || []).find(y => 'pret:' + y.id === id);
      return x ? { id, code: x.code, surnom: x.surnom, pretDe: x.de } : null;
    }
    return profil.creatures.find(c => c.id === id) || null;
  }
  function nomParent(id) {
    const x = parentDe(id);
    if (x) return nomDe(x.code, x.surnom) + (x.pretDe ? ' (prêt)' : '');
    return String(id).indexOf('pret:') === 0 ? 'génome prêté' : '?';
  }

  // ---------- Partie : lecture, enregistrement ----------
  const lireLocal = j => { try { return JSON.parse(localStorage.getItem('hbx_profil_' + j) || 'null'); } catch (e) { return null; } };
  const ecrireLocal = p => { try { localStorage.setItem('hbx_profil_' + p.joueur, JSON.stringify(p)); } catch (e) { /* rien */ } };
  function adopter(p) { profil = P.completer(p); } // complète sans changer la date
  function enregistrer(changements) {
    profil = P.completer(H.modifier(profil, changements || {}));
    ecrireLocal(profil); S.envoyer(profil);
  }
  function enregistrerPartie(p) { profil = P.completer(H.modifier(p, {})); ecrireLocal(profil); S.envoyer(profil); }

  // ---------- Choix du joueur ----------
  function montrerChoix() {
    const liste = $('liste-joueurs'); liste.innerHTML = '';
    H.JOUEURS.forEach(j => {
      const b = el('button', 'joueur'), a = el('span', 'avatar'); avatar(a, j.id);
      b.append(a, document.createTextNode(j.nom));
      b.addEventListener('click', () => choisir(j.id));
      liste.appendChild(b);
    });
    $('choix').classList.add('visible');
  }
  function choisir(j) {
    joueur = j;
    try { localStorage.setItem('hbx_joueur', j); } catch (e) { /* rien */ }
    let p = lireLocal(j);
    if (!p) { p = H.nouveauProfil(j); ecrireLocal(p); }
    adopter(p);
    selection = [];
    $('choix').classList.remove('visible');
    toutAfficher();
    synchroniser().then(proposerPremierOeuf);
  }

  // ---------- Premier œuf : 28 chiffres tapés au hasard ----------
  function proposerPremierOeuf() {
    if (!profil || !P.doitChoisirOeuf(profil)) { $('premier').classList.remove('visible'); return; }
    $('saisie-oeuf').value = ''; majApercuOeuf();
    $('premier').classList.add('visible');
  }
  function majApercuOeuf() {
    const chiffres = $('saisie-oeuf').value.replace(/\D/g, '').slice(0, 28);
    const n = chiffres.length, z = $('apercu-oeuf');
    $('compte-oeuf').textContent = n + ' / 28'; $('compte-oeuf').classList.toggle('plein', n === 28);
    $('naitre').disabled = n !== 28;
    z.innerHTML = '';
    if (n === 28) { z.append(svgEl(chiffres, 'oeuf'), titre(chiffres)); }
  }
  $('saisie-oeuf').addEventListener('input', e => {
    const chiffres = e.target.value.replace(/\D/g, '').slice(0, 28);
    const joli = espace(chiffres);
    if (e.target.value !== joli) e.target.value = joli;
    majApercuOeuf();
  });
  $('naitre').addEventListener('click', () => {
    const r = P.choisirOeuf(profil, $('saisie-oeuf').value);
    if (r.erreur) { toast(r.erreur); return; }
    enregistrerPartie(r.profil); vibrer(20);
    $('premier').classList.remove('visible');
    toutAfficher();
    const t = el('div'); t.append(el('p', 'revelation', 'Voici ta première bestiole !'));
    montrerCreature(profil.creatures.find(c => c.origine === 'oeuf'), t);
  });

  // ---------- Sauvegarde commune ----------
  async function synchroniser() {
    const c = S.conf();
    if (!c || c.joueur !== joueur) { majEtat('local'); return; }
    const distant = await S.telecharger();
    const garde = H.plusRecent(profil, distant);
    if (garde && garde !== profil && garde.maj !== profil.maj) { adopter(garde); ecrireLocal(profil); toutAfficher(); toast('Partie récupérée depuis la sauvegarde commune'); }
    else if (!distant || profil.maj > (distant.maj || 0)) S.envoyer(profil, true);
    traiterPartage();
  }
  function majEtat(e) {
    const c = S.conf(), relie = c && c.joueur === joueur;
    const etat = relie ? e : 'local';
    $('etat').className = 'etat ' + etat;
    const textes = { local: 'Sur cet appareil seulement', ok: 'À jour', envoi: 'Envoi en cours…', horsligne: 'Hors ligne, envoi plus tard', erreur: 'Erreur : vérifie la clé' };
    $('resume').innerHTML = '';
    [['État', textes[etat] || etat], ['Dernière modification', profil ? date(profil.maj) : '']].forEach(([a, b]) => {
      const l = el('div', 'ligne'); l.append(el('span', '', a), el('span', '', b)); $('resume').appendChild(l);
    });
    $('relier').hidden = !!relie; $('delier').hidden = !relie;
    $('url').disabled = !!relie; $('cle').disabled = !!relie;
    if (relie) { $('url').value = c.url; $('cle').value = '••••••••'; }
  }
  S.surChangement(majEtat);

  async function relier() {
    const url = $('url').value.trim(), cle = $('cle').value.trim(), msg = $('msg-sync');
    msg.className = 'message'; msg.textContent = 'Vérification…';
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) { msg.className = 'message ko'; msg.textContent = 'L\'adresse doit commencer par https://script.google.com et finir par /exec'; return; }
    const r = await S.tester(url, joueur, cle);
    const erreurs = { joueur: 'Le script ne connaît pas encore ' + nomJoueur(joueur) + ' : lance creerLesCles dans le script.', cle: 'Clé incorrecte pour ' + nomJoueur(joueur) + '.', reseau: 'Script injoignable : vérifie l\'adresse et ta connexion.', erreur: 'Le script a répondu une erreur.' };
    if (r !== 'ok') { msg.className = 'message ko'; msg.textContent = erreurs[r]; return; }
    S.configurer({ url, joueur, cle });
    const distant = await S.telecharger();
    if (distant && !distant.vierge && distant.joueur === joueur) {
      adopter(distant); ecrireLocal(profil); toutAfficher();
      msg.className = 'message ok'; msg.textContent = 'Appareil relié : partie de ' + nomJoueur(joueur) + ' récupérée.';
    } else {
      S.envoyer(profil, true);
      msg.className = 'message ok'; msg.textContent = 'Appareil relié : ta partie est maintenant sauvegardée.';
    }
    majEtat(S.etat());
    vitrines = null;
    await traiterPartage(); afficherEchanges(true); afficherCombats();
  }
  function delier() {
    S.configurer(null); $('url').value = ''; $('cle').value = '';
    $('msg-sync').className = 'message'; $('msg-sync').textContent = 'Cet appareil n\'est plus relié. La partie reste sur l\'appareil.';
    majEtat('local');
  }

  // ---------- Fiche créature ----------
  function fiche(f, sansTitre) {
    const z = document.createDocumentFragment();
    const tete = el('div', 'carte');
    if (!sansTitre) tete.append(titre(f.code));
    const sous = el('div', 'sous');
    sous.append(el('span', 'pastille ' + f.element.toLowerCase(), f.element), el('span', 'pastille', 'Taille ' + f.taille), el('span', 'pastille', f.rythme));
    tete.append(sous);
    const ligne = (k, v, absent, alerte) => { const l = el('div', 'carac' + (absent ? ' absent' : '')); l.append(el('span', 'k', k), el('span', 'v' + (alerte ? ' alerte' : ''), v)); return l; };
    tete.append(el('p', 'etiquette', 'Morphologie'));
    [['Corps', 'corps'], ['Tête', 'tete'], ['Queue', 'queue'], ['Pattes', 'pattes'], ['Ailes', 'ailes']].forEach(([k, c]) => {
      const v = f.caracteres[c].replace(/^(Corps|Tête|Queue) /, '');
      tete.append(ligne(k, v.charAt(0).toUpperCase() + v.slice(1), f.absents.indexOf(c) >= 0));
    });
    z.append(tete);
    if (f.maladies && f.maladies.length) {
      const ma = el('div', 'carte'); ma.append(el('p', 'etiquette', 'Maladies génétiques'));
      f.maladies.forEach(m => { const l = el('div', 'synergie'), t = el('div'); t.append(el('div', 't', m.nom), el('div', 's', m.texte), el('div', 's', m.effet)); l.append(el('div', 'ic maladie', '⚠'), t); ma.append(l); });
      z.append(ma);
    }
    if (f.synergies.length) {
      const sy = el('div', 'carte'); sy.append(el('p', 'etiquette', 'Synergies'));
      f.synergies.forEach(s => { const l = el('div', 'synergie'), t = el('div'); t.append(el('div', 't', s.nom), el('div', 's', s.effet)); l.append(el('div', 'ic', '✦'), t); sy.append(l); });
      z.append(sy);
    }
    const eco = el('div', 'carte');
    eco.append(el('p', 'etiquette', 'Écologie'), ligne('Locomotion', f.locomotion.texte, false, !f.locomotion.ok), ligne('Régime', f.regime), ligne('Rythme', f.rythme), ligne('Tempérament', f.temperament));
    z.append(eco);
    const apt = el('div', 'carte'); apt.append(el('p', 'etiquette', 'Aptitudes'));
    [['Taille', 'taille'], ['Force', 'force'], ['Vitalité', 'vitalite'], ['Vitesse', 'vitesse']].forEach(([k, c]) => {
      const b = el('div', 'barre'), piste = el('div', 'piste'), r = el('div', 'rempli');
      r.style.transform = 'scaleX(' + (f.aptitudes[c] / 99) + ')';
      piste.append(r); b.append(el('span', 'k', k), piste, el('span', 'n', String(f.aptitudes[c]).padStart(2, '0'))); apt.append(b);
    });
    const code = el('div', 'code', espace(f.code)); code.style.marginTop = '10px'; apt.append(code);
    z.append(apt);
    return z;
  }

  // ---------- Fenêtre (fiche d'une créature, éclosion, apparition sur la carte) ----------
  function ouvrirModale(remplir) {
    const f = $('feuille'); f.innerHTML = ''; f.append(el('div', 'poignee')); remplir(f);
    f.scrollTop = 0;
    const m = $('modale'); m.classList.add('visible');
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('ouvert')));
  }
  function fermerModale() {
    const m = $('modale'); m.classList.remove('ouvert');
    setTimeout(() => m.classList.remove('visible'), 220);
  }
  $('modale').addEventListener('click', e => { if (e.target.id === 'modale') fermerModale(); });

  function montrerCreature(c, entete) {
    ouvrirModale(f => {
      if (entete) f.append(entete);
      const portrait = svgEl(c.code, 'p'); portrait.setAttribute('class', 'portrait'); f.append(portrait);
      if (c.niveau || c.utilisee) f.append(el('p', 'mutation', (c.niveau ? 'Niveau ' + c.niveau : '') + (c.utilisee ? ' · déjà croisée' : '')));
      if (c.mutation) f.append(el('p', 'mutation grav-' + (c.mutation.type || 'legere'), c.mutation.texte || ('Mutation : ' + c.mutation.gene + ' (' + c.mutation.avant + ' → ' + c.mutation.apres + ')')));
      if (c.id) {
        const carte = el('div', 'carte'); carte.append(el('p', 'etiquette', 'Surnom'));
        const i = el('input'); i.maxLength = 20; i.value = c.surnom || ''; i.placeholder = nomDe(c.code); i.setAttribute('aria-label', 'Surnom');
        i.addEventListener('change', () => { enregistrerPartie(P.renommer(profil, c.id, i.value)); afficherLabo(); });
        carte.append(i);
        if (c.parents) carte.append(el('p', 'info', 'Née au labo de ' + c.parents.map(nomParent).join(' × ') + (c.pretDe ? ', avec un génome prêté par ' + nomJoueur(c.pretDe) : '') + '.'));
        if (c.origine === 'capture') carte.append(el('p', 'info', 'Capturée ' + (c.biome ? 'en ' + C.BIOMES[c.biome].nom.toLowerCase() + ' ' : '') + 'le ' + date(c.ne) + '.'));
        if (c.origine === 'echange') carte.append(el('p', 'info', 'Reçue en échange de ' + nomJoueur(c.de) + '.'));
        f.append(carte);
      }
      f.append(fiche(G.lire(c.code)));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }

  // Où est le joueur ? Connu seulement si la carte a trouvé sa position récemment (15 min)
  function biomeConnu() {
    if (!position || !donnees || Date.now() - (heurePosition || 0) > 15 * 60 * 1000) return null;
    return K.biomeDe(position, donnees);
  }
  const contexte = () => ({ heure: K.heureParis(), biome: biomeConnu() });

  // ---------- Labo ----------
  let selection = [];
  function afficherLabo() {
    const r = $('mes-creatures'), defile = r.scrollLeft; r.innerHTML = '';
    const prets = (profil.prets || []).map(x => ({ id: 'pret:' + x.id, code: x.code, surnom: x.surnom, pretDe: x.de }));
    prets.concat(profil.creatures.slice().reverse().filter(c => !c.utilisee)).forEach(c => {
      const b = el('button', 'bestiole' + (c.pretDe ? ' pret' : ''));
      const k = selection.indexOf(c.id);
      if (k === 0) b.classList.add('a'); if (k === 1) b.classList.add('b');
      b.append(el('span', 'lettre', k === 0 ? 'A' : 'B'), svgEl(c.code, c.id.replace(/\W/g, '')), el('div', 'n', c.pretDe ? 'Prêt de ' + nomJoueur(c.pretDe) : nomDe(c.code, c.surnom)));
      if (c.niveau) b.append(el('span', 'niveau', 'Niv. ' + c.niveau));
      b.addEventListener('click', () => {
        const i = selection.indexOf(c.id);
        if (i >= 0) selection.splice(i, 1); else { if (selection.length === 2) selection.shift(); selection.push(c.id); }
        vibrer(8); afficherLabo();
      });
      r.append(b);
    });
    r.scrollLeft = defile; // la rangée garde sa position quand on choisit une créature
    const usees = profil.creatures.filter(c => c.utilisee).length;
    $('deja-croisees').textContent = usees ? H.compter(usees, 'créature déjà croisée', 'créatures déjà croisées') + ' : elles restent dans ton bestiaire et tes combats, mais ne se croisent plus.' : '';
    if (!r.children.length) r.append(el('p', 'info', 'Plus de créature à croiser : capture-en de nouvelles sur la carte ou en mode canapé.'));
    $('aide-labo').textContent = selection.length === 0 ? 'Touche deux créatures pour les croiser.' : selection.length === 1 ? 'Choisis le deuxième parent.' : 'Voici ce que tes deux créatures peuvent transmettre. Touche un parent pour voir sa fiche.';
    afficherCroisement();
    afficherIncubateurs();
  }

  function afficherCroisement() {
    const z = $('panneau-croisement');
    if (selection.length < 2) { z.hidden = true; return; }
    z.hidden = false; $('msg-lancer').textContent = '';
    const [a, b] = selection.map(parentDe);
    if (!a || !b) { selection = []; z.hidden = true; return; }
    const duel = $('duel'); duel.innerHTML = '';
    const cote = (c, lettre) => { const d = el('button'); d.append(svgEl(c.code, 'd' + lettre), el('div', 'n', lettre + ' · ' + nomParent(c.id))); d.addEventListener('click', () => montrerCreature(c.pretDe ? { code: c.code } : c)); return d; };
    duel.append(cote(a, 'A'), el('span', 'x', '×'), cote(b, 'B'));
    const t = $('chances'); t.innerHTML = '';
    X.chances(a.code, b.code).forEach((g, i) => {
      const tr = el('tr'), td = el('td');
      tr.append(el('td', '', g.libelle));
      if (g.type === 'chiffre') td.textContent = 'entre ' + g.min + ' et ' + g.max;
      else if (g.pA === 1 || G.decrire(i, g.a) === G.decrire(i, g.b)) td.textContent = G.decrire(i, g.a) + (g.pA === 1 ? '' : ' (nuances différentes)');
      else {
        const pa = el('div', 'pa'), pb = el('div', 'pb');
        pa.append(el('span', 'pct', Math.round(g.pA * 100) + ' % '), document.createTextNode(G.decrire(i, g.a)));
        pb.append(el('span', 'pct', Math.round(g.pB * 100) + ' % '), document.createTextNode(G.decrire(i, g.b)));
        td.append(pa, pb);
      }
      tr.append(td); t.append(tr);
    });
    const nb = P.nbIncubateurs(profil, Date.now());
    const libre = profil.incubateurs.length < nb || profil.incubateurs.some((x, i) => !x && i < nb);
    const compat = P.compatibilite(profil, a.code, b.code, contexte()), avis = $('avis-compat');
    avis.className = 'avis-compat'; avis.textContent = '';
    if (compat.regle) {
      avis.classList.add(compat.ok ? 'debloque' : 'bloque');
      const deblocage = compat.par === 'objet' ? 'débloqué avec ta ' + C.OBJETS[compat.objet].nom + ' (elle sera utilisée)' : compat.par === 'moment' ? 'débloqué : c\'est le bon moment' : compat.par === 'lieu' ? 'débloqué : tu es au bon endroit' : compat.manque;
      avis.append(el('div', 't', (compat.ok ? '✓ ' : '✕ ') + compat.regle.nom), el('div', 's', compat.ok ? deblocage.charAt(0).toUpperCase() + deblocage.slice(1) + '.' : deblocage));
    }
    $('lancer').disabled = !libre || !compat.ok;
    const ms = P.duree(profil, a.code, b.code), min = Math.round(ms / 60000);
    $('lancer').textContent = !compat.ok ? 'Combinaison impossible pour l\'instant' : !libre ? 'Incubateurs pleins' : profil.reglages.rapide ? 'Faire éclore tout de suite (mode test)' : 'Lancer l\'incubation (' + (min >= 60 ? '1 h' : min + ' min') + ')';
  }

  function lancerIncubation() {
    const r = P.lancer(profil, selection[0], selection[1], Date.now(), undefined, contexte());
    if (r.erreur) { $('msg-lancer').textContent = r.erreur; return; }
    enregistrerPartie(r.profil);
    selection = [];
    vibrer(12);
    if (r.compat && r.compat.par === 'objet') toast(C.OBJETS[r.compat.objet].nom + ' utilisée');
    if (profil.reglages.rapide) { afficherLabo(); faireEclore(r.incubateur); return; } // mode test : instantané
    toast('Œuf placé dans l\'incubateur ' + (r.incubateur + 1));
    demanderNotifications();
    afficherLabo();
    $('incubateurs').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'center' });
  }

  const OEUF = '<svg viewBox="0 0 40 48" class="oeuf"><ellipse cx="20" cy="26" rx="16" ry="20" fill="#fff1c9" stroke="#1b1f3b" stroke-width="3"/><path d="M8 24 l6 -5 l6 5 l6 -5 l6 5" fill="none" stroke="#ffc94a" stroke-width="3" stroke-linejoin="round"/><ellipse cx="14" cy="16" rx="3" ry="5" fill="#ffffff" opacity="0.7"/></svg>';
  function restant(ms) {
    if (ms <= 0) return 'Prêt à éclore !';
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return 'Éclosion dans ' + (h ? h + ' h ' + String(m).padStart(2, '0') + ' min' : m ? m + ' min ' + String(sec).padStart(2, '0') + ' s' : sec + ' s');
  }
  function afficherIncubateurs() {
    const z = $('incubateurs'); z.innerHTML = '';
    const maintenant = Date.now();
    profil.incubateurs.forEach((o, k) => {
      const l = el('div', 'incub');
      if (!o) { const c = el('div', 'corps-incub'); c.append(el('div', 't', 'Incubateur ' + (k + 1)), el('div', 's', 'Libre')); l.append(c); z.append(l); return; }
      const t = document.createElement('template'); t.innerHTML = OEUF; l.append(t.content.firstChild);
      const corps = el('div', 'corps-incub');
      const noms = o.parents.map(nomParent);
      corps.append(el('div', 't', noms.join(' × ')), el('div', 's', restant(o.fin - maintenant)));
      const piste = el('div', 'piste'), r = el('div', 'rempli');
      r.style.transform = 'scaleX(' + Math.min(1, (maintenant - o.debut) / (o.fin - o.debut)) + ')';
      piste.append(r); corps.append(piste); l.append(corps);
      if (maintenant >= o.fin) { const b = el('button', 'mini-bouton', 'Faire éclore'); b.addEventListener('click', () => faireEclore(k)); l.append(b); }
      z.append(l);
    });
  }

  function faireEclore(k) {
    const r = P.eclore(profil, k, Date.now());
    if (r.erreur) { toast(r.erreur); return; }
    enregistrerPartie(r.profil);
    vibrer(20);
    afficherLabo(); afficherCarnet();
    const entete = el('div');
    entete.append(el('p', 'revelation', 'Éclosion !'));
    r.nouvelles.forEach(id => { const s = C.SYNERGIES.find(x => x.id === id); entete.append(el('p', 'revelation', 'Nouvelle synergie : ' + s.nom)); });
    if (r.nouvelleEspece) entete.append(baptiser(r.nouvelleEspece));
    if (r.nouvelleEspece && !P.estFondatrice(r.nouvelleEspece) && S.relie(joueur))
      S.poster({ creer: { cle: r.nouvelleEspece, code: r.creature.code, niveau: r.creature.niveau } }).then(x => { if (x && x.especes) { especesPartagees = x.especes; memoriserEspeces(); } });
    montrerCreature(r.creature, entete);
  }

  // Le premier joueur qui crée une espèce nouvelle lui donne son nom (partagé si la sauvegarde commune est reliée)
  function baptiser(cle) {
    const z = el('div');
    if (estFondatrice(cle) || nomEspece(cle)) { z.append(el('p', 'mutation', 'Nouvelle espèce dans ton bestiaire !')); return z; }
    const c = el('div', 'carte');
    c.append(el('p', 'etiquette', 'Espèce jamais vue : donne-lui un nom'));
    const i = el('input'); i.maxLength = 24; i.placeholder = 'Nom de l\'espèce'; i.setAttribute('aria-label', 'Nom de l\'espèce');
    const b = el('button', 'bouton', 'Nommer l\'espèce');
    b.addEventListener('click', async () => {
      const nom = i.value.trim(); if (!nom) return;
      enregistrerPartie(P.nommerEspece(profil, cle, nom));
      b.disabled = true; b.textContent = 'Espèce nommée : ' + nom;
      if (S.relie(joueur)) { const r = await S.poster({ nommer: { cle, nom } }); if (r && r.noms) { nomsPartages = r.noms; memoriserNoms(); } }
      afficherLabo(); afficherBestiaire();
    });
    c.append(i, b); z.append(c);
    return z;
  }
  function memoriserEspeces() { try { localStorage.setItem('hbx_especes', JSON.stringify(especesPartagees)); } catch (e) { /* rien */ } }
  function memoriserNoms() { try { localStorage.setItem('hbx_noms', JSON.stringify(nomsPartages)); } catch (e) { /* rien */ } }

  // Notification quand un œuf est prêt (appli ouverte ou en arrière-plan)
  function demanderNotifications() {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  }
  const prevenus = new Set();
  function surveillerOeufs() {
    if (!profil) return;
    const maintenant = Date.now();
    profil.incubateurs.forEach((o, k) => {
      if (!o || maintenant < o.fin) return;
      const cle = joueur + o.debut;
      if (prevenus.has(cle)) return;
      prevenus.add(cle);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification('Hybridex', { body: 'Un œuf est prêt à éclore dans l\'incubateur ' + (k + 1) + '.', icon: 'icon.svg', tag: 'oeuf' + k })).catch(() => {});
      } else if (!document.hidden && maintenant - o.fin < 5000) toast('Un œuf est prêt à éclore !');
    });
    if ($('ecran-labo').classList.contains('actif')) afficherIncubateurs();
  }

  // ---------- Analyseur de génome ----------
  function analyser(code, montrer) {
    const propre = String(code || '').replace(/\D/g, '');
    const z = $('fiche-labo'), msg = $('msg-saisie');
    z.innerHTML = ''; msg.textContent = '';
    if (!propre) return;
    if (propre.length !== 28) { msg.textContent = propre.length + ' chiffres sur 28'; return; }
    const portrait = svgEl(propre, 'an'); portrait.setAttribute('class', 'portrait');
    z.append(portrait, fiche(G.lire(propre)));
    try { localStorage.setItem('hbx_analyse', propre); } catch (e) { /* rien */ }
    if (montrer) portrait.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'start' });
  }


  // ---------- Bestiaire et arbre (ticket #9) ----------
  let filtreBiome = 'tous';
  function caseEspece(code, nom, connue, id, auClic) {
    const b = el('button', 'case-espece' + (connue ? '' : ' inconnue'));
    b.append(svgEl(code, id), el('div', 'n', connue ? nom : '?'));
    b.addEventListener('click', auClic);
    return b;
  }
  function afficherBestiaire() {
    if (!profil) return;
    const connues = profil.especes || [];
    const fond = C.FONDATRICES.map(f => ({ f, cle: G.lire(f.code, { synergies: false }).espece.cle }));
    const vues = fond.filter(x => connues.indexOf(x.cle) >= 0).length;
    const hybrides = connues.filter(k => !estFondatrice(k));
    $('nb-fondatrices').textContent = vues + ' / 40 fondatrices';
    $('nb-hybrides').textContent = H.compter(hybrides.length, 'espèce nouvelle', 'espèces nouvelles');
    $('progres-bestiaire').style.transform = 'scaleX(' + vues / 40 + ')';
    const filtres = $('filtres-biome'); filtres.innerHTML = '';
    [['tous', 'Toutes']].concat(Object.keys(C.BIOMES).map(b => [b, C.BIOMES[b].nom])).forEach(([id, nom]) => {
      const b = el('button', id === filtreBiome ? 'actif' : '', nom);
      b.addEventListener('click', () => { filtreBiome = id; afficherBestiaire(); });
      filtres.append(b);
    });
    const g = $('grille-fondatrices'); g.innerHTML = '';
    fond.filter(x => filtreBiome === 'tous' || x.f.biome === filtreBiome).forEach(x => {
      const connue = connues.indexOf(x.cle) >= 0;
      g.append(caseEspece(x.f.code, x.f.nom, connue, 'b' + x.f.id, () => {
        if (!connue) { toast('Pas encore rencontrée. Cherche-la côté ' + C.BIOMES[x.f.biome].nom.toLowerCase() + ' (' + '★'.repeat(x.f.rarete) + ')'); return; }
        const t = el('div'); t.append(el('p', 'revelation', x.f.nom + ' · ' + C.BIOMES[x.f.biome].nom));
        montrerCreature({ code: x.f.code }, t);
      }));
    });
    const h = $('grille-hybrides'); h.innerHTML = '';
    $('aide-hybrides').textContent = hybrides.length ? 'Les espèces que tu as créées au labo.' : 'Croise des créatures d\'espèces différentes pour en créer de nouvelles.';
    hybrides.forEach((cle, i) => {
      const c = profil.creatures.find(x => G.lire(x.code).espece.cle === cle);
      if (!c) return;
      const nom = nomDe(c.code);
      h.append(caseEspece(c.code, nom, true, 'h' + i, () => montrerCreature(c)));
    });
  }

  // Arbre de lignée : chaque créature reliée à ses deux parents, génération par génération
  function montrerArbre() {
    const parId = {}; profil.creatures.forEach(c => { parId[c.id] = c; });
    // Colonnes de l'arbre = niveaux (1 : sauvage ou de départ, puis chaque génération née au labo)
    const gen = {};
    profil.creatures.forEach(c => { gen[c.id] = (c.niveau || 1) - 1; });
    const colonnes = [];
    profil.creatures.forEach(c => { (colonnes[gen[c.id]] = colonnes[gen[c.id]] || []).push(c); });
    for (let i = 0; i < colonnes.length; i++) colonnes[i] = colonnes[i] || []; // un niveau sans créature reste une colonne vide
    const L = 118, Hn = 112, pos = {};
    colonnes.forEach((col, x) => col.forEach((c, y) => { pos[c.id] = { x: 12 + x * L, y: 12 + y * Hn }; }));
    const largeur = 24 + colonnes.length * L, hauteur = 24 + Math.max.apply(null, colonnes.map(c => c.length)) * Hn;
    let liens = '', noeuds = '';
    profil.creatures.forEach(c => (c.parents || []).forEach(pid => {
      const a = pos[pid], b = pos[c.id]; if (!a || !b) return;
      const x1 = a.x + 92, y1 = a.y + 44, x2 = b.x, y2 = b.y + 44, m = (x1 + x2) / 2;
      liens += '<path d="M' + x1 + ' ' + y1 + ' C' + m + ' ' + y1 + ' ' + m + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" fill="none" stroke="#5a6399" stroke-width="2.5"/>';
    }));
    const echapper = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    profil.creatures.forEach(c => {
      const p = pos[c.id], dessin = D.svg(c.code, { id: 'ar' + c.id }).replace('<svg ', '<svg x="' + (p.x + 6) + '" y="' + p.y + '" width="80" height="80" ');
      const nom = nomDe(c.code, c.surnom), court = nom.length > 13 ? nom.slice(0, 12) + '…' : nom;
      noeuds += '<g data-id="' + c.id + '" style="cursor:pointer"><rect x="' + p.x + '" y="' + (p.y - 4) + '" width="92" height="104" rx="14" fill="#1c2242"/>' + dessin +
        '<text x="' + (p.x + 46) + '" y="' + (p.y + 92) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#f1f3ff">' + echapper(court) + '</text></g>';
    });
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', 'Arbre de lignée'));
      f.append(el('p', 'info', colonnes.length > 1 ? 'Une colonne par niveau : niveau 1 à gauche (créatures sauvages et de départ), puis chaque génération née au labo. Touche une créature pour voir sa fiche.' : 'Croise tes créatures au labo pour faire pousser ton arbre.'));
      const z = el('div', 'arbre-zone');
      z.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + largeur + '" height="' + hauteur + '" viewBox="0 0 ' + largeur + ' ' + hauteur + '">' + liens + noeuds + '</svg>';
      z.addEventListener('click', e => { const g = e.target.closest('g[data-id]'); if (g) montrerCreature(parId[g.dataset.id]); });
      f.append(z);
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }


  // ---------- Combats (tickets #10 et #11) ----------
  let vitrines = null;
  const codeDe = id => { const c = profil.creatures.find(x => x.id === id); return c ? c.code : null; };
  function equipeCodes(champ) { return (profil[champ] || []).map(codeDe).filter(Boolean); }

  function trio(zone, champ) {
    const z = $(zone); z.innerHTML = '';
    for (let k = 0; k < 3; k++) {
      const id = (profil[champ] || [])[k], c = id && profil.creatures.find(x => x.id === id);
      const b = el('button');
      if (c) b.append(svgEl(c.code, champ + k), el('div', 'n', nomDe(c.code, c.surnom))); else b.append(el('div', '', '+ Choisir'));
      b.addEventListener('click', () => choisirPour(champ, k));
      z.append(b);
    }
  }
  function choisirPour(champ, k) {
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', champ === 'defense' ? 'Créature de défense ' + (k + 1) : 'Créature ' + (k + 1) + ' de ton équipe'));
      const g = el('div', 'choix-grille');
      profil.creatures.slice().reverse().forEach(c => {
        const b = el('button', (profil[champ] || []).indexOf(c.id) >= 0 ? 'choisi' : '');
        const st = B.stats(c.code);
        b.append(svgEl(c.code, 'ch' + c.id), el('div', 'n', nomDe(c.code, c.surnom)), el('div', 'n', st.element + ' · ' + st.pv + ' PV'));
        b.addEventListener('click', () => {
          const ids = (profil[champ] || []).slice(), ancien = ids.indexOf(c.id);
          if (ancien >= 0) ids.splice(ancien, 1);
          ids.splice(Math.min(k, ids.length), 0, c.id);
          if (ids.length > 3) ids.splice(k + 1, 1);
          enregistrerPartie(P.choisirEquipe(profil, champ, ids)); fermerModale(); afficherCombats();
        });
        g.append(b);
      });
      f.append(g);
      if ((profil[champ] || [])[k]) { const r = el('button', 'bouton second', 'Retirer de l\'équipe'); r.addEventListener('click', () => { const ids = profil[champ].slice(); ids.splice(k, 1); enregistrerPartie(P.choisirEquipe(profil, champ, ids)); fermerModale(); afficherCombats(); }); f.append(r); }
    });
  }

  function afficherCombats() {
    if (!profil) return;
    if (!profil.equipe.length) profil = P.choisirEquipe(profil, 'equipe', profil.creatures.slice(-3).map(c => c.id)); // équipe proposée au départ
    trio('trio-equipe', 'equipe'); trio('trio-defense', 'defense');
    const jour = jourIci(), adv = B.adversairesDuJour(jour, joueur, equipeCodes('equipe'));
    const z = $('adverses-jour'); z.innerHTML = '';
    adv.forEach((c, k) => { const d = el('div'); d.append(svgEl(c, 'adv' + k)); z.append(d); });
    $('info-jour').textContent = profil.combats.jourGagne === jour ? 'Déjà gagné aujourd\'hui : les combats suivants sont pour l\'entraînement.' : 'Première victoire du jour : un appât en récompense.';
    $('bilan-combats').textContent = H.compter(profil.combats.victoires, 'victoire') + ', ' + H.compter(profil.combats.defaites, 'défaite');
    afficherOmbres();
  }
  async function afficherOmbres() {
    const z = $('ombres');
    if (!S.relie(joueur)) { z.innerHTML = ''; z.append(el('p', 'info', 'Relie la sauvegarde commune (onglet Carnet) pour affronter les ombres des autres joueurs.')); return; }
    if (!vitrines) { z.innerHTML = ''; z.append(el('p', 'info', 'Chargement…')); vitrines = await S.autres(); }
    z.innerHTML = '';
    if (!vitrines) { z.append(el('p', 'info', 'Ombres indisponibles : vérifie ta connexion, ou mets à jour le script de sauvegarde (version 2).')); return; }
    vitrines.forEach(v => {
      const l = el('div', 'ombre'), mini = el('div', 'mini');
      v.defense.forEach((c, k) => mini.append(svgEl(c.code, 'om' + v.joueur + k)));
      if (!v.defense.length) mini.append(el('span', 'info', 'Pas encore d\'équipe'));
      const b = el('button', 'mini-bouton', 'Affronter');
      b.disabled = !v.defense.length || !equipeCodes('equipe').length;
      b.addEventListener('click', () => lancerCombat(v.defense.map(c => c.code), v.defense.map(c => nomDe(c.code, c.surnom)), { titre: 'Ombre de ' + v.pseudo }));
      const t = el('div'); t.append(el('div', 'n', v.pseudo));
      l.append(t, mini, b); z.append(l);
    });
  }

  // Arène : le joueur choisit la cible de chacune de ses créatures, l'ordi joue les autres
  function lancerCombat(codesB, nomsB, options) {
    options = options || {};
    const ids = profil.equipe.filter(id => codeDe(id));
    if (!ids.length) { toast('Choisis d\'abord ton équipe.'); return; }
    const heure = K.heureParis();
    const e = B.creer(ids.map(codeDe), codesB, { nuit: heure >= 20 || heure < 7, nomsA: ids.map(id => { const c = profil.creatures.find(x => x.id === id); return nomDe(c.code, c.surnom); }), nomsB });
    let vu = 0;
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', options.titre || 'Combat du jour'));
      const arene = el('div', 'arene'), campB = el('div', 'camp'), campA = el('div', 'camp'), journal = el('div', 'journal-combat'), vs = el('div', 'vs', e.nuit ? 'COMBAT DE NUIT' : 'COMBAT DE JOUR');
      const cartes = [[], []];
      [[campA, 0], [campB, 1]].forEach(([z, camp]) => e.equipes[camp].forEach((c, k) => {
        const d = el('button', 'combattant'), pv = el('div', 'pv'), barre = el('div');
        pv.append(barre);
        d.append(svgEl(c.code, 'cb' + camp + k), el('div', 'n', c.nom), pv);
        if (camp === 1) d.addEventListener('click', () => viser(k));
        z.append(d); cartes[camp].push({ d, barre });
      }));
      arene.append(campB, vs, journal, campA);
      f.append(arene);
      const fin = el('div'); f.append(fin);

      function phrase(j) {
        switch (j.type) {
          case 'coup': return j.qui.nom + ' inflige ' + j.degats + (j.efficace ? ' : super efficace !' : j.peuEfficace ? ' (peu efficace)' : '');
          case 'esquive': return j.cible.nom + ' esquive !';
          case 'ko': return j.qui.nom + ' est K.O.';
          case 'poison': return j.qui.nom + ' souffre du venin (' + j.degats + ')';
          case 'soin': return j.qui.nom + ' récupère ' + j.soin + ' PV';
          case 'epines': return 'Les épines de ' + j.qui.nom + ' blessent ' + j.cible.nom;
          case 'immobilise': return j.cible.nom + ' est immobilisée !';
          case 'etourdi': return j.qui.nom + ' ne peut pas bouger';
          case 'cri': return 'Le cri de ' + j.qui.nom + ' affaiblit ' + j.cible.nom;
          default: return '';
        }
      }
      function rendre() {
        const actifC = e.fini ? null : B.actif(e);
        [0, 1].forEach(camp => e.equipes[camp].forEach((c, k) => {
          const x = cartes[camp][k];
          x.barre.style.transform = 'scaleX(' + Math.max(0, c.pv / c.max) + ')';
          x.d.classList.toggle('ko', c.pv <= 0);
          x.d.classList.toggle('actif-tour', c === actifC);
          x.d.classList.toggle('ciblable', !!actifC && actifC.camp === 0 && camp === 1 && c.pv > 0);
        }));
        const nouveaux = e.journal.slice(vu).map(phrase).filter(Boolean); vu = e.journal.length;
        let texte = nouveaux.slice(-2).join(' · ');
        if (actifC && actifC.camp === 0) texte = (texte ? texte + '. ' : '') + 'À ' + actifC.nom + ' : touche un adversaire.';
        if (texte) journal.textContent = texte;
        return actifC;
      }
      function suite() {
        const c = rendre();
        if (e.fini) return terminer();
        if (c.camp === 1) setTimeout(() => { B.attaquer(e, B.choixIa(e)); suite(); }, reduit() ? 300 : 700);
      }
      function viser(k) {
        const c = e.fini ? null : B.actif(e);
        if (!c || c.camp !== 0 || e.equipes[1][k].pv <= 0) return;
        vibrer(8);
        const cible = cartes[1][k].d; cible.classList.add('touche'); setTimeout(() => cible.classList.remove('touche'), 160);
        B.attaquer(e, k); suite();
      }
      function terminer() {
        const victoire = e.gagnant === 0;
        const r = P.resultatCombat(profil, victoire, jourIci(), Date.now(), !options.titre);
        enregistrerPartie(r.profil);
        journal.textContent = victoire ? 'Victoire !' : 'Défaite…';
        journal.style.color = victoire ? 'var(--adn)' : 'var(--rose)';
        if (victoire) vibrer(20);
        if (r.recompense === 'appat') fin.append(el('p', 'revelation', 'Récompense : un appât'));
        const b = el('button', 'bouton', 'Fermer'); b.addEventListener('click', () => { fermerModale(); afficherCombats(); afficherCarnet(); }); fin.append(b);
      }
      suite();
    });
  }


  // ---------- Objectifs de la semaine et saison (ticket #12) ----------
  const TEXTES_RECOMPENSE = { indice: 'un indice', appat: 'un appât', objet: 'un objet', incubateur: 'un 4e incubateur pendant 24 h' };
  function afficherObjectifs() {
    const maintenant = Date.now(), sa = O.saison(jourIci());
    $('saison').textContent = 'Saison ' + sa.numero + ' · ' + sa.nom + ' · semaine ' + sa.semaine + ' sur 8';
    const z = $('objectifs'); z.innerHTML = '';
    P.objectifsDeLaSemaine(profil, maintenant).tous.forEach(o => {
      const l = el('div', 'objectif' + (o.contrat ? ' contrat' : '')), corps = el('div', 'corps-obj');
      corps.append(el('div', 't', (o.contrat ? 'Contrat : ' : '') + o.texte), el('div', 's', o.progres.valeur + ' / ' + o.progres.cible + ' · récompense : ' + TEXTES_RECOMPENSE[o.recompense]));
      const piste = el('div', 'piste'), r = el('div', 'rempli'); r.style.transform = 'scaleX(' + o.progres.valeur / o.progres.cible + ')'; piste.append(r); corps.append(piste);
      l.append(corps);
      if (o.reclame) l.append(el('span', 'fait', 'Reçu'));
      else if (o.progres.fait) {
        const b = el('button', 'mini-bouton', 'Récupérer');
        b.addEventListener('click', () => {
          const res = P.reclamer(profil, o.id, Date.now());
          if (res.erreur) { toast(res.erreur); return; }
          enregistrerPartie(res.profil); vibrer(20);
          toast('Récompense : ' + (res.objet ? C.OBJETS[res.objet].nom : TEXTES_RECOMPENSE[res.recompense]));
          afficherCarnet(); afficherLabo();
        });
        l.append(b);
      }
      z.append(l);
    });
    const bonus = profil.incubateurBonus > maintenant ? ' · 4e incubateur jusqu\'à ' + new Intl.DateTimeFormat('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(profil.incubateurBonus)) : '';
    const objets = Object.keys(C.OBJETS).map(id => C.OBJETS[id].nom + ' × ' + (profil.objets[id] || 0)).join(', ');
    $('reserve').textContent = 'Nouveaux objectifs chaque lundi. Réserve : ' + H.compter(profil.appats, 'appât') + ', ' + objets + bonus + '.';
  }

  // ---------- Échanges et prêts (ticket #11) ----------
  async function traiterPartage() {
    if (!S.relie(joueur)) return;
    const [liste, noms, especes] = await Promise.all([S.echanges(), S.noms(), S.especes()]);
    if (noms) { nomsPartages = noms; memoriserNoms(); }
    if (especes) { especesPartagees = especes; memoriserEspeces(); }
    if (!liste) return;
    let p = profil, change = false, messages = [];
    liste.filter(x => x.type === 'echange' && x.etat === 'accepte' && p.echangesAppliques.indexOf(x.id) < 0).forEach(x => {
      const r = P.appliquerEchange(p, x, joueur, Date.now());
      if (r.applique) { p = r.profil; change = true; messages.push('Échange avec ' + nomJoueur(x.de === joueur ? x.a : x.de) + ' terminé !'); }
    });
    const prets = liste.filter(x => x.type === 'pret' && x.a === joueur && x.etat === 'attente');
    prets.forEach(x => { p = P.recevoirPret(p, x); change = true; messages.push(nomJoueur(x.de) + ' te prête une créature pour un croisement'); });
    if (change) { enregistrerPartie(p); toutAfficher(); messages.forEach((m, i) => setTimeout(() => toast(m), i * 2700)); }
    if (prets.length) S.poster({ pretRecu: prets.map(x => x.id) });
    dernierPartage = liste;
    if ($('ecran-carnet').classList.contains('actif')) afficherEchanges(true);
  }
  let dernierPartage = null;

  async function afficherEchanges(dejaCharge) {
    const z = $('echanges');
    if (!profil) return;
    if (!S.relie(joueur)) { z.innerHTML = ''; z.append(el('p', 'info', 'Relie la sauvegarde commune (plus bas) pour échanger et prêter des créatures avec les autres joueurs.')); return; }
    if (!dejaCharge) { dernierPartage = await S.echanges() || dernierPartage; }
    z.innerHTML = '';
    if (!dernierPartage) { z.append(el('p', 'info', 'Échanges indisponibles : vérifie ta connexion, ou mets à jour le script de sauvegarde (version 2).')); return; }
    const mini = (code, id) => svgEl(code, id);
    const attente = dernierPartage.filter(x => x.type === 'echange' && x.etat === 'attente');
    if (!attente.length) z.append(el('p', 'info', 'Aucun échange en cours.'));
    attente.forEach(x => {
      const recu = x.a === joueur, l = el('div', 'offre'), duo = el('div', 'duo-mini');
      l.append(el('div', 'n', recu ? nomJoueur(x.de) + ' te propose :' : 'Proposé à ' + nomJoueur(x.a) + ' :'));
      duo.append(mini(x.donne.code, 'od' + x.id.slice(0, 6)), el('span', 'info', '⇄'), mini(x.demande.code, 'oa' + x.id.slice(0, 6)));
      duo.append(el('span', 'info', recu ? nomDe(x.donne.code, x.donne.surnom) + ' contre ta ' + nomDe(x.demande.code, x.demande.surnom) : 'ta ' + nomDe(x.donne.code, x.donne.surnom) + ' contre ' + nomDe(x.demande.code, x.demande.surnom)));
      l.append(duo);
      const actions = el('div', 'actions');
      const bouton = (t, cls, corps) => { const b = el('button', cls, t); b.addEventListener('click', async () => { b.disabled = true; const r = await S.poster({ echange: corps }); if (!r || !r.ok) toast(r && r.echange && r.echange.etat === 'impossible' ? 'Échange impossible : une des créatures n\'est plus là.' : 'Action impossible pour l\'instant.'); await traiterPartage(); afficherEchanges(); }); return b; };
      if (recu) actions.append(bouton('Accepter', 'oui', { action: 'repondre', id: x.id, accepte: true }), bouton('Refuser', '', { action: 'repondre', id: x.id, accepte: false }));
      else actions.append(bouton('Annuler', '', { action: 'annuler', id: x.id }));
      l.append(actions); z.append(l);
    });
    const recents = dernierPartage.filter(x => x.type === 'echange' && ['refuse', 'impossible', 'annule'].indexOf(x.etat) >= 0).slice(-3);
    recents.forEach(x => z.append(el('p', 'info', 'Échange ' + (x.de === joueur ? 'proposé à ' + nomJoueur(x.a) : 'de ' + nomJoueur(x.de)) + ' : ' + { refuse: 'refusé', impossible: 'impossible', annule: 'annulé' }[x.etat] + '.')));
    const d = el('div', 'duo');
    const proposer = el('button', 'bouton', 'Proposer un échange'), preter = el('button', 'bouton second', 'Prêter une créature');
    proposer.addEventListener('click', () => assistant('echange'));
    preter.addEventListener('click', () => assistant('pret'));
    d.append(proposer, preter); z.append(d);
    if (profil.prets.length) z.append(el('p', 'info', H.compter(profil.prets.length, 'génome prêté', 'génomes prêtés') + (profil.prets.length > 1 ? ' t\'attendent' : ' t\'attend') + ' au labo.'));
  }

  // Assistant en 3 étapes : joueur, sa créature (échange seulement), ma créature
  async function assistant(type) {
    if (!vitrines) vitrines = await S.autres();
    if (!vitrines || !vitrines.length) { toast('Aucun autre joueur relié pour l\'instant.'); return; }
    const choix = {};
    const reserves = (dernierPartage || []).filter(x => x.type === 'echange' && x.etat === 'attente' && x.de === joueur).map(x => x.donne.id);
    function etape(n) {
      ouvrirModale(f => {
        const titre = type === 'pret' ? 'Prêter une créature' : 'Proposer un échange';
        f.append(el('h2', 'sous-titre', titre));
        const g = el('div', 'choix-grille');
        if (n === 1) {
          f.append(el('p', 'info', 'Avec qui ?'));
          vitrines.forEach(v => { const b = el('button', ''); const a = el('span', 'avatar'); avatar(a, v.joueur); a.style.margin = '8px auto'; a.style.display = 'grid'; b.append(a, el('div', 'n', v.pseudo)); b.addEventListener('click', () => { choix.v = v; etape(type === 'pret' ? 3 : 2); }); g.append(b); });
        } else if (n === 2) {
          f.append(el('p', 'info', 'Quelle créature de ' + choix.v.pseudo + ' veux-tu ?'));
          choix.v.creatures.slice().reverse().forEach(c => { const b = el('button'); b.append(svgEl(c.code, 'v' + c.id), el('div', 'n', nomDe(c.code, c.surnom))); b.addEventListener('click', () => { choix.demande = c; etape(3); }); g.append(b); });
        } else {
          f.append(el('p', 'info', type === 'pret' ? 'Quelle créature prêtes-tu à ' + choix.v.pseudo + ' ? Elle reste à toi : son génome servira une fois de parent dans son labo.' : 'Que donnes-tu en échange ?'));
          profil.creatures.slice().reverse().filter(c => reserves.indexOf(c.id) < 0).forEach(c => {
            const b = el('button'); b.append(svgEl(c.code, 'm' + c.id), el('div', 'n', nomDe(c.code, c.surnom)));
            b.addEventListener('click', async () => {
              const corps = type === 'pret' ? { pret: { a: choix.v.joueur, code: c.code, surnom: c.surnom || nomDe(c.code) } }
                : { echange: { action: 'proposer', a: choix.v.joueur, donne: { id: c.id, code: c.code, surnom: c.surnom || '' }, demande: choix.demande } };
              const r = await S.poster(corps);
              fermerModale();
              toast(r && r.ok ? (type === 'pret' ? 'Génome prêté à ' + choix.v.pseudo : 'Échange proposé à ' + choix.v.pseudo) : 'Envoi impossible pour l\'instant.');
              afficherEchanges();
            });
            g.append(b);
          });
        }
        f.append(g);
        const b = el('button', 'bouton second', 'Annuler'); b.addEventListener('click', fermerModale); f.append(b);
      });
    }
    etape(1);
  }

  // ---------- Carnet ----------
  function afficherCarnet() {
    if (document.activeElement !== $('pseudo')) $('pseudo').value = profil.pseudo || '';
    const oeuf = profil.creatures.find(c => c.origine === 'oeuf') || { code: profil.oeuf };
    $('oeuf-nom').textContent = G.lire(oeuf.code).espece.nom; $('oeuf-commun').textContent = nomDe(oeuf.code);
    const zg = $('genome'); zg.innerHTML = '';
    H.decouper(oeuf.code).forEach(c => {
      const bloc = el('div', 'chromo'), g = el('div', 'genes');
      c.genes.forEach(x => { const d = el('div', 'gene' + (x.valeur === '00' && x.nom !== 'Corps' && x.nom !== 'Tête' ? ' zero' : '')); d.append(el('div', 'v', x.valeur), el('div', 'n', x.nom)); g.append(d); });
      bloc.append(el('p', 'etiquette', c.nom), g); zg.append(bloc);
    });
    $('code').textContent = espace(oeuf.code);

    const zs = $('synergies'); zs.innerHTML = '';
    zs.append(el('p', 'info', profil.carnet.synergies.length + ' sur ' + C.SYNERGIES.length));
    if (!profil.carnet.synergies.length) zs.append(el('p', 'info', 'Aucune pour l\'instant. Croise tes créatures pour en découvrir.'));
    profil.carnet.synergies.forEach(s => {
      const def = C.SYNERGIES.find(x => x.id === s.id); if (!def) return;
      const l = el('div', 'synergie'), t = el('div');
      t.append(el('div', 't', def.nom), el('div', 's', def.effet), el('div', 's', 'Découverte le ' + date(s.date)));
      l.append(el('div', 'ic', '✦'), t); zs.append(l);
    });
    const zi = $('indices'); zi.innerHTML = '';
    P.indices(profil).forEach(i => zi.append(el('p', 'indice', i.indice)));
    $('rapide').checked = !!profil.reglages.rapide;
    afficherObjectifs();
  }

  // ---------- Carte ----------
  let leaflet = null, carte = null, calque = null, moi = null, suivi = null, position = null, heurePosition = 0, caseCourante = null, donnees = null, apparitionsVues = [];
  function charger(url, type) {
    return new Promise((ok, ko) => {
      const e = document.createElement(type === 'css' ? 'link' : 'script');
      if (type === 'css') { e.rel = 'stylesheet'; e.href = url; } else e.src = url;
      e.onload = ok; e.onerror = ko; document.head.appendChild(e);
    });
  }
  async function preparerCarte() {
    if (carte) return true;
    try {
      if (!window.L) await Promise.all([charger('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'css'), charger('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js')]);
      leaflet = window.L;
    } catch (e) { avisCarte('La carte n\'a pas pu se charger. Vérifie ta connexion, ou joue en mode canapé.', true); return false; }
    carte = leaflet.map('carte', { zoomControl: false, attributionControl: true }).setView([46.6, 2.4], 5);
    leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(carte);
    calque = leaflet.layerGroup().addTo(carte);
    return true;
  }
  function avisCarte(texte, bouton) {
    $('avis-texte').textContent = texte || ''; $('avis-carte').classList.toggle('visible', !!texte);
    $('avis-bouton').hidden = !bouton;
  }
  async function ouvrirCarte() {
    if (!(await preparerCarte())) return;
    setTimeout(() => carte.invalidateSize(), 50);
    if (!('geolocation' in navigator)) { avisCarte('Ton appareil ne donne pas sa position.'); return; }
    if (suivi !== null) return;
    suivi = navigator.geolocation.watchPosition(surPosition, err => {
      avisCarte(err.code === 1 ? 'Autorise la localisation pour voir les créatures autour de toi (réglages du navigateur). Ta position reste sur ton téléphone.' : 'Position introuvable pour l\'instant.', true);
      arreterSuivi();
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
  }
  $('recentrer').addEventListener('click', () => {
    if (!carte) return;
    if (position) { carte.flyTo(position, Math.max(carte.getZoom(), 16), { duration: 0.6 }); return; }
    toast('Position en cours de recherche…');
    if (suivi === null) ouvrirCarte();
  });
  function arreterSuivi() { if (suivi !== null) { navigator.geolocation.clearWatch(suivi); suivi = null; } }

  // « À l'arrêt » : vitesse donnée par le GPS, sinon distance parcourue sur les 8 dernières secondes
  let historique = [], vitesseGps = null;
  function arrete() {
    if (vitesseGps !== null && vitesseGps >= 0) return vitesseGps < 1.2;
    const t = Date.now(), recents = historique.filter(h => t - h.t < 8000);
    if (recents.length < 2) return true;
    return K.distance(recents[0].p, recents[recents.length - 1].p) < 10;
  }
  async function surPosition(pos) {
    avisCarte('');
    const premier = !position;
    position = [pos.coords.latitude, pos.coords.longitude]; heurePosition = Date.now();
    vitesseGps = typeof pos.coords.speed === 'number' ? pos.coords.speed : null;
    historique.push({ t: Date.now(), p: position }); historique = historique.filter(h => Date.now() - h.t < 20000);
    if (!moi) moi = leaflet.marker(position, { icon: leaflet.divIcon({ className: '', html: '<div class="moi"></div>', iconSize: [18, 18] }), interactive: false, zIndexOffset: 1000 }).addTo(carte);
    else moi.setLatLng(position);
    if (premier) carte.setView(position, 16);
    const c = K.caseDe(position[0], position[1]);
    if (!caseCourante || c.i !== caseCourante.i || c.j !== caseCourante.j || !donnees) { caseCourante = c; await chargerZone(c); }
    majBandeau();
  }

  async function chargerZone(c) {
    const jour = K.jourParis(), cle = 'hbx_osm_' + c.i + '_' + c.j + '_' + jour;
    let json = null;
    try { json = JSON.parse(localStorage.getItem(cle) || 'null'); } catch (e) { json = null; }
    if (!json) {
      $('biome-ici').textContent = 'Lecture des biomes…';
      const erreurs = [];
      for (const serveur of K.OVERPASS) {
        try {
          const arret = new AbortController(), minuterie = setTimeout(() => arret.abort(), 30000);
          const r = await fetch(serveur, { method: 'POST', body: 'data=' + encodeURIComponent(K.requete(c.i, c.j)), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: arret.signal });
          clearTimeout(minuterie);
          if (!r.ok) throw new Error('erreur ' + r.status);
          const j = await r.json();
          if (!j || !Array.isArray(j.elements)) throw new Error('réponse vide');
          if (j.remark && /runtime error|timed out/i.test(j.remark)) throw new Error('trop lent');
          json = j; break;
        } catch (e) { erreurs.push(new URL(serveur).hostname.split('.').slice(-2, -1)[0] + ' : ' + (e.name === 'AbortError' ? 'trop lent' : e.message === 'Failed to fetch' ? 'injoignable' : e.message)); }
      }
      if (!json) {
        donnees = null; derniereErreurCarte = erreurs.join(' · ');
        $('biome-ici').textContent = 'Biomes indisponibles. Touche pour réessayer';
        setTimeout(() => { if (caseCourante === c && !donnees) chargerZone(c).then(majBandeau); }, 60000);
        return;
      }
      nettoyerCacheOsm();
      try { localStorage.setItem(cle, JSON.stringify(json)); } catch (e) { /* place insuffisante : pas grave */ }
    }
    donnees = K.lireOsm(json);
    dessinerApparitions();
  }
  let derniereErreurCarte = '';
  function nettoyerCacheOsm() {
    const jour = K.jourParis();
    try { Object.keys(localStorage).filter(k => k.indexOf('hbx_osm_') === 0 && k.slice(-10) !== jour).forEach(k => localStorage.removeItem(k)); } catch (e) { /* rien */ }
  }

  function dessinerApparitions() {
    if (!donnees || !caseCourante) return;
    calque.clearLayers();
    const jour = K.jourParis(), heure = K.heureParis();
    apparitionsVues = [];
    const creees = especesCreees();
    K.voisines(caseCourante.i, caseCourante.j).forEach(c => K.apparitions(c.i, c.j, jour, donnees, creees).forEach(a => {
      if (!K.sortie(a.code, heure) || P.dejaVue(profil, a.id, jour)) return; // déjà capturée ou enfuie aujourd'hui
      apparitionsVues.push(a);
      const html = '<div class="marqueur">' + D.svg(a.code, { id: 'm' + a.id.replace(/\W/g, '') }) + '</div>';
      leaflet.marker([a.lat, a.lng], { icon: leaflet.divIcon({ className: '', html, iconSize: [52, 52], iconAnchor: [26, 44] }) })
        .on('click', () => montrerApparition(a)).addTo(calque);
    }));
    majBandeau();
  }
  function majBandeau() {
    if (!position || !donnees) return;
    const b = C.BIOMES[K.biomeDe(position, donnees)];
    $('biome-ici').textContent = 'Biome ici : ' + b.nom;
    const proches = apparitionsVues.filter(a => K.distance(position, [a.lat, a.lng]) < 500).length;
    $('nb-ici').hidden = false; $('nb-ici').textContent = H.compter(proches, 'créature') + ' à moins de 500 m';
  }
  function montrerApparition(a) {
    const dist = position ? Math.round(K.distance(position, [a.lat, a.lng])) : null;
    ouvrirModale(f => {
      const portrait = svgEl(a.code, 'ap'); portrait.setAttribute('class', 'portrait'); f.append(portrait);
      const c = el('div', 'carte');
      c.append(titre(a.code));
      const sous = el('div', 'sous');
      sous.append(el('span', 'pastille', C.BIOMES[a.biome].nom), el('span', 'pastille etoiles', '★'.repeat(a.rarete) + '☆'.repeat(3 - a.rarete)), el('span', 'pastille', 'Niv. ' + (a.niveau || 1)));
      if (a.cle) sous.append(el('span', 'pastille', 'Espèce créée par un joueur'));
      if (dist !== null) sous.append(el('span', 'pastille', 'à ' + (dist < 1000 ? dist + ' m' : (dist / 1000).toFixed(1).replace('.', ',') + ' km')));
      c.append(sous);
      if (dist !== null && dist <= 40 && arrete()) {
        const b = el('button', 'bouton', 'Tenter la capture');
        b.addEventListener('click', () => jeuCapture(a, false));
        c.append(b);
      } else c.append(el('p', 'info', dist !== null && dist <= 40 ? 'Arrête-toi pour tenter la capture.' : 'Approche-toi à moins de 40 m pour tenter la capture' + (dist !== null ? ' (encore ' + (dist - 40) + ' m).' : '.')));
      f.append(c, fiche(G.lire(a.code), true));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }


  // ---------- Capture (ticket #8) : un anneau se resserre, il faut toucher quand il recouvre le cercle vert ----------
  function jeuCapture(a, canape) {
    const temperament = G.lire(a.code).aptitudes.temperament;
    const periode = Math.max(850, 2000 - temperament * 11); // plus la créature est farouche, plus l'anneau va vite
    let essais = 3, fini = false, debut = performance.now(), anim = null;
    ouvrirModale(f => {
      const t = el('div', 'carte');
      t.append(el('p', 'nom-espece', a.espece), el('p', 'info', 'Touche l\'écran quand l\'anneau rose recouvre le cercle vert. ' + (temperament >= 60 ? 'Elle est farouche : l\'anneau va vite !' : 'Elle est plutôt calme.')));
      const zone = el('div', 'jeu-capture'), dessin = svgEl(a.code, 'jc'); dessin.setAttribute('class', 'creature');
      const cible = el('div', 'cible'), anneau = el('div', 'anneau');
      zone.append(dessin, cible, anneau);
      const compte = el('p', 'essais'), verdict = el('p', 'verdict'), bas = el('div');
      const majCompte = () => { compte.textContent = essais + (essais > 1 ? ' essais' : ' essai') + ' restant' + (essais > 1 ? 's' : ''); };
      majCompte();
      f.append(t, zone, compte, verdict, bas);
      const echelle = () => { const ph = ((performance.now() - debut) % periode) / periode; return 2.2 - ph * 1.8; }; // de 2,2 à 0,4
      const boucle = () => { if (fini) return; anneau.style.transform = 'scale(' + echelle().toFixed(3) + ')'; anim = requestAnimationFrame(boucle); };
      boucle();
      zone.addEventListener('pointerdown', () => {
        if (fini) return;
        const ecart = Math.abs(echelle() - 1);
        if (ecart < 0.16) return gagner();
        essais--; majCompte(); vibrer(8);
        verdict.className = 'verdict ko'; verdict.textContent = ecart < 0.35 ? 'Presque !' : 'Raté !';
        if (!essais) perdre();
      });
      function terminer() { fini = true; cancelAnimationFrame(anim); }
      function gagner() {
        terminer(); vibrer(20);
        anneau.style.transform = 'scale(1)';
        const jour = jourIci();
        let p = profil;
        if (canape) p = P.consommer(p, jour, a.appat);
        const r = P.capturer(p, a, jour, Date.now());
        if (r.erreur) { verdict.className = 'verdict ko'; verdict.textContent = r.erreur; return; }
        enregistrerPartie(r.profil);
        verdict.className = 'verdict ok'; verdict.textContent = 'Capturée !';
        r.nouvelles.forEach(id => bas.append(el('p', 'revelation', 'Nouvelle synergie : ' + C.SYNERGIES.find(x => x.id === id).nom)));
        if (r.nouvelleEspece) bas.append(el('p', 'mutation', 'Nouvelle espèce dans ton bestiaire !'));
        if (r.objet) bas.append(el('p', 'revelation', 'Objet trouvé : ' + C.OBJETS[r.objet].nom));
        const voir = el('button', 'bouton', 'Voir sa fiche'); voir.addEventListener('click', () => montrerCreature(r.creature));
        const fermer = el('button', 'bouton second', 'Fermer'); fermer.addEventListener('click', fermerModale);
        bas.append(voir, fermer);
        apresCapture();
      }
      function perdre() {
        terminer();
        const jour = jourIci();
        let p = profil;
        if (canape) p = P.consommer(p, jour, a.appat);
        enregistrerPartie(P.rater(p, a, jour));
        verdict.className = 'verdict ko'; verdict.textContent = 'Elle s\'est enfuie…';
        const fermer = el('button', 'bouton second', 'Fermer'); fermer.addEventListener('click', fermerModale); bas.append(fermer);
        apresCapture();
      }
    });
  }
  function apresCapture() { afficherLabo(); afficherBestiaire(); afficherCarnet(); if (donnees) dessinerApparitions(); }

  // ---------- Mode canapé : 3 à 5 rencontres par jour, sans bouger ----------
  function modeCanape() {
    const jour = jourIci(), r = P.rencontresDuJour(profil, jour);
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', 'Mode canapé'));
      f.append(el('p', 'info', 'Explore un biome depuis chez toi. Rencontres aujourd\'hui : ' + r.restantes + ' sur ' + r.total + '. Appâts : ' + r.appats + '.'));
      let appat = false;
      if (r.appats > 0) {
        const l = el('label', 'interrupteur'), i = el('input'); i.type = 'checkbox';
        i.addEventListener('change', () => { appat = i.checked; });
        l.append(el('span', '', 'Utiliser un appât (rencontre peu commune ou rare)'), i); f.append(l);
      }
      const g = el('div', 'biomes-choix');
      Object.keys(C.BIOMES).forEach(b => {
        const bt = el('button', '', C.BIOMES[b].nom); bt.style.borderLeftColor = C.BIOMES[b].couleur;
        bt.disabled = !r.restantes && !r.appats;
        bt.addEventListener('click', () => {
          if (!appat && !r.restantes) { toast('Plus de rencontre aujourd\'hui : reviens demain, ou utilise un appât.'); return; }
          const a = P.rencontre(profil, b, jour, appat);
          ouvrirModale(f2 => {
            const portrait = svgEl(a.code, 'cn'); portrait.setAttribute('class', 'portrait'); f2.append(portrait);
            const c = el('div', 'carte'), sous = el('div', 'sous');
            c.append(titre(a.code));
            sous.append(el('span', 'pastille', C.BIOMES[a.biome].nom), el('span', 'pastille etoiles', '★'.repeat(a.rarete) + '☆'.repeat(3 - a.rarete)));
            c.append(sous);
            const go = el('button', 'bouton', 'Tenter la capture'); go.addEventListener('click', () => jeuCapture(a, true));
            c.append(go); f2.append(c, fiche(G.lire(a.code), true));
          });
        });
        g.append(bt);
      });
      f.append(g);
      if (!r.restantes && !r.appats) f.append(el('p', 'info', 'Plus de rencontre aujourd\'hui. Reviens demain, ou gagne un appât (combat du jour, objectifs).'));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }

  // ---------- Navigation ----------
  function ouvrir(nom) {
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'ecran-' + nom));
    document.querySelectorAll('#onglets button').forEach(b => b.classList.toggle('actif', b.dataset.ecran === nom));
    document.querySelector('main').classList.toggle('plein', nom === 'carte');
    try { localStorage.setItem('hbx_onglet', nom); } catch (e) { /* rien */ }
    window.scrollTo(0, 0);
    if (nom === 'carte') ouvrirCarte(); else arreterSuivi();
    if (nom === 'labo' && profil) afficherLabo();
    if (nom === 'bestiaire' && profil) afficherBestiaire();
    if (nom === 'combat' && profil) afficherCombats();
    if (nom === 'carnet' && profil) { afficherCarnet(); afficherEchanges(); }
  }
  function toutAfficher() {
    avatar($('puce-avatar'), joueur);
    $('puce-nom').textContent = profil.pseudo || nomJoueur(joueur);
    vitrines = null;
    afficherLabo(); afficherCarnet(); afficherBestiaire(); afficherCombats(); majEtat(S.etat());
  }

  // ---------- Événements ----------
  document.querySelectorAll('#onglets button').forEach(b => b.addEventListener('click', () => ouvrir(b.dataset.ecran)));
  $('puce').addEventListener('click', montrerChoix);
  $('changer').addEventListener('click', montrerChoix);
  $('relier').addEventListener('click', relier);
  $('delier').addEventListener('click', delier);
  $('lancer').addEventListener('click', lancerIncubation);
  $('voir-arbre').addEventListener('click', montrerArbre);
  $('combat-jour').addEventListener('click', () => { const jour = jourIci(); lancerCombat(B.adversairesDuJour(jour, joueur, equipeCodes('equipe')), null); });
  $('avis-bouton').addEventListener('click', () => { avisCarte(''); arreterSuivi(); ouvrirCarte(); });
  $('bouton-canape').addEventListener('click', () => { if (profil) modeCanape(); });
  $('biome-ici').addEventListener('click', () => {
    if (donnees || !caseCourante) return;
    if (derniereErreurCarte) toast('OpenStreetMap ne répond pas (' + derniereErreurCarte + '). Nouvel essai…');
    chargerZone(caseCourante).then(majBandeau);
  });
  $('avis-canape').addEventListener('click', () => { if (profil) modeCanape(); });
  $('pseudo').addEventListener('input', e => {
    const v = e.target.value.trim().slice(0, 24);
    if (!v || v === profil.pseudo) return;
    enregistrer({ pseudo: v }); $('puce-nom').textContent = v; majEtat(S.etat());
  });
  $('rapide').addEventListener('change', e => { enregistrer({ reglages: Object.assign({}, profil.reglages, { rapide: e.target.checked }) }); toast(e.target.checked ? 'Mode test : les œufs éclosent tout de suite' : 'Incubation normale : de 5 min à 1 h selon les parents'); });
  $('saisie').addEventListener('input', e => analyser(e.target.value));
  $('mon-oeuf').addEventListener('click', () => {
    const oeuf = profil.creatures.find(c => c.origine === 'oeuf') || { code: profil.oeuf };
    $('saisie').value = espace(oeuf.code); analyser(oeuf.code, true); toast('Ton premier œuf : ' + nomDe(oeuf.code));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !profil) return;
    synchroniser(); surveillerOeufs();
    if ($('ecran-carte').classList.contains('actif') && donnees) dessinerApparitions(); // l'heure a pu changer
  });
  setInterval(surveillerOeufs, 1000);
  setInterval(() => { if (donnees && $('ecran-carte').classList.contains('actif')) dessinerApparitions(); }, 10 * 60 * 1000);

  // ---------- Démarrage ----------
  $('version').textContent = 'Hybridex ' + VERSION_APPLI;
  let j = null;
  try { j = localStorage.getItem('hbx_joueur'); } catch (e) { /* rien */ }
  if (j && H.JOUEURS.some(x => x.id === j)) choisir(j); else montrerChoix();
  let ouvert = 'labo';
  try { ouvert = localStorage.getItem('hbx_onglet') || 'labo'; } catch (e) { /* rien */ }
  ouvrir(ouvert);
  let derniere = null;
  try { derniere = localStorage.getItem('hbx_analyse'); } catch (e) { /* rien */ }
  if (derniere) { $('saisie').value = espace(derniere); analyser(derniere); }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
