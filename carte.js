/* Hybridex : logique de la carte (ticket #7), sans écran.
   - cases d'environ 500 m, identiques pour tous les joueurs
   - biomes tirés des données OpenStreetMap (requête Overpass)
   - apparitions déterministes : même case + même jour = mêmes créatures pour tout le monde
   - aucune créature sur une route ou une voie ferrée, sortie selon le rythme de l'espèce
   La position du joueur n'est jamais enregistrée : seules les cases servent de repère.
   Utilisable dans le navigateur (window.Carte) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const X = () => enNode ? require('./croisement.js') : racine.Croisement;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;

  const PAS_LAT = 0.0045, PAS_LNG = 0.0065; // environ 500 m x 450 à 500 m en France
  const MARGE = 0.0012;                     // environ 100 m de plus autour de la zone demandée
  const PAR_CASE = 24;                      // points tirés par case et par jour (environ la moitié sortent à une heure donnée)
  const ECART_ROUTE = 15;                   // mètres : pas de créature plus près d'une route ou d'un rail
  const SAISON = 's1';
  // Serveurs Overpass gratuits, essayés dans l'ordre si le précédent ne répond pas
  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

  // ---------- Géométrie ----------
  const RAD = Math.PI / 180;
  function distance(a, b) { // en mètres (a, b : [lat, lng])
    const dLat = (b[0] - a[0]) * RAD, dLng = (b[1] - a[1]) * RAD;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  }
  // Distance d'un point à un segment, en mètres (projection locale, assez précise à l'échelle d'une rue)
  function distanceSegment(p, a, b) {
    const k = Math.cos(p[0] * RAD) * 111320, m = 110540;
    const ax = (a[1] - p[1]) * k, ay = (a[0] - p[0]) * m, bx = (b[1] - p[1]) * k, by = (b[0] - p[0]) * m;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const x = ax + t * dx, y = ay + t * dy;
    return Math.sqrt(x * x + y * y);
  }
  function distanceLigne(p, ligne) {
    let min = Infinity;
    for (let i = 1; i < ligne.length; i++) min = Math.min(min, distanceSegment(p, ligne[i - 1], ligne[i]));
    return min;
  }
  function dansPolygone(p, poly) {
    let dedans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [yi, xi] = poly[i], [yj, xj] = poly[j];
      if (((yi > p[0]) !== (yj > p[0])) && (p[1] < (xj - xi) * (p[0] - yi) / (yj - yi) + xi)) dedans = !dedans;
    }
    return dedans;
  }

  // ---------- Cases ----------
  function caseDe(lat, lng) { return { i: Math.floor(lat / PAS_LAT), j: Math.floor(lng / PAS_LNG) }; }
  function bornes(i, j) { return { sud: i * PAS_LAT, nord: (i + 1) * PAS_LAT, ouest: j * PAS_LNG, est: (j + 1) * PAS_LNG }; }
  function voisines(i, j) { const l = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) l.push({ i: i + a, j: j + b }); return l; }

  // ---------- Données OpenStreetMap ----------
  // Requête courte (zone commune en tête) : moins lourde pour le service gratuit Overpass
  function requete(i, j) {
    const s = bornes(i - 1, j - 1), n = bornes(i + 1, j + 1);
    const bb = [s.sud - MARGE, s.ouest - MARGE, n.nord + MARGE, n.est + MARGE].map(v => v.toFixed(5)).join(',');
    return '[out:json][timeout:25][bbox:' + bb + '];(' +
      'way[natural~"^(water|wood|scrub|heath|wetland|grassland)$"];rel[natural~"^(water|wood)$"];' +
      'way[landuse~"^(forest|meadow|farmland|orchard|vineyard|grass|recreation_ground|allotments)$"];rel[landuse=forest];' +
      'way[leisure~"^(park|garden|nature_reserve|pitch|playground)$"];rel[leisure=park];' +
      'way[waterway~"^(river|stream|canal|riverbank)$"];' +
      'way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)"];' +
      'way[railway~"^(rail|light_rail|tram|subway)$"];' +
      ');out geom;';
  }

  function typeZone(t) {
    if (!t) return null;
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.natural === 'wetland') return 'eau';
    if (t.natural === 'wood' || t.landuse === 'forest' || t.natural === 'scrub') return 'foret';
    if (['park', 'garden', 'nature_reserve', 'pitch', 'playground'].indexOf(t.leisure) >= 0 || ['grass', 'recreation_ground', 'allotments'].indexOf(t.landuse) >= 0) return 'parc';
    if (['meadow', 'farmland', 'orchard', 'vineyard'].indexOf(t.landuse) >= 0 || t.natural === 'heath' || t.natural === 'grassland') return 'champ';
    return null;
  }

  // Transforme la réponse Overpass en zones (polygones) et lignes (routes, rails, rivières)
  function lireOsm(json) {
    const zones = [], routes = [], rails = [], rivieres = [];
    const pts = g => (g || []).map(p => [p.lat, p.lon]);
    (json.elements || []).forEach(e => {
      const t = e.tags || {};
      if (e.type === 'way') {
        const l = pts(e.geometry); if (l.length < 2) return;
        if (t.highway) { routes.push(l); return; }
        if (t.railway) { rails.push(l); return; }
        if (t.waterway && t.waterway !== 'riverbank') { rivieres.push(l); return; }
        const z = typeZone(t);
        if (z && l.length >= 4) zones.push({ type: z, poly: l });
      } else if (e.type === 'relation') {
        const z = typeZone(t); if (!z) return;
        (e.members || []).filter(m => m.role === 'outer' && m.geometry).forEach(m => { const l = pts(m.geometry); if (l.length >= 4) zones.push({ type: z, poly: l }); });
      }
    });
    return { zones, routes, rails, rivieres };
  }

  // Ordre de priorité quand des zones se chevauchent (un étang dans un parc reste de l'eau)
  const PRIORITE = ['eau', 'foret', 'parc', 'champ'];
  // Mode passager (voiture, train) : pas de lecture OpenStreetMap à chaque case traversée.
  // Le biome de chaque point est tiré au hasard (toujours le même pour un point donné), surtout de la campagne.
  const EN_ROUTE = { zones: [], rivieres: [], routes: [], rails: [], voyage: true };
  const BIOMES_ROUTE = [['champ', 35], ['foret', 28], ['parc', 15], ['eau', 12], ['ville', 10]];
  function biomeDeRoute(p) {
    let r = X().graine('route:' + p[0].toFixed(5) + ':' + p[1].toFixed(5))() * 100;
    for (const [b, poids] of BIOMES_ROUTE) { if (r < poids) return b; r -= poids; }
    return 'champ';
  }
  function biomeDe(p, d) {
    if (d.voyage) return biomeDeRoute(p);
    if (d.rivieres.some(l => distanceLigne(p, l) < 20)) return 'eau';
    const dans = d.zones.filter(z => dansPolygone(p, z.poly)).map(z => z.type);
    for (const b of PRIORITE) if (dans.indexOf(b) >= 0) return b;
    // Hors des zones : près des rues, c'est la ville ; loin de tout, la campagne
    return d.routes.some(l => distanceLigne(p, l) < 45) ? 'ville' : 'champ';
  }
  function tropPresDUneVoie(p, d) {
    return d.routes.concat(d.rails).some(l => distanceLigne(p, l) < ECART_ROUTE);
  }

  // ---------- Apparitions ----------
  // Rythme de chaque fondatrice (lu une seule fois)
  let rythmes = null;
  const rythmeDe = f => { if (!rythmes) { rythmes = {}; C().FONDATRICES.forEach(x => { rythmes[x.nom] = G().lire(x.code).rythme; }); } return rythmes[f.nom]; };
  const DEHORS = { diurne: h => h >= 7 && h < 20, nocturne: h => h >= 20 || h < 7, 'crépusculaire': h => (h >= 5 && h < 10) || (h >= 17 && h < 23) };
  // heure (facultative) : on ne tire que parmi les espèces qui sortent à cette heure-là
  // meteo (facultatif) : 'pluie', 'soleil'... ; l'élément qui profite du temps a plus de chances de sortir
  function tirerEspece(biome, rand, heure, meteo) {
    let liste = C().FONDATRICES.filter(f => f.biome === biome);
    if (heure !== undefined && heure !== null) { const dehors = liste.filter(f => DEHORS[rythmeDe(f)](heure)); if (dehors.length) liste = dehors; }
    const m = meteo && C().METEO ? C().METEO[meteo] : null;
    const poids = liste.map(f => C().POIDS_RARETE[f.rarete] * (m && G().element(+f.code.slice(14, 16)) === m.element ? m.bonus : 1));
    let r = rand() * poids.reduce((a, b) => a + b, 0);
    for (let k = 0; k < liste.length; k++) { r -= poids[k]; if (r < 0) return liste[k]; }
    return liste[liste.length - 1];
  }
  // Biome où vit une espèce créée au labo : l'eau pour les nageurs, sinon selon son élément et son régime
  function biomeHybride(code) {
    const f = G().lire(code);
    if (['nage', 'plongée'].indexOf(f.locomotion.exprime) >= 0 || f.element === 'Eau') return 'eau';
    if (['herbivore', 'frugivore'].indexOf(f.regime) >= 0) return 'champ';
    return { Plante: 'foret', Feu: 'parc', Neutre: 'ville' }[f.element] || 'ville';
  }
  const PART_HYBRIDES = 0.2;
  const CHANCE_CHROMA = 1 / 200; // créatures chromatiques dans la nature // une créature sur cinq peut être une espèce créée par un joueur, si le biome en a

  // Créatures d'une case pour un jour donné (date : 'AAAA-MM-JJ', heure de Paris).
  // creees : espèces créées par les joueurs [{ cle, code, niveau, nom }], les mêmes pour tous grâce à la sauvegarde commune.
  // heure (facultative) : chaque point accueille une créature qui sort à cette heure ; quand on passe du jour au soir,
  // puis à la nuit, d'autres créatures prennent la place (identifiant différent).
  function apparitions(i, j, date, d, creees, heure, meteo) {
    const moment = (heure === undefined || heure === null ? '' : ':' + Object.keys(DEHORS).filter(r => DEHORS[r](heure)).map(r => r[0]).join('')) + (meteo ? ':' + meteo : '');
    const liste = (creees || []).slice().sort((x, y) => x.cle < y.cle ? -1 : 1).map(x => Object.assign({ biome: biomeHybride(x.code) }, x));
    const rand = X().graine(SAISON + ':' + date + ':' + i + ':' + j);
    const b = bornes(i, j), out = [];
    for (let k = 0; k < PAR_CASE; k++) {
      let p = [b.sud + rand() * PAS_LAT, b.ouest + rand() * PAS_LNG];
      const graineCreature = rand(); // toujours tiré, même si le point est écarté (les suivants ne bougent pas)
      // Trop près d'une route ou d'un rail : jusqu'à 5 autres essais dans la case (tirage à part, toujours le même)
      const reessai = X().graine('re' + graineCreature);
      for (let e = 0; e < 5 && tropPresDUneVoie(p, d); e++) p = [b.sud + reessai() * PAS_LAT, b.ouest + reessai() * PAS_LNG];
      if (tropPresDUneVoie(p, d)) continue;
      const biome = biomeDe(p, d);
      const ici = liste.filter(x => x.biome === biome), r2 = X().graine('h' + graineCreature);
      if (ici.length && r2() < PART_HYBRIDES) {
        const h = ici[Math.floor(r2() * ici.length)];
        const code = X().individu({ code: h.code }, X().graine('i' + graineCreature));
        out.push({ id: date + ':' + i + ':' + j + ':' + k + moment, lat: p[0], lng: p[1], biome, espece: h.nom || G().lire(h.code).espece.nom, fondatrice: null, cle: h.cle, rarete: 3, niveau: h.niveau || 2, code,
          chroma: X().graine('c' + graineCreature + moment)() < CHANCE_CHROMA });
        continue;
      }
      const espece = tirerEspece(biome, X().graine(String(graineCreature) + moment), heure, meteo);
      let code = X().individu(espece, X().graine('i' + graineCreature + moment));
      // l'individu garde le rythme de son espèce (sinon il pourrait ne pas sortir à cette heure)
      if (moment) code = code.slice(0, 16) + espece.code.slice(16, 18) + code.slice(18);
      out.push({ id: date + ':' + i + ':' + j + ':' + k + moment, lat: p[0], lng: p[1], biome, espece: espece.nom, fondatrice: espece.id, rarete: espece.rarete, niveau: 1, code,
        chroma: X().graine('c' + graineCreature + moment)() < CHANCE_CHROMA });
    }
    return out;
  }

  // ---------- Rythme : qui sort à quelle heure ----------
  function sortie(code, heure) {
    return DEHORS[G().lire(code).rythme](heure);
  }

  // Date et heure de Paris (les apparitions changent à minuit, heure française)
  function jourParis(t) {
    const p = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t || new Date());
    return p; // AAAA-MM-JJ
  }
  function heureParis(t) {
    const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' }).formatToParts(t || new Date());
    return +p.find(x => x.type === 'hour').value;
  }

  // Code météo WMO (Open-Meteo) vers le temps qui compte pour le jeu
  function meteoDe(code, temperature, jour) {
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].indexOf(code) >= 0) return 'pluie';
    if ([71, 73, 75, 77, 85, 86].indexOf(code) >= 0) return 'neige';
    if ([45, 48].indexOf(code) >= 0) return 'brume';
    if ((code === 0 || code === 1) && jour) return temperature >= 25 ? 'chaleur' : 'soleil';
    return null;
  }
  const api = { EN_ROUTE, biomeDeRoute, meteoDe, biomeHybride, PAR_CASE, PAS_LAT, PAS_LNG, OVERPASS, ECART_ROUTE, distance, distanceLigne, dansPolygone, caseDe, bornes, voisines, requete, lireOsm, biomeDe, tropPresDUneVoie, apparitions, sortie, jourParis, heureParis };
  if (enNode) module.exports = api;
  else racine.Carte = api;
})(typeof self !== 'undefined' ? self : this);
