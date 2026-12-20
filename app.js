/* Hybridex : l'appli (choix du joueur, onglets, carnet et sauvegarde commune). */
(function () {
  'use strict';
  const H = window.Hybridex, S = window.Sync, G = window.Genetique;
  const VERSION_APPLI = '0.2.0';
  const COULEURS = { mathieu: '#b6f23c', priam: '#39d0ff', marion: '#ff5fa2' };
  const $ = id => document.getElementById(id);

  let joueur = null, profil = null;

  // ---------- Stockage local ----------
  const lireLocal = j => { try { return JSON.parse(localStorage.getItem('hbx_profil_' + j) || 'null'); } catch (e) { return null; } };
  const ecrireLocal = p => { try { localStorage.setItem('hbx_profil_' + p.joueur, JSON.stringify(p)); } catch (e) { /* rien */ } };

  function enregistrer(changements) {
    profil = H.modifier(profil, changements);
    ecrireLocal(profil);
    S.envoyer(profil);
  }

  // ---------- Petits outils ----------
  let minuterieToast = null;
  function toast(texte) {
    const t = $('toast'); t.textContent = texte; t.classList.add('visible');
    clearTimeout(minuterieToast); minuterieToast = setTimeout(() => t.classList.remove('visible'), 2400);
  }
  const date = ms => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(ms));
  const nomJoueur = j => (H.JOUEURS.find(x => x.id === j) || {}).nom || j;

  function avatar(el, j) { el.textContent = nomJoueur(j).charAt(0); el.style.background = COULEURS[j]; }

  // ---------- Choix du joueur ----------
  function montrerChoix() {
    const liste = $('liste-joueurs'); liste.innerHTML = '';
    H.JOUEURS.forEach(j => {
      const b = document.createElement('button'); b.className = 'joueur';
      const a = document.createElement('span'); a.className = 'avatar'; avatar(a, j.id);
      b.append(a, document.createTextNode(j.nom));
      b.addEventListener('click', () => choisir(j.id));
      liste.appendChild(b);
    });
    $('choix').classList.add('visible');
  }

  function choisir(j) {
    joueur = j;
    try { localStorage.setItem('hbx_joueur', j); } catch (e) { /* rien */ }
    profil = lireLocal(j);
    if (!profil) { profil = H.nouveauProfil(j); ecrireLocal(profil); }
    $('choix').classList.remove('visible');
    afficher();
    synchroniser();
  }

  // ---------- Sauvegarde commune ----------
  async function synchroniser() {
    const c = S.conf();
    if (!c || c.joueur !== joueur) { majEtat('local'); return; }
    const distant = await S.telecharger();
    const garde = H.plusRecent(profil, distant);
    if (garde && garde !== profil) { profil = garde; ecrireLocal(profil); afficher(); toast('Partie récupérée depuis la sauvegarde commune'); }
    else if (!distant || profil.maj > (distant.maj || 0)) S.envoyer(profil, true);
  }

  function majEtat(e) {
    const c = S.conf(), relie = c && c.joueur === joueur;
    const etat = relie ? e : 'local';
    $('etat').className = 'etat ' + etat;
    const textes = { local: 'Sur cet appareil seulement', ok: 'À jour', envoi: 'Envoi en cours…', horsligne: 'Hors ligne, envoi plus tard', erreur: 'Erreur : vérifie la clé' };
    $('resume').innerHTML = '';
    [['État', textes[etat] || etat], ['Dernière modification', profil ? date(profil.maj) : '']].forEach(([a, b]) => {
      const l = document.createElement('div'); l.className = 'ligne';
      const x = document.createElement('span'); x.textContent = a; const y = document.createElement('span'); y.textContent = b;
      l.append(x, y); $('resume').appendChild(l);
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
    // En reliant un appareil, la partie déjà enregistrée dans le script fait foi (elle n'est jamais écrasée)
    const distant = await S.telecharger();
    if (distant && !distant.vierge && distant.joueur === joueur) {
      profil = distant; ecrireLocal(profil); afficher();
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
  function el(tag, classe, texte) { const e = document.createElement(tag); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }

  function fiche(f) {
    const z = document.createDocumentFragment();
    const tete = el('div', 'carte');
    tete.append(el('p', 'nom-espece', f.espece.nom));
    const sous = el('div', 'sous');
    sous.append(el('span', 'pastille ' + f.element.toLowerCase(), f.element), el('span', 'pastille', 'Taille ' + f.taille), el('span', 'pastille', f.rythme));
    tete.append(sous);
    const ligne = (k, v, absent, alerte) => {
      const l = el('div', 'carac' + (absent ? ' absent' : ''));
      const val = el('span', 'v' + (alerte ? ' alerte' : ''), v);
      l.append(el('span', 'k', k), val); return l;
    };
    tete.append(el('p', 'etiquette', 'Morphologie'));
    [['Corps', 'corps'], ['Tête', 'tete'], ['Queue', 'queue'], ['Pattes', 'pattes'], ['Ailes', 'ailes']].forEach(([k, c]) => {
      const v = f.caracteres[c].replace(/^(Corps|Tête|Queue) /, '');
      tete.append(ligne(k, v.charAt(0).toUpperCase() + v.slice(1), f.absents.indexOf(c) >= 0));
    });
    z.append(tete);

    const eco = el('div', 'carte');
    eco.append(el('p', 'etiquette', 'Écologie'));
    eco.append(ligne('Locomotion', f.locomotion.texte, false, !f.locomotion.ok));
    eco.append(ligne('Régime', f.regime), ligne('Rythme', f.rythme), ligne('Tempérament', f.temperament));
    z.append(eco);

    const apt = el('div', 'carte');
    apt.append(el('p', 'etiquette', 'Aptitudes'));
    [['Taille', 'taille'], ['Force', 'force'], ['Vitalité', 'vitalite'], ['Vitesse', 'vitesse']].forEach(([k, c]) => {
      const b = el('div', 'barre'), piste = el('div', 'piste'), r = el('div', 'rempli');
      r.style.transform = 'scaleX(' + (f.aptitudes[c] / 99) + ')';
      piste.append(r); b.append(el('span', 'k', k), piste, el('span', 'n', String(f.aptitudes[c]).padStart(2, '0')));
      apt.append(b);
    });
    z.append(apt);
    return z;
  }

  function analyser(code) {
    const propre = String(code || '').replace(/\D/g, '');
    const z = $('fiche-labo'), msg = $('msg-saisie');
    z.innerHTML = ''; msg.textContent = '';
    if (!propre) return;
    if (propre.length !== 28) { msg.textContent = propre.length + ' chiffres sur 28'; return; }
    z.append(fiche(G.lire(propre)));
    try { localStorage.setItem('hbx_analyse', propre); } catch (e) { /* rien */ }
  }
  const espace = c => c.replace(/(\d{2})(?=\d)/g, '$1 ');

  // ---------- Affichage ----------
  function afficherGenome() {
    const z = $('genome'); z.innerHTML = '';
    H.decouper(profil.oeuf).forEach(c => {
      const bloc = document.createElement('div'); bloc.className = 'chromo';
      const t = document.createElement('p'); t.className = 'etiquette'; t.textContent = c.nom;
      const g = document.createElement('div'); g.className = 'genes';
      c.genes.forEach(x => {
        const d = document.createElement('div'); d.className = 'gene' + (x.valeur === '00' && x.nom !== 'Corps' && x.nom !== 'Tête' ? ' zero' : '');
        const v = document.createElement('div'); v.className = 'v'; v.textContent = x.valeur;
        const n = document.createElement('div'); n.className = 'n'; n.textContent = x.nom;
        d.append(v, n); g.appendChild(d);
      });
      bloc.append(t, g); z.appendChild(bloc);
    });
    $('code').textContent = espace(profil.oeuf);
    $('oeuf-nom').textContent = G.lire(profil.oeuf).espece.nom;
  }

  function afficher() {
    avatar($('puce-avatar'), joueur);
    $('puce-nom').textContent = profil.pseudo || nomJoueur(joueur);
    if (document.activeElement !== $('pseudo')) $('pseudo').value = profil.pseudo || '';
    afficherGenome();
    majEtat(S.etat());
  }

  function ouvrir(nom) {
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'ecran-' + nom));
    document.querySelectorAll('#onglets button').forEach(b => b.classList.toggle('actif', b.dataset.ecran === nom));
    try { localStorage.setItem('hbx_onglet', nom); } catch (e) { /* rien */ }
    window.scrollTo(0, 0);
  }

  // ---------- Événements ----------
  document.querySelectorAll('#onglets button').forEach(b => b.addEventListener('click', () => ouvrir(b.dataset.ecran)));
  $('puce').addEventListener('click', montrerChoix);
  $('changer').addEventListener('click', montrerChoix);
  $('relier').addEventListener('click', relier);
  $('delier').addEventListener('click', delier);
  $('pseudo').addEventListener('input', e => {
    const v = e.target.value.trim().slice(0, 24);
    if (!v || v === profil.pseudo) return;
    enregistrer({ pseudo: v });
    $('puce-nom').textContent = v;
    majEtat(S.etat());
  });
  $('saisie').addEventListener('input', e => analyser(e.target.value));
  $('mon-oeuf').addEventListener('click', () => { $('saisie').value = espace(profil.oeuf); analyser(profil.oeuf); });
  $('hasard').addEventListener('click', () => { const c = H.genomeAleatoire(); $('saisie').value = espace(c); analyser(c); });
  // Au retour sur l'appli (autre appareil utilisé entre-temps), on récupère la partie la plus récente
  document.addEventListener('visibilitychange', () => { if (!document.hidden && profil) synchroniser(); });

  // ---------- Démarrage ----------
  $('version').textContent = 'Hybridex ' + VERSION_APPLI;
  let ouvert = 'carnet';
  try { ouvert = localStorage.getItem('hbx_onglet') || 'carnet'; } catch (e) { /* rien */ }
  ouvrir(ouvert);
  let j = null;
  try { j = localStorage.getItem('hbx_joueur'); } catch (e) { /* rien */ }
  if (j && H.JOUEURS.some(x => x.id === j)) choisir(j); else montrerChoix();
  let derniere = null;
  try { derniere = localStorage.getItem('hbx_analyse'); } catch (e) { /* rien */ }
  if (derniere) { $('saisie').value = espace(derniere); analyser(derniere); }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
