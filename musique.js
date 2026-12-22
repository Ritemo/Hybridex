/* Hybridex : musique d'ambiance générée (aucun fichier). Une boucle douce par ambiance : carte, labo, combat.
   Une nappe d'accords à chaque mesure et une mélodie tirée de la gamme du thème, toujours un peu différente.
   Démarre au premier geste de l'utilisateur (règle des navigateurs), se coupe quand l'appli passe en arrière-plan.
   Utilisable dans le navigateur (window.Musique) ; dans Node, seule la liste des thèmes est exposée (tests). */
(function (racine) {
  'use strict';
  const THEMES = {
    carte: { bpm: 84, base: 60, gamme: [0, 2, 4, 7, 9, 12, 14], accords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], onde: 'triangle', densite: 0.5, basse: false, volume: 0.05 },
    labo: { bpm: 70, base: 57, gamme: [0, 3, 5, 7, 10, 12, 15], accords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]], onde: 'sine', densite: 0.42, basse: false, volume: 0.06 },
    combat: { bpm: 126, base: 55, gamme: [0, 3, 5, 7, 10, 12], accords: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]], onde: 'square', densite: 0.62, basse: true, volume: 0.022 }
  };
  const VOLUME = 0.55; // volume général, volontairement bas

  let ctx = null, maitre = null, theme = 'carte', actif = false, autorise = true, prochain = 0, pas = 0, minuterie = null, graine = 7;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };

  function note(t, m, duree, onde, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = onde; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, duree / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g); g.connect(maitre); o.start(t); o.stop(t + duree + 0.05);
  }
  function nappe(t, accord, base, duree) {
    accord.forEach(i => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz(base - 12 + i);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.035, t + duree * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + duree);
      o.connect(g); g.connect(maitre); o.start(t); o.stop(t + duree + 0.05);
    });
  }
  // Prévoit les notes du quart de seconde à venir (horloge audio, sans à-coups)
  function planifier() {
    const th = THEMES[theme]; if (!th || !ctx) return;
    const croche = 60 / th.bpm / 2;
    if (prochain < ctx.currentTime) prochain = ctx.currentTime + 0.05;
    while (prochain < ctx.currentTime + 0.3) {
      const mesure = Math.floor(pas / 8) % 4, dans = pas % 8, accord = th.accords[mesure];
      if (dans === 0) nappe(prochain, accord, th.base, croche * 8);
      if (th.basse && dans % 2 === 0) note(prochain, th.base - 24 + accord[0], croche * 0.9, 'triangle', 0.07);
      if (dans !== 7 && hasard() < th.densite) {
        const m = th.base + th.gamme[Math.floor(hasard() * th.gamme.length)];
        note(prochain, m, croche * (hasard() < 0.3 ? 2 : 1) * 0.95, th.onde, th.volume);
      }
      prochain += croche; pas++;
    }
  }
  function demarrer() {
    if (!autorise || actif) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (!maitre) { maitre = ctx.createGain(); maitre.gain.value = 0; maitre.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume();
      maitre.gain.cancelScheduledValues(ctx.currentTime);
      maitre.gain.setValueAtTime(maitre.gain.value, ctx.currentTime);
      maitre.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 1.5); // entrée en fondu
      actif = true; prochain = ctx.currentTime + 0.1;
      minuterie = setInterval(planifier, 100);
    } catch (e) { actif = false; }
  }
  function arreter() {
    if (!actif) return;
    actif = false; clearInterval(minuterie); minuterie = null;
    try { maitre.gain.cancelScheduledValues(ctx.currentTime); maitre.gain.setValueAtTime(maitre.gain.value, ctx.currentTime); maitre.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4); } catch (e) { /* rien */ }
  }
  // Change d'ambiance : petit creux de volume, puis nouvelle phrase depuis le début
  function jouer(nom) {
    if (!THEMES[nom] || nom === theme) return;
    theme = nom; pas = 0;
    if (actif && ctx) {
      const t = ctx.currentTime;
      maitre.gain.cancelScheduledValues(t); maitre.gain.setValueAtTime(maitre.gain.value, t);
      maitre.gain.linearRampToValueAtTime(VOLUME * 0.2, t + 0.25); maitre.gain.linearRampToValueAtTime(VOLUME, t + 1.4);
    }
  }
  function regler(oui) { autorise = !!oui; if (autorise) demarrer(); else arreter(); }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { THEMES }; return; }
  // Premier geste : la musique peut démarrer ; arrière-plan : on coupe
  document.addEventListener('pointerdown', () => { if (autorise && !actif) demarrer(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); else if (autorise && ctx) demarrer(); });
  racine.Musique = { THEMES, jouer, regler, actif: () => actif };
})(typeof self !== 'undefined' ? self : this);
