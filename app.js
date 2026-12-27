/* Hybridex : l'appli (joueurs, labo, carnet, carte et sauvegarde commune). */
(function () {
  'use strict';
  const H = window.Hybridex, S = window.Sync, G = window.Genetique, C = window.Contenu;
  const X = window.Croisement, D = window.Dessin, P = window.Partie, K = window.Carte, B = window.Combat, O = window.Objectifs;
  const VERSION_APPLI = '3.6.3';
  const COULEURS = { mathieu: '#b6f23c', priam: '#39d0ff', marion: '#ff5fa2' };
  const $ = id => document.getElementById(id);

  let joueur = null, profil = null;

  // ---------- Outils ----------
  function el(tag, classe, texte) { const e = document.createElement(tag); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }
  // Dessin d'une créature ; « vivant » : elle respire, cligne des yeux, remue la queue (décalage propre à chacune)
  // Décor d'une créature : son biome de capture, sinon celui de son élément
  const DECOR_ELEMENT = { Eau: 'eau', Plante: 'foret', Feu: 'champ', Neutre: 'ville' };
  const decorDe = (code, biome) => biome || DECOR_ELEMENT[(G.lire(code) || {}).element] || 'parc';
  function svgEl(code, id, rang, chroma, decor) {
    const t = document.createElement('template');
    t.innerHTML = D.svg(code, { id: id || '', rang: rang || 0, chroma: !!chroma, decor: decor || '' });
    const svg = t.content.firstChild;
    if (svg && svg.classList) {
      svg.classList.add('vivant');
      let h = 0; for (let i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) % 997;
      svg.style.setProperty('--d', '-' + (h % 50) / 10 + 's');
    }
    return svg;
  }
  // Dessin d'une créature de la collection, avec les ornements de son rang et ses couleurs chromatiques
  const dessinDe = (c, id) => svgEl(c.code, id, P.rang(c.xp), c.chroma);
  let minuterieToast = null;
  // Une erreur imprévue ne doit plus passer inaperçue (bouton qui « ne fait rien ») : on l'affiche
  let derniereErreur = 0;
  function signalerErreur(m) {
    if (Date.now() - derniereErreur < 4000) return; derniereErreur = Date.now();
    try { toast('Oups, un bug : ' + String(m || 'erreur inconnue').slice(0, 120) + '. Fais une capture et envoie-la à Mathieu.'); } catch (e) { /* rien */ }
  }
  window.addEventListener('error', e => signalerErreur(e.message));
  window.addEventListener('unhandledrejection', e => signalerErreur(e.reason && (e.reason.message || e.reason)));
  function toast(texte) {
    const t = $('toast'); t.textContent = texte; t.classList.add('visible');
    clearTimeout(minuterieToast); minuterieToast = setTimeout(() => t.classList.remove('visible'), 2600);
  }
  // Rareté : étoiles pleines dorées, étoiles vides atténuées
  function etoiles(n) { const z = el('span', 'pastille etoiles'); z.append(document.createTextNode('★'.repeat(n))); if (n < 3) z.append(el('span', 'vide', '★'.repeat(3 - n))); z.setAttribute('aria-label', n + ' étoile' + (n > 1 ? 's' : '') + ' sur 3'); return z; }
  const reduit = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Léger retour haptique seulement : une impulsion courte, jamais de série
  // Sons synthétisés (aucun fichier), désactivables dans Réglages ; fête : confettis (simple éclat si mouvements réduits)
  let audio = null;
  const musiqueActive = () => { try { return localStorage.getItem('hbx_musique') !== '0'; } catch (e) { return true; } };
  const AMBIANCE = { carte: 'carte', labo: 'labo', bestiaire: 'labo', combat: 'carte', carnet: 'carte' };
  const ambiance = nom => { if (window.Musique) Musique.jouer(nom); };
  if (window.Musique) Musique.regler(musiqueActive());
  const sonsActifs = () => { try { return localStorage.getItem('hbx_sons') !== '0'; } catch (e) { return true; } };
  const NOTES = {
    capture: [[660, 0], [880, 0.09]], eclosion: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]],
    victoire: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.38]], objectif: [[784, 0], [1047, 0.1]],
    rate: [[330, 0], [247, 0.14]], decouverte: [[784, 0], [988, 0.08], [1175, 0.16], [1568, 0.26]]
  };
  function son(type) {
    if (!sonsActifs() || !NOTES[type]) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const t0 = audio.currentTime + 0.02;
      NOTES[type].forEach(([f, d]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.08, t0 + d + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.24);
        o.connect(g); g.connect(audio.destination); o.start(t0 + d); o.stop(t0 + d + 0.26);
      });
    } catch (e) { /* pas de son */ }
  }
  function feter(type) {
    son(type || 'decouverte');
    const z = el('div', 'fete'); z.append(el('div', 'eclat'));
    if (!reduit()) {
      const couleurs = ['#b6f23c', '#ff5fa2', '#39d0ff', '#ffc94a', '#f1f3ff'];
      for (let i = 0; i < 30; i++) {
        const c = el('i'), a = Math.random() * Math.PI * 2, r = 110 + Math.random() * 170;
        c.style.setProperty('--dx', Math.round(Math.cos(a) * r) + 'px');
        c.style.setProperty('--dy', Math.round(Math.sin(a) * r - 50) + 'px');
        c.style.setProperty('--r', Math.round(Math.random() * 720 - 360) + 'deg');
        c.style.setProperty('--t', Math.round(Math.random() * 120) + 'ms');
        c.style.background = couleurs[i % couleurs.length];
        z.append(c);
      }
    }
    document.body.append(z); setTimeout(() => z.remove(), 1400);
  }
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
    return Object.keys(toutes).filter(G.cleValide).map(cle => ({ cle, code: toutes[cle].code, niveau: toutes[cle].niveau || 2, nom: nomEspece(cle) }));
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
    // Seul un vrai prêt ('pret:<id>') est marqué : un bébé né d'un prêt garde pretDe comme simple mention d'origine
    if (x) return nomDe(x.code, x.surnom) + (String(id).indexOf('pret:') === 0 ? ' (prêt)' : '');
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
  function enregistrerPartie(p) {
    const adnAvant = profil ? profil.adn || 0 : 0, nivAvant = profil ? P.niveauJoueur(profil).niveau : 0;
    let q = P.completer(H.modifier(p, {}));
    if (profil) q = P.noterJournal(profil, q, jourIci());
    if (q.reglages && q.reglages.equipeAuto) { const pr = P.equipesProposees(q)[0]; if (pr && pr.ids.join() !== (q.equipe || []).join()) q = P.choisirEquipe(q, 'equipe', pr.ids); }
    const n = window.Succes ? window.Succes.nouveaux(q, Date.now()) : { neufs: [] };
    if (n.neufs.length) q = n.profil;
    profil = q; ecrireLocal(profil); S.envoyer(profil);
    if ((q.adn || 0) > adnAvant) gainADN(q.adn - adnAvant); else afficherADN();
    if (n.neufs.length) annoncerSucces(n.neufs);
    const nivApres = P.niveauJoueur(q).niveau;
    if (nivAvant && nivApres > nivAvant) {
      const nv = P.nouveautes(q, nivAvant, nivApres);
      setTimeout(() => { feter('objectif'); toast('Niveau ' + nivApres + ' : ' + P.niveauJoueur(q).titre + ' !' + (nv.length ? ' Nouveau : ' + nv.map(x => x.nom).join(', ') + '.' : '')); }, n.neufs.length ? 2600 : 900);
    }
  }
  // Un petit bandeau pour chaque nouveau succès (regroupés s'il y en a plusieurs)
  function annoncerSucces(neufs) {
    setTimeout(() => {
      son('objectif');
      toast('Succès : ' + neufs[0].symbole + ' ' + neufs[0].nom + (neufs.length > 1 ? ' (et ' + H.compter(neufs.length - 1, 'autre') + ')' : ''));
      if (typeof afficherSucces === 'function') afficherSucces();
    }, 1200);
  }
  function afficherSucces() {
    const z = $('succes'); if (!z || !profil) return;
    const liste = window.Succes.etat(profil);
    $('nb-succes').textContent = liste.filter(s => s.obtenu).length + ' sur ' + liste.length + ' obtenus';
    z.innerHTML = '';
    liste.sort((a, b) => (b.obtenu - a.obtenu) || (b.valeur / b.cible - a.valeur / a.cible)).forEach(s => {
      const b = el('button', 'badge ' + (s.obtenu ? 'obtenu' : 'verrou'));
      b.append(el('span', 'sym', s.symbole), el('div', 't', s.nom));
      if (s.obtenu) b.append(el('div', 's', s.date ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).format(new Date(s.date)) : 'obtenu'));
      else {
        b.append(el('div', 's', s.cible > 1 ? s.valeur + ' / ' + s.cible : 'à faire'));
        const piste = el('div', 'piste-progres'), r = el('div', 'rempli'); r.style.transform = 'scaleX(' + s.valeur / s.cible + ')'; piste.append(r); b.append(piste);
      }
      b.addEventListener('click', () => toast(s.symbole + ' ' + s.nom + ' : ' + s.texte + (s.obtenu ? ' (obtenu)' : '')));
      z.append(b);
    });
  }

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
    synchroniser().then(() => {
      proposerPremierOeuf();
      if (profil && !P.doitChoisirOeuf(profil) && !tutoVu()) montrerTuto(); // joueurs déjà installés : une fois
    });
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
    const suite = () => {
      feter('decouverte');
      const t = el('div'); t.append(el('p', 'revelation', 'Voici ton premier génimal !'));
      montrerCreature(profil.creatures.find(c => c.origine === 'oeuf'), t);
    };
    if (tutoVu()) suite(); else montrerTuto(suite);
  });

  // ---------- Tutoriel : 4 écrans courts, au premier lancement (et depuis Réglages) ----------
  const tutoVu = () => { try { return localStorage.getItem('hbx_tuto_' + joueur) === '1'; } catch (e) { return true; } };
  function sceneTuto(n) {
    const z = el('div', 'scene'), code = nom => C.FONDATRICES.find(f => f.nom === nom).code;
    const dessin = (nom, taille, x, y, id) => { const d = svgEl(code(nom), 'tu' + id); d.setAttribute('width', taille); d.setAttribute('height', taille); d.style.position = 'absolute'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.classList.add('flot'); return d; };
    const forme = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstChild; };
    if (n === 0) {
      z.append(forme('<svg viewBox="0 0 320 220" width="320" height="220" style="position:absolute;inset:0"><rect x="20" y="20" width="280" height="180" rx="24" fill="#20264a"/><path d="M20 150 C90 120 140 190 300 130" stroke="#343d6e" stroke-width="14" fill="none"/><path d="M120 20 C130 90 100 140 140 200" stroke="#2b5d8a" stroke-width="18" fill="none" opacity="0.7"/><circle cx="210" cy="150" r="10" fill="#39d0ff" stroke="#fff" stroke-width="3"/><circle cx="210" cy="150" r="22" fill="#39d0ff" opacity="0.2"/></svg>'));
      z.append(dessin('Pétalou', 96, 70, 40, 'a'), dessin('Hydrocauda', 80, 196, 36, 'b'));
    } else if (n === 1) {
      z.append(dessin('Cornebrûle', 100, 4, 40, 'c'), forme('<div style="position:absolute;left:104px;top:72px;font-size:34px;font-weight:900;color:#a4abd6">×</div>'), dessin('Hydrocauda', 100, 126, 40, 'd'));
      z.append(forme('<svg viewBox="0 0 40 48" width="64" height="76" style="position:absolute;right:4px;top:52px" class="flot"><ellipse cx="20" cy="26" rx="16" ry="20" fill="#fff1c9" stroke="#1b1f3b" stroke-width="3"/><path d="M8 24 l6 -5 l6 5 l6 -5 l6 5" fill="none" stroke="#ffc94a" stroke-width="3" stroke-linejoin="round"/></svg>'));
    } else if (n === 2) {
      z.append(forme('<svg viewBox="0 0 320 220" width="320" height="220" style="position:absolute;inset:0"><path d="M90 70 C140 70 140 120 190 120 M90 170 C140 170 140 120 190 120" stroke="#b6f23c" stroke-width="4" fill="none"/><path d="M90 170 C140 170 140 120 190 120" stroke="#ff5fa2" stroke-width="4" fill="none"/></svg>'));
      z.append(dessin('Sylvestre', 80, 14, 28, 'e'), dessin('Méduselle', 80, 14, 128, 'f'), dessin('Lumignole', 110, 190, 62, 'g'));
    } else {
      z.append(forme('<svg viewBox="0 0 320 220" width="320" height="220" style="position:absolute;inset:0"><path d="M130 40 h60 v34 a30 30 0 0 1 -60 0 z" fill="#ffc94a" stroke="#1b1f3b" stroke-width="4"/><path d="M130 50 h-18 a16 16 0 0 0 18 22 M190 50 h18 a16 16 0 0 1 -18 22" fill="none" stroke="#1b1f3b" stroke-width="4"/><rect x="150" y="102" width="20" height="22" fill="#ffc94a" stroke="#1b1f3b" stroke-width="4"/><rect x="128" y="122" width="64" height="16" rx="4" fill="#ffc94a" stroke="#1b1f3b" stroke-width="4"/></svg>'));
      z.append(dessin('Cerfeuille', 92, 10, 110, 'h'), dessin('Ombrelune', 92, 218, 110, 'i'));
    }
    return z;
  }
  const PAGES_TUTO = [
    ['Attrape des génimaux', 'Sur la carte, des génimaux apparaissent autour de toi. Approche-toi de l\'un d\'eux, arrête-toi et touche-le. Pas envie de sortir ? Il y a le mode canapé.'],
    ['Croise-les au labo', 'Choisis deux génimaux : leur bébé mélange leurs gènes. Le labo te montre ce qui peut naître avant de lancer l\'œuf.'],
    ['Fais pousser ton arbre', 'Chaque nouvelle espèce rejoint ton bestiaire et ton arbre de lignée. Il y en a 1 600 à découvrir !'],
    ['Relève les défis', 'Un combat par jour, des objectifs chaque lundi, et le classement de la famille dans le Carnet.']
  ];
  function montrerTuto(apres) {
    const z = $('tuto'), piste = $('tuto-piste'), points = $('tuto-points'), suivant = $('tuto-suivant');
    piste.innerHTML = ''; points.innerHTML = '';
    const pages = PAGES_TUTO.map(([t, texte], i) => { const pg = el('div', 'tuto-page'); pg.append(sceneTuto(i), el('h2', '', t), el('p', '', texte)); piste.append(pg); points.append(el('i')); return pg; });
    let n = 0;
    const montrer = () => {
      pages.forEach((pg, i) => { pg.style.transform = 'translateX(' + (i - n) * 100 + '%)'; pg.style.opacity = i === n ? 1 : 0; pg.setAttribute('aria-hidden', i !== n); });
      [...points.children].forEach((p, i) => p.classList.toggle('actif', i === n));
      suivant.textContent = n === pages.length - 1 ? 'C\'est parti !' : 'Suivant';
    };
    const finir = () => {
      try { localStorage.setItem('hbx_tuto_' + joueur, '1'); } catch (e) { /* rien */ }
      z.classList.remove('visible'); suivant.onclick = null; $('tuto-passer').onclick = null;
      if (apres) apres();
    };
    suivant.onclick = () => { vibrer(8); if (n < pages.length - 1) { n++; montrer(); } else finir(); };
    $('tuto-passer').onclick = finir;
    let x0 = null;
    piste.onpointerdown = e => { x0 = e.clientX; };
    piste.onpointerup = e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (dx < -40 && n < pages.length - 1) { n++; montrer(); } else if (dx > 40 && n > 0) { n--; montrer(); } };
    montrer();
    z.classList.add('visible');
  }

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
  // Génome découpé en chromosomes, avec une lettre par maladie génétique et M pour une mutation
  function codeChromosomes(code, mutation) {
    const bloc = el('div', 'genome'), m = G.marques(code, mutation);
    G.CHROMOSOMES.forEach((ch, k) => {
      const l = el('div', 'chromo');
      l.append(el('span', 'chromo-nom', ch.court), el('span', 'code', espace(code.slice(ch.debut * 2, ch.fin * 2))));
      m[k].forEach(x => { const b = el('span', 'lettre-adn lettre-' + x, x); b.title = G.SENS_LETTRES[x] + ' (chromosome ' + ch.nom + ')'; l.append(b); });
      bloc.append(l);
    });
    const vus = [].concat(...m);
    if (vus.length) bloc.append(el('p', 'legende-adn', vus.filter((x, i) => vus.indexOf(x) === i).map(x => x + ' : ' + G.SENS_LETTRES[x]).join(' · ')));
    return bloc;
  }

  function fiche(f, sansTitre, mutation) {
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
    apt.append(codeChromosomes(f.code, mutation));
    z.append(apt);
    return z;
  }

  // ---------- Fenêtre (fiche d'une créature, éclosion, apparition sur la carte) ----------
  function ouvrirModale(remplir) {
    const f = $('feuille'); f.innerHTML = ''; f.append(el('div', 'poignee')); remplir(f);
    f.scrollTop = 0; f.style.transform = '';
    const m = $('modale'); m.classList.add('visible'); generationModale++;
    // Bouton retour du téléphone : il ferme la fenêtre au lieu de quitter l'appli
    if (!(history.state && history.state.modale) && !retoursAttendus) { try { history.pushState({ modale: 1 }, ''); } catch (e) { /* rien */ } }
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('ouvert')));
  }
  let generationModale = 0;
  let retoursAttendus = 0; // retours d'historique lancés par l'appli elle-même (fermeture par un bouton)
  function fermerModale(depuisRetour) {
    const m = $('modale');
    if (!m.classList.contains('visible')) return;
    if (depuisRetour !== true && history.state && history.state.modale) { retoursAttendus++; try { history.back(); } catch (e) { retoursAttendus--; } }
    ambiance(AMBIANCE[document.body.dataset.ecran] || 'carte');
    m.classList.remove('ouvert');
    const g = generationModale;
    setTimeout(() => { if (g === generationModale) m.classList.remove('visible'); }, 220); // pas si une autre fenêtre s'est ouverte
  }
  window.addEventListener('popstate', () => {
    if (retoursAttendus > 0) {
      retoursAttendus--;
      // Une autre fenêtre s'est ouverte entre-temps : elle garde son entrée d'historique
      if ($('modale').classList.contains('visible') && !(history.state && history.state.modale)) { try { history.pushState({ modale: 1 }, ''); } catch (e) { /* rien */ } }
      return;
    }
    fermerModale(true); // vrai bouton retour du téléphone
  });
  // Glisser la poignée vers le bas ferme la fenêtre (au-delà de 110 px, ou d'un geste rapide)
  (() => {
    const f = $('feuille'); let y0 = null, t0 = 0, dy = 0;
    f.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || f.scrollTop > 0 || e.touches[0].clientY - f.getBoundingClientRect().top > 48) { y0 = null; return; }
      y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; f.style.transition = 'none';
    }, { passive: true });
    f.addEventListener('touchmove', e => {
      if (y0 === null || e.touches.length !== 1) return;
      const d = e.touches[0].clientY - y0;
      dy = d > 0 ? d : d / 4; // vers le haut : on freine au lieu de bloquer
      f.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    const fin = () => {
      if (y0 === null) return;
      const vitesse = dy / Math.max(1, Date.now() - t0);
      f.style.transition = ''; y0 = null;
      if (dy > 110 || vitesse > 0.6) { f.style.transform = ''; fermerModale(); } else f.style.transform = '';
    };
    f.addEventListener('touchend', fin); f.addEventListener('touchcancel', fin);
  })();
  $('modale').addEventListener('click', e => { if (e.target.id === 'modale') fermerModale(); });

  function montrerCreature(c, entete) {
    ouvrirModale(f => {
      if (entete) f.append(entete);
      const portrait = svgEl(c.code, 'p', P.rang(c.xp), c.chroma, decorDe(c.code, c.biome)); portrait.classList.add('portrait', 'avec-decor'); f.append(portrait);
      if (c.chroma) { const t = el('p', 'centre-txt'); t.append(el('span', 'chroma-tag', '✨ Chromatique')); f.append(t); }
      if (c.mythique) { const t = el('p', 'centre-txt'); t.append(el('span', 'chroma-tag mythique-tag', '🌟 Mythique')); f.append(t); }
      if (c.id && profil.creatures.some(x => x.id === c.id)) { // rang gagné en combat
        const pr = P.progression(c), z = el('div', 'rang-creature'), piste = el('div', 'piste-progres'), r = el('div', 'rempli');
        r.style.transform = 'scaleX(' + pr.part + ')'; piste.append(r);
        z.append(el('span', 'insigne r' + pr.rang, '★'.repeat(pr.rang) || '·'), el('span', 't', pr.nom), el('span', 's', pr.prochain === null ? pr.xp + ' XP · rang maximal' : pr.xp + ' / ' + pr.prochain + ' XP'));
        f.append(z, piste);
      }
      if (c.niveau || c.utilisee) f.append(el('p', 'mutation', (c.niveau ? 'Niveau ' + c.niveau : '') + (c.utilisee ? ' · déjà croisé' : '')));
      if (c.mutation) f.append(el('p', 'mutation grav-' + (c.mutation.type || 'legere'), c.mutation.texte || ('Mutation : ' + c.mutation.gene + ' (' + c.mutation.avant + ' → ' + c.mutation.apres + ')')));
      if (c.id) {
        const carte = el('div', 'carte'); carte.append(el('p', 'etiquette', 'Origine'));
        if (c.parents) carte.append(el('p', 'info', 'Né au labo de ' + c.parents.map(nomParent).join(' × ') + (c.pretDe ? ', avec un génome prêté par ' + nomJoueur(c.pretDe) : '') + '.'));
        if (c.origine === 'capture') carte.append(el('p', 'info', 'Capturé ' + (c.biome ? 'en ' + C.BIOMES[c.biome].nom.toLowerCase() + ' ' : '') + 'le ' + date(c.ne) + '.'));
        if (c.origine === 'echange') carte.append(el('p', 'info', 'Reçu en échange de ' + nomJoueur(c.de) + '.'));
        if (carte.childElementCount > 1) f.append(carte);
      }
      f.append(fiche(G.lire(c.code), false, c.mutation));
      // Astuce : cette créature vaut la peine d'être séquencée
      if (c.id && profil.creatures.some(x => x.id === c.id) && P.debloque(profil, 'genesCaches')) {
        const it = P.interetSequencage(profil, c, Date.now());
        if (it) f.append(astuceSequenceur(c, it, () => montrerCreature(profil.creatures.find(x => x.id === c.id))));
      }
      // Gènes cachés : connus (révélés par un bébé ou le séquenceur) ou inconnus
      if (c.id && profil.creatures.some(x => x.id === c.id) && P.debloque(profil, 'genesCaches')) {
        const gc = P.genesCaches(c), carte = el('div', 'carte'), grille = el('div', 'genes-caches');
        carte.append(el('p', 'etiquette', 'Gènes cachés'));
        const txt = (k, v) => k === 't' ? 'teinte ' + v : k === 'q' ? (v === 0 ? 'sans queue' : 'queue ' + G.decrire(2, v).replace(/^queue /, '')) : (v === 0 ? 'sans ailes' : G.decrire(4, v));
        Object.keys(gc).forEach(k => {
          const g = gc[k], d = el('div');
          d.append(el('div', 't', g.nom), el('div', 'v' + (g.connu && g.porteur ? ' porteur' : ''), !g.connu ? '?' : g.porteur ? 'porte : ' + txt(k, g.cache) : 'rien de caché'));
          grille.append(d);
        });
        carte.append(grille);
        const inconnu = Object.keys(gc).some(k => !gc[k].connu);
        if (inconnu) {
          const n = (profil.outils || {}).sequenceur || 0, b = el('button', 'bouton second', n ? '🔬 Séquencer (' + n + ')' : '🔬 Séquenceur : 40 ADN à la boutique du labo');
          b.disabled = !n;
          b.addEventListener('click', () => { const r = P.sequencer(profil, c.id); if (r.erreur) { toast(r.erreur); return; } enregistrerPartie(r.profil); montrerCreature(r.profil.creatures.find(x => x.id === c.id)); });
          carte.append(b);
        } else carte.append(el('p', 'info', 'Les bébés tirent au hasard un exemplaire visible ou caché de chaque parent.'));
        f.append(carte);
        // Relâcher : en deux temps pour éviter une erreur
        const rel = el('button', 'bouton second', 'Relâcher dans la nature (+' + P.valeurRelache(c) + ' ADN)');
        rel.addEventListener('click', () => {
          if (!rel.dataset.ok) { rel.dataset.ok = '1'; rel.textContent = 'Confirmer : relâcher ' + nomDe(c.code, c.surnom) + ' ?'; rel.classList.add('danger'); return; }
          const r = P.relacher(profil, c.id); if (r.erreur) { toast(r.erreur); return; }
          enregistrerPartie(r.profil); fermerModale(); afficherLabo(); afficherBestiaire(); toast(nomDe(c.code, c.surnom) + ' retourne dans la nature');
        });
        f.append(rel);
      }
      if (c.id && profil.creatures.some(x => x.id === c.id) && (c.parents || profil.creatures.some(x => (x.parents || []).indexOf(c.id) >= 0))) {
        const fam = el('button', 'bouton', 'Voir sa famille'); fam.addEventListener('click', () => montrerArbre(c.id)); f.append(fam);
      }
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
  $('rendre-pret').addEventListener('click', () => {
    const id = selection[0]; if (!id || id.indexOf('pret:') !== 0) return;
    const q = P.completer(profil); q.prets = q.prets.filter(x => 'pret:' + x.id !== id);
    selection = []; vibrer(8); enregistrerPartie(q); afficherLabo(); toast('Prêt rendu.');
  });
  // ---------- Doublons : relâcher en une fois les exemplaires en trop ----------
  $('trier-doublons').addEventListener('click', () => {
    const dbl = P.doublons(profil), coches = new Set(dbl.filter(d => d.coche).map(d => d.id));
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', '🧹 Relâcher des doublons'));
      f.append(el('p', 'info', 'Pour chaque espèce sauvage dont tu as plus de 2 exemplaires, tu gardes les 2 plus puissants. Les chromatiques, ton équipe, les parents d\'un œuf, les génimaux séquencés ou Experts ne sont jamais proposés. Les espèces communes sont cochées d\'office.'));
      const total = el('button', 'bouton');
      const maj = () => {
        const l = dbl.filter(d => coches.has(d.id)), adn = l.reduce((s, d) => s + d.valeur, 0);
        total.disabled = !l.length; delete total.dataset.sur;
        total.textContent = l.length ? 'Relâcher ' + H.compter(l.length, 'génimal', 'génimaux') + ' (+' + adn + ' ADN)' : 'Rien de coché';
      };
      const especes = [...new Set(dbl.map(d => d.cle))];
      especes.forEach(cle => {
        const l = dbl.filter(d => d.cle === cle), c0 = profil.creatures.find(x => x.id === l[0].id);
        const t = el('div', 'doublon-espece'); t.append(document.createTextNode(nomDe(c0.code) + ' ' + '★'.repeat(l[0].rarete || 1) + ' '), el('span', 's', '· tu en as ' + (l[0].garde + 1) + ', tu en gardes au moins 2'));
        f.append(t);
        l.forEach(d => {
          const c = profil.creatures.find(x => x.id === d.id), ligne = el('label', 'doublon'), cb = el('input'), txt = el('div', 't');
          cb.type = 'checkbox'; cb.checked = coches.has(d.id);
          cb.addEventListener('change', () => { if (cb.checked) coches.add(d.id); else coches.delete(d.id); maj(); });
          txt.append(document.createTextNode(nomDe(c.code, c.surnom) + (c.utilisee ? ' (déjà croisé)' : '')), el('span', 's', '⚡ ' + d.puissance + ' · génération ' + (c.niveau || 1) + ' · +' + d.valeur + ' ADN'));
          ligne.append(svgEl(c.code, 'db' + d.id.replace(/\W/g, '')), txt, cb);
          f.append(ligne);
        });
      });
      total.addEventListener('click', () => {
        if (!total.dataset.sur) { total.dataset.sur = '1'; total.textContent = 'Sûr ? Touche encore pour relâcher'; return; }
        const r = P.relacherPlusieurs(profil, [...coches]);
        vibrer(8); enregistrerPartie(r.profil); fermerModale(); afficherLabo();
        toast(H.compter(r.n, 'génimal relâché', 'génimaux relâchés') + ' : +' + r.gain + ' ADN');
      });
      const fe = el('button', 'bouton second', 'Fermer'); fe.addEventListener('click', fermerModale);
      maj(); f.append(total, fe);
    });
  });

  // ---------- Suggestions de croisements ----------
  // Calcul par petits morceaux pour ne pas figer le téléphone : tri rapide de toutes les paires, puis calcul précis des meilleures
  let analyseEnCours = 0;
  $('suggestions').addEventListener('click', () => {
    const jeton = ++analyseEnCours;
    const ctx = Object.assign(contexte(), { commandes: P.debloque(profil, 'commandes') ? P.commandes(profil, Date.now()) : [] });
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', '💡 Suggestions de croisements'));
      const etat = el('p', 'info', 'J\'analyse tes génimaux…'), barre = el('div', 'barre-analyse'), rempli = el('div'), zone = el('div');
      barre.append(rempli); f.append(etat, barre, zone);
      const fe = el('button', 'bouton second', 'Fermer'); fe.addEventListener('click', fermerModale); f.append(fe);
      const paires = P.pairesPossibles(profil, ctx);
      if (!paires.length) { barre.remove(); etat.textContent = 'Aucun croisement possible pour l\'instant : capture de nouveaux génimaux.'; return; }
      const evals = []; let i = 0;
      const morceau = () => {
        if (jeton !== analyseEnCours || !barre.isConnected) return; // fenêtre fermée
        const fin = Math.min(paires.length, i + 40);
        for (; i < fin; i++) evals.push(P.evaluerPaire(profil, paires[i][0], paires[i][1], 16, ctx));
        rempli.style.transform = 'scaleX(' + (i / paires.length * 0.7) + ')';
        if (i < paires.length) return setTimeout(morceau, 0);
        // Calcul précis des paires prometteuses
        const cle = e => e.a + '|' + e.b, top = new Set();
        const prend = (score, nb) => evals.slice().sort((x, y) => score(y) - score(x)).slice(0, nb).forEach(e => top.add(cle(e)));
        prend(e => e.nouvelle + e.nbNouvelles * 0.02, 12); prend(e => Math.max(0, ...e.commandes), 8); prend(e => Object.keys(e.mythiques).length, 8); prend(e => e.puissance, 6);
        const fines = paires.filter(pa => top.has(pa[0].id + '|' + pa[1].id)); let j = 0; const precises = [];
        const affine = () => {
          if (jeton !== analyseEnCours || !barre.isConnected) return;
          const fin2 = Math.min(fines.length, j + 4);
          for (; j < fin2; j++) precises.push(P.evaluerPaire(profil, fines[j][0], fines[j][1], 200, ctx));
          rempli.style.transform = 'scaleX(' + (0.7 + 0.3 * j / Math.max(1, fines.length)) + ')';
          if (j < fines.length) return setTimeout(affine, 0);
          montrer(P.classerSuggestions(precises, ctx));
        };
        affine();
      };
      const nomP = id => nomParent(id);
      const montrer = sugg => {
        barre.remove();
        etat.textContent = H.compter(paires.length, 'croisement possible', 'croisements possibles') + ' analysés. Voici les plus intéressants :';
        const groupes = [['mythique', '🌟 Éveiller un génimal mythique'], ['commande', '📦 Pour tes commandes'], ['nouvelle', '✨ Nouvelles espèces'], ['forte', '⚡ Les bébés les plus forts']];
        groupes.forEach(([type, titre]) => {
          const l = sugg.filter(s => s.type === type); if (!l.length) return;
          zone.append(el('div', 'sugg-groupe', titre));
          l.forEach((s, k) => {
            const c = el('div', 'sugg'), paire = el('div', 'paire');
            const cote = id => { const p = parentDe(id), d = el('div'); d.append(svgEl(p.code, 'sg' + type + k + id.replace(/\W/g, '')), el('div', '', nomP(id))); return d; };
            paire.append(cote(s.e.a), el('span', 'x', '×'), cote(s.e.b));
            const txt = el('div', 's');
            if (type === 'mythique') txt.innerHTML = 'Chance d\'éveiller <b>' + s.nom + '</b> : <b>' + pct(s.p) + '</b>';
            else if (type === 'commande') txt.innerHTML = 'Commande « ' + s.nom + ' » : <b>' + pct(s.p) + '</b> de chance';
            else if (type === 'nouvelle') txt.innerHTML = '<b>' + pct(s.p) + '</b> de chance d\'une espèce que tu n\'as pas (' + H.compter(s.e.nbNouvelles, 'possible', 'possibles') + ')';
            else txt.innerHTML = 'Puissance moyenne du bébé : <b>⚡ ' + s.p + '</b>';
            const b = el('button', 'bouton', 'Choisir ce croisement');
            b.addEventListener('click', () => { vibrer(8); selection = [s.e.a, s.e.b]; filtreLabo = 'tout'; fermerModale(); afficherLabo(); setTimeout(() => $('panneau-croisement').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'start' }), 260); });
            c.append(paire, txt, b); zone.append(c);
          });
        });
        if (!sugg.length) zone.append(el('p', 'info', 'Rien de spécial à proposer : essaie de capturer d\'autres espèces.'));
      };
      setTimeout(morceau, 30);
    });
  });

  // Filtres et tri de la rangée du labo ; avec un parent choisi, chaque autre créature montre ce que le croisement donnerait
  let filtreLabo = 'tout', cacheConseils = {};
  const FILTRES_LABO = [['tout', 'Toutes'], ['Feu', 'Feu'], ['Eau', 'Eau'], ['Plante', 'Plante'], ['Neutre', 'Neutre'], ['ailes', 'Ailées'], ['prets', 'Prêts']];
  function passeFiltre(c) {
    if (filtreLabo === 'tout') return true;
    if (filtreLabo === 'prets') return String(c.id).indexOf('pret:') === 0;
    const f = G.lire(c.code); if (!f) return false;
    if (filtreLabo === 'ailes') return f.espece.cle.split('-')[4] === 'a';
    return f.element === filtreLabo;
  }
  function afficherFiltresLabo() {
    const z = $('filtres-labo'); z.innerHTML = '';
    FILTRES_LABO.forEach(([id, nom]) => {
      if (id === 'prets' && !(profil.prets || []).length) return;
      const b = el('button', filtreLabo === id ? 'actif' : '', nom);
      b.addEventListener('click', () => { filtreLabo = id; vibrer(8); afficherLabo(); $('mes-creatures').scrollLeft = 0; });
      z.append(b);
    });
  }
  // Conseil pour un partenaire du parent déjà choisi (24 tirages, gardés en mémoire)
  function conseilPour(a, b) {
    const k = a.id + '|' + b.id + '|' + (profil.especes || []).length;
    if (cacheConseils[k]) return cacheConseils[k];
    const ctx = Object.assign(contexte(), { commandes: P.debloque(profil, 'commandes') ? P.commandes(profil, Date.now()) : [] });
    const compat = P.compatibilite(profil, a.code, b.code, ctx);
    const r = compat.ok ? P.evaluerPaire(profil, P.parentsDisponibles(profil).find(x => x.id === a.id), P.parentsDisponibles(profil).find(x => x.id === b.id), 24, ctx) : null;
    return (cacheConseils[k] = { ok: compat.ok, raison: compat.raison || '', e: r });
  }
  function afficherLabo() {
    // Une sélection devenue invalide (partie récupérée depuis la sauvegarde, créature déjà croisée ou relâchée) est retirée
    selection = selection.filter(id => { const c = parentDe(id); return c && !c.utilisee; });
    afficherFiltresLabo();
    const r = $('mes-creatures'), defile = r.scrollLeft; r.innerHTML = '';
    const prets = (profil.prets || []).map(x => ({ id: 'pret:' + x.id, code: x.code, surnom: x.surnom, pretDe: x.de }));
    const premier = selection.length === 1 ? parentDe(selection[0]) : null;
    let liste = prets.concat(profil.creatures.slice().reverse().filter(c => !c.utilisee)).filter(c => passeFiltre(c) || selection.indexOf(c.id) >= 0);
    // Un parent choisi : les meilleurs partenaires d'abord (espèces nouvelles, commandes, mythiques), les impossibles à la fin
    const conseils = {};
    if (premier) {
      liste.forEach(c => { if (c.id !== premier.id) conseils[c.id] = conseilPour(premier, c); });
      const score = c => { const x = conseils[c.id]; if (c.id === premier.id) return 99; if (!x || !x.ok) return -1; const e = x.e; return e.nouvelle + Math.max(0, ...e.commandes) * 1.5 + Object.keys(e.mythiques).length * 2 + e.puissance / 1000; };
      liste = liste.slice().sort((x, y) => score(y) - score(x));
    }
    liste.forEach(c => {
      const estPret = String(c.id).indexOf('pret:') === 0;
      const b = el('button', 'bestiole' + (estPret ? ' pret' : '') + (c.chroma ? ' chroma' : ''));
      b.dataset.id = c.id;
      if (c.chroma) b.append(el('span', 'chroma-tag', '✨'));
      const k = selection.indexOf(c.id);
      if (k === 0) b.classList.add('a'); if (k === 1) b.classList.add('b');
      b.append(el('span', 'lettre', k === 0 ? 'A' : 'B'), dessinDe(c, c.id.replace(/\W/g, '')), el('div', 'n', nomDe(c.code, c.surnom)));
      if (estPret) b.append(el('span', 'pret-tag', '🤝 Prêt de ' + nomJoueur(c.pretDe)));
      if (c.niveau) b.append(el('span', 'niveau', 'Niv. ' + c.niveau));
      const cs = conseils[c.id];
      if (cs) {
        if (!cs.ok) { b.classList.add('impossible'); b.append(el('span', 'conseil faible', 'Impossible')); }
        else {
          const e = cs.e, bouts = [];
          if (Object.keys(e.mythiques).length) bouts.push('🌟 mythique');
          if (e.commandes.some(x => x > 0)) bouts.push('📦 commande');
          if (e.nouvelle >= 0.05) bouts.push('✨ ' + Math.round(e.nouvelle * 100) + ' % nouv.');
          b.append(el('span', 'conseil' + (bouts.length ? '' : ' faible'), bouts.length ? bouts.slice(0, 2).join(' ') : 'rien de neuf'));
        }
      }
      b.addEventListener('click', () => {
        const i = selection.indexOf(c.id);
        if (i >= 0) selection.splice(i, 1); else { if (selection.length === 2) selection.shift(); selection.push(c.id); }
        vibrer(8); afficherLabo();
      });
      r.append(b);
    });
    r.scrollLeft = premier && selection.length === 1 ? 0 : defile; // au premier choix, on revient au début (meilleurs partenaires)
    const dbl = P.doublons(profil), bt = $('trier-doublons');
    bt.hidden = !dbl.length;
    if (dbl.length) bt.textContent = '🧹 Relâcher des doublons (' + dbl.length + ')';
    const usees = profil.creatures.filter(c => c.utilisee).length;
    $('deja-croisees').textContent = usees ? H.compter(usees, 'génimal déjà croisé', 'génimaux déjà croisés') + ' : ils restent dans ton bestiaire et tes combats, mais ne se croisent plus.' : '';
    if (!r.children.length) r.append(el('p', 'info', 'Plus de génimal à croiser : capture-en de nouveaux sur la carte ou en mode canapé.'));
    $('aide-labo').textContent = selection.length === 0 ? 'Touche deux génimaux pour les croiser, ou demande des suggestions.' : selection.length === 1 ? 'Choisis le deuxième parent : les meilleurs partenaires sont en premier.' : 'Voici ce que tes deux génimaux peuvent transmettre. Touche un parent pour voir sa fiche.';
    // Un prêt choisi seul peut être rendu (il quitte le labo sans servir)
    const seulPret = selection.length === 1 && selection[0].indexOf('pret:') === 0 ? parentDe(selection[0]) : null;
    $('rendre-pret').hidden = !seulPret;
    if (seulPret) $('rendre-pret').textContent = '↩️ Rendre ce prêt à ' + nomJoueur(seulPret.pretDe);
    afficherCroisement();
    afficherIncubateurs();
    afficherNiveau();
    $('zone-commandes').hidden = !P.debloque(profil, 'commandes');
    $('zone-boutique').hidden = !P.debloque(profil, 'boutique');
    if (P.debloque(profil, 'commandes')) afficherCommandes();
    if (P.debloque(profil, 'boutique')) afficherBoutique();
    if (facile()) $('aide-commandes').textContent = 'Fais naître le génimal demandé, puis livre-le. Tu le gardes !';
  }
  const facile = () => !!(H.JOUEURS.find(x => x.id === joueur) || {}).facile;

  // ---------- Économie : ADN, niveau de généticien, boutique, commandes ----------
  function afficherADN() { if (profil) $('adn').textContent = profil.adn || 0; }
  function gainADN(n) {
    afficherADN();
    const puce = $('puce-adn'); puce.classList.remove('gain'); void puce.offsetWidth; puce.classList.add('gain');
    const r = puce.getBoundingClientRect(), f = el('div', 'flotte-adn', '+' + n + ' ADN');
    f.style.left = (r.left + 4) + 'px'; f.style.top = (r.bottom + 2) + 'px';
    document.body.append(f); setTimeout(() => f.remove(), 1200);
  }
  function afficherNiveau() {
    const n = P.niveauJoueur(profil), z = $('niveau-joueur'); z.innerHTML = '';
    const txt = el('div', 'txt'), piste = el('div', 'piste-progres'), r = el('div', 'rempli');
    r.style.transform = 'scaleX(' + n.part + ')'; piste.append(r);
    const pd = P.prochainDeblocage(profil);
    txt.append(el('div', 't', 'Généticien niveau ' + n.niveau + ' · ' + n.titre), el('div', 's', n.prochain === null ? n.total + ' ADN gagnés · niveau maximal' : n.total + ' / ' + n.prochain + ' ADN gagnés pour le niveau suivant'), piste);
    if (pd) txt.append(el('div', 's', '🔒 Au niveau ' + pd.niveau + ' : ' + pd.nom));
    z.append(el('span', 'rond', String(n.niveau)), txt);
  }
  function afficherBoutique() {
    const z = $('boutique'); z.innerHTML = '';
    const niv = P.niveauJoueur(profil).niveau, outils = profil.outils || {};
    C.BOUTIQUE.forEach(art => {
      const l = el('div', 'article' + (niv < art.niveau ? ' verrou' : '')), txt = el('div', 'txt');
      const possede = art.id === 'appat' ? profil.appats : art.id === 'cendre' || art.id === 'potion' ? (profil.objets[art.id] || 0) : (outils[art.id] || 0);
      txt.append(el('div', 't', art.nom), el('div', 's', art.texte));
      if (possede) txt.append(el('div', 'possede', art.id === 'incubateur' ? H.compter(possede, 'incubateur acheté', 'incubateurs achetés') : 'Tu en as ' + possede));
      const prix = P.prixDe(profil, art), complet = art.max && (outils[art.id] || 0) >= art.max;
      const b = el('button', 'prix', niv < art.niveau ? 'Niveau ' + art.niveau : complet ? 'Complet' : prix + ' 🧬');
      b.disabled = niv < art.niveau || complet || (profil.adn || 0) < prix;
      b.addEventListener('click', () => {
        const r = P.acheter(profil, art.id); if (r.erreur) { toast(r.erreur); return; }
        enregistrerPartie(r.profil); vibrer(8); son('capture'); toast(art.symbole + ' ' + art.nom + ' acheté'); afficherLabo(); afficherADN();
      });
      l.append(el('span', 'sym', art.symbole), txt, b); z.append(l);
    });
  }
  function afficherCommandes() {
    const z = $('commandes'); z.innerHTML = '';
    P.commandes(profil, Date.now()).forEach(cmd => {
      const c = el('div', 'carte commande' + (cmd.reclamee ? ' faite' : '')), txt = el('div', 'txt');
      txt.append(el('div', 't', cmd.texte), el('div', 's', cmd.reclamee ? 'Livrée ✓' : cmd.candidates.length ? H.compter(cmd.candidates.length, 'génimal correspond', 'génimaux correspondent') : 'Récompense : ' + cmd.recompense + ' ADN'));
      c.append(txt);
      if (!cmd.reclamee && cmd.candidates.length) {
        const b = el('button', 'prix', 'Livrer +' + cmd.recompense);
        b.addEventListener('click', () => { const r = P.livrer(profil, cmd.id, Date.now()); if (r.erreur) { toast(r.erreur); return; } enregistrerPartie(r.profil); feter('objectif'); afficherLabo(); });
        c.append(b);
      }
      z.append(c);
    });
  }
  // Options du croisement : sérum et fixateur, si on en a
  function afficherOptionsCroisement() {
    const z = $('options-croisement'); z.innerHTML = '';
    const o = profil.outils || {};
    if (o.serum > 0) { const l = el('label', 'interrupteur'), i = el('input'); i.type = 'checkbox'; i.id = 'opt-serum'; l.append(el('span', '', '💉 Utiliser un sérum de mutation (' + o.serum + ')'), i); z.append(l); }
    if (o.fixateur > 0) {
      const sel = el('select'); sel.id = 'opt-fixer'; sel.setAttribute('aria-label', 'Fixateur');
      [['', '🧲 Fixateur (' + o.fixateur + ') : ne pas l\'utiliser']].concat(['corps', 'tete', 'queue', 'pattes', 'ailes', 'element'].flatMap(g => [['A', 'B'].map(pa => [g + ':' + pa, '🧲 ' + ({ corps: 'Corps', tete: 'Tête', queue: 'Queue', pattes: 'Pattes', ailes: 'Ailes', element: 'Élément' })[g] + ' du parent ' + pa])].flat()))
        .forEach(([v, t]) => { const op = el('option', '', t); op.value = v; sel.append(op); });
      z.append(sel);
    }
  }

  // Carte « Astuce » : séquencer une créature utile (bouton si on a un séquenceur, sinon où l'acheter)
  function astuceSequenceur(c, it, apres) {
    const z = el('div', 'astuce'), n = (profil.outils || {}).sequenceur || 0, niv = P.niveauJoueur(profil).niveau;
    z.append(el('div', 't', '💡 Astuce : séquence ' + nomDe(c.code, c.surnom)), el('div', 's', it.texte + ' Le séquenceur révèle ses gènes cachés.'));
    if (n) {
      const b = el('button', 'bouton', '🔬 Séquencer (' + n + ')');
      b.addEventListener('click', () => { const r = P.sequencer(profil, c.id); if (r.erreur) { toast(r.erreur); return; } vibrer(8); enregistrerPartie(r.profil); toast('Gènes cachés révélés !'); if (apres) apres(); });
      z.append(b);
    } else z.append(el('div', 's', niv >= 2 ? 'Achète un séquenceur à la boutique du labo (40 ADN).' : 'Le séquenceur se débloque au niveau 2 de généticien.'));
    return z;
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
    // Astuce séquenceur pour un des deux parents (le premier qui en vaut la peine)
    const zA = $('astuce-croisement'); zA.innerHTML = '';
    if (P.debloque(profil, 'genesCaches')) {
      const cand = [a, b].filter(x => x.id && String(x.id).indexOf('pret:') !== 0).map(x => ({ x, it: P.interetSequencage(profil, x, Date.now()) })).find(y => y.it);
      if (cand) zA.append(astuceSequenceur(cand.x, cand.it, () => afficherLabo()));
    }
    afficherIssues(a, b);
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
    const quand = min === 0 ? 'éclosion immédiate' : min >= 60 ? Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + String(min % 60).padStart(2, '0') : '') : min + ' min';
    $('lancer').textContent = !compat.ok ? 'Combinaison impossible pour l\'instant' : !libre ? 'Incubateurs pleins' : 'Lancer l\'incubation (' + quand + ')';
    afficherOptionsCroisement();
  }

  // Ce qui peut naître : 300 croisements simulés (toujours les mêmes pour un couple donné), regroupés par espèce
  const cacheIssues = {};
  // Gènes cachés que le joueur connaît (les autres sont supposés identiques aux visibles)
  const cachesConnus = c => { if (!c.caches || !c.revele) return null; const r = {}; Object.keys(c.revele).forEach(k => { if (c.revele[k]) r[k] = c.caches[k]; }); return r; };
  function issuesDe(ca, cb, xa, xb) {
    const k = ca + cb + JSON.stringify([xa, xb]);
    if (cacheIssues[k]) return cacheIssues[k];
    const rand = X.graine('issues:' + k), n = 300, compte = {};
    for (let i = 0; i < n; i++) {
      const code = X.croiser(ca, cb, rand, xa, xb).code, cle = G.lire(code).espece.cle;
      (compte[cle] = compte[cle] || { cle, n: 0, code }).n++;
    }
    return (cacheIssues[k] = Object.keys(compte).map(c => compte[c]).sort((x, y) => y.n - x.n).map(x => Object.assign(x, { p: x.n / n })));
  }
  const pct = p => (p < 0.01 ? '< 1' : Math.round(p * 100)) + ' %';
  function afficherIssues(a, b) {
    const z = $('issues'); z.innerHTML = '';
    const liste = issuesDe(a.code, b.code, cachesConnus(a), cachesConnus(b)), cleA = G.lire(a.code).espece.cle, cleB = G.lire(b.code).espece.cle;
    const reste = liste.slice(4).reduce((s, x) => s + x.p, 0);
    liste.slice(0, 4).forEach((x, i) => {
      const f = G.lire(x.code), l = el('div', 'issue'), corps = el('div', 'corps-issue');
      const t = el('div', 't', nomEspece(x.cle) || f.espece.nomCommun);
      if (x.cle === cleA) t.append(el('span', 'tag a', 'comme A'));
      else if (x.cle === cleB) t.append(el('span', 'tag b', 'comme B'));
      else if ((profil.especes || []).indexOf(x.cle) < 0) t.append(el('span', 'tag neuf', 'Nouvelle'));
      const piste = el('div', 'piste'), r = el('div'); r.style.transform = 'scaleX(' + x.p + ')'; piste.append(r);
      corps.append(t, el('div', 's', f.espece.nom), piste);
      l.append(svgEl(x.code, 'is' + i), corps, el('span', 'pct', pct(x.p)));
      z.append(l);
    });
    if (reste > 0.004) {
      const l = el('div', 'issue autres');
      l.append(el('span', '', H.compter(liste.length - 4, 'autre espèce possible', 'autres espèces possibles')), el('span', 'pct', pct(reste)));
      z.append(l);
    }
  }

  function lancerIncubation() {
    const ctx = contexte();
    if ($('opt-serum') && $('opt-serum').checked) ctx.serum = true;
    if ($('opt-fixer') && $('opt-fixer').value) { const [gene, parent] = $('opt-fixer').value.split(':'); ctx.fixer = { gene, parent }; }
    const r = P.lancer(profil, selection[0], selection[1], Date.now(), undefined, ctx);
    if (r.erreur && r.dejaCroisees) {
      const noms = r.dejaCroisees.map(nomParent).join(' et ');
      selection = selection.filter(id => r.dejaCroisees.indexOf(id) < 0);
      afficherLabo();
      toast(noms + (r.dejaCroisees.length > 1 ? ' ont' : ' a') + ' déjà été croisé' + (r.dejaCroisees.length > 1 ? 's' : '') + ' : un génimal ne se croise qu\'une fois. Choisis un autre parent.');
      return;
    }
    if (r.erreur) { $('msg-lancer').textContent = r.erreur; return; }
    enregistrerPartie(r.profil);
    selection = [];
    vibrer(12);
    if (r.compat && r.compat.par === 'objet') toast(C.OBJETS[r.compat.objet].nom + ' utilisée');
    // Couple qui éclot tout de suite : on enchaîne sur l'éclosion
    if (profil.incubateurs[r.incubateur].fin <= Date.now()) { afficherLabo(); faireEclore(r.incubateur); return; }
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
    const maintenant = Date.now(), nb = P.nbIncubateurs(profil, maintenant), achetes = (profil.outils && profil.outils.incubateur) || 0;
    // Tous les incubateurs utilisables, y compris ceux qui ne servent pas encore ; une place vide dont le bonus
    // a expiré n'est plus montrée (elle s'affichait « Libre » sans pouvoir servir)
    const places = Math.max(nb, profil.incubateurs.length);
    for (let k = 0; k < places; k++) {
      const o = profil.incubateurs[k] || null;
      if (!o && k >= nb) continue;
      const l = el('div', 'incub');
      if (!o) {
        const c = el('div', 'corps-incub');
        const bonus = k >= 3 + achetes ? 'bonus jusqu\'à ' + new Intl.DateTimeFormat('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(profil.incubateurBonus)) : '';
        c.append(el('div', 't', 'Incubateur ' + (k + 1)), el('div', 's', 'Libre' + (bonus ? ' · ' + bonus : '')));
        l.append(c); z.append(l); continue;
      }
      const t = document.createElement('template'); t.innerHTML = OEUF; l.append(t.content.firstChild);
      const corps = el('div', 'corps-incub');
      const noms = o.parents.map(nomParent);
      corps.append(el('div', 't', noms.join(' × ')), el('div', 's', restant(o.fin - maintenant)));
      const piste = el('div', 'piste'), r = el('div', 'rempli');
      r.style.transform = 'scaleX(' + Math.min(1, (maintenant - o.debut) / (o.fin - o.debut)) + ')';
      piste.append(r); corps.append(piste); l.append(corps);
      if (maintenant >= o.fin) { const b = el('button', 'mini-bouton', 'Faire éclore'); b.addEventListener('click', () => faireEclore(k)); l.append(b); }
      else if (profil.outils && profil.outils.accelerateur > 0) {
        const b = el('button', 'mini-bouton', '⏩ Accélérer');
        b.addEventListener('click', () => { const r = P.accelerer(profil, k, Date.now()); if (r.erreur) { toast(r.erreur); return; } enregistrerPartie(r.profil); faireEclore(k); });
        l.append(b);
      }
      z.append(l);
    }
  }

  // L'œuf tremble, se fissure, éclate dans un éclat de lumière, puis la créature apparaît.
  // Rayons dorés pour une nouvelle espèce, irisés pour une chromatique. Touche pour passer.
  function animerEclosion(c, special) {
    return new Promise(fin => {
      const z = el('div', 'eclosion' + (special.nouvelle ? ' nouvelle' : '') + (c.chroma ? ' chroma' : ''));
      const scene = el('div', 'eclosion-scene'), oeuf = el('div', 'eclosion-oeuf'), bete = el('div', 'eclosion-bete'), texte = el('p', 'eclosion-texte');
      oeuf.innerHTML = '<svg viewBox="0 0 120 150"><defs><radialGradient id="oeufg" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe7a6"/></radialGradient></defs>' +
        '<ellipse cx="60" cy="82" rx="48" ry="62" fill="url(#oeufg)" stroke="#1b1f3b" stroke-width="5"/>' +
        '<path d="M22 76 l14 -12 l14 12 l14 -12 l14 12 l14 -12 l12 10" fill="none" stroke="#ffc94a" stroke-width="6" stroke-linejoin="round"/>' +
        '<path class="fissure f1" d="M60 22 l-6 18 l10 10 l-8 16" fill="none" stroke="#1b1f3b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path class="fissure f2" d="M30 110 l14 -10 l6 12 l14 -14 l10 10 l14 -8" fill="none" stroke="#1b1f3b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      bete.append(dessinDe(c, 'ecl'));
      texte.textContent = c.chroma ? '✨ Chromatique !' : special.nouvelle ? 'Nouvelle espèce !' : 'Éclosion !';
      scene.append(el('div', 'rayons'), oeuf, bete, el('div', 'eclair'));
      z.append(scene, texte, el('p', 'info', 'Touche pour continuer'));
      document.body.append(z);
      const duree = reduit() ? 500 : 2900;
      requestAnimationFrame(() => z.classList.add('joue'));
      setTimeout(() => son('eclosion'), reduit() ? 0 : 1750);
      let parti = false;
      const finir = () => { if (parti) return; parti = true; z.classList.add('sort'); setTimeout(() => { z.remove(); fin(); }, 220); };
      setTimeout(() => z.classList.add('pret'), duree);
      z.addEventListener('click', () => { if (z.classList.contains('pret') || reduit()) finir(); else { z.classList.add('pret', 'vite'); } });
      setTimeout(finir, duree + 2600);
    });
  }

  async function faireEclore(k) {
    const r = P.eclore(profil, k, Date.now());
    if (r.erreur) { toast(r.erreur); return; }
    enregistrerPartie(r.profil);
    vibrer(20);
    afficherLabo(); afficherCarnet();
    await animerEclosion(r.creature, { nouvelle: !!r.nouvelleEspece });
    if (r.nouvelleEspece || r.nouvelles.length || r.creature.chroma || r.mythique) feter('decouverte');
    const entete = el('div');
    if (r.mythique) entete.append(el('p', 'revelation mythique-titre', '🌟 Génimal mythique éveillé : ' + r.mythique.nom + ' !'), el('p', 'info centre-txt', r.mythique.texte));
    entete.append(el('p', 'revelation', 'Éclosion !'), heritage(r.creature));
    (P.debloque(profil, 'genesCaches') ? r.revelations || [] : []).forEach(x => entete.append(el('p', 'revelation-gene', '🧬 Gène caché révélé chez ' + nomParent(x.id) + ' : ' + x.gene)));
    r.nouvelles.forEach(id => { const s = C.SYNERGIES.find(x => x.id === id); entete.append(el('p', 'revelation', 'Nouvelle synergie : ' + s.nom)); });
    if (r.nouvelleEspece) entete.append(baptiser(r.nouvelleEspece));
    if (r.nouvelleEspece && !P.estFondatrice(r.nouvelleEspece) && S.relie(joueur))
      S.poster({ creer: { cle: r.nouvelleEspece, code: r.creature.code, niveau: r.creature.niveau } }).then(x => { if (x && x.especes) { especesPartagees = x.especes; memoriserEspeces(); } });
    montrerCreature(r.creature, entete);
  }

  // Ce que le bébé tient de chaque parent (parties visibles et élément)
  function heritage(c) {
    const z = el('div'), codes = c.codesParents;
    if (!codes || codes.length !== 2) return z;
    const f = G.lire(c.code), fa = G.lire(codes[0]), fb = G.lire(codes[1]), noms = (c.parents || []).map(nomParent);
    const cle = f.espece.cle;
    z.append(el('p', 'verdict-espece', cle === fa.espece.cle ? 'Même espèce que ' + noms[0] + ', mais un génome à lui' : cle === fb.espece.cle ? 'Même espèce que ' + noms[1] + ', mais un génome à lui' : 'Une espèce différente de ses deux parents'));
    const genes = code => { const t = []; for (let i = 0; i < 28; i += 2) t.push(+code.slice(i, i + 2)); return t; };
    const ge = genes(c.code), ga = genes(codes[0]), gb = genes(codes[1]), d = v => Math.floor(v / 10);
    const pareil = (x, y, i) => i < 2 ? d(x) === d(y) : (x === 0) === (y === 0) && (x === 0 || d(x) === d(y));
    const cotes = [[], []];
    [[0, 'corps'], [1, 'tête'], [2, 'queue'], [3, 'pattes'], [4, 'ailes']].forEach(([i, nom]) => {
      const texte = i >= 2 && ge[i] === 0 ? 'sans ' + nom : nom;
      if (pareil(ge[i], ga[i], i)) cotes[0].push(texte);
      if (pareil(ge[i], gb[i], i)) cotes[1].push(texte);
    });
    if (f.element === fa.element) cotes[0].push(f.element); if (f.element === fb.element) cotes[1].push(f.element);
    const h = el('div', 'heritage');
    ['a', 'b'].forEach((k, i) => {
      const cote = el('div', 'cote ' + k), puces = el('div', 'puces');
      cotes[i].forEach(t => puces.append(el('span', '', t)));
      if (!cotes[i].length) puces.append(el('span', '', 'rien de visible'));
      cote.append(el('div', 't', 'De ' + (noms[i] || (i ? 'B' : 'A'))), puces); h.append(cote);
    });
    z.append(h);
    return z;
  }

  // Nouvelle espèce : son nom est généré automatiquement
  function baptiser() {
    const z = el('div');
    z.append(el('p', 'mutation', 'Nouvelle espèce dans ton bestiaire !'));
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
  // Lignée = corps + tête + élément ; 4 variantes : avec ou sans queue, avec ou sans ailes
  let filtreElement = 'tous';
  const VARIANTES = [['q', 'n'], ['q', 'a'], ['n', 'n'], ['n', 'a']];
  const baseDe = cle => cle.split('-').slice(0, 3).join('-');
  // Un dessin pour chaque espèce connue : une de mes créatures, sinon la fondatrice, sinon l'espèce partagée
  function codesParEspece() {
    const m = {};
    C.FONDATRICES.forEach(f => { m[G.lire(f.code).espece.cle] = f.code; });
    Object.keys(especesPartagees).forEach(k => { if (especesPartagees[k].code) m[k] = especesPartagees[k].code; });
    Object.keys(profil.creees || {}).forEach(k => { m[k] = profil.creees[k].code; });
    profil.creatures.forEach(c => { m[G.lire(c.code).espece.cle] = c.code; });
    return m;
  }
  function afficherBestiaire() {
    if (!profil) return;
    const connues = (profil.especes || []).filter(G.cleValide);
    const fond = C.FONDATRICES.map(f => ({ f, cle: G.lire(f.code).espece.cle }));
    const vues = fond.filter(x => connues.indexOf(x.cle) >= 0).length;
    $('nb-fondatrices').textContent = vues + ' / 40 fondatrices';
    $('nb-hybrides').textContent = connues.length + ' / 1 600 espèces';
    $('progres-bestiaire').style.transform = 'scaleX(' + vues / 40 + ')';
    $('progres-especes').style.transform = 'scaleX(' + Math.min(1, connues.length / 1600 * 10) + ')'; // échelle × 10 pour voir les débuts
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
        montrerLignee(baseDe(x.cle));
      }));
    });

    // Mes lignées
    const fe = $('filtres-element'); fe.innerHTML = '';
    [['tous', 'Toutes'], ['feu', 'Feu'], ['eau', 'Eau'], ['plante', 'Plante'], ['neutre', 'Neutre']].forEach(([id, nom]) => {
      const b = el('button', id === filtreElement ? 'actif' : '', nom);
      b.addEventListener('click', () => { filtreElement = id; afficherBestiaire(); });
      fe.append(b);
    });
    const bases = {};
    connues.forEach(cle => { const b = baseDe(cle); (bases[b] = bases[b] || []).push(cle); });
    const codes = codesParEspece();
    const liste = Object.keys(bases).filter(b => filtreElement === 'tous' || b.split('-')[2] === filtreElement)
      .sort((x, y) => bases[y].length - bases[x].length || G.nomBase(x).localeCompare(G.nomBase(y), 'fr'));
    const h = $('grille-hybrides'); h.innerHTML = '';
    $('aide-hybrides').textContent = Object.keys(bases).length
      ? 'Une lignée = un corps, une tête et un élément. Chacune a 4 variantes : avec ou sans queue, avec ou sans ailes.'
      : 'Capture ou croise des génimaux pour remplir tes lignées.';
    if (!liste.length && Object.keys(bases).length) h.append(el('p', 'info', 'Aucune lignée de cet élément pour l\'instant.'));
    liste.forEach((b, i) => {
      const cles = bases[b], code = codes[cles[cles.length - 1]];
      if (!code) return;
      const carte = el('button', 'lignee'), barres = el('div', 'pastilles4');
      VARIANTES.forEach(([q, a]) => { const i2 = el('i'); if (cles.indexOf(b + '-' + q + '-' + a) >= 0) i2.className = 'ok'; barres.append(i2); });
      carte.append(svgEl(code, 'li' + i), el('div', 't', G.nomBase(b)), el('div', 's', cles.length + ' / 4 variantes'), barres);
      carte.addEventListener('click', () => montrerLignee(b));
      h.append(carte);
    });
  }

  // Les 4 variantes d'une lignée : celles obtenues, et celles qui restent à trouver
  function montrerLignee(base) {
    const codes = codesParEspece(), connues = profil.especes || [];
    const exemple = Object.keys(codes).filter(k => baseDe(k) === base).map(k => codes[k])[0];
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', 'Lignée ' + G.nomBase(base)));
      const carte = el('div', 'carte');
      VARIANTES.forEach(([q, a], i) => {
        const cle = base + '-' + q + '-' + a, connue = connues.indexOf(cle) >= 0, code = codes[cle] || exemple;
        const l = el('button', 'variante' + (connue ? '' : ' inconnue')), t = el('div');
        t.append(el('div', 't', nomEspece(cle) || G.nomCommun(cle)), el('div', 's', connue ? G.lire(code).espece.nom : 'Pas encore obtenue'));
        l.append(svgEl(code, 'va' + i), t);
        l.addEventListener('click', () => {
          if (!connue) { toast('Croise un génimal de cette lignée avec un autre ' + (a === 'a' ? 'qui a des ailes' : 'sans ailes') + (q === 'q' ? ' et une queue.' : ' et sans queue.')); return; }
          const c = profil.creatures.slice().reverse().find(x => G.lire(x.code).espece.cle === cle);
          montrerCreature(c || { code });
        });
        carte.append(l);
      });
      f.append(carte);
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }

  // Arbre de famille : une créature au centre, ses parents et grands-parents au-dessus, ses enfants dessous.
  // Toucher une créature la met au centre ; « Retour » revient à la précédente. Lisible même avec 200 créatures.
  function montrerArbre(idDepart) {
    const liste = profil.creatures, parId = {};
    liste.forEach(c => { parId[c.id] = c; });
    const enfantsDe = id => liste.filter(c => (c.parents || []).indexOf(id) >= 0);
    const nbDescendants = id => { const vu = new Set(), f = x => enfantsDe(x).forEach(c => { if (!vu.has(c.id)) { vu.add(c.id); f(c.id); } }); f(id); return vu.size; };
    // Les deux parents d'une créature : dans la collection, sinon le génome gardé à l'éclosion
    const parentsDe = c => !c || !c.parents ? [] : c.parents.map((pid, k) => parId[pid]
      ? { c: parId[pid] }
      : { code: c.codesParents && c.codesParents[k], nom: nomParent(pid), etiquette: String(pid).indexOf('pret:') === 0 ? 'génome prêté' : 'plus dans ta collection' });
    const hybrides = liste.filter(c => c.parents);
    let courant = parId[idDepart] || hybrides[hybrides.length - 1] || liste[liste.length - 1];
    const pile = [];
    let recherche = '';

    ouvrirModale(f => {
      const tete = el('div', 'famille-tete');
      tete.append(el('h2', 'sous-titre', 'Arbre de famille'));
      const ensemble = el('button', 'mini-bouton', 'Vue d\'ensemble');
      ensemble.addEventListener('click', montrerArbreComplet);
      tete.append(ensemble);
      const champ = el('input'); champ.type = 'search'; champ.placeholder = 'Chercher un génimal'; champ.setAttribute('aria-label', 'Chercher un génimal');
      const bande = el('div', 'famille-bande'), scene = el('div', 'pedigree'), bas = el('div', 'famille-bas');
      f.append(tete, champ, bande, scene, bas);
      const fermer = el('button', 'bouton second', 'Fermer'); fermer.addEventListener('click', fermerModale); f.append(fermer);
      champ.addEventListener('input', () => { recherche = champ.value.trim().toLowerCase(); dessinerBande(); });

      // Bande de choix : les plus hauts niveaux d'abord, puis les plus récentes
      function dessinerBande() {
        bande.innerHTML = '';
        const tri = liste.map((c, i) => ({ c, i })).sort((a, b) => (b.c.niveau || 1) - (a.c.niveau || 1) || b.i - a.i).map(x => x.c)
          .filter(c => !recherche || nomDe(c.code, c.surnom).toLowerCase().indexOf(recherche) >= 0 || G.lire(c.code).espece.nom.toLowerCase().indexOf(recherche) >= 0);
        if (!tri.length) bande.append(el('p', 'info', 'Aucun génimal ne correspond.'));
        tri.slice(0, 60).forEach(c => {
          const b = el('button', 'puce-creature' + (c === courant ? ' actif' : ''));
          b.append(dessinDe(c, 'fb' + c.id.replace(/\W/g, '')), el('span', 'n', nomDe(c.code, c.surnom)), el('span', 'niv', 'Niv. ' + (c.niveau || 1)));
          b.addEventListener('click', () => aller(c));
          bande.append(b);
        });
        const actif = bande.querySelector('.actif'); if (actif) actif.scrollIntoView({ inline: 'center', block: 'nearest' });
      }
      function aller(c, sansPile) {
        if (!c || c === courant) return;
        if (!sansPile) pile.push(courant);
        courant = c; vibrer(8); dessiner();
      }
      // Une case : créature de la collection (touchable), génome sans créature, ou case vide
      function caseFamille(x, taille, cote) {
        const b = el(x && x.c ? 'button' : 'div', 'noeud-p ' + taille + (cote ? ' ' + cote : '') + (x ? '' : ' vide'));
        if (!x) { b.append(el('span', 'n', '?')); return b; }
        const code = x.c ? x.c.code : x.code;
        if (code) b.append(svgEl(code, 'nf' + Math.random().toString(36).slice(2, 8)));
        b.append(el('span', 'n', x.c ? nomDe(x.c.code, x.c.surnom) : x.nom));
        if (!x.c) b.append(el('span', 'etq', x.etiquette));
        else b.addEventListener('click', () => aller(x.c));
        return b;
      }
      function dessiner() {
        dessinerBande();
        scene.innerHTML = ''; scene.classList.remove('entre'); void scene.offsetWidth; scene.classList.add('entre');
        const parents = parentsDe(courant), liens = [];
        // Grands-parents (seulement si un parent en a)
        const gp = parents.map(p => p && p.c ? parentsDe(p.c) : []);
        if (gp.some(x => x.length)) {
          scene.append(el('p', 'gen', 'Grands-parents'));
          const r = el('div', 'fam quatre');
          gp.forEach((paire, i) => {
            if (!paire.length) { // parent sans parents connus : une seule case, plus parlante que deux « ? »
              const p = parents[i] && parents[i].c, cs = el('div', 'noeud-p vide double');
              cs.append(el('span', 'etq', p && p.origine === 'capture' ? 'capturé dans la nature' : 'génimal de départ'));
              r.append(cs); return;
            }
            [0, 1].forEach(k => { const cs = caseFamille(paire[k] || null, 'petit', k ? 'b' : 'a'); cs.dataset.vers = 'p' + i; r.append(cs); });
          });
          scene.append(r);
        }
        if (parents.length) {
          scene.append(el('p', 'gen', 'Parents'));
          const r = el('div', 'fam deux');
          parents.forEach((p, i) => { const cs = caseFamille(p, 'moyen', i ? 'b' : 'a'); cs.dataset.id = 'p' + i; cs.dataset.vers = 'centre'; r.append(cs); });
          scene.append(r);
        } else scene.append(el('p', 'gen', courant.origine === 'capture' ? 'Capturé dans la nature : pas de parents connus' : 'Génimal de départ : pas de parents connus'));
        // Au centre
        const centre = el('div', 'centre-famille'); centre.dataset.id = 'centre';
        const fc = G.lire(courant.code), nd = nbDescendants(courant.id);
        const txt = el('div', 'txt');
        txt.append(el('div', 't', nomDe(courant.code, courant.surnom)), el('div', 'latin', fc.espece.nom),
          el('div', 's', 'Niveau ' + (courant.niveau || 1) + (nd ? ' · ' + H.compter(nd, 'descendant') : '')));
        const fiche = el('button', 'mini-bouton', 'Fiche'); fiche.addEventListener('click', () => montrerCreature(courant));
        txt.append(fiche);
        centre.append(svgEl(courant.code, 'fc'), txt);
        scene.append(centre);
        // Enfants
        const enfants = enfantsDe(courant.id);
        scene.append(el('p', 'gen', enfants.length ? H.compter(enfants.length, 'enfant') : 'Pas encore d\'enfant'));
        if (enfants.length) {
          const r = el('div', 'fam enfants');
          enfants.forEach(c => { const cs = caseFamille({ c }, 'moyen', c.parents[0] === courant.id ? 'a' : 'b'); cs.dataset.depuis = 'centre'; r.append(cs); });
          scene.append(r);
        } else if (!courant.utilisee) scene.append(el('p', 'info centre-txt', 'Croise-le au labo pour lui donner des enfants.'));
        // Retour
        bas.innerHTML = '';
        if (pile.length) {
          const prec = pile[pile.length - 1], retour = el('button', 'bouton second', '← Retour à ' + nomDe(prec.code, prec.surnom));
          retour.addEventListener('click', () => { aller(pile.pop(), true); });
          bas.append(retour);
        }
        requestAnimationFrame(() => traits(scene));
      }
      // Traits entre les générations (vert : parent A, rose : parent B)
      function traits(z) {
        const old = z.querySelector('svg.traits'); if (old) old.remove();
        const r0 = z.getBoundingClientRect(), pts = el => { const r = el.getBoundingClientRect(); return { x: r.left - r0.left + r.width / 2, haut: r.top - r0.top, bas: r.bottom - r0.top }; };
        let d = '';
        const ligne = (a, b, coul) => { const m = (a.bas + b.haut) / 2; d += '<path d="M' + a.x + ' ' + a.bas + ' C' + a.x + ' ' + m + ' ' + b.x + ' ' + m + ' ' + b.x + ' ' + b.haut + '" stroke="' + coul + '" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.8"/>'; };
        const couleur = n => n.classList.contains('b') ? '#ff5fa2' : '#b6f23c';
        z.querySelectorAll('[data-vers]').forEach(n => { const cible = z.querySelector('[data-id="' + n.dataset.vers + '"]'); if (cible && !n.classList.contains('vide')) ligne(pts(n), pts(cible), couleur(n)); });
        const centre = z.querySelector('[data-id="centre"]');
        z.querySelectorAll('[data-depuis]').forEach(n => ligne(pts(centre), pts(n), couleur(n)));
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'traits'); svg.setAttribute('width', r0.width); svg.setAttribute('height', z.scrollHeight);
        svg.innerHTML = d; z.prepend(svg);
      }
      dessiner();
    });
  }

  // Vue d'ensemble : une colonne par niveau, les enfants reliés à leurs deux parents.
  // Seules les créatures qui ont des parents ou des enfants y figurent.
  // Glisser pour se déplacer, pincer (ou les boutons) pour zoomer, toucher une créature pour voir sa famille.
  function montrerArbreComplet() {
    const toutes = profil.creatures, croisees = new Set();
    toutes.forEach(c => { if (c.parents) { croisees.add(c.id); c.parents.forEach(p => croisees.add(p)); } });
    const liste = toutes.filter(c => croisees.has(c.id)), masquees = toutes.length - liste.length, parId = {};
    liste.forEach(c => { parId[c.id] = c; });
    const cols = [];
    liste.forEach(c => { const n = (c.niveau || 1) - 1; (cols[n] = cols[n] || []).push(c); });
    for (let i = 0; i < cols.length; i++) cols[i] = cols[i] || [];
    const W = 112, HN = 136, GX = 70, GY = 16, pos = {};
    const moyenne = c => { const ys = (c.parents || []).map(id => pos[id]).filter(Boolean).map(p => p.y); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 1e9; };
    cols.forEach((col, x) => {
      if (x > 0) col.sort((p, q) => moyenne(p) - moyenne(q)); // chaque enfant près de ses parents
      col.forEach((c, y) => { pos[c.id] = { x: 24 + x * (W + GX), y: 44 + y * (HN + GY) }; });
    });
    const largeur = 48 + cols.length * (W + GX) - GX, hauteur = 60 + Math.max(1, ...cols.map(c => c.length)) * (HN + GY);
    const echapper = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const lignes = nom => { // nom sur deux lignes au plus
      const mots = nom.split(' '), l = ['', ''];
      mots.forEach(m => { const k = l[0] && (l[0] + ' ' + m).length > 14 ? 1 : 0; if (k === 0 && !l[1]) l[0] = l[0] ? l[0] + ' ' + m : m; else l[1] = l[1] ? l[1] + ' ' + m : m; });
      if (l[1].length > 15) l[1] = l[1].slice(0, 14) + '…';
      return l;
    };
    let svg = '';
    cols.forEach((col, x) => { svg += '<text x="' + (24 + x * (W + GX) + W / 2) + '" y="24" text-anchor="middle" font-size="12" font-weight="900" fill="#a4abd6" letter-spacing="1">NIVEAU ' + (x + 1) + '</text>'; });
    liste.forEach(c => (c.parents || []).forEach((pid, k) => {
      const a = pos[pid], b = pos[c.id]; if (!a || !b) return;
      const x1 = a.x + W, y1 = a.y + HN / 2, x2 = b.x, y2 = b.y + HN / 2, m = (x1 + x2) / 2;
      svg += '<path class="lien" data-de="' + pid + '" data-a="' + c.id + '" d="M' + x1 + ' ' + y1 + ' C' + m + ' ' + y1 + ' ' + m + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" fill="none" stroke="' + (k ? '#ff5fa2' : '#b6f23c') + '" stroke-opacity="0.75" stroke-width="3" stroke-linecap="round"/>';
    }));
    liste.forEach(c => {
      const p = pos[c.id], [l1, l2] = lignes(nomDe(c.code, c.surnom));
      const dessin = D.svg(c.code, { id: 'ar' + c.id.replace(/\W/g, '') }).replace('<svg ', '<svg x="8" y="2" width="96" height="96" ');
      svg += '<g class="noeud" data-id="' + c.id + '" transform="translate(' + p.x + ' ' + p.y + ')"><rect width="' + W + '" height="' + HN + '" rx="16" fill="#252c52"/>' +
        '<rect class="cadre" width="' + W + '" height="' + HN + '" rx="16" fill="none" stroke="transparent" stroke-width="3"/>' + dessin +
        '<text x="' + W / 2 + '" y="112" text-anchor="middle" font-size="11.5" font-weight="800" fill="#f1f3ff">' + echapper(l1) + '</text>' +
        (l2 ? '<text x="' + W / 2 + '" y="126" text-anchor="middle" font-size="11.5" font-weight="800" fill="#f1f3ff">' + echapper(l2) + '</text>' : '') + '</g>';
    });

    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', 'Vue d\'ensemble'));
      if (masquees) f.append(el('p', 'info', H.compter(masquees, 'génimal jamais croisé masqué', 'génimaux jamais croisés masqués') + '.'));
      const outils = el('div', 'arbre-outils');
      const moins = el('button', '', '−'), plus = el('button', '', '+'), ajuster = el('button', '', '⤢');
      moins.setAttribute('aria-label', 'Dézoomer'); plus.setAttribute('aria-label', 'Zoomer'); ajuster.setAttribute('aria-label', 'Tout voir');
      outils.append(moins, plus, ajuster, el('p', 'info', cols.length > 1 ? 'Vert : parent A · rose : parent B' : 'Croise tes génimaux pour faire pousser l\'arbre'));
      const vue = el('div', 'arbre-vue');
      vue.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + largeur + '" height="' + hauteur + '"><g class="monde">' + svg + '</g></svg>';
      const monde = vue.querySelector('.monde'), info = el('div', 'arbre-carte');
      info.append(el('p', 'info', 'Touche un génimal pour voir ses parents et ses enfants.'));
      f.append(outils, vue, info);
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);

      // Vue : déplacement et zoom
      let s = 1, tx = 0, ty = 0;
      const appliquer = () => monde.setAttribute('transform', 'translate(' + tx + ' ' + ty + ') scale(' + s + ')');
      const borne = v => Math.max(0.25, Math.min(2.5, v));
      function zoomer(facteur, cx, cy) { const n = borne(s * facteur); tx = cx - (cx - tx) * n / s; ty = cy - (cy - ty) * n / s; s = n; appliquer(); }
      function toutVoir() {
        const r = vue.getBoundingClientRect();
        s = borne(Math.min(r.width / largeur, r.height / hauteur, 1));
        tx = (r.width - largeur * s) / 2; ty = Math.max(0, (r.height - hauteur * s) / 2); appliquer();
      }
      requestAnimationFrame(toutVoir);
      moins.addEventListener('click', () => { const r = vue.getBoundingClientRect(); zoomer(0.8, r.width / 2, r.height / 2); });
      plus.addEventListener('click', () => { const r = vue.getBoundingClientRect(); zoomer(1.25, r.width / 2, r.height / 2); });
      ajuster.addEventListener('click', toutVoir);
      const doigts = new Map(); let depart = null, ecart = 0, bouge = 0;
      const local = e => { const r = vue.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      vue.addEventListener('pointerdown', e => {
        vue.setPointerCapture(e.pointerId); doigts.set(e.pointerId, local(e));
        if (doigts.size === 1) { depart = local(e); bouge = 0; }
        if (doigts.size === 2) { const [a, b2] = [...doigts.values()]; ecart = Math.hypot(a.x - b2.x, a.y - b2.y); }
      });
      vue.addEventListener('pointermove', e => {
        if (!doigts.has(e.pointerId)) return;
        const avant = doigts.get(e.pointerId), p = local(e); doigts.set(e.pointerId, p);
        if (doigts.size === 1) { tx += p.x - avant.x; ty += p.y - avant.y; bouge += Math.abs(p.x - avant.x) + Math.abs(p.y - avant.y); appliquer(); }
        else if (doigts.size === 2) {
          const [a, b2] = [...doigts.values()], d = Math.hypot(a.x - b2.x, a.y - b2.y);
          if (ecart) zoomer(d / ecart, (a.x + b2.x) / 2, (a.y + b2.y) / 2);
          ecart = d; bouge = 99;
        }
      });
      const fin = e => {
        const unSeul = doigts.size === 1; doigts.delete(e.pointerId);
        if (unSeul && bouge < 8 && e.type === 'pointerup') {
          const cible = document.elementFromPoint(e.clientX, e.clientY), g = cible && cible.closest('.noeud');
          choisirNoeud(g ? g.dataset.id : null);
        }
        if (doigts.size < 2) ecart = 0;
      };
      vue.addEventListener('pointerup', fin); vue.addEventListener('pointercancel', fin);
      vue.addEventListener('wheel', e => { e.preventDefault(); const p = local(e); zoomer(e.deltaY < 0 ? 1.12 : 0.89, p.x, p.y); }, { passive: false });

      // Famille d'une créature : ses ancêtres et ses descendants
      function choisirNoeud(id) {
        vue.querySelectorAll('.lie').forEach(x => x.classList.remove('lie'));
        vue.querySelectorAll('.cadre').forEach(x => x.setAttribute('stroke', 'transparent'));
        if (!id || !parId[id]) { vue.classList.remove('focus'); info.innerHTML = ''; info.append(el('p', 'info', 'Touche un génimal pour voir ses parents et ses enfants.')); return; }
        const famille = new Set([id]);
        const monter = x => (parId[x] && parId[x].parents || []).forEach(p => { if (!famille.has(p)) { famille.add(p); monter(p); } });
        const descendre = x => liste.forEach(c => { if ((c.parents || []).indexOf(x) >= 0 && !famille.has(c.id)) { famille.add(c.id); descendre(c.id); } });
        monter(id); descendre(id);
        vue.classList.add('focus');
        vue.querySelectorAll('.noeud').forEach(g => { if (famille.has(g.dataset.id)) g.classList.add('lie'); });
        vue.querySelectorAll('.lien').forEach(l => { if (famille.has(l.dataset.de) && famille.has(l.dataset.a)) l.classList.add('lie'); });
        const g = vue.querySelector('.noeud[data-id="' + id + '"] .cadre'); if (g) g.setAttribute('stroke', '#ffc94a');
        const c = parId[id], enfants = liste.filter(x => (x.parents || []).indexOf(id) >= 0).length;
        info.innerHTML = '';
        const corps = el('div', 'corps-a'), voir = el('button', 'mini-bouton', 'Fiche');
        corps.append(el('div', 't', nomDe(c.code, c.surnom)), el('div', 's', 'Niveau ' + (c.niveau || 1) + ' · ' + (c.parents ? 'né de ' + c.parents.map(nomParent).join(' × ') : 'sauvage ou de départ') + (enfants ? ' · ' + H.compter(enfants, 'enfant') : '')));
        voir.textContent = 'Famille';
        voir.addEventListener('click', () => montrerArbre(c.id));
        info.append(svgEl(c.code, 'ai'), corps, voir);
      }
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
      if (c) b.append(dessinDe(c, champ + k), el('div', 'n', nomDe(c.code, c.surnom)), el('div', 'n puissance', '⚡ ' + B.puissance(c.code, P.rang(c.xp)))); else b.append(el('div', '', '+ Choisir'));
      b.addEventListener('click', () => choisirPour(champ, k));
      z.append(b);
    }
  }
  function choisirPour(champ, k) {
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', champ === 'defense' ? 'Génimal de défense ' + (k + 1) : 'Génimal ' + (k + 1) + ' de ton équipe'));
      const g = el('div', 'choix-grille');
      profil.creatures.slice().reverse().forEach(c => {
        const b = el('button', (profil[champ] || []).indexOf(c.id) >= 0 ? 'choisi' : '');
        const st = B.stats(c.code);
        b.append(dessinDe(c, 'ch' + c.id), el('div', 'n', nomDe(c.code, c.surnom)), el('div', 'n', st.element + ' · ' + P.progression(c).nom + ' · ⚡ ' + B.puissance(c.code, P.rang(c.xp))));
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

  // Meilleure équipe : propositions de l'appli, ou équipe tenue à jour automatiquement
  function puissanceEquipe(ids) { return ids.reduce((s, id) => { const c = profil.creatures.find(x => x.id === id); return s + (c ? B.puissance(c.code, P.rang(c.xp)) : 0); }, 0); }
  function proposerEquipe(champ) {
    const props = P.equipesProposees(profil), actuels = (profil[champ] || []).slice().sort().join();
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', champ === 'defense' ? '✨ Meilleure défense' : '✨ Meilleure équipe'));
      f.append(el('p', 'info', 'Ton équipe actuelle : ⚡ ' + puissanceEquipe(profil[champ] || []) + '. La puissance tient compte des PV, de l\'attaque, de la vitesse et du rang.'));
      if (!props.length) f.append(el('p', 'info', 'Il te faut d\'abord des génimaux !'));
      props.forEach((pr, i) => {
        const z = el('div', 'proposition' + (pr.ids.slice().sort().join() === actuels ? ' actuelle' : '')), tete = el('div', 'tete'), mini = el('div', 'mini3');
        tete.append(el('span', 't', pr.nom), el('span', 'f', '⚡ ' + pr.puissance));
        pr.ids.forEach((id, k) => { const c = profil.creatures.find(x => x.id === id); const d = el('div'); d.append(dessinDe(c, 'pr' + i + k), el('div', '', nomDe(c.code, c.surnom))); mini.append(d); });
        const b = el('button', 'bouton' + (i ? ' second' : ''), pr.ids.slice().sort().join() === actuels ? 'C\'est ton équipe' : 'Choisir cette équipe');
        b.disabled = pr.ids.slice().sort().join() === actuels;
        b.addEventListener('click', () => { vibrer(8); enregistrerPartie(P.choisirEquipe(profil, champ, pr.ids)); fermerModale(); afficherCombats(); toast('Équipe mise à jour !'); });
        z.append(tete, el('div', 's', pr.texte), mini, b); f.append(z);
      });
      if (champ === 'equipe') {
        const l = el('label', 'interrupteur'), cb = el('input');
        cb.type = 'checkbox'; cb.checked = !!(profil.reglages && profil.reglages.equipeAuto);
        l.append(el('span', '', 'Automatique : toujours mes 3 plus forts'), cb);
        cb.addEventListener('change', () => {
          let q = Object.assign({}, profil, { reglages: Object.assign({}, profil.reglages, { equipeAuto: cb.checked }) });
          enregistrerPartie(q); fermerModale(); afficherCombats();
          toast(cb.checked ? 'Ton équipe suivra tes 3 génimaux les plus forts.' : 'Équipe automatique arrêtée.');
        });
        f.append(l);
      }
      const fe = el('button', 'bouton second', 'Fermer'); fe.addEventListener('click', fermerModale); f.append(fe);
    });
  }
  $('meilleure-equipe').addEventListener('click', () => proposerEquipe('equipe'));
  $('meilleure-defense').addEventListener('click', () => proposerEquipe('defense'));

  // ---------- Duels en famille ----------
  // Chaque téléphone rejoue le combat à partir des deux équipes, d'une graine commune et des coups gardés par le script.
  let duelsCache = null, duelsCharge = 0;
  const monCamp = d => d.de === joueur ? 0 : 1;
  const aMoiDeJouer = d => {
    if (d.etat !== 'encours') return false;
    const e = moteurDuel(d); for (const c of d.coups) appliquerCoup(e, c);
    const a = B.actif(e); return !!a && a.camp === monCamp(d);
  };
  function moteurDuel(d) {
    return B.creer(d.equipeA.map(c => c.code), d.equipeB.map(c => c.code), { nuit: d.nuit, rand: X.graine(d.graine),
      nomsA: d.equipeA.map(c => c.nom), nomsB: d.equipeB.map(c => c.nom), rangsA: d.equipeA.map(c => c.rang), rangsB: d.equipeB.map(c => c.rang) });
  }
  function appliquerCoup(e, c) { return c.type === 'objet' ? B.utiliserObjet(e, c.id, c.k) : B.attaquer(e, c.k, c.id); }
  function monEquipeDuel() {
    return profil.equipe.map(id => profil.creatures.find(x => x.id === id)).filter(Boolean).map(c => ({ code: c.code, rang: P.rang(c.xp), nom: nomDe(c.code, c.surnom) }));
  }
  async function afficherDuels(forcer) {
    const z = $('duels'); if (!z) return;
    if (!S.relie(joueur)) { z.innerHTML = ''; z.append(el('p', 'info', 'Relie la sauvegarde commune (Carnet, onglet Réglages) pour défier Marion, Priam ou Mathieu.')); return; }
    if (forcer || !duelsCache || Date.now() - duelsCharge > 5000) {
      if (!duelsCache) { z.innerHTML = ''; z.append(el('p', 'info', 'Chargement…')); }
      const r = await S.duels(); duelsCharge = Date.now();
      if (!r) { z.innerHTML = ''; z.append(el('p', 'info', 'Duels indisponibles : vérifie ta connexion, ou mets à jour le script de sauvegarde (version 6).')); return; }
      duelsCache = r;
    }
    z.innerHTML = '';
    const duels = (duelsCache.duels || []).slice().sort((a, b) => b.maj - a.maj), autres = H.JOUEURS.filter(j => j.id !== joueur);
    // Résultats pas encore vus : récompense une fois
    duels.filter(d => d.etat === 'fini').forEach(d => {
      if ((profil.duelsVus || []).indexOf(d.id) >= 0) return;
      const gagne = d.gagnant === monCamp(d);
      const q = P.completer(profil); q.duelsVus = (q.duelsVus || []).concat([d.id]).slice(-80);
      q.adn = (q.adn || 0) + (gagne ? 20 : 5); q.adnTotal = (q.adnTotal || 0) + (gagne ? 20 : 5);
      enregistrerPartie(q);
    });
    duels.filter(d => d.etat === 'propose' || d.etat === 'encours' || (d.etat === 'fini' && Date.now() - d.maj < 3 * 864e5)).forEach(d => {
      const autre = d.de === joueur ? d.a : d.de, l = el('div', 'duel-ligne'), t = el('div', 't');
      let b = null, b2 = null;
      if (d.etat === 'propose' && d.a === joueur) {
        t.append(document.createTextNode(nomJoueur(autre) + ' te défie !'), el('span', 's', 'Accepte avec ton équipe actuelle'));
        b = el('button', 'mini-bouton', 'Accepter'); b.addEventListener('click', () => repondreDuel(d, 'accepter'));
        b2 = el('button', 'mini-bouton second', 'Refuser'); b2.addEventListener('click', () => repondreDuel(d, 'refuser'));
      } else if (d.etat === 'propose') {
        t.append(document.createTextNode('Défi envoyé à ' + nomJoueur(autre)), el('span', 's', 'En attente de sa réponse'));
        b = el('button', 'mini-bouton second', 'Annuler'); b.addEventListener('click', () => repondreDuel(d, 'annuler'));
      } else if (d.etat === 'encours') {
        const moi = aMoiDeJouer(d);
        t.append(document.createTextNode('Duel contre ' + nomJoueur(autre)));
        if (moi) t.append(el('span', 'a-toi', 'À toi'));
        t.append(el('span', 's', H.compter(d.coups.length, 'coup joué', 'coups joués')));
        b = el('button', 'mini-bouton', moi ? 'Jouer' : 'Voir'); b.addEventListener('click', () => ouvrirDuel(d));
        b2 = el('button', 'mini-bouton second', 'Abandonner'); b2.addEventListener('click', () => { if (confirmerUneFois(b2)) repondreDuel(d, 'abandonner'); });
      } else {
        const gagne = d.gagnant === monCamp(d);
        t.append(document.createTextNode((gagne ? '🏆 Victoire contre ' : 'Défaite contre ') + nomJoueur(autre)), el('span', 's', d.abandon ? (d.abandon === joueur ? 'Tu as abandonné' : nomJoueur(d.abandon) + ' a abandonné') : 'Duel terminé'));
      }
      l.append(t); if (b) l.append(b); if (b2) l.append(b2);
      z.append(l);
    });
    // Défier quelqu'un
    autres.forEach(j => {
      if (duels.some(d => (d.etat === 'propose' || d.etat === 'encours') && (d.de === j.id || d.a === j.id))) return;
      const l = el('div', 'duel-ligne'), t = el('div', 't', nomJoueur(j.id));
      const b = el('button', 'mini-bouton', 'Défier'); b.disabled = !profil.equipe.length;
      b.addEventListener('click', async () => {
        b.disabled = true; b.textContent = 'Envoi…';
        const r = await S.poster({ duel: { action: 'proposer', a: j.id, equipe: monEquipeDuel(), nuit: (() => { const h = K.heureParis(); return h >= 20 || h < 7; })() } });
        if (!r || !r.ok) { toast(r && r.erreur === 'deja' ? 'Un défi est déjà en cours.' : 'Défi impossible : vérifie ta connexion ou le script (version 6).'); }
        else toast('Défi envoyé à ' + nomJoueur(j.id) + ' !');
        afficherDuels(true);
      });
      l.append(t, b); z.append(l);
    });
    const cl = duelsCache.classement;
    if (cl) { const c = el('div', 'classement-duels'); H.JOUEURS.forEach(j => { const x = cl[j.id] || { victoires: 0, defaites: 0 }; c.append(el('span', '', nomJoueur(j.id) + ' : ' + x.victoires + ' V · ' + x.defaites + ' D')); }); z.append(c); }
  }
  function confirmerUneFois(b) { if (b.dataset.sur) return true; b.dataset.sur = '1'; b.textContent = 'Sûr ?'; setTimeout(() => { delete b.dataset.sur; b.textContent = 'Abandonner'; }, 3000); return false; }
  async function repondreDuel(d, action) {
    const corps = { action, id: d.id };
    if (action === 'accepter') { if (!profil.equipe.length) { toast('Choisis d\'abord ton équipe.'); return; } corps.equipe = monEquipeDuel(); }
    const r = await S.poster({ duel: corps });
    if (!r || !r.ok) { toast('Action impossible : vérifie ta connexion.'); afficherDuels(true); return; }
    await afficherDuels(true);
    if (action === 'accepter') ouvrirDuel(r.duel);
  }
  function ouvrirDuel(d) {
    const moi = monCamp(d), lui = 1 - moi, autre = d.de === joueur ? d.a : d.de;
    const miens = moi === 0 ? d.equipeA : d.equipeB, siens = moi === 0 ? d.equipeB : d.equipeA;
    let n = 0; // coups déjà appliqués dans ce combat
    lancerCombat(siens.map(c => c.code), siens.map(c => c.nom), {
      titre: 'Duel contre ' + nomJoueur(autre), camp: moi, graine: d.graine, nuit: d.nuit, rangsB: siens.map(c => c.rang), nomAdversaire: nomJoueur(autre),
      equipeA: { codes: miens.map(c => c.code), noms: miens.map(c => c.nom), rangs: miens.map(c => c.rang) },
      dejaJoues: d.coups, surRejoue: () => { n = d.coups.length; },
      surAction: (action) => {
        const k = n++;
        // Envoi répété en cas de coupure : le script ne compte un coup qu'une fois (numéro n)
        const envoyer = async essai => {
          const r = await S.poster({ duel: { action: 'jouer', id: d.id, n: k, camp: moi, coup: action } });
          if (r && r.ok) return;
          if (essai < 6) setTimeout(() => envoyer(essai + 1), 3000 * (essai + 1)); else toast('Ton coup n\'a pas pu être envoyé : rouvre le duel quand tu as du réseau.');
        };
        envoyer(0);
      },
      adversaire: (e, ouvert) => new Promise((res, rej) => {
        let essais = 0;
        const voir = async () => {
          if (!ouvert()) return rej(new Error('fermé')); // le joueur a fermé le combat : on arrête d'attendre
          const x = await S.duel(d.id);
          if (x && x.coups.length > n && x.coups[n].camp === lui) { const c = x.coups[n]; n++; return res(c); }
          if (x && x.etat === 'fini') return res(null);
          if (++essais > 900) return rej(new Error('trop long'));
          setTimeout(voir, 4000);
        };
        voir();
      }),
      surFin: (e, fin, victoire) => {
        S.poster({ duel: { action: 'finir', id: d.id, gagnant: e.gagnant } }).then(() => afficherDuels(true));
        fin.append(el('p', 'info', victoire ? 'Bravo ! +20 ADN.' : 'Pas de chance… +5 ADN pour avoir combattu.'));
      }
    });
  }

  // ---------- Arène à paliers ----------
  function afficherArene() {
    const z = $('arene'); if (!z) return; z.innerHTML = '';
    const maintenant = Date.now(), et = P.etatArene(profil, maintenant), A = C.ARENE;
    const tour = el('div', 'arene-tour');
    for (let i = 1; i <= A.etages; i++) tour.append(el('span', (i < et.etage ? 'fait' : i === et.etage ? 'ici' : '') + (A.boss[i] ? ' boss' : '')));
    if (et.fini) {
      z.append(el('p', 'revelation', '🏆 Arène terminée cette semaine !'), tour, el('p', 'info', 'Elle recommence lundi, avec de nouveaux adversaires.'));
      return;
    }
    const adv = P.adversairesArene(et.etage, maintenant);
    z.append(el('div', 't', 'Étage ' + et.etage + ' sur ' + A.etages + (adv.estBoss ? ' · BOSS' : '')), tour);
    const ligne = el('div', 'arene-adv');
    adv.codes.forEach((c, k) => ligne.append(svgEl(c, 'ar' + k)));
    if (adv.estBoss) ligne.append(el('span', 'boss-tag', adv.noms[0]));
    z.append(ligne);
    const r = A.recompenses[et.etage], txtR = 'Récompense : ' + (8 + 2 * et.etage) + ' ADN' + (r ? Object.keys(r).map(k => ' + ' + (k === 'adn' ? r[k] + ' ADN' : r[k] + ' ' + ({ baie: 'baie' + (r[k] > 1 ? 's' : ''), elixir: 'élixir' + (r[k] > 1 ? 's' : ''), appat: 'appât', serum: 'sérum' })[k])).join('') : '');
    z.append(el('p', 'info', txtR + '. ' + (et.reste ? 'Défaites possibles aujourd\'hui : ' + et.reste + '.' : 'Plus de tentative aujourd\'hui : reviens demain !') + ' Remise à zéro chaque lundi.'));
    const b = el('button', 'bouton', 'Combattre l\'étage ' + et.etage);
    b.disabled = !et.reste || !equipeCodes('equipe').length;
    b.addEventListener('click', () => {
      const etage = et.etage, ids = profil.equipe.slice();
      lancerCombat(adv.codes, adv.noms, { titre: 'Arène · étage ' + etage, rangsB: adv.rangs, boss: adv.boss, renfort: adv.renfort,
        surFin: (e, fin, victoire) => {
          const xp = P.resultatCombat(profil, victoire, jourIci(), Date.now(), false, ids);
          const r2 = P.resultatArene(xp.profil, victoire, etage, Date.now());
          if (r2.erreur) { fin.append(el('p', 'info', r2.erreur)); return; }
          enregistrerPartie(r2.profil);
          if (victoire) {
            const g = r2.gains, morceaux = ['+' + g.adn + ' ADN'];
            if (g.baie) morceaux.push(g.baie + ' 🍓'); if (g.elixir) morceaux.push(g.elixir + ' 🧪'); if (g.serum) morceaux.push(g.serum + ' 💉'); if (g.appat) morceaux.push(g.appat + ' 🍖');
            fin.append(el('p', 'revelation', etage === C.ARENE.etages ? '🏆 Tu as vaincu l\'arène !' : 'Étage ' + etage + ' réussi !'), el('p', 'info', 'Gagné : ' + morceaux.join(', ') + '.'));
          } else fin.append(el('p', 'info', 'Tu restes à l\'étage ' + etage + '. ' + (P.etatArene(r2.profil, Date.now()).reste ? 'Tu peux réessayer.' : 'Plus de tentative aujourd\'hui.')));
          xp.montees.forEach(m => { const c = r2.profil.creatures.find(x => x.id === m.id); if (c) fin.append(el('p', 'revelation', nomDe(c.code, c.surnom) + ' devient ' + m.nom + ' !')); });
        } });
    });
    z.append(b);
  }

  function afficherCombats() {
    if (!profil) return;
    afficherArene();
    afficherDuels();
    $('aide-equipe').textContent = profil.reglages && profil.reglages.equipeAuto ? 'Automatique : tes 3 génimaux les plus forts (✨ pour changer).' : 'Touche une case pour choisir un génimal.';
    if (!profil.equipe.length) profil = P.choisirEquipe(profil, 'equipe', profil.creatures.slice(-3).map(c => c.id)); // équipe proposée au départ
    trio('trio-equipe', 'equipe'); trio('trio-defense', 'defense');
    const jour = jourIci(), adv = B.adversairesDuJour(jour, joueur, equipeCodes('equipe'));
    const z = $('adverses-jour'); z.innerHTML = '';
    adv.forEach((c, k) => { const d = el('div', 'adverse'); d.append(svgEl(c, 'adv' + k), el('div', 'n', nomDe(c))); z.append(d); });
    $('info-jour').textContent = profil.combats.jourGagne === jour ? 'Déjà gagné aujourd\'hui : les combats suivants sont pour l\'entraînement.' : 'Première victoire du jour : un appât en récompense.';
    $('bilan-combats').textContent = H.compter(profil.combats.victoires, 'victoire') + ', ' + H.compter(profil.combats.defaites, 'défaite');
    afficherOmbres();
  }
  async function afficherOmbres() {
    const z = $('ombres');
    if (!S.relie(joueur)) { z.innerHTML = ''; z.append(el('p', 'info', 'Relie la sauvegarde commune (Carnet, onglet Réglages) pour affronter les ombres des autres joueurs.')); return; }
    if (!vitrines) { z.innerHTML = ''; z.append(el('p', 'info', 'Chargement…')); vitrines = await S.autres(); }
    z.innerHTML = '';
    if (!vitrines) { z.append(el('p', 'info', 'Ombres indisponibles : vérifie ta connexion, ou mets à jour le script de sauvegarde (version 2).')); return; }
    vitrines.forEach(v => {
      const l = el('div', 'ombre'), mini = el('div', 'mini');
      v.defense.forEach((c, k) => mini.append(svgEl(c.code, 'om' + v.joueur + k)));
      if (!v.defense.length) mini.append(el('span', 'info', 'Pas encore d\'équipe'));
      const b = el('button', 'mini-bouton', 'Affronter');
      b.disabled = !v.defense.length || !equipeCodes('equipe').length;
      b.addEventListener('click', () => lancerCombat(v.defense.map(c => c.code), v.defense.map(c => nomDe(c.code, c.surnom)), { titre: 'Ombre de ' + v.pseudo, rangsB: v.defense.map(c => P.rang(c.xp)) }));
      const t = el('div'); t.append(el('div', 'n', v.pseudo));
      l.append(t, mini, b); z.append(l);
    });
  }

  // Arène : le joueur choisit l'attaque et la cible de chacune de ses créatures ; l'ordi (ou l'autre joueur, en duel) joue les autres.
  // options : titre, rangsB, boss (multiplicateurs), graine (hasard partagé), camp (0 ou 1 : de quel côté je joue),
  //   equipeA (codes imposés, duel), adversaire(e) → Promise<action> (duel : coups de l'autre joueur),
  //   surAction(action) (duel : envoyer mon coup), surFin(e, zone) (résultat propre au mode), sansObjets.
  function lancerCombat(codesB, nomsB, options) {
    options = options || {};
    const moi = options.camp || 0, lui = 1 - moi;
    const ids = options.equipeA ? [] : profil.equipe.filter(id => codeDe(id));
    if (!options.equipeA && !ids.length) { toast('Choisis d\'abord ton équipe.'); return; }
    const heure = K.heureParis();
    const creaDe = id => profil.creatures.find(x => x.id === id) || {};
    const mesCodes = options.equipeA ? options.equipeA.codes : ids.map(codeDe);
    const mesNoms = options.equipeA ? options.equipeA.noms : ids.map(id => nomDe(creaDe(id).code, creaDe(id).surnom));
    const mesRangs = options.equipeA ? options.equipeA.rangs : ids.map(id => P.rang(creaDe(id).xp));
    const cA = moi === 0 ? mesCodes : codesB, cB = moi === 0 ? codesB : mesCodes;
    const e = B.creer(cA, cB, { nuit: options.nuit !== undefined ? options.nuit : heure >= 20 || heure < 7,
      nomsA: moi === 0 ? mesNoms : nomsB, nomsB: moi === 0 ? nomsB : mesNoms,
      rangsA: moi === 0 ? mesRangs : options.rangsB || [], rangsB: moi === 0 ? options.rangsB || [] : mesRangs,
      boss: options.boss, renfort: options.renfort, rand: options.graine ? X.graine(options.graine) : undefined });
    // Duel : on rejoue d'abord les coups déjà joués
    (options.dejaJoues || []).forEach(c => { if (!e.fini && B.actif(e)) (c.type === 'objet' ? B.utiliserObjet(e, c.id, c.k) : B.attaquer(e, c.k, c.id)); });
    if (options.surRejoue) options.surRejoue();
    const utilises = {}; // objets consommés pendant ce combat
    let vu = options.dejaJoues ? e.journal.length : 0, occupe = false;
    ambiance('combat');
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', options.titre || 'Combat du jour'));
      const arene = el('div', 'arene'), campHaut = el('div', 'camp'), campBas = el('div', 'camp'), journal = el('div', 'journal-combat'), vs = el('div', 'vs', e.nuit ? 'Il fait nuit : les nocturnes sont avantagés' : 'Il fait jour');
      const cartes = [[], []];
      [[campBas, moi], [campHaut, lui]].forEach(([z, camp]) => e.equipes[camp].forEach((c, k) => {
        const d = el('button', 'combattant'), pv = el('div', 'pv'), barre = el('div'), st = el('div', 'statuts');
        pv.append(barre);
        const efficacite = el('span', 'efficacite');
        d.append(efficacite, el('span', 'elt elt-' + c.element, c.element), svgEl(c.code, 'cb' + camp + k, c.rang || 0, false, decorDe(c.code)), el('div', 'n', c.nom), pv, st);
        d.addEventListener('click', () => camp === lui ? viser(k) : soigner(k));
        z.append(d); cartes[camp].push({ d, barre, efficacite, st });
      }));
      const coups = el('div', 'coups');
      arene.append(campHaut, vs, journal, campBas, coups);
      f.append(arene);
      let choisi = 'frappe', objetChoisi = null;
      const fin = el('div'); f.append(fin);

      function phrase(j) {
        switch (j.type) {
          case 'coup': return j.qui.nom + (j.attaque && j.attaque !== 'Frappe' ? ' (' + j.attaque + ')' : '') + ' inflige ' + j.degats + (j.efficace ? ' : super efficace !' : j.peuEfficace ? ' (peu efficace)' : '') + (j.garde ? ', amorti par la garde' : '');
          case 'garde': return j.qui.nom + ' se met en garde';
          case 'esquive': return j.cible.nom + ' esquive !';
          case 'ko': return j.qui.nom + ' est K.O.';
          case 'poison': return j.qui.nom + ' souffre du poison (' + j.degats + ')';
          case 'brulure': return j.qui.nom + ' brûle (' + j.degats + ')';
          case 'allergie': return j.qui.nom + ' se gratte (' + j.degats + ')';
          case 'fatigue': return j.qui.nom + ' bâille : l\'insomnie le fatigue';
          case 'brule': return j.cible.nom + ' prend feu !';
          case 'empoisonne': return j.cible.nom + ' est empoisonné !';
          case 'gele': return j.cible.nom + ' est gelé !';
          case 'gel': return j.qui.nom + ' est gelé et ne bouge pas';
          case 'soin': return (j.par && j.par !== j.qui ? j.par.nom + ' soigne ' + j.qui.nom + ' : +' : j.qui.nom + ' récupère ') + j.soin + ' PV';
          case 'objet': return j.qui.nom + ' utilise ' + j.objet + (j.soin ? ' sur ' + j.cible.nom + ' : +' + j.soin + ' PV' : ' sur ' + j.cible.nom);
          case 'epines': return 'Les épines de ' + j.qui.nom + ' blessent ' + j.cible.nom;
          case 'immobilise': return j.cible.nom + ' est étourdi !';
          case 'etourdi': return j.qui.nom + ' ne peut pas bouger';
          case 'cri': return 'Le cri de ' + j.qui.nom + ' affaiblit ' + j.cible.nom;
          default: return '';
        }
      }
      // Petits chiffres qui s'envolent au-dessus des cartes, et secousse de la cible
      function effets(nouv) {
        nouv.forEach((j, i) => {
          const cible = j.type === 'coup' || j.type === 'esquive' || j.type === 'epines' ? j.cible : j.type === 'objet' ? j.cible : j.qui;
          if (!cible || cible.camp === undefined) return;
          const x = cartes[cible.camp][cible.k]; if (!x) return;
          let t = '', cl = '';
          if (j.type === 'coup' || j.type === 'poison' || j.type === 'brulure' || j.type === 'allergie' || j.type === 'epines') { t = '−' + j.degats; cl = j.efficace ? 'fort' : ''; }
          if (j.type === 'soin' || (j.type === 'objet' && j.soin)) { t = '+' + j.soin; cl = 'soin'; }
          if (j.type === 'esquive') { t = 'Esquive'; cl = 'esq'; }
          if (j.type === 'gele') { t = '❄️'; } if (j.type === 'brule') { t = '🔥'; } if (j.type === 'empoisonne') { t = '☠️'; } if (j.type === 'immobilise') { t = '💫'; }
          if (!t) return;
          const n = el('span', 'chiffre ' + cl, t); n.style.animationDelay = (i * 90) + 'ms';
          x.d.append(n); setTimeout(() => n.remove(), 1100 + i * 90);
          if (j.type === 'coup') { x.d.classList.remove('secoue'); void x.d.offsetWidth; x.d.classList.add('secoue'); }
          if (j.type === 'coup' && j.qui && cartes[j.qui.camp][j.qui.k]) { const a = cartes[j.qui.camp][j.qui.k].d; a.classList.remove('elan', 'elan-bas'); void a.offsetWidth; a.classList.add(j.qui.camp === moi ? 'elan' : 'elan-bas'); }
        });
      }
      function rendre() {
        const actifC = e.fini ? null : B.actif(e);
        const nouv = e.journal.slice(vu);
        [0, 1].forEach(camp => e.equipes[camp].forEach((c, k) => {
          const x = cartes[camp][k];
          x.barre.style.transform = 'scaleX(' + Math.max(0, c.pv / c.max) + ')';
          x.d.classList.toggle('ko', c.pv <= 0);
          x.d.classList.toggle('actif-tour', c === actifC);
          const monTour = !!actifC && actifC.camp === moi && !occupe;
          const coupChoisi = monTour && !objetChoisi ? B.attaques(actifC).find(y => y.id === choisi) : null;
          const versAllie = objetChoisi || (coupChoisi && coupChoisi.cible === 'allie');
          x.d.classList.toggle('ciblable', monTour && c.pv > 0 && (versAllie ? camp === moi : camp === lui && !(coupChoisi && (coupChoisi.cible === 'soi' || coupChoisi.cible === 'equipe'))));
          const eff = monTour && camp === lui && c.pv > 0 ? (B.BAT[actifC.element] === c.element ? 'fort' : B.BAT[c.element] === actifC.element ? 'faible' : '') : '';
          x.efficacite.textContent = eff === 'fort' ? 'Super efficace' : eff === 'faible' ? 'Résiste' : '';
          x.efficacite.className = 'efficacite ' + eff;
          x.st.textContent = c.pv > 0 ? B.statuts(c).map(s => s.emoji).join('') : '';
          x.st.title = B.statuts(c).map(s => s.nom).join(', ');
        }));
        afficherCoups(actifC);
        effets(nouv);
        const nouveaux = nouv.map(phrase).filter(Boolean); vu = e.journal.length;
        let texte = nouveaux.slice(-2).join(' · ');
        if (actifC && actifC.camp === moi && !occupe) {
          const cc = B.attaques(actifC).find(y => y.id === choisi);
          texte = (texte ? texte + '. ' : '') + 'À ' + actifC.nom + ' : ' + (objetChoisi ? 'touche l\'allié qui reçoit l\'objet.' : cc.cible === 'allie' ? 'touche un allié à soigner.' : cc.cible === 'soi' || cc.cible === 'equipe' ? 'appuie sur ' + cc.nom + '.' : 'touche un adversaire.');
        } else if (actifC && actifC.camp === lui && options.adversaire) texte = (texte ? texte + '. ' : '') + 'Au tour de ' + (options.nomAdversaire || 'l\'adversaire') + '…';
        if (texte) journal.textContent = texte;
        return actifC;
      }
      const restant = id => ((profil.outils && profil.outils[id]) || 0) - (utilises[id] || 0);
      // Barre des attaques (3, ou 4 au rang Experte) et sac d'objets
      function afficherCoups(c) {
        coups.innerHTML = '';
        if (!c || c.camp !== moi || occupe) { coups.classList.add('attente'); coups.classList.remove('quatre'); return; }
        coups.classList.remove('attente');
        const liste = B.attaques(c);
        coups.classList.toggle('quatre', liste.length + 1 > 4);
        if (!liste.some(x => x.id === choisi && x.attente === 0)) choisi = 'frappe';
        liste.forEach(x => {
          const b = el('button', 'coup' + (x.id === choisi && !objetChoisi ? ' choisi' : '') + (x.attente ? ' recharge' : '') + (x.id === (B.ULTIMES[c.element] || {}).id ? ' ultime' : ''));
          b.disabled = x.attente > 0;
          b.append(el('span', 't', x.nom), el('span', 's', x.attente ? 'prête dans ' + H.compter(x.attente, 'tour') : x.texte));
          b.addEventListener('click', () => {
            objetChoisi = null;
            if (x.cible === 'soi' || x.cible === 'equipe') { vibrer(8); choisi = 'frappe'; jouer({ type: 'attaque', k: 0, id: x.id }); return; }
            choisi = x.id; rendre();
          });
          coups.append(b);
        });
        // Sac : objets de combat (2 par combat)
        if (!options.sansObjets) {
          const dispo = Object.keys(B.OBJETS_COMBAT).filter(id => restant(id) > 0);
          const sac = el('button', 'coup sac' + (objetChoisi ? ' choisi' : ''));
          const plus = e.objets[moi] >= B.MAX_OBJETS;
          sac.disabled = !dispo.length || plus;
          sac.append(el('span', 't', '🎒 Sac'), el('span', 's', plus ? 'déjà 2 objets utilisés' : dispo.length ? dispo.map(id => B.OBJETS_COMBAT[id].emoji + ' ' + restant(id)).join('  ') : 'vide (boutique du labo)'));
          sac.addEventListener('click', () => ouvrirSac());
          coups.append(sac);
        }
      }
      function ouvrirSac() {
        const dispo = Object.keys(B.OBJETS_COMBAT).filter(id => restant(id) > 0);
        if (dispo.length === 1) { objetChoisi = dispo[0]; rendre(); return; }
        objetChoisi = objetChoisi === dispo[0] ? dispo[1] : dispo[0]; // un appui passe d'un objet à l'autre
        rendre();
        journal.textContent = B.OBJETS_COMBAT[objetChoisi].emoji + ' ' + B.OBJETS_COMBAT[objetChoisi].nom + ' : ' + B.OBJETS_COMBAT[objetChoisi].texte + '. Touche un allié (ou encore le sac pour l\'autre objet).';
      }
      // Une action (la mienne ou celle de l'adversaire) appliquée au moteur
      function appliquer(action) {
        if (action.type === 'objet') return B.utiliserObjet(e, action.id, action.k);
        return B.attaquer(e, action.k, action.id);
      }
      function jouer(action) {
        if (action.type === 'objet') utilises[action.id] = (utilises[action.id] || 0) + 1;
        appliquer(action);
        if (options.surAction) options.surAction(action, e);
        suite();
      }
      function suite() {
        const c = rendre();
        if (e.fini) return terminer();
        if (c.camp === lui) {
          if (options.adversaire) {
            occupe = true; rendre();
            options.adversaire(e, () => arene.isConnected).then(action => { occupe = false; if (action && !e.fini) appliquer(action); suite(); })
              .catch(() => { occupe = false; journal.textContent = 'Connexion perdue : rouvre le duel plus tard.'; });
          } else setTimeout(() => { const ia = B.choixIaComplet(e); B.attaquer(e, ia.k, ia.id); suite(); }, reduit() ? 300 : 700);
        }
      }
      function viser(k) {
        const c = e.fini ? null : B.actif(e);
        if (!c || c.camp !== moi || occupe || objetChoisi || e.equipes[lui][k].pv <= 0) return;
        const cc = B.attaques(c).find(y => y.id === choisi);
        if (cc && cc.cible !== 'adversaire') return;
        vibrer(8);
        const id = choisi; choisi = 'frappe';
        jouer({ type: 'attaque', k, id });
      }
      function soigner(k) {
        const c = e.fini ? null : B.actif(e);
        if (!c || c.camp !== moi || occupe || e.equipes[moi][k].pv <= 0) return;
        if (objetChoisi) { vibrer(8); const id = objetChoisi; objetChoisi = null; jouer({ type: 'objet', id, k }); return; }
        if (choisi !== 'soin') return;
        vibrer(8); choisi = 'frappe';
        jouer({ type: 'attaque', k, id: 'soin' });
      }
      function terminer() {
        const victoire = e.gagnant === moi;
        if (Object.keys(utilises).length) enregistrerPartie(P.consommerObjets(profil, utilises));
        journal.textContent = victoire ? 'Victoire !' : 'Défaite…';
        journal.style.color = victoire ? 'var(--adn)' : 'var(--rose)';
        if (victoire) { vibrer(20); feter('victoire'); } else son('rate');
        if (options.surFin) options.surFin(e, fin, victoire);
        else {
          const r = P.resultatCombat(profil, victoire, jourIci(), Date.now(), !options.titre, ids);
          enregistrerPartie(r.profil);
          if (r.recompense === 'appat') fin.append(el('p', 'revelation', 'Récompense : un appât'));
          fin.append(el('p', 'info', 'Expérience : +' + (victoire ? 8 : 3) + ' pour chaque génimal de ton équipe.'));
          r.montees.forEach(m => {
            const c = r.profil.creatures.find(x => x.id === m.id);
            const l = el('div', 'montee'); l.append(dessinDe(c, 'mo' + m.id.replace(/\W/g, '')), el('p', 'revelation', nomDe(c.code, c.surnom) + ' devient ' + m.nom + ' !'));
            fin.append(l);
          });
          if (r.montees.length) setTimeout(() => feter('decouverte'), 400);
        }
        const b = el('button', 'bouton', 'Fermer'); b.addEventListener('click', () => { fermerModale(); afficherCombats(); afficherCarnet(); }); fin.append(b);
      }
      suite();
    });
  }


  // ---------- Objectifs de la semaine et saison (ticket #12) ----------
  const TEXTES_RECOMPENSE = { indice: 'un indice', appat: 'un appât', objet: 'un objet', incubateur: 'un 4e incubateur pendant 24 h' };
  function afficherObjectifs() {
    afficherCollection();
    const maintenant = Date.now(), sa = O.saison(jourIci());
    $('saison').textContent = 'Saison ' + sa.numero + ' · ' + sa.nom + ' · semaine ' + sa.semaine + ' sur 8';
    $('saison-texte').textContent = sa.texte + ((H.JOUEURS.find(x => x.id === joueur) || {}).facile ? ' Tes objectifs sont adaptés pour toi.' : '');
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
          enregistrerPartie(res.profil); vibrer(20); feter('objectif');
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

  // ---------- Légendaire de la semaine : un assaut par jour, dégâts additionnés pour toute la famille ----------
  async function totalRaid(leg) {
    if (S.relie(joueur)) { const r = await S.raid(leg.semaine); if (r) return { total: r.total, parJoueur: r.parJoueur, solo: false }; }
    const moi = ((profil.raids || {})[leg.semaine] || {}).degats || 0;
    return { total: moi, parJoueur: { [joueur]: moi }, solo: true };
  }
  // Collection de la saison (médailles) et créatures mythiques à éveiller
  function afficherCollection() {
    const z = $('collection-saison'); if (!z) return;
    z.innerHTML = '';
    const sa = O.saison(jourIci()), cols = P.collections(profil), cur = cols.find(c => c.saison === sa.numero) || { nb: 0, especes: [], medaille: null, suivante: P.MEDAILLES[P.MEDAILLES.length - 1] };
    const tete = el('div', 'collection-tete'), txt = el('div');
    txt.append(el('div', 't', H.compter(cur.nb, 'espèce découverte', 'espèces découvertes') + ' cette saison'),
      el('div', 's', cur.suivante ? 'Médaille ' + cur.suivante.nom + ' à ' + cur.suivante.n + ' espèces' : 'Médaille d\'or obtenue !'));
    tete.append(el('span', 'med', cur.medaille ? cur.medaille.sym : '🏅'), txt);
    if (!cur.medaille) tete.querySelector('.med').style.opacity = '0.35';
    z.append(tete);
    const mini = el('div', 'mini-especes');
    cur.especes.slice(-24).reverse().forEach((cle, i) => {
      const c = profil.creatures.find(x => G.lire(x.code).espece.cle === cle); if (c) mini.append(svgEl(c.code, 'col' + i));
    });
    if (mini.children.length) z.append(mini);
    const anciennes = cols.filter(c => c.saison !== sa.numero);
    if (anciennes.length) { const a = el('div', 'anciennes'); anciennes.forEach(c => a.append(el('span', '', 'Saison ' + c.saison + ' · ' + (c.medaille ? c.medaille.sym + ' ' : '') + c.nb))); z.append(a); }
    const zm = $('mythiques'); zm.innerHTML = '';
    P.progresMythiques(profil).forEach(m => {
      const b = el('div', 'mythique' + (m.obtenue ? '' : ' cachee'));
      b.append(svgEl(m.code, 'my' + m.id), el('div', 't', m.obtenue ? m.nom : '???'),
        el('div', 's', m.obtenue ? m.texte : m.indice + (m.meilleur ? ' Ta meilleure : génération ' + m.meilleur + ' sur ' + m.cible + '.' : '')));
      zm.append(b);
    });
  }
  async function afficherLegendaire() {
    const z = $('legendaire'), leg = P.legendaire(Date.now());
    z.innerHTML = '';
    const tete = el('div', 'tete-leg'), txt = el('div');
    txt.append(el('p', 'etiquette', 'Légendaire de la semaine'), el('div', 'nom-leg', leg.nom), el('p', 'info', leg.texte));
    tete.append(svgEl(leg.code, 'leg'), txt); z.append(tete);
    const etat = await totalRaid(leg), cible = etat.solo ? Math.round(leg.pv / 3) : leg.pv;
    const reste = Math.max(0, cible - etat.total), barre = el('div', 'pv'), r = el('div');
    r.style.transform = 'scaleX(' + reste / cible + ')'; barre.append(r); z.append(barre);
    const parts = Object.keys(etat.parJoueur || {}).map(j => nomJoueur(j) + ' ' + etat.parJoueur[j]).join(' · ');
    z.append(el('p', 'parts', reste + ' / ' + cible + ' PV' + (parts ? ' · dégâts : ' + parts : '') + (etat.solo ? ' · seul (relie la sauvegarde pour l\'affronter en famille)' : '')));
    const jour = jourIci(), fait = P.assautDuJourFait(profil, jour, Date.now()), monRaid = (profil.raids || {})[leg.semaine] || {};
    if (reste <= 0) {
      if (monRaid.degats && !monRaid.recompense) {
        const b = el('button', 'bouton', 'Récupérer la récompense (200 ADN et un bébé ' + leg.nom + ')');
        b.addEventListener('click', () => {
          const res = P.recompenseLegendaire(profil, etat.total, etat.solo, Date.now()); if (res.erreur) { toast(res.erreur); return; }
          enregistrerPartie(res.profil); feter('victoire'); afficherLegendaire(); montrerCreature(res.creature);
        });
        z.append(b);
      } else z.append(el('p', 'revelation', monRaid.recompense ? 'Vaincu ! Récompense reçue.' : 'Vaincu par la famille ! (il fallait participer pour la récompense)'));
    } else {
      const b = el('button', 'bouton', fait ? 'Assaut fait aujourd\'hui : reviens demain' : 'Lancer l\'assaut avec mon équipe');
      b.disabled = fait || !equipeCodes('equipe').length;
      b.addEventListener('click', () => assautLegendaire(leg));
      z.append(b);
      if (!equipeCodes('equipe').length) z.append(el('p', 'info', 'Choisis d\'abord ton équipe dans l\'onglet Combat.'));
    }
  }
  async function assautLegendaire(leg) {
    const ids = profil.equipe || [], codes = equipeCodes('equipe');
    const rangs = ids.map(id => P.rang((profil.creatures.find(x => x.id === id) || {}).xp));
    const res = B.assaut(codes, leg.code, { rangsA: rangs, nuit: (h => h >= 20 || h < 7)(K.heureParis()) });
    const jour = jourIci(), n = P.noterAssaut(profil, jour, res.degats, Date.now());
    if (n.erreur) { toast(n.erreur); return; }
    enregistrerPartie(n.profil);
    if (S.relie(joueur)) await S.poster({ raid: { semaine: leg.semaine, jour, degats: res.degats } });
    ouvrirModale(f => {
      const p = svgEl(leg.code, 'assaut'); p.classList.add('portrait'); f.append(p);
      f.append(el('p', 'revelation', 'Ton équipe inflige ' + res.degats + ' dégâts à ' + leg.nom + ' !'));
      f.append(el('p', 'info', res.vaincu ? 'Le légendaire s\'effondre !' : 'Il tient encore debout. Reviens demain, et que la famille attaque aussi !'));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
    son(res.degats > 300 ? 'victoire' : 'capture');
    afficherLegendaire();
  }

  // ---------- Projet familial : un total à atteindre ensemble ----------
  async function afficherProjetFamille() {
    const z = $('projet-famille'), pr = P.projetFamille(Date.now());
    const val = sem => !sem || sem.cle !== pr.semaine ? 0 : pr.type === 'especes' ? (sem.especes || []).length : (sem[pr.type] || 0);
    let total = val(profil.semaine);
    if (S.relie(joueur)) { if (!vitrines) vitrines = await S.autres(); (vitrines || []).forEach(v => { total += val(v.stats && v.stats.semaine); }); }
    z.innerHTML = '';
    const piste = el('div', 'piste-progres'), r = el('div', 'rempli'); r.style.transform = 'scaleX(' + Math.min(1, total / pr.cible) + ')'; piste.append(r);
    z.append(el('div', 'objectif-t', pr.texte), piste, el('p', 'info', Math.min(total, pr.cible) + ' / ' + pr.cible + (S.relie(joueur) ? ' (toute la famille)' : ' (relie la sauvegarde pour compter la famille)')));
    if ((profil.famille || {})[pr.semaine]) z.append(el('p', 'revelation', 'Récompense reçue ✓'));
    else if (total >= pr.cible) {
      const b = el('button', 'bouton', 'Récupérer 100 ADN');
      b.addEventListener('click', () => { const res = P.reclamerFamille(profil, total, Date.now()); if (res.erreur) { toast(res.erreur); return; } enregistrerPartie(res.profil); feter('objectif'); afficherProjetFamille(); });
      z.append(b);
    }
  }

  // ---------- Classement de la famille (semaine en cours) ----------
  // Points : 1 par capture, 2 par éclosion, 1 par victoire, 3 par espèce découverte
  function points(sem) {
    const cle = O.semaine(jourIci());
    if (!sem || sem.cle !== cle) return { pts: 0, detail: 'rien cette semaine' };
    const c = sem.captures || 0, e = sem.eclosions || 0, v = sem.victoires || 0, n = (sem.especes || []).length;
    return { pts: c + 2 * e + v + 3 * n, detail: [H.compter(c, 'capture'), H.compter(e, 'éclosion'), H.compter(v, 'victoire'), H.compter(n, 'espèce', 'espèces')].join(' · ') };
  }
  async function afficherClassement() {
    const z = $('classement');
    const lignes = [{ joueur, pseudo: profil.pseudo || nomJoueur(joueur), moi: true, ...points(profil.semaine) }];
    if (S.relie(joueur)) {
      if (!vitrines) vitrines = await S.autres();
      (vitrines || []).forEach(v => lignes.push({ joueur: v.joueur, pseudo: v.pseudo, ...points(v.stats && v.stats.semaine) }));
    }
    z.innerHTML = '';
    lignes.sort((a, b) => b.pts - a.pts).forEach((l, i) => {
      const r = el('div', 'rang' + (l.moi ? ' toi' : '')), qui = el('div', 'qui'), place = el('span', 'place p' + (i + 1), String(i + 1));
      qui.append(el('div', 't', l.pseudo + (l.moi ? ' (toi)' : '')), el('div', 's', l.detail));
      r.append(place, qui, el('span', 'pts', String(l.pts)));
      z.append(r);
    });
    if (!S.relie(joueur)) z.append(el('p', 'info', 'Relie la sauvegarde commune (onglet Réglages) pour te comparer à la famille.'));
    else if (lignes.length > 1 && !lignes.slice(1).some(l => l.detail !== 'rien cette semaine') && !(vitrines || []).some(v => v.stats)) z.append(el('p', 'info', 'Mets à jour le script de sauvegarde (version 4) pour voir les points des autres.'));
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
    prets.forEach(x => {
      const q = P.recevoirPret(p, x), neuf = q.nouveauPret; delete q.nouveauPret;
      if (q.pretsRecus.length !== (p.pretsRecus || []).length) { p = q; change = true; }
      if (neuf) messages.push(nomJoueur(x.de) + ' te prête un génimal pour un croisement');
    });
    if (change) { enregistrerPartie(p); toutAfficher(); messages.forEach((m, i) => setTimeout(() => toast(m), i * 2700)); }
    if (prets.length) S.poster({ pretRecu: prets.map(x => x.id) });
    dernierPartage = liste;
    if ($('ecran-carnet').classList.contains('actif')) afficherEchanges(true);
  }
  let dernierPartage = null;

  async function afficherEchanges(dejaCharge) {
    const z = $('echanges');
    if (!profil) return;
    if (!S.relie(joueur)) { z.innerHTML = ''; z.append(el('p', 'info', 'Relie la sauvegarde commune (onglet Réglages) pour échanger et prêter des génimaux avec les autres joueurs.')); return; }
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
      const bouton = (t, cls, corps) => { const b = el('button', cls, t); b.addEventListener('click', async () => { b.disabled = true; const r = await S.poster({ echange: corps }); if (!r || !r.ok) toast(r && r.echange && r.echange.etat === 'impossible' ? 'Échange impossible : un des génimaux n\'est plus là.' : 'Action impossible pour l\'instant.'); await traiterPartage(); afficherEchanges(); }); return b; };
      if (recu) actions.append(bouton('Accepter', 'oui', { action: 'repondre', id: x.id, accepte: true }), bouton('Refuser', '', { action: 'repondre', id: x.id, accepte: false }));
      else actions.append(bouton('Annuler', '', { action: 'annuler', id: x.id }));
      l.append(actions); z.append(l);
    });
    const recents = dernierPartage.filter(x => x.type === 'echange' && ['refuse', 'impossible', 'annule'].indexOf(x.etat) >= 0).slice(-3);
    recents.forEach(x => z.append(el('p', 'info', 'Échange ' + (x.de === joueur ? 'proposé à ' + nomJoueur(x.a) : 'de ' + nomJoueur(x.de)) + ' : ' + { refuse: 'refusé', impossible: 'impossible', annule: 'annulé' }[x.etat] + '.')));
    const d = el('div', 'duo');
    const proposer = el('button', 'bouton', 'Proposer un échange'), preter = el('button', 'bouton second', 'Prêter un génimal');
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
        const titre = type === 'pret' ? 'Prêter un génimal' : 'Proposer un échange';
        f.append(el('h2', 'sous-titre', titre));
        const g = el('div', 'choix-grille');
        if (n === 1) {
          f.append(el('p', 'info', 'Avec qui ?'));
          vitrines.forEach(v => { const b = el('button', ''); const a = el('span', 'avatar'); avatar(a, v.joueur); a.style.margin = '8px auto'; a.style.display = 'grid'; b.append(a, el('div', 'n', v.pseudo)); b.addEventListener('click', () => { choix.v = v; etape(type === 'pret' ? 3 : 2); }); g.append(b); });
        } else if (n === 2) {
          f.append(el('p', 'info', 'Quel génimal de ' + choix.v.pseudo + ' veux-tu ?'));
          choix.v.creatures.slice().reverse().forEach(c => { const b = el('button'); b.append(svgEl(c.code, 'v' + c.id), el('div', 'n', nomDe(c.code, c.surnom))); b.addEventListener('click', () => { choix.demande = c; etape(3); }); g.append(b); });
        } else {
          f.append(el('p', 'info', type === 'pret' ? 'Quel génimal prêtes-tu à ' + choix.v.pseudo + ' ? Il reste à toi : son génome servira une fois de parent dans son labo.' : 'Que donnes-tu en échange ?'));
          profil.creatures.slice().reverse().filter(c => reserves.indexOf(c.id) < 0).forEach(c => {
            const b = el('button'); b.append(svgEl(c.code, 'm' + c.id), el('div', 'n', nomDe(c.code, c.surnom)));
            b.addEventListener('click', async () => {
              // Le serveur peut mettre quelques secondes à répondre : un seul envoi, même si on touche plusieurs fois
              if (g.dataset.envoi) return; g.dataset.envoi = '1';
              g.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add('choisi');
              b.querySelector('.n').textContent = 'Envoi…';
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
  function afficherJournal() {
    const t = $('journal-eq'); if (!t) return;
    const j = profil.journal || {}, jours = Object.keys(j).sort().reverse().slice(14);
    const tetes = [['', 'Jour'], ['adnGagne', 'ADN +'], ['adnDepense', 'ADN −'], ['captures', 'Capt.'], ['eclosions', 'Écl.'], ['victoires', 'Vict.'], ['defaites', 'Déf.'], ['commandes', 'Cmd'], ['relaches', 'Rel.']];
    t.innerHTML = '';
    const tr = el('tr'); tetes.forEach(h => tr.append(el('th', '', h[1]))); t.append(tr);
    if (!jours.length) { const l = el('tr'), c = el('td', '', 'Rien encore : joue un peu !'); c.colSpan = tetes.length; l.append(c); t.append(l); return; }
    const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
    jours.forEach(d => { const l = el('tr'); l.append(el('td', '', fmt.format(new Date(d + 'T12:00:00Z')))); tetes.slice(1).forEach(h => l.append(el('td', '', String(j[d][h[0]] || '·')))); t.append(l); });
  }
  function afficherCarnet() {
    afficherJournal();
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
    zs.append(el('p', 'info', profil.carnet.synergies.length + ' sur ' + C.SYNERGIES.length + ' découvertes'));
    const piste = el('div', 'piste-progres'), r = el('div', 'rempli'); r.style.transform = 'scaleX(' + profil.carnet.synergies.length / C.SYNERGIES.length + ')'; piste.append(r); zs.append(piste);
    if (!profil.carnet.synergies.length) zs.append(el('p', 'info', 'Aucune pour l\'instant. Croise tes génimaux pour en découvrir.'));
    profil.carnet.synergies.forEach(s => {
      const def = C.SYNERGIES.find(x => x.id === s.id); if (!def) return;
      const l = el('div', 'synergie'), t = el('div');
      t.append(el('div', 't', def.nom), el('div', 's', def.effet), el('div', 's', 'Découverte le ' + date(s.date)));
      l.append(el('div', 'ic', '✦'), t); zs.append(l);
    });
    const zi = $('indices'); zi.innerHTML = '';
    P.indices(profil).forEach(i => zi.append(el('p', 'indice', i.indice)));
    $('sons').checked = sonsActifs();
    $('musique').checked = musiqueActive();
    if (document.activeElement !== $('ntfy')) {
      let idee = ''; try { idee = localStorage.getItem('hbx_ntfy_' + joueur) || ''; if (!idee) { idee = 'hybridex-' + joueur + '-' + Math.random().toString(36).slice(2, 8); localStorage.setItem('hbx_ntfy_' + joueur, idee); } } catch (e) { /* rien */ }
      $('ntfy').value = profil.reglages.ntfy || idee;
    }
    afficherObjectifs();
    afficherLegendaire();
    afficherProjetFamille();
    afficherClassement();
    afficherSucces();
  }

  // ---------- Carte ----------
  const RAYON_CAPTURE = 100; // mètres
  let teintes = null, marqueurs = [];
  let leaflet = null, carte = null, calque = null, moi = null, zoneCapture = null, suivi = null, position = null, heurePosition = 0, caseCourante = null, donnees = null, apparitionsVues = [];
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
    teintes = leaflet.layerGroup().addTo(carte); // biomes colorés, sous les créatures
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
      // Refus : on arrête. Position perdue un moment (tunnel, intérieur) : on continue d'écouter.
      if (err.code === 1) { avisCarte('Autorise la localisation pour voir les génimaux autour de toi (réglages du navigateur). Ta position reste sur ton téléphone.', true); arreterSuivi(); }
      else if (!position) avisCarte('Position introuvable pour l\'instant.', true);
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
  }
  $('recentrer').addEventListener('click', () => {
    if (!carte) return;
    if (position) { carte.flyTo(position, Math.max(carte.getZoom(), 16), { duration: 0.6 }); return; }
    toast('Position en cours de recherche…');
    if (suivi === null) ouvrirCarte();
  });
  function arreterSuivi() { if (suivi !== null) { navigator.geolocation.clearWatch(suivi); suivi = null; } }

  // ---------- Mode passager (voiture, train, car) ----------
  // Lève seulement la condition « être à l'arrêt » : on capture comme à pied (créature à moins de 100 m), même en roulant.
  // Les biomes de la route sont tirés au hasard (pas de lecture OpenStreetMap à chaque case traversée) et la carte suit.
  const DUREE_PASSAGER = 6 * 3600e3;
  const clePassager = () => 'hbx_passager_' + joueur;
  function passager() { try { return Date.now() - (+localStorage.getItem(clePassager()) || 0) < DUREE_PASSAGER; } catch (e) { return false; } }
  function majPassager() { $('passager').classList.toggle('actif', passager()); }
  function basculerPassager(oui) {
    try { if (oui) localStorage.setItem(clePassager(), String(Date.now())); else localStorage.removeItem(clePassager()); } catch (e) { /* rien */ }
    caseCourante = null; donnees = null; // on relit la zone autrement
    if (position) surPosition({ coords: { latitude: position[0], longitude: position[1], speed: vitesseGps } });
    majPassager();
  }
  $('passager').addEventListener('click', () => {
    const actif = passager();
    ouvrirModale(z => {
      z.append(el('h2', 'sous-titre', '🚗 Mode passager'));
      if (actif) {
        z.append(el('p', 'info', 'Le mode passager est activé : tu peux capturer même en roulant. Il s\'arrête tout seul au bout de 6 heures.'));
        const off = el('button', 'bouton', 'Arrêter le mode passager'); off.addEventListener('click', () => { fermerModale(); basculerPassager(false); toast('Mode passager arrêté.'); });
        const fe = el('button', 'bouton second', 'Fermer'); fe.addEventListener('click', fermerModale);
        z.append(off, fe); return;
      }
      z.append(el('p', 'info', 'En voiture, en train ou en car : tu peux capturer même en roulant. Touche un génimal à moins de 100 m, comme à pied. Une fois le mini-jeu lancé, il continue même si tu t\'éloignes.'));
      z.append(el('p', 'avertissement', 'Seulement si tu ne conduis pas !'));
      const ok = el('button', 'bouton', 'Je suis passager'); ok.addEventListener('click', () => { fermerModale(); basculerPassager(true); toast('Mode passager activé. Bon voyage !'); });
      const no = el('button', 'bouton second', 'Annuler'); no.addEventListener('click', fermerModale);
      z.append(ok, no);
    });
  });
  let conseilPassager = false;
  function conseillerPassager() {
    if (conseilPassager || passager() || vitesseGps === null || vitesseGps < 7) return; // au-delà de 25 km/h environ
    conseilPassager = true;
    toast('Tu roules ? Si tu ne conduis pas, touche 🚗 pour capturer même en roulant.');
  }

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
    if (!moi) moi = leaflet.marker(position, { icon: leaflet.divIcon({ className: '', html: '<div class="moi"></div>', iconSize: [18, 18] }), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(carte);
    else moi.setLatLng(position);
    // Zone de capture autour du joueur
    if (!zoneCapture) zoneCapture = leaflet.circle(position, { radius: RAYON_CAPTURE, color: '#39d0ff', weight: 1.5, opacity: 0.6, fillColor: '#39d0ff', fillOpacity: 0.07, interactive: false }).addTo(carte);
    else zoneCapture.setLatLng(position);
    majPortee();
    lireMeteo();
    if (premier) carte.setView(position, 16);
    else if (passager()) carte.panTo(position, { animate: !reduit() }); // en route, la carte suit
    const c = K.caseDe(position[0], position[1]);
    if (!caseCourante || c.i !== caseCourante.i || c.j !== caseCourante.j || !donnees) { caseCourante = c; await chargerZone(c); }
    majBandeau();
    conseillerPassager();
  }

  async function chargerZone(c) {
    // Les biomes d'une zone sont gardés 7 jours sur le téléphone (les parcs et les rues bougent peu) ;
    // si les serveurs ne répondent pas, on reprend une ancienne copie, même plus vieille.
    const cle = 'hbx_zone_' + c.i + '_' + c.j;
    let json = null, copie = null;
    try { copie = JSON.parse(localStorage.getItem(cle) || 'null'); } catch (e) { copie = null; }
    if (copie && copie.json && Date.now() - copie.t < 7 * 864e5) json = copie.json;
    // En mode passager, sans copie : biomes de la route, sans rien télécharger
    if (!json && passager()) { donnees = K.EN_ROUTE; dessinerApparitions(); return; }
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
      if (!json && copie && copie.json) json = copie.json; // ancienne copie plutôt que rien
      else if (json) gardeZone(cle, json);
      if (!json) {
        donnees = null; derniereErreurCarte = erreurs.join(' · ');
        $('biome-ici').textContent = 'Biomes indisponibles. Touche pour réessayer';
        setTimeout(() => { if (caseCourante === c && !donnees) chargerZone(c).then(majBandeau); }, 60000);
        return;
      }
    }
    donnees = K.lireOsm(json);
    dessinerApparitions();
  }
  let derniereErreurCarte = '';
  // Garde au plus 25 zones ; si la place manque, on oublie les plus anciennes
  function gardeZone(cle, json) {
    let zones = [];
    try {
      Object.keys(localStorage).filter(k => k.indexOf('hbx_osm_') === 0).forEach(k => localStorage.removeItem(k)); // ancien format (1 jour)
      zones = Object.keys(localStorage).filter(k => k.indexOf('hbx_zone_') === 0 && k !== cle)
        .map(k => ({ k, t: (JSON.parse(localStorage.getItem(k) || '{}').t) || 0 })).sort((a, b) => a.t - b.t);
    } catch (e) { zones = []; }
    while (zones.length > 24) localStorage.removeItem(zones.shift().k);
    const texte = JSON.stringify({ t: Date.now(), json });
    for (let essai = 0; essai < 6; essai++) {
      try { localStorage.setItem(cle, texte); return; } catch (e) { if (!zones.length) return; localStorage.removeItem(zones.shift().k); }
    }
  }

  function dessinerApparitions() {
    if (!donnees || !caseCourante) return;
    calque.clearLayers(); marqueurs = [];
    const jour = K.jourParis(), heure = K.heureParis();
    apparitionsVues = [];
    dessinerBiomes();
    const creees = especesCreees();
    K.voisines(caseCourante.i, caseCourante.j).forEach(c => K.apparitions(c.i, c.j, jour, donnees, creees, heure, meteo).forEach(a => {
      if (!K.sortie(a.code, heure) || P.dejaVue(profil, a.id, jour)) return; // déjà capturée ou enfuie aujourd'hui
      apparitionsVues.push(a);
      // Les créatures flottent (chacune à son rythme), les rares brillent, les chromatiques scintillent
      let h = 0; for (let i = 0; i < a.id.length; i++) h = (h * 31 + a.id.charCodeAt(i)) % 997;
      const html = '<div class="marqueur r' + (a.rarete || 1) + (a.chroma ? ' chroma' : '') + '" style="--d:-' + (h % 30) / 10 + 's">' +
        D.svg(a.code, { id: 'm' + a.id.replace(/\W/g, ''), chroma: a.chroma }) + (a.chroma ? '<span class="m-chroma">✨</span>' : '') + '</div>';
      const m = leaflet.marker([a.lat, a.lng], { icon: leaflet.divIcon({ className: '', html, iconSize: [52, 52], iconAnchor: [26, 44] }), zIndexOffset: a.chroma ? 500 : a.rarete * 50 })
        .on('click', () => montrerApparition(a)).addTo(calque);
      marqueurs.push({ a, m });
    }));
    majBandeau();
    majPortee();
  }
  // Créatures à portée de capture : contour doré et petit rebond
  function majPortee() {
    if (!position) return;
    marqueurs.forEach(({ a, m }) => {
      const e = m.getElement && m.getElement(), d = e && e.querySelector('.marqueur');
      if (d) d.classList.toggle('a-portee', K.distance(position, [a.lat, a.lng]) <= RAYON_CAPTURE);
    });
  }
  // Biomes teintés (forêts, parcs, champs, eau) pour un rendu de carte de jeu
  const TEINTES_BIOME = { foret: '#2f9e57', parc: '#7fd36a', champ: '#f0c75a', eau: '#3aa0ff' };
  let biomesDessines = null;
  function dessinerBiomes() {
    if (!teintes || !donnees || biomesDessines === donnees) return;
    biomesDessines = donnees; teintes.clearLayers();
    donnees.zones.forEach(z => leaflet.polygon(z.poly, { stroke: true, color: TEINTES_BIOME[z.type], weight: 1, opacity: 0.35, fillColor: TEINTES_BIOME[z.type], fillOpacity: z.type === 'eau' ? 0.35 : 0.28, interactive: false }).addTo(teintes));
    donnees.rivieres.forEach(l => leaflet.polyline(l, { color: TEINTES_BIOME.eau, weight: 5, opacity: 0.45, interactive: false }).addTo(teintes));
  }
  // ---------- Météo réelle (Open-Meteo, gratuit, sans clé) : mise à jour toutes les 30 minutes ----------
  let meteo = null, meteoLue = 0;
  async function lireMeteo() {
    if (!position || Date.now() - meteoLue < 30 * 60e3) return;
    meteoLue = Date.now();
    try {
      const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + position[0].toFixed(2) + '&longitude=' + position[1].toFixed(2) + '&current=weather_code,temperature_2m,is_day';
      const j = await (await fetch(u)).json(), c = j.current || {};
      const m = K.meteoDe(c.weather_code, c.temperature_2m, c.is_day);
      if (m !== meteo) { meteo = m; if (donnees) dessinerApparitions(); }
    } catch (e) { /* sans météo, la carte reste normale */ }
    majBandeau();
  }
  function majBandeau() {
    if (!position || !donnees) return;
    const m = meteo ? C.METEO[meteo] : null, bm = $('meteo-ici');
    bm.hidden = !m; if (m) bm.textContent = m.symbole + ' ' + m.nom + ' : ' + m.texte;
    const b = C.BIOMES[K.biomeDe(position, donnees)];
    $('biome-ici').textContent = donnees.voyage ? '🚗 En route' : 'Biome ici : ' + b.nom;
    const proches = apparitionsVues.filter(a => K.distance(position, [a.lat, a.lng]) < 500).length;
    $('nb-ici').hidden = false; $('nb-ici').textContent = H.compter(proches, 'génimal', 'génimaux') + ' à moins de 500 m';
  }
  function montrerApparition(a) {
    const dist = position ? Math.round(K.distance(position, [a.lat, a.lng])) : null;
    ouvrirModale(f => {
      const portrait = svgEl(a.code, 'ap', 0, a.chroma); portrait.classList.add('portrait'); f.append(portrait);
      if (a.chroma) { const t = el('p', 'centre-txt'); t.append(el('span', 'chroma-tag', '✨ Chromatique : très rare, couleurs spéciales')); f.append(t); }
      const c = el('div', 'carte');
      c.append(titre(a.code));
      const sous = el('div', 'sous');
      sous.append(el('span', 'pastille', C.BIOMES[a.biome].nom), etoiles(a.rarete), el('span', 'pastille', 'Niv. ' + (a.niveau || 1)));
      if (a.cle) sous.append(el('span', 'pastille', 'Espèce créée par un joueur'));
      if (dist !== null) sous.append(el('span', 'pastille', 'à ' + (dist < 1000 ? dist + ' m' : (dist / 1000).toFixed(1).replace('.', ',') + ' km')));
      c.append(sous);
      if (dist !== null && dist <= RAYON_CAPTURE && (arrete() || passager())) {
        const b = el('button', 'bouton', 'Tenter la capture');
        b.addEventListener('click', () => jeuCapture(a, false));
        c.append(b);
      } else c.append(el('p', 'info', dist !== null && dist <= RAYON_CAPTURE ? 'Arrête-toi pour tenter la capture (ou active le mode passager 🚗 si tu ne conduis pas).' : 'Approche-toi à moins de ' + RAYON_CAPTURE + ' m pour tenter la capture' + (dist !== null ? ' (encore ' + (dist - RAYON_CAPTURE) + ' m).' : '.')));
      f.append(c, fiche(G.lire(a.code), true));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }


  // ---------- Capture (ticket #8) : un anneau se resserre, il faut toucher quand il recouvre le cercle vert ----------
  // ---------- Capture : une scène du biome et trois petits jeux tirés au hasard ----------
  // Décor dessiné selon le biome, de jour ou de nuit
  function decorBiome(biome, nuit) {
    const ciel = nuit ? ['#141a3a', '#2c3170'] : ['#7fcfff', '#e4f6ff'];
    let sol = '', fond = '';
    const arbre = (x, y, k) => `<rect x="${x - 4 * k}" y="${y - 10 * k}" width="${8 * k}" height="${22 * k}" fill="#6b4a2f"/><path d="M${x} ${y - 70 * k} L${x + 30 * k} ${y - 16 * k} L${x - 30 * k} ${y - 16 * k} Z M${x} ${y - 92 * k} L${x + 24 * k} ${y - 46 * k} L${x - 24 * k} ${y - 46 * k} Z" fill="${nuit ? '#1f5a3a' : '#2f8f4e'}"/>`;
    if (biome === 'foret') { fond = [30, 90, 160, 240, 310].map((x, i) => arbre(x, 170 + (i % 2) * 8, 0.9 + (i % 3) * 0.15)).join(''); sol = nuit ? '#1d3b2a' : '#4c8f3f'; }
    else if (biome === 'parc') { fond = [[40, 150, 34], [120, 160, 26], [280, 152, 38], [210, 166, 22]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${nuit ? '#2a6b3a' : '#5fc06a'}"/>`).join('') + [20, 70, 250, 300, 330].map(x => `<circle cx="${x}" cy="${222}" r="4" fill="#ff8fc8"/>`).join(''); sol = nuit ? '#2d5a33' : '#79cf6a'; }
    else if (biome === 'champ') { fond = `<path d="M0 175 Q170 150 340 172 L340 260 L0 260 Z" fill="${nuit ? '#6b5a2a' : '#f0c75a'}"/>` + [0, 1, 2, 3, 4, 5].map(k => `<path d="M${-20 + k * 70} 260 L${120 + k * 40} 178" stroke="${nuit ? '#5a4a20' : '#d9a83a'}" stroke-width="3"/>`).join('') + `<path d="M10 178 h320 M30 170 v18 M110 170 v18 M190 170 v18 M270 170 v18" stroke="#8a6a44" stroke-width="3"/>`; sol = nuit ? '#5a4a20' : '#e8bb4a'; }
    else if (biome === 'eau') { fond = `<rect x="0" y="168" width="340" height="92" fill="${nuit ? '#1b3f7a' : '#3aa0ff'}"/>` + [190, 212, 236].map(y => `<path d="M0 ${y} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>`).join('') + [18, 30, 318, 328].map(x => `<path d="M${x} 176 v-46" stroke="#4f8a3a" stroke-width="3"/><ellipse cx="${x}" cy="128" rx="3" ry="9" fill="#7a4a2a"/>`).join(''); sol = nuit ? '#244a3a' : '#7fcf8a'; }
    else { fond = [[0, 70, 60], [64, 100, 50], [118, 60, 70], [192, 90, 56], [252, 50, 88]].map(([x, h, w]) => `<rect x="${x}" y="${175 - h}" width="${w}" height="${h}" fill="${nuit ? '#262b55' : '#9aa4c8'}"/>` + [0, 1, 2].map(r => `<rect x="${x + 10}" y="${185 - h + r * 20}" width="10" height="10" fill="${nuit ? '#ffd36b' : '#dfe6ff'}" opacity="${nuit ? 0.8 : 0.9}"/>`).join('')).join('') + `<path d="M300 175 v-60 q0 -8 10 -8 h10" stroke="#3a3f5e" stroke-width="4" fill="none"/><circle cx="322" cy="110" r="6" fill="${nuit ? '#ffe28a' : '#ffffff'}"/>`; sol = nuit ? '#3a3f5e' : '#b9c0d6'; }
    const nuitSvg = nuit ? [[40, 30], [90, 18], [150, 40], [220, 22], [300, 36], [270, 60], [60, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#ffffff"/>`).join('') + '<circle cx="290" cy="40" r="16" fill="#fff4c9"/><circle cx="298" cy="34" r="14" fill="#2c3170"/>' : '<circle cx="290" cy="42" r="20" fill="#fff3a6" opacity="0.9"/>';
    return `<svg class="decor" viewBox="0 0 340 260" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ciel[0]}"/><stop offset="1" stop-color="${ciel[1]}"/></linearGradient></defs>` +
      `<rect width="340" height="260" fill="url(#ciel)"/>${nuitSvg}<rect x="0" y="172" width="340" height="88" fill="${sol}"/>${fond}</svg>`;
  }

  const JEUX = {
    anneau: { nom: 'L\'anneau', aide: 'Touche quand l\'anneau rose recouvre le cercle vert.' },
    balancier: { nom: 'Le balancier', aide: 'Touche quand l\'aiguille passe dans la zone verte.' },
    cible: { nom: 'La cible mobile', aide: 'Touche la cible quand elle passe.' }
  };
  function jeuCapture(a, canape) {
    const f0 = G.lire(a.code), temperament = f0.aptitudes.temperament, rarete = a.rarete || 1;
    // Difficulté : la rareté resserre la fenêtre et réduit les essais ; une créature farouche va plus vite.
    // Le rythme change d'un passage à l'autre : impossible de le caler une fois pour toutes.
    const vitesse = (1 + temperament / 140) * (1 + (rarete - 1) * 0.18);
    const jeu = Object.keys(JEUX)[Math.floor(Math.random() * 3)];
    const aTrouver = rarete === 3 || a.chroma ? 2 : 1; // les rares et les chromatiques demandent deux réussites d'affilée
    const etoileDoree = Math.random() < 0.14, saut = Math.random() < 0.3;
    const heure = K.heureParis(), nuit = heure >= 20 || heure < 7;
    let essais = rarete === 3 ? 2 : 3, reussites = 0, fini = false, anim = null, dernier = performance.now();
    ouvrirModale(f => {
      const t = el('div', 'carte entete-capture');
      const ligne = el('div', 'ligne-titre');
      ligne.append(el('p', 'nom-espece', nomDe(a.code)), etoiles(rarete));
      t.append(ligne);
      if (a.chroma) t.append(el('span', 'chroma-tag', '✨ Chromatique'));
      t.append(el('p', 'info', JEUX[jeu].nom + ' : ' + JEUX[jeu].aide + (aTrouver > 1 ? ' Il faut réussir deux fois de suite !' : '') + (temperament >= 60 ? ' Il est farouche.' : '')));
      const scene = el('div', 'scene-capture');
      scene.innerHTML = decorBiome(a.biome || 'parc', nuit);
      const bete = svgEl(a.code, 'jc', 0, a.chroma); bete.classList.add('creature');
      const zoneBete = el('div', 'bete'); zoneBete.append(bete); scene.append(zoneBete);
      const compte = el('p', 'essais'), verdict = el('p', 'verdict'), bas = el('div');
      const majCompte = () => { compte.textContent = (aTrouver > 1 ? 'Réussites : ' + reussites + ' / ' + aTrouver + ' · ' : '') + H.compter(essais, 'essai') + ' restant' + (essais > 1 ? 's' : ''); };
      majCompte();
      f.append(t, scene, compte, verdict, bas);

      // ----- Les trois jeux -----
      let etat = {};
      const reagir = cls => { zoneBete.classList.remove('esquive', 'saute', 'touche'); void zoneBete.offsetWidth; zoneBete.classList.add(cls); };
      if (jeu === 'anneau') {
        const cible = el('div', 'cible'), anneau = el('div', 'anneau'); scene.append(cible, anneau);
        const tol = [0.11, 0.08, 0.06][rarete - 1];
        const nouvellePeriode = () => Math.max(620, (1700 - temperament * 10) / vitesse) * (0.75 + Math.random() * 0.55);
        etat = { ph: 0, periode: nouvellePeriode() };
        etat.maj = dt => {
          etat.ph += dt / etat.periode;
          if (etat.ph >= 1) { etat.ph -= 1; etat.periode = nouvellePeriode(); }
          let ph = etat.ph; if (rarete >= 2) ph = ph * ph * (3 - 2 * ph);
          etat.ech = 2.2 - ph * 1.8; anneau.style.transform = 'scale(' + etat.ech.toFixed(3) + ')';
        };
        etat.toucher = () => { const e = Math.abs(etat.ech - 1); return e < tol ? 'ok' : e < tol * 2.2 ? 'presque' : 'non'; };
      } else if (jeu === 'balancier') {
        const jauge = el('div', 'jauge'), zone = el('div', 'zone-verte'), aiguille = el('div', 'aiguille');
        jauge.append(zone, aiguille); scene.append(jauge);
        const largeur = [0.24, 0.17, 0.12][rarete - 1];
        const placer = () => { etat.centre = largeur / 2 + 0.05 + Math.random() * (0.9 - largeur); zone.style.width = (largeur * 100) + '%'; zone.style.transform = 'translateX(' + ((etat.centre - largeur / 2) / largeur * 100) + '%)'; };
        etat = { x: 0, sens: 1, v: 0.00055 * vitesse };
        placer();
        etat.maj = dt => {
          etat.x += etat.sens * etat.v * dt;
          if (etat.x > 1 || etat.x < 0) { etat.sens *= -1; etat.x = Math.max(0, Math.min(1, etat.x)); etat.v = 0.00055 * vitesse * (0.8 + Math.random() * 0.6); }
          aiguille.style.transform = 'translateX(' + (etat.x * jauge.clientWidth) + 'px)';
        };
        etat.toucher = () => { const e = Math.abs(etat.x - etat.centre); const r = e < largeur / 2 ? 'ok' : e < largeur ? 'presque' : 'non'; placer(); return r; };
      } else {
        const rond = el('div', 'rond-cible'), d = [66, 54, 44][rarete - 1];
        rond.style.width = rond.style.height = d + 'px'; scene.append(rond);
        etat = { t: Math.random() * 10, fx: 0.0011 * vitesse, fy: 0.0016 * vitesse, px: Math.random() * 6, py: Math.random() * 6 };
        etat.maj = dt => {
          etat.t += dt;
          const W = scene.clientWidth, Hh = scene.clientHeight;
          etat.cx = W / 2 + Math.sin(etat.t * etat.fx + etat.px) * (W / 2 - d / 2 - 8);
          etat.cy = Hh * 0.5 + Math.sin(etat.t * etat.fy + etat.py) * (Hh * 0.32);
          rond.style.transform = 'translate(' + (etat.cx - d / 2) + 'px,' + (etat.cy - d / 2) + 'px)';
        };
        etat.toucher = p => { const e = Math.hypot(p.x - etat.cx, p.y - etat.cy); const r = e < d / 2 + 6 ? 'ok' : e < d ? 'presque' : 'non'; if (r !== 'ok') { etat.px += 1.7; etat.py += 2.3; } return r; };
      }

      // ----- Surprises -----
      let etoile = null;
      if (etoileDoree) setTimeout(() => {
        if (fini) return;
        etoile = el('button', 'etoile-doree', '⭐'); etoile.setAttribute('aria-label', 'Étoile dorée');
        etoile.style.left = (15 + Math.random() * 65) + '%'; etoile.style.top = (12 + Math.random() * 40) + '%';
        etoile.addEventListener('pointerdown', e => { e.stopPropagation(); if (fini) return; verdict.className = 'verdict ok'; verdict.textContent = 'Étoile dorée : capture immédiate !'; gagner(); });
        scene.append(etoile); setTimeout(() => { if (etoile) etoile.remove(); etoile = null; }, 1300);
      }, 1500 + Math.random() * 4000);
      if (saut) setTimeout(() => { if (!fini) reagir('saute'); }, 1200 + Math.random() * 3500);

      const boucle = now => { if (fini) return; const dt = Math.min(64, now - dernier); dernier = now; etat.maj(dt); anim = requestAnimationFrame(boucle); };
      anim = requestAnimationFrame(boucle);
      scene.addEventListener('pointerdown', e => {
        if (fini) return;
        const r0 = scene.getBoundingClientRect(), res = etat.toucher({ x: e.clientX - r0.left, y: e.clientY - r0.top });
        if (res === 'ok') {
          reussites++;
          if (reussites >= aTrouver) return gagner();
          vibrer(8); reagir('touche'); verdict.className = 'verdict ok'; verdict.textContent = 'Encore une fois !'; majCompte(); return;
        }
        essais--; reussites = 0; majCompte(); vibrer(8); reagir('esquive');
        verdict.className = 'verdict ko'; verdict.textContent = res === 'presque' ? 'Presque !' : 'Raté !';
        if (!essais) perdre();
      });
      function terminer() { fini = true; cancelAnimationFrame(anim); if (etoile) etoile.remove(); scene.classList.add('fini'); }
      function gagner() {
        terminer(); vibrer(20);
        zoneBete.classList.add('attrapee');
        const jour = jourIci();
        let p = profil;
        if (canape) p = P.consommer(p, jour, a.appat);
        const r = P.capturer(p, a, jour, Date.now());
        if (r.erreur) { verdict.className = 'verdict ko'; verdict.textContent = r.erreur; return; }
        enregistrerPartie(r.profil);
        if (!/Étoile/.test(verdict.textContent)) { verdict.className = 'verdict ok'; verdict.textContent = 'Capturé !'; }
        if (r.nouvelleEspece || r.nouvelles.length || a.chroma) feter('decouverte'); else son('capture');
        if (a.chroma) bas.append(el('p', 'revelation', '✨ Un chromatique rejoint ta collection !'));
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
        zoneBete.classList.add('fuite');
        const jour = jourIci();
        let p = profil;
        if (canape) p = P.consommer(p, jour, a.appat);
        enregistrerPartie(P.rater(p, a, jour));
        verdict.className = 'verdict ko'; verdict.textContent = 'Il s\'est enfui…'; son('rate');
        const fermer = el('button', 'bouton second', 'Fermer'); fermer.addEventListener('click', fermerModale); bas.append(fermer);
        apresCapture();
      }
    });
  }
  function apresCapture() { afficherLabo(); afficherBestiaire(); afficherCarnet(); if (donnees) dessinerApparitions(); }

  // ---------- Mode canapé : 3 rencontres par jour au maximum, sans bouger ----------
  function modeCanape() {
    const jour = jourIci(), r = P.rencontresDuJour(profil, jour);
    ouvrirModale(f => {
      f.append(el('h2', 'sous-titre', 'Mode canapé'));
      f.append(el('p', 'info', 'Explore un biome depuis chez toi. Rencontres aujourd\'hui : ' + r.restantes + ' sur ' + r.total + '. Appâts : ' + r.appats + '.'));
      let appat = false;
      if (r.appats > 0 && r.restantes) {
        const l = el('label', 'interrupteur'), i = el('input'); i.type = 'checkbox';
        i.addEventListener('change', () => { appat = i.checked; });
        l.append(el('span', '', 'Utiliser un appât (rencontre peu commune ou rare, compte dans les 3)'), i); f.append(l);
      }
      const g = el('div', 'biomes-choix');
      Object.keys(C.BIOMES).forEach(b => {
        const bt = el('button', '', C.BIOMES[b].nom); bt.style.borderLeftColor = C.BIOMES[b].couleur;
        bt.disabled = !r.restantes;
        bt.addEventListener('click', () => {
          if (!r.restantes) { toast('Plus de rencontre aujourd\'hui : reviens demain.'); return; }
          const a = P.rencontre(profil, b, jour, appat);
          ouvrirModale(f2 => {
            const portrait = svgEl(a.code, 'cn'); portrait.setAttribute('class', 'portrait'); f2.append(portrait);
            const c = el('div', 'carte'), sous = el('div', 'sous');
            c.append(titre(a.code));
            sous.append(el('span', 'pastille', C.BIOMES[a.biome].nom), etoiles(a.rarete));
            c.append(sous);
            const go = el('button', 'bouton', 'Tenter la capture'); go.addEventListener('click', () => jeuCapture(a, true));
            c.append(go); f2.append(c, fiche(G.lire(a.code), true));
          });
        });
        g.append(bt);
      });
      f.append(g);
      if (!r.restantes) f.append(el('p', 'info', 'Plus de rencontre aujourd\'hui : le mode canapé revient demain. Sur la carte, tu peux toujours capturer en te promenant.'));
      const b = el('button', 'bouton second', 'Fermer'); b.addEventListener('click', fermerModale); f.append(b);
    });
  }

  // ---------- Navigation ----------
  function ouvrir(nom) {
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'ecran-' + nom));
    document.querySelectorAll('#onglets button').forEach(b => b.classList.toggle('actif', b.dataset.ecran === nom));
    document.querySelector('main').classList.toggle('plein', nom === 'carte');
    document.body.dataset.ecran = nom; // décor propre à l'écran
    ambiance(AMBIANCE[nom] || 'carte');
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
    majPassager();
    afficherADN();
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
  $('voir-arbre').addEventListener('click', () => montrerArbre());
  $('combat-jour').addEventListener('click', () => { const adv = B.adversairesDuJour(jourIci(), joueur, equipeCodes('equipe')); lancerCombat(adv, adv.map(c => nomDe(c))); });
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
  $('saisie').addEventListener('input', e => analyser(e.target.value));
  $('musique').addEventListener('change', e => { try { localStorage.setItem('hbx_musique', e.target.checked ? '1' : '0'); } catch (x) { /* rien */ } if (window.Musique) Musique.regler(e.target.checked); });
  $('sons').addEventListener('change', e => { try { localStorage.setItem('hbx_sons', e.target.checked ? '1' : '0'); } catch (x) { /* rien */ } if (e.target.checked) son('objectif'); });
  let ongletCarnet = 'saison';
  function montrerOngletCarnet(nom) {
    ongletCarnet = nom;
    document.querySelectorAll('#segments-carnet button').forEach(b => { const ok = b.dataset.onglet === nom; b.classList.toggle('actif', ok); b.setAttribute('aria-selected', ok); });
    document.querySelectorAll('.onglet-carnet').forEach(d => d.classList.toggle('actif', d.dataset.onglet === nom));
  }
  document.querySelectorAll('#segments-carnet button').forEach(b => b.addEventListener('click', () => { vibrer(8); montrerOngletCarnet(b.dataset.onglet); }));
  $('revoir-tuto').addEventListener('click', () => montrerTuto());
  // Sujet ntfy pour les notifications d'éclosion (enregistré dans la partie : le script le lit)
  $('ntfy-ok').addEventListener('click', () => {
    const v = $('ntfy').value.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
    $('ntfy').value = v;
    enregistrerPartie(Object.assign({}, profil, { reglages: Object.assign({}, profil.reglages, { ntfy: v }) }));
    toast(v ? 'Sujet enregistré : ' + v : 'Notifications coupées');
  });
  $('ntfy-test').addEventListener('click', async () => {
    const v = $('ntfy').value.trim(); if (!v) { toast('Choisis d\'abord un sujet.'); return; }
    try { await fetch('https://ntfy.sh/' + encodeURIComponent(v), { method: 'POST', body: 'Test Hybridex : les notifications marchent !' }); toast('Message de test envoyé'); } catch (e) { toast('Envoi impossible (réseau ?)'); }
  });
  $('meteo-ici').addEventListener('click', () => { if (meteo) toast(C.METEO[meteo].symbole + ' Il fait « ' + C.METEO[meteo].nom.toLowerCase() + ' » chez toi : ' + C.METEO[meteo].texte + ' sur la carte.'); });
  $('puce-adn').addEventListener('click', () => { ouvrir('labo'); setTimeout(() => $('titre-boutique').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth' }), 80); });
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
