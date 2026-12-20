/* Hybridex : l'appli (joueurs, labo, carnet, carte et sauvegarde commune). */
(function () {
  'use strict';
  const H = window.Hybridex, S = window.Sync, G = window.Genetique, C = window.Contenu;
  const X = window.Croisement, D = window.Dessin, P = window.Partie, K = window.Carte;
  const VERSION_APPLI = '0.3.0';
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
  C.FONDATRICES.forEach(f => { NOM_COMMUN[G.lire(f.code, { synergies: false }).espece.cle] = f.nom; });
  function nomDe(code, surnom) {
    if (surnom) return surnom;
    const f = G.lire(code);
    return (!f.traits.length && NOM_COMMUN[f.espece.cle]) || f.espece.nom;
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
    synchroniser();
  }

  // ---------- Sauvegarde commune ----------
  async function synchroniser() {
    const c = S.conf();
    if (!c || c.joueur !== joueur) { majEtat('local'); return; }
    const distant = await S.telecharger();
    const garde = H.plusRecent(profil, distant);
    if (garde && garde !== profil && garde.maj !== profil.maj) { adopter(garde); ecrireLocal(profil); toutAfficher(); toast('Partie récupérée depuis la sauvegarde commune'); }
    else if (!distant || profil.maj > (distant.maj || 0)) S.envoyer(profil, true);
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
  }
  function delier() {
    S.configurer(null); $('url').value = ''; $('cle').value = '';
    $('msg-sync').className = 'message'; $('msg-sync').textContent = 'Cet appareil n\'est plus relié. La partie reste sur l\'appareil.';
    majEtat('local');
  }

  // ---------- Fiche créature ----------
  function fiche(f) {
    const z = document.createDocumentFragment();
    const tete = el('div', 'carte');
    tete.append(el('p', 'nom-espece', f.espece.nom));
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
      if (c.mutation) f.append(el('p', 'mutation', 'Mutation : ' + c.mutation.gene + ' (' + c.mutation.avant + ' → ' + c.mutation.apres + ')'));
      if (c.id) {
        const carte = el('div', 'carte'); carte.append(el('p', 'etiquette', 'Surnom'));
        const i = el('input'); i.maxLength = 20; i.value = c.surnom || ''; i.placeholder = nomDe(c.code); i.setAttribute('aria-label', 'Surnom');
        i.addEventListener('change', () => { enregistrerPartie(P.renommer(profil, c.id, i.value)); afficherLabo(); });
        carte.append(i);
        if (c.parents) carte.append(el('p', 'info', 'Née au labo de ' + c.parents.map(id => { const x = profil.creatures.find(y => y.id === id); return x ? nomDe(x.code, x.surnom) : '?'; }).join(' × ') + '.'));
        f.append(carte);
      }
      f.append(fiche(G.lire(c.code)));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }

  // ---------- Labo ----------
  let selection = [];
  function afficherLabo() {
    const r = $('mes-creatures'), defile = r.scrollLeft; r.innerHTML = '';
    profil.creatures.slice().reverse().forEach(c => {
      const b = el('button', 'bestiole');
      const k = selection.indexOf(c.id);
      if (k === 0) b.classList.add('a'); if (k === 1) b.classList.add('b');
      b.append(el('span', 'lettre', k === 0 ? 'A' : 'B'), svgEl(c.code, c.id), el('div', 'n', nomDe(c.code, c.surnom)));
      b.addEventListener('click', () => {
        const i = selection.indexOf(c.id);
        if (i >= 0) selection.splice(i, 1); else { if (selection.length === 2) selection.shift(); selection.push(c.id); }
        vibrer(8); afficherLabo();
      });
      r.append(b);
    });
    r.scrollLeft = defile; // la rangée garde sa position quand on choisit une créature
    $('aide-labo').textContent = selection.length === 0 ? 'Touche deux créatures pour les croiser.' : selection.length === 1 ? 'Choisis le deuxième parent.' : 'Voici ce que tes deux créatures peuvent transmettre. Touche un parent pour voir sa fiche.';
    afficherCroisement();
    afficherIncubateurs();
  }

  function afficherCroisement() {
    const z = $('panneau-croisement');
    if (selection.length < 2) { z.hidden = true; return; }
    z.hidden = false; $('msg-lancer').textContent = '';
    const [a, b] = selection.map(id => profil.creatures.find(c => c.id === id));
    const duel = $('duel'); duel.innerHTML = '';
    const cote = (c, lettre) => { const d = el('button'); d.append(svgEl(c.code, 'd' + lettre), el('div', 'n', lettre + ' · ' + nomDe(c.code, c.surnom))); d.addEventListener('click', () => montrerCreature(c)); return d; };
    duel.append(cote(a, 'A'), el('span', 'x', '×'), cote(b, 'B'));
    const t = $('chances'); t.innerHTML = '';
    X.chances(a.code, b.code).forEach((g, i) => {
      const tr = el('tr'), td = el('td');
      tr.append(el('td', '', g.libelle));
      if (g.type === 'chiffre') td.textContent = 'entre ' + g.min + ' et ' + g.max;
      else if (g.pA === 1) td.textContent = G.decrire(i, g.a);
      else {
        const pa = el('div', 'pa'), pb = el('div', 'pb');
        pa.append(el('span', 'pct', Math.round(g.pA * 100) + ' % '), document.createTextNode(G.decrire(i, g.a)));
        pb.append(el('span', 'pct', Math.round(g.pB * 100) + ' % '), document.createTextNode(G.decrire(i, g.b)));
        td.append(pa, pb);
      }
      tr.append(td); t.append(tr);
    });
    const libre = profil.incubateurs.some(x => !x);
    $('lancer').disabled = !libre;
    $('lancer').textContent = libre ? 'Lancer l\'incubation (' + (profil.reglages.rapide ? '1 min' : '4 h') + ')' : 'Incubateurs pleins';
  }

  function lancerIncubation() {
    const r = P.lancer(profil, selection[0], selection[1], Date.now());
    if (r.erreur) { $('msg-lancer').textContent = r.erreur; return; }
    enregistrerPartie(r.profil);
    selection = [];
    vibrer(12);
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
      const noms = o.parents.map(id => { const x = profil.creatures.find(y => y.id === id); return x ? nomDe(x.code, x.surnom) : '?'; });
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
    montrerCreature(r.creature, entete);
  }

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

  // ---------- Analyseur et galerie ----------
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
  function galerie() {
    const z = $('galerie'); z.innerHTML = '';
    for (let i = 0; i < 50; i++) {
      const c = H.genomeAleatoire(), v = el('button', 'vignette');
      v.append(svgEl(c, 'g' + i), el('div', '', G.lire(c).espece.nom));
      v.addEventListener('click', () => montrerCreature({ code: c }));
      z.append(v);
    }
  }

  // ---------- Carnet ----------
  function afficherCarnet() {
    if (document.activeElement !== $('pseudo')) $('pseudo').value = profil.pseudo || '';
    const oeuf = profil.creatures.find(c => c.origine === 'oeuf') || { code: profil.oeuf };
    $('oeuf-nom').textContent = G.lire(oeuf.code).espece.nom;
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
  }

  // ---------- Carte ----------
  let leaflet = null, carte = null, calque = null, moi = null, suivi = null, position = null, caseCourante = null, donnees = null, apparitionsVues = [];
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
    } catch (e) { avisCarte('La carte n\'a pas pu se charger. Vérifie ta connexion.', true); return false; }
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
  function arreterSuivi() { if (suivi !== null) { navigator.geolocation.clearWatch(suivi); suivi = null; } }

  async function surPosition(pos) {
    avisCarte('');
    const premier = !position;
    position = [pos.coords.latitude, pos.coords.longitude];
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
      try {
        const r = await fetch(K.OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(K.requete(c.i, c.j)), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (!r.ok) throw new Error(r.status);
        json = await r.json();
        nettoyerCacheOsm();
        try { localStorage.setItem(cle, JSON.stringify(json)); } catch (e) { /* place insuffisante : pas grave */ }
      } catch (e) {
        donnees = null; $('biome-ici').textContent = 'Biomes indisponibles : nouvel essai dans 1 min';
        setTimeout(() => { if (caseCourante === c && !donnees) chargerZone(c).then(majBandeau); }, 60000);
        return;
      }
    }
    donnees = K.lireOsm(json);
    dessinerApparitions();
  }
  function nettoyerCacheOsm() {
    const jour = K.jourParis();
    try { Object.keys(localStorage).filter(k => k.indexOf('hbx_osm_') === 0 && k.slice(-10) !== jour).forEach(k => localStorage.removeItem(k)); } catch (e) { /* rien */ }
  }

  function dessinerApparitions() {
    if (!donnees || !caseCourante) return;
    calque.clearLayers();
    const jour = K.jourParis(), heure = K.heureParis();
    apparitionsVues = [];
    K.voisines(caseCourante.i, caseCourante.j).forEach(c => K.apparitions(c.i, c.j, jour, donnees).forEach(a => {
      if (!K.sortie(a.code, heure)) return;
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
      c.append(el('p', 'nom-espece', a.espece));
      const sous = el('div', 'sous');
      sous.append(el('span', 'pastille', C.BIOMES[a.biome].nom), el('span', 'pastille etoiles', '★'.repeat(a.rarete) + '☆'.repeat(3 - a.rarete)));
      if (dist !== null) sous.append(el('span', 'pastille', 'à ' + (dist < 1000 ? dist + ' m' : (dist / 1000).toFixed(1).replace('.', ',') + ' km')));
      c.append(sous, el('p', 'info', 'La capture arrive avec le ticket #8 : il faudra être à moins de 40 m, à l\'arrêt.'));
      f.append(c, fiche(G.lire(a.code)));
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
  }
  function toutAfficher() {
    avatar($('puce-avatar'), joueur);
    $('puce-nom').textContent = profil.pseudo || nomJoueur(joueur);
    afficherLabo(); afficherCarnet(); majEtat(S.etat());
  }

  // ---------- Événements ----------
  document.querySelectorAll('#onglets button').forEach(b => b.addEventListener('click', () => ouvrir(b.dataset.ecran)));
  $('puce').addEventListener('click', montrerChoix);
  $('changer').addEventListener('click', montrerChoix);
  $('relier').addEventListener('click', relier);
  $('delier').addEventListener('click', delier);
  $('lancer').addEventListener('click', lancerIncubation);
  $('avis-bouton').addEventListener('click', () => { avisCarte(''); arreterSuivi(); ouvrirCarte(); });
  $('pseudo').addEventListener('input', e => {
    const v = e.target.value.trim().slice(0, 24);
    if (!v || v === profil.pseudo) return;
    enregistrer({ pseudo: v }); $('puce-nom').textContent = v; majEtat(S.etat());
  });
  $('rapide').addEventListener('change', e => { enregistrer({ reglages: Object.assign({}, profil.reglages, { rapide: e.target.checked }) }); toast(e.target.checked ? 'Incubation en 1 minute (les œufs déjà lancés gardent leur durée)' : 'Incubation normale : 4 h'); });
  $('saisie').addEventListener('input', e => analyser(e.target.value));
  $('mon-oeuf').addEventListener('click', () => {
    const oeuf = profil.creatures.find(c => c.origine === 'oeuf') || { code: profil.oeuf };
    $('saisie').value = espace(oeuf.code); analyser(oeuf.code, true); toast('Ton œuf : ' + G.lire(oeuf.code).espece.nom);
  });
  $('hasard').addEventListener('click', () => { const c = H.genomeAleatoire(); $('saisie').value = espace(c); analyser(c, true); });
  $('pli-galerie').addEventListener('toggle', e => { if (e.target.open && !$('galerie').children.length) galerie(); });
  $('nouvelle-galerie').addEventListener('click', galerie);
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
