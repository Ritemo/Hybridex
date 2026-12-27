/* Hybridex : dessin d'une créature à partir de son génome (ticket #4).
   Style cartoon : contour épais, couleurs saturées, gros yeux. Le même code donne toujours le même dessin.
   Dessin.svg(code) renvoie le texte d'un <svg> (viewBox 0 0 200 200).
   Utilisable dans le navigateur (window.Dessin) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;

  // Contour : bleu nuit par défaut, teinté de la couleur de la créature pendant son dessin (voir svg)
  const TRAIT_BASE = '#1b1f3b';
  let TRAIT = TRAIT_BASE;
  const TEINTES = ['#ff5a5f', '#ff9f43', '#ffd93d', '#6bdc5a', '#2fd6c3', '#4aa3ff', '#9b6bff', '#ff7ac6', '#c68a5a', '#a9b1c7'];
  // Couleurs chromatiques : chaque teinte a sa version rare (nacrée, décalée sur le cercle des couleurs)
  const CHROMA = ['#c9a7ff', '#ff8fd8', '#9ff7d0', '#ffe27a', '#ffb3c7', '#b6ff8a', '#7ff0ff', '#ffc070', '#e6e9ff', '#ffd1a8'];
  const AURA = { Feu: '#ff7a3d', Eau: '#39d0ff', Plante: '#b6f23c', Neutre: '#c9cbe0' };
  const SOL = 174;

  // ---------- Couleurs ----------
  function melange(hex, vers, t) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(vers.slice(1), 16);
    const c = [16, 8, 0].map(s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const clair = (c, t) => melange(c, '#ffffff', t || 0.35);
  const sombre = (c, t) => melange(c, '#000000', t || 0.22);
  const f1 = n => Math.round(n * 10) / 10;

  // Membre dessiné en deux traits superposés : le contour, puis la couleur
  function membre(d, couleur, largeur) {
    return `<path d="${d}" fill="none" stroke="${TRAIT}" stroke-width="${largeur + 5}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${largeur}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const forme = (el, couleur, extra) => `<${el} fill="${couleur}" stroke="${TRAIT}" stroke-width="3.5" stroke-linejoin="round" ${extra || ''}/>`;
  const IRIS = { Feu: '#ff7a3d', Eau: '#2f8bff', Plante: '#2fae5c', Neutre: '#8a6a4a' };
  // Petit emblème de l'élément (flamme, goutte, feuille) dessiné sur la tête
  function embleme(element, x, y) {
    const contour = 'stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"';
    if (element === 'Feu') return `<path d="M${x} ${y + 6} C${x - 6} ${y + 6} ${x - 6} ${y - 1} ${x - 2} ${y - 6} C${x - 1} ${y - 2} ${x + 1} ${y - 2} ${x + 1} ${y - 7} C${x + 6} ${y - 3} ${x + 7} ${y + 6} ${x} ${y + 6} Z" fill="#ff7a3d" ${contour}/>`;
    if (element === 'Eau') return `<path d="M${x} ${y - 7} C${x + 4} ${y - 1} ${x + 6} ${y + 2} ${x + 6} ${y + 3} C${x + 6} ${y + 7} ${x - 6} ${y + 7} ${x - 6} ${y + 3} C${x - 6} ${y + 2} ${x - 4} ${y - 1} ${x} ${y - 7} Z" fill="#39b6ff" ${contour}/>`;
    if (element === 'Plante') return `<path d="M${x - 6} ${y + 6} C${x - 7} ${y - 3} ${x} ${y - 7} ${x + 7} ${y - 7} C${x + 7} ${y} ${x + 2} ${y + 6} ${x - 6} ${y + 6} Z M${x - 6} ${y + 6} L${x + 3} ${y - 3}" fill="#4cc36a" ${contour}/>`;
    return '';
  }

  // ---------- Corps : forme, centre et points d'attache ----------
  function corps(type) {
    const ell = (cx, cy, rx, ry) => ({ cx, cy, rx, ry, svg: `cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`, el: 'ellipse' });
    let b;
    switch (type) {
      case 0: b = ell(100, 118, 46, 46); break;                                   // rond
      case 1: b = ell(100, 124, 62, 36); break;                                   // allongé
      case 2: b = { cx: 100, cy: 120, rx: 60, ry: 42, el: 'rect', svg: 'x="40" y="78" width="120" height="84" rx="36"' }; break; // massif
      case 3: b = { cx: 98, cy: 128, rx: 58, ry: 26, el: 'path', svg: 'd="M40 150 C40 128 62 124 74 132 C86 140 96 112 112 108 C130 104 152 104 156 120 C160 136 142 144 128 140 C114 136 104 158 82 158 C64 158 40 166 40 150 Z"', tete: [150, 96], queue: [44, 150] }; break; // serpentin
      case 4: b = { cx: 100, cy: 126, rx: 56, ry: 40, el: 'path', svg: 'd="M44 142 C44 92 156 92 156 142 Q156 162 136 162 L64 162 Q44 162 44 142 Z"' }; break; // trapu
      case 5: b = ell(100, 112, 33, 56); break;                                   // élancé
      case 6: b = { cx: 100, cy: 122, rx: 64, ry: 28, el: 'path', svg: 'd="M38 128 A27 27 0 0 1 82 112 A27 27 0 0 1 118 106 A27 27 0 1 1 132 142 A27 27 0 0 1 98 148 A27 27 0 0 1 62 152 A27 27 0 0 1 38 128 Z"', tete: [152, 98] }; break; // segmenté
      case 7: b = { cx: 100, cy: 116, rx: 50, ry: 50, el: 'path', svg: 'd="M50 120 C50 92 62 70 84 66 C86 56 100 54 104 64 C112 58 124 62 124 72 C142 80 150 98 150 120 C150 150 128 166 100 166 C72 166 50 150 50 120 Z"' }; break; // globuleux
      case 8: b = ell(100, 144, 68, 24); break;                                   // aplati
      default: b = { cx: 100, cy: 116, rx: 46, ry: 54, el: 'polygon', svg: 'points="100,62 146,92 146,144 100,170 54,144 54,92"', facettes: true }; // cristallin
    }
    b.tete = b.tete || [f1(b.cx + b.rx * 0.72), f1(b.cy - b.ry * 0.72)];
    b.queue = b.queue || [f1(b.cx - b.rx * 0.92), f1(b.cy + b.ry * 0.15)];
    b.bas = b.cy + b.ry;
    return b;
  }

  // ---------- Queue (derrière le corps) ----------
  function queue(type, x, y, c) {
    const fin = [x - 52, y - 30];
    const courbe = `M${x + 8} ${y} C${x - 22} ${y + 12} ${x - 38} ${y - 6} ${fin[0]} ${fin[1]}`;
    switch (type) {
      case 0: return membre(courbe, c, 7);
      case 1: return membre(courbe, c, 9) + [[0, 0, 12], [-9, 8, 9], [6, -9, 9]].map(([dx, dy, r]) => forme('circle', clair(c), `cx="${fin[0] + dx}" cy="${fin[1] + dy}" r="${r}"`)).join('');
      case 2: return membre(`M${x + 8} ${y} C${x - 14} ${y + 6} ${x - 24} ${y} ${x - 34} ${y - 6}`, c, 9) + forme('ellipse', c, `cx="${x - 50}" cy="${y - 12}" rx="22" ry="10" transform="rotate(-20 ${x - 50} ${y - 12})"`);
      case 3: return membre(courbe, c, 7) + forme('path', '#c4304a', `d="M${fin[0] + 6} ${fin[1] + 2} L${fin[0] - 14} ${fin[1] - 14} L${fin[0] - 2} ${fin[1] + 10} Z"`);
      case 4: return membre(courbe, c, 8) + forme('circle', sombre(c), `cx="${fin[0] - 4}" cy="${fin[1] - 4}" r="14"`);
      case 5: return membre(`M${x + 8} ${y} C${x - 30} ${y + 10} ${x - 50} ${y - 20} ${x - 36} ${y - 34} C${x - 24} ${y - 44} ${x - 12} ${y - 30} ${x - 24} ${y - 22}`, c, 8);
      case 6: return [-40, -15, 10].map(a => forme('ellipse', clair(c, 0.2), `cx="${x - 30}" cy="${y - 4}" rx="28" ry="9" transform="rotate(${a} ${x}, ${y})"`)).join('');
      case 7: return membre(`M${x + 8} ${y} C${x - 18} ${y + 8} ${x - 28} ${y} ${x - 34} ${y - 8} M${x - 34} ${y - 8} L${x - 54} ${y - 28} M${x - 34} ${y - 8} L${x - 58} ${y - 2}`, c, 7);
      case 8: return membre(`M${x + 8} ${y} C${x - 30} ${y + 6} ${x - 54} ${y - 10} ${x - 50} ${y - 34} C${x - 48} ${y - 46} ${x - 32} ${y - 44} ${x - 34} ${y - 32}`, c, 7);
      default: return membre(courbe, c, 7) + `<circle cx="${fin[0] - 4}" cy="${fin[1] - 4}" r="22" fill="#ffe66b" opacity="0.35"/>` + forme('circle', '#ffe66b', `cx="${fin[0] - 4}" cy="${fin[1] - 4}" r="11"`);
    }
  }

  // ---------- Ailes (derrière le corps, sauf les élytres) ----------
  function ailes(type, b, c) {
    const x = b.cx - b.rx * 0.05, y = b.cy - b.ry * 0.62;
    switch (type) {
      case 0: return forme('ellipse', clair(c), `cx="${x - 6}" cy="${y - 6}" rx="12" ry="9" transform="rotate(-30 ${x - 6} ${y - 6})"`);
      case 1: return forme('path', clair(c, 0.5), `d="M${x + 6} ${y + 6} C${x - 10} ${y - 40} ${x - 50} ${y - 52} ${x - 70} ${y - 40} C${x - 60} ${y - 34} ${x - 64} ${y - 28} ${x - 56} ${y - 22} C${x - 62} ${y - 16} ${x - 58} ${y - 10} ${x - 48} ${y - 8} C${x - 52} ${y} ${x - 44} ${y + 6} ${x - 30} ${y + 4} Z"`);
      case 2: return forme('path', sombre(c, 0.3), `d="M${x + 6} ${y + 8} L${x - 8} ${y - 46} L${x - 30} ${y - 26} L${x - 46} ${y - 44} L${x - 56} ${y - 16} L${x - 76} ${y - 24} L${x - 62} ${y + 10} Z"`);
      case 3: return ''; // élytres : dessinés par-dessus le corps
      case 4: return `<path d="M${x + 4} ${y + 6} L${x - 40} ${y - 38} L${x - 66} ${y + 18} Z" fill="${clair(c, 0.55)}" fill-opacity="0.75" stroke="${TRAIT}" stroke-width="3.5" stroke-linejoin="round"/>`;
      default: return `<path d="M${x + 6} ${y + 6} L${x - 14} ${y - 54} L${x - 40} ${y - 30} L${x - 64} ${y - 48} L${x - 56} ${y + 6} Z" fill="#bff4ff" fill-opacity="0.8" stroke="${TRAIT}" stroke-width="3.5" stroke-linejoin="round"/>` +
        `<path d="M${x - 30} ${y - 40} l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 Z" fill="#ffffff"/>`;
    }
  }
  function elytres(b, c) {
    const x = b.cx - b.rx * 0.1, y = b.cy - b.ry * 0.25;
    return forme('path', sombre(c, 0.35), `d="M${x + 22} ${y - b.ry * 0.6} C${x - 30} ${y - b.ry * 0.7} ${x - b.rx * 0.9} ${y} ${x - b.rx * 0.7} ${y + b.ry * 0.5} C${x - 20} ${y + b.ry * 0.3} ${x + 10} ${y} ${x + 22} ${y - b.ry * 0.6} Z"`) +
      `<path d="M${x + 16} ${y - b.ry * 0.5} C${x - 10} ${y - b.ry * 0.3} ${x - b.rx * 0.4} ${y} ${x - b.rx * 0.55} ${y + b.ry * 0.35}" fill="none" stroke="${clair(c, 0.2)}" stroke-width="2.5" stroke-linecap="round"/>`;
  }

  // ---------- Pattes (derrière le corps) ----------
  function pattes(type, b, c) {
    const haut = b.cy + b.ry * 0.45, s = sombre(c, 0.15);
    const pied = (x, couleur) => forme('ellipse', couleur || s, `cx="${x + 4}" cy="${SOL - 3}" rx="10" ry="6"`);
    const jambe = (x, larg, coul) => membre(`M${x} ${haut} L${x} ${SOL - 6}`, coul || s, larg || 11);
    const xs = n => { const out = []; for (let i = 0; i < n; i++) out.push(f1(b.cx - b.rx * 0.55 + (b.rx * 1.1) * (n === 1 ? 0.5 : i / (n - 1)))); return out; };
    switch (type) {
      case 0: return xs(2).map(x => jambe(x) + pied(x)).join('');
      case 1: return xs(4).map((x, i) => jambe(x, 11, i % 2 ? s : sombre(c, 0.3)) + pied(x)).join('');
      case 2: return xs(3).map(x => membre(`M${x} ${haut} L${x - 12} ${haut + 14} L${x - 6} ${SOL - 2}`, sombre(c, 0.35), 4) + membre(`M${x + 6} ${haut} L${x + 18} ${haut + 14} L${x + 12} ${SOL - 2}`, sombre(c, 0.35), 4)).join('');
      case 3: return xs(4).map(x => membre(`M${x} ${haut} Q${x - 18} ${haut - 6} ${x - 16} ${SOL - 2}`, sombre(c, 0.35), 4) + membre(`M${x + 4} ${haut} Q${x + 22} ${haut - 6} ${x + 20} ${SOL - 2}`, sombre(c, 0.35), 4)).join('');
      case 4: return forme('ellipse', clair(c, 0.15), `cx="${b.cx - b.rx * 0.2}" cy="${b.cy + b.ry * 0.55}" rx="20" ry="9" transform="rotate(25 ${b.cx - b.rx * 0.2} ${b.cy + b.ry * 0.55})"`) +
        forme('ellipse', clair(c, 0.15), `cx="${b.cx + b.rx * 0.35}" cy="${b.cy + b.ry * 0.6}" rx="18" ry="8" transform="rotate(-20 ${b.cx + b.rx * 0.35} ${b.cy + b.ry * 0.6})"`);
      case 5: return xs(4).map((x, i) => membre(`M${x} ${haut} C${x + (i % 2 ? 10 : -10)} ${haut + 14} ${x + (i % 2 ? -12 : 12)} ${haut + 24} ${x + (i % 2 ? 4 : -4)} ${SOL - 4}`, clair(c, 0.1), 7)).join('');
      case 6: return xs(2).map(x => jambe(x, 12) + [-7, 1, 9].map(dx => `<path d="M${x + dx} ${SOL - 6} l3 9 l3 -9 Z" fill="#ffffff" stroke="${TRAIT}" stroke-width="2" stroke-linejoin="round"/>`).join('')).join('');
      case 7: return xs(4).map((x, i) => jambe(x, 10, i % 2 ? s : sombre(c, 0.3)) + forme('rect', '#3b2e2a', `x="${x - 8}" y="${SOL - 12}" width="16" height="10" rx="3"`)).join('');
      case 8: return xs(2).map(x => jambe(x, 9) + forme('path', '#ffb347', `d="M${x - 4} ${SOL - 8} L${x + 18} ${SOL - 2} L${x - 10} ${SOL - 1} Z"`)).join('');
      default: return xs(3).map(x => jambe(x, 10) + forme('circle', clair(c, 0.4), `cx="${x}" cy="${SOL - 4}" r="7"`)).join('');
    }
  }

  // ---------- Tête ----------
  // Médaillon de l'élément sur le flanc
  function medaillon(element, x, y) {
    const e = embleme(element, x, y + 0.5);
    return e ? `<circle cx="${x}" cy="${y}" r="9.5" fill="#12162b" fill-opacity="0.35" stroke="#ffffff" stroke-width="1.8" stroke-opacity="0.9"/>` + e : '';
  }

  function tete(type, x, y, c, temperament, traits, pupilles, extra) {
    const r = 25, ivoire = '#fff1c9';
    extra = extra || {};
    let avant = '', apres = '';
    switch (type) {
      case 1: avant = [[-12, -18, -10, -38, 0, -22], [0, -24, 4, -44, 12, -22], [12, -20, 20, -36, 22, -14]].map(([a, b2, cx2, cy2, e, f]) => forme('path', '#ff5a5f', `d="M${x + a} ${y + b2} L${x + cx2} ${y + cy2} L${x + e} ${y + f} Z"`)).join(''); break;
      case 2: avant = membre(`M${x - 6} ${y - 20} Q${x - 12} ${y - 40} ${x - 22} ${y - 46}`, TRAIT, 1) + membre(`M${x + 8} ${y - 20} Q${x + 12} ${y - 40} ${x + 22} ${y - 48}`, TRAIT, 1) +
        forme('circle', '#ffd93d', `cx="${x - 22}" cy="${y - 46}" r="6"`) + forme('circle', '#ffd93d', `cx="${x + 22}" cy="${y - 48}" r="6"`); break;
      case 3: apres = forme('path', '#ffb347', `d="M${x + 18} ${y - 4} L${x + 44} ${y + 4} L${x + 18} ${y + 14} Z"`); break;
      case 4: avant = forme('path', ivoire, `d="M${x - 6} ${y - 20} C${x - 4} ${y - 40} ${x + 8} ${y - 50} ${x + 14} ${y - 54} C${x + 14} ${y - 40} ${x + 12} ${y - 28} ${x + 10} ${y - 20} Z"`); break;
      case 5: apres = forme('ellipse', clair(c, 0.45), `cx="${x + 20}" cy="${y + 8}" rx="15" ry="11"`) + `<circle cx="${x + 26}" cy="${y + 5}" r="2.2" fill="${TRAIT}"/><circle cx="${x + 30}" cy="${y + 10}" r="2.2" fill="${TRAIT}"/>`; break;
      case 6: apres = membre(`M${x + 18} ${y + 6} C${x + 40} ${y + 10} ${x + 44} ${y + 30} ${x + 34} ${y + 40}`, c, 10); break;
      case 7: apres = forme('path', sombre(c, 0.25), `d="M${x - 4} ${y + 14} Q${x + 20} ${y + 30} ${x + 40} ${y + 10} L${x + 26} ${y + 8} Z"`) +
        [0, 9, 18].map(dx => `<path d="M${x + 12 + dx} ${y + 10} l4 7 l4 -7 Z" fill="#ffffff" stroke="${TRAIT}" stroke-width="1.8" stroke-linejoin="round"/>`).join(''); break;
      case 8: avant = [[-16, -14, -24, -44, -4, -20], [-4, -22, 4, -52, 10, -22], [10, -18, 24, -42, 22, -10]].map(([a, b2, cx2, cy2, e, f]) => forme('path', ivoire, `d="M${x + a} ${y + b2} L${x + cx2} ${y + cy2} L${x + e} ${y + f} Z"`)).join(''); break;
      default: break;
    }
    // Yeux (regard vers la droite), un seul gros œil pour le type 9
    // Yeux : blanc, iris de la couleur de l'élément, pupille, deux reflets ; paupière mi-close si la créature est farouche
    const rouges = traits.indexOf('chasseur') >= 0;
    pupilles = pupilles || [];
    let n = 0;
    const fond = extra.fond || c;
    const style = extra.yeux || 0; // 0 ronds, 1 en amande, 2 petits points, 3 grands brillants, 4 à fente
    const oeil = (ox, oy, rr) => {
      const iris = pupilles[n++] || (rouges ? '#ff3b5c' : IRIS[extra.element] || '#8a6a4a');
      if (style === 3) rr *= 1.18;
      const ix = ox + rr * 0.26, iy = oy + rr * 0.1;
      // Très docile : yeux rieurs fermés
      if (temperament < 15 && style !== 2) return `<path d="M${ox - rr * 0.8} ${oy + 1} Q${ox} ${oy - rr * 0.9} ${ox + rr * 0.8} ${oy + 1}" fill="none" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round"/>`;
      // Farouche : paupière en biais (regard vif), puis le contour de l'œil redessiné par-dessus
      const paupiere = temperament >= 70 ? `<path d="M${ox - rr - 1} ${f1(oy - rr * 0.75)} L${ox + rr + 1} ${f1(oy - rr * 0.1)} L${ox + rr + 1} ${oy - rr - 3} L${ox - rr - 1} ${oy - rr - 3} Z" fill="${fond}"/>` +
        `<circle cx="${ox}" cy="${oy}" r="${rr}" fill="none" stroke="${TRAIT}" stroke-width="2.4"/><path d="M${ox - rr * 0.95} ${f1(oy - rr * 0.72)} L${ox + rr * 0.95} ${f1(oy - rr * 0.12)}" stroke="${TRAIT}" stroke-width="2.4" stroke-linecap="round"/>` : '';
      if (style === 2) return `<ellipse cx="${ox + 1}" cy="${oy}" rx="${f1(rr * 0.42)}" ry="${f1(rr * 0.55)}" fill="${TRAIT}"/><circle cx="${f1(ox - rr * 0.05)}" cy="${f1(oy - rr * 0.2)}" r="${f1(rr * 0.18)}" fill="#ffffff"/>`;
      if (style === 1) return `<ellipse cx="${ox}" cy="${oy}" rx="${f1(rr * 1.1)}" ry="${f1(rr * 0.72)}" fill="#ffffff" stroke="${TRAIT}" stroke-width="2.4" transform="rotate(-12 ${ox} ${oy})"/>` +
        `<circle cx="${f1(ix)}" cy="${f1(oy)}" r="${f1(rr * 0.55)}" fill="${iris}"/><circle cx="${f1(ix)}" cy="${f1(oy)}" r="${f1(rr * 0.28)}" fill="${TRAIT}"/><circle cx="${f1(ix - rr * 0.16)}" cy="${f1(oy - rr * 0.2)}" r="${f1(rr * 0.16)}" fill="#ffffff"/>` + paupiere;
      if (style === 4) return `<circle cx="${ox}" cy="${oy}" r="${rr}" fill="${clair(iris, 0.35)}" stroke="${TRAIT}" stroke-width="2.4"/>` +
        `<ellipse cx="${f1(ix)}" cy="${oy}" rx="${f1(rr * 0.17)}" ry="${f1(rr * 0.78)}" fill="${TRAIT}"/><circle cx="${f1(ox - rr * 0.35)}" cy="${f1(oy - rr * 0.38)}" r="${f1(rr * 0.2)}" fill="#ffffff"/>` + paupiere;
      return `<circle cx="${ox}" cy="${oy}" r="${rr}" fill="#ffffff" stroke="${TRAIT}" stroke-width="2.4"/>` +
        `<circle cx="${ix}" cy="${iy}" r="${f1(rr * 0.64)}" fill="${iris}"/>` +
        `<circle cx="${ix + rr * 0.06}" cy="${iy + rr * 0.04}" r="${f1(rr * 0.34)}" fill="${TRAIT}"/>` +
        `<circle cx="${f1(ix - rr * 0.18)}" cy="${f1(iy - rr * 0.24)}" r="${f1(rr * 0.22)}" fill="#ffffff"/>` +
        `<circle cx="${f1(ix + rr * 0.22)}" cy="${f1(iy + rr * 0.2)}" r="${f1(rr * 0.1)}" fill="#ffffff" opacity="0.9"/>` + paupiere;
    };
    const yeux = '<g class="a-yeux">' + (type === 9 ? oeil(x + 4, y - 4, 13.5) : oeil(x - 2, y - 5, 8.5) + oeil(x + 15, y - 7, 8.5)) + '</g>';
    const sourcils = temperament >= 80 && type !== 9 ? `<path d="M${x - 11} ${y - 18} L${x + 3} ${y - 14} M${x + 9} ${y - 17} L${x + 23} ${y - 22}" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round"/>` : '';
    const joue = `<ellipse cx="${x + 3}" cy="${y + 11}" rx="5.5" ry="3.2" fill="#ff7ac6" opacity="0.55"/><ellipse cx="${x + 23}" cy="${y + 6}" rx="3.5" ry="2.5" fill="#ff7ac6" opacity="0.45"/>`;
    // Bouche selon le régime : croc pour les mangeurs de viande ou de poisson, langue pour les gourmands, sourire sinon
    let bouche = '';
    if (type !== 7 && type !== 3) {
      const reg = extra.regime || '';
      if (['carnivore', 'charognard', 'piscivore'].indexOf(reg) >= 0)
        bouche = `<path d="M${x + 7} ${y + 10} Q${x + 13} ${y + 15} ${x + 19} ${y + 9}" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round"/><path d="M${x + 15} ${y + 11} l2 5 l2.5 -5.6 Z" fill="#ffffff" stroke="${TRAIT}" stroke-width="1.4" stroke-linejoin="round"/>`;
      else if (['omnivore', 'insectivore'].indexOf(reg) >= 0)
        bouche = `<path d="M${x + 7} ${y + 9} Q${x + 13} ${y + 19} ${x + 19} ${y + 8} Z" fill="#5a1e2e" stroke="${TRAIT}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x + 10} ${y + 13} Q${x + 13} ${y + 10} ${x + 16} ${y + 13} Q${x + 13} ${y + 16} ${x + 10} ${y + 13} Z" fill="#ff7a9a"/>`;
      else if (reg.indexOf('ne mange pas') === 0) bouche = `<circle cx="${x + 13}" cy="${y + 11}" r="2.6" fill="none" stroke="${TRAIT}" stroke-width="2.2"/>`;
      else if ((extra.bouche || 0) >= 5) bouche = `<path d="M${x + 7} ${y + 10} q3 4 6 0 q3 4 6 0" fill="none" stroke="${TRAIT}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
      else bouche = `<path d="M${x + 8} ${y + 10} Q${x + 13} ${y + 15} ${x + 18} ${y + 9}" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    const ombreTete = extra.id ? `<g clip-path="url(#${extra.id}t)"><circle cx="${x + 9}" cy="${y + 13}" r="${r}" fill="${sombre(c, 0.35)}" opacity="0.28"/></g>` : '';
    const clipTete = extra.id ? `<clipPath id="${extra.id}t"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>` : '';
    return avant + clipTete + forme('circle', extra.degrade || c, `cx="${x}" cy="${y}" r="${r}"`) + ombreTete +
      `<ellipse cx="${x - 9}" cy="${y - 13}" rx="7" ry="4" fill="#ffffff" opacity="0.35" transform="rotate(-30 ${x - 9} ${y - 13})"/>` +
      joue + apres + yeux + sourcils + bouche;
  }

  // ---------- Motif (unité de la queue), dans la forme du corps ----------
  function motif(type, b, c, id) {
    const m = sombre(c, 0.18);
    const x0 = b.cx - b.rx - 10, x1 = b.cx + b.rx + 10, y0 = b.cy - b.ry - 10, y1 = b.cy + b.ry + 10;
    let s = '';
    switch (type) {
      case 1: case 7: for (let x = x0 + 10; x < x1; x += type === 7 ? 13 : 18) s += `<path d="M${x} ${y0} L${x - 10} ${y1}" stroke="${m}" stroke-width="${type === 7 ? 4 : 6}"/>`; break;
      case 2: case 6: { const pas = type === 6 ? 12 : 20; for (let y = y0 + 8; y < y1; y += pas) for (let x = x0 + ((y / pas) % 2 ? 6 : 14); x < x1; x += pas) s += `<circle cx="${x}" cy="${y}" r="${type === 6 ? 2 : 4.5}" fill="${m}"/>`; break; }
      case 3: for (let x = x0 + 12; x < x1; x += 22) s += `<path d="M${x} ${y0} L${x} ${y1}" stroke="${clair(c, 0.4)}" stroke-width="5"/>`; break;
      case 4: s = `<rect x="${x0}" y="${b.cy}" width="${x1 - x0}" height="${y1 - b.cy}" fill="${m}" opacity="0.6"/>`; break;
      case 5: for (let y = y0 + 6; y < y1; y += 12) for (let x = x0 + ((y / 12) % 2 ? 0 : 7); x < x1; x += 14) s += `<path d="M${x} ${y} q7 8 14 0" fill="none" stroke="${m}" stroke-width="2"/>`; break;
      case 8: s = `<path d="M${x0} ${b.cy - 10} C${b.cx - 20} ${b.cy - 30} ${b.cx + 10} ${b.cy + 20} ${x1} ${b.cy}" stroke="${m}" stroke-width="10" fill="none" opacity="0.7"/>`; break;
      case 9: for (let i = 0; i < 6; i++) { const x = x0 + 14 + ((i * 37) % (x1 - x0 - 20)), y = y0 + 14 + ((i * 23) % (y1 - y0 - 20)); s += `<path d="M${x} ${y - 5} L${x + 1.5} ${y - 1.5} L${x + 5} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 5} L${x - 1.5} ${y + 1.5} L${x - 5} ${y} L${x - 1.5} ${y - 1.5} Z" fill="#ffffff" opacity="0.85"/>`; } break;
      default: return '';
    }
    return `<g clip-path="url(#${id})">${s}</g>`;
  }

  // ---------- Effets des synergies (ticket #6) ----------
  function effets(dessins, b, tx, ty, c, id) {
    let derriere = '', devant = '';
    dessins.forEach(d => {
      switch (d) {
        case 'halo': derriere += `<circle cx="${b.cx}" cy="${b.cy - 6}" r="${Math.max(b.rx, b.ry) + 24}" fill="url(#${id}h)"/>`; break;
        case 'branchies': devant += [0, 7, 14].map(k => `<path d="M${tx - 22} ${ty - 6 + k} q-6 3 0 6" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round"/>`).join(''); break;
        case 'carapace': devant += [[-0.45, -0.55], [-0.05, -0.75], [0.3, -0.55]].map(([kx, ky]) => forme('path', '#9a8f86', `d="M${b.cx + b.rx * kx - 14} ${b.cy + b.ry * ky + 8} l8 -14 l16 0 l8 14 l-8 10 l-16 0 Z"`)).join(''); break;
        case 'epines': devant += [-0.6, -0.3, 0, 0.3].map(k => forme('path', '#fff1c9', `d="M${b.cx + b.rx * k - 7} ${b.cy - b.ry * 0.82} l7 -16 l7 16 Z"`)).join(''); break;
        case 'camouflage': devant += [[-0.4, 0.1], [0.1, -0.3], [0.3, 0.3]].map(([kx, ky]) => `<ellipse cx="${b.cx + b.rx * kx}" cy="${b.cy + b.ry * ky}" rx="11" ry="6" fill="#3fbf6f" opacity="0.7" transform="rotate(30 ${b.cx + b.rx * kx} ${b.cy + b.ry * ky})"/>`).join(''); break;
        case 'flamme': devant += forme('path', '#ff7a3d', `d="M${tx + 40} ${ty + 6} C${tx + 52} ${ty - 4} ${tx + 60} ${ty + 8} ${tx + 70} ${ty} C${tx + 66} ${ty + 14} ${tx + 56} ${ty + 22} ${tx + 42} ${ty + 16} Z"`); break;
        case 'goutte': devant += forme('path', '#39d0ff', `d="M${tx + 46} ${ty + 32} C${tx + 52} ${ty + 40} ${tx + 52} ${ty + 48} ${tx + 46} ${ty + 48} C${tx + 40} ${ty + 48} ${tx + 40} ${ty + 40} ${tx + 46} ${ty + 32} Z"`); break;
        case 'venin': devant += forme('circle', '#9b6bff', `cx="${tx + 30}" cy="${ty + 26}" r="4"`) + forme('circle', '#9b6bff', `cx="${tx + 36}" cy="${ty + 36}" r="3"`); break;
        case 'toile': derriere += `<g stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.5" fill="none"><path d="M10 20 L80 90 M10 90 L80 20 M45 10 L45 100"/><circle cx="45" cy="55" r="16"/><circle cx="45" cy="55" r="32"/></g>`; break;
        case 'vitesse': derriere += [0, 14, 28].map(k => `<path d="M${b.cx - b.rx - 40} ${b.cy - 14 + k} L${b.cx - b.rx - 12} ${b.cy - 14 + k}" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>`).join(''); break;
        case 'cri': devant += [10, 18].map(r => `<path d="M${tx + 34 + r} ${ty - 12} q6 12 0 24" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round"/>`).join(''); break;
        case 'feuilles': devant += [[-0.4, -0.85, -30], [0.1, -0.95, 20]].map(([kx, ky, a]) => forme('ellipse', '#6bdc5a', `cx="${b.cx + b.rx * kx}" cy="${b.cy + b.ry * ky}" rx="13" ry="6" transform="rotate(${a} ${b.cx + b.rx * kx} ${b.cy + b.ry * ky})"`)).join(''); break;
        case 'ondes': devant += [8, 16].map(r => `<path d="M${tx - r} ${ty - 50 - r / 2} q${r} -${r} ${2 * r} 0" fill="none" stroke="#ffd93d" stroke-width="2.5" stroke-linecap="round"/>`).join(''); break;
        case 'etincelles': devant += [[28, 52, '#ffc94a'], [170, 70, '#ff7a3d'], [36, 140, '#ff7a3d'], [168, 136, '#ffc94a']].map(([x, y, col]) => `<path d="M${x} ${y - 8} L${x + 2.5} ${y - 2.5} L${x + 8} ${y} L${x + 2.5} ${y + 2.5} L${x} ${y + 8} L${x - 2.5} ${y + 2.5} L${x - 8} ${y} L${x - 2.5} ${y - 2.5} Z" fill="${col}"/>`).join(''); break;
        case 'bulles': devant += [[30, 60, 7], [22, 82, 4.5], [170, 52, 6], [178, 72, 3.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bff4ff" fill-opacity="0.35" stroke="#bff4ff" stroke-width="2"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#ffffff"/>`).join(''); break;
        case 'spores': devant += [[34, 48], [44, 34], [160, 44], [170, 60], [26, 70]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${3 + (k % 2)}" fill="#e7f59a" stroke="${TRAIT}" stroke-width="1.5"/>`).join(''); break;
        case 'aura': derriere += `<ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx + 18}" ry="${b.ry + 16}" fill="none" stroke="${c}" stroke-width="4" stroke-opacity="0.45" stroke-dasharray="10 8"/>`; break;
        case 'coeurs': devant += [[30, 54, 1], [168, 46, 0.8], [176, 74, 0.6]].map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 6 C-10 -2 -6 -10 0 -5 C6 -10 10 -2 0 6 Z" fill="#ff5fa2" stroke="${TRAIT}" stroke-width="2"/>`).join(''); break;
        case 'givre': devant += [[30, 40], [165, 60], [160, 150]].map(([x, y]) => `<path d="M${x - 7} ${y} L${x + 7} ${y} M${x} ${y - 7} L${x} ${y + 7} M${x - 5} ${y - 5} L${x + 5} ${y + 5} M${x - 5} ${y + 5} L${x + 5} ${y - 5}" stroke="#bff4ff" stroke-width="2.5" stroke-linecap="round"/>`).join(''); break;
        default: break;
      }
    });
    return { derriere, devant };
  }

  // ---------- Assemblage ----------
  function svg(code, options) {
    try { return dessiner(code, options); } finally { TRAIT = TRAIT_BASE; }
  }
  // Texture de peau selon l'élément : braises, écailles, nervures de feuilles ou poils
  function texture(element, b, c, id) {
    const x0 = b.cx - b.rx, x1 = b.cx + b.rx, y0 = b.cy - b.ry, y1 = b.cy + b.ry;
    let t = '';
    if (element === 'Feu') {
      for (let i = 0; i < 9; i++) { const x = x0 + 8 + (i * 29) % (x1 - x0 - 12), y = y0 + 10 + (i * 17) % (y1 - y0 - 16); t += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${1.6 + (i % 3)}" fill="#ffd36b" opacity="0.7"/>`; }
      t += `<path d="M${f1(b.cx - b.rx * 0.5)} ${f1(y0 + 6)} q6 -10 4 -18 q8 8 6 18 M${f1(b.cx + b.rx * 0.1)} ${f1(y0 + 2)} q5 -8 3 -14 q7 7 5 14" fill="none" stroke="#ffb347" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/>`;
    } else if (element === 'Eau') {
      for (let y = y0 + 8, r = 0; y < y1; y += 11, r++) for (let x = x0 + (r % 2 ? 0 : 6); x < x1; x += 12) t += `<path d="M${f1(x)} ${f1(y)} q6 7 12 0" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.28"/>`;
    } else if (element === 'Plante') {
      for (let i = 0; i < 7; i++) { const x = x0 + 12 + (i * 31) % (x1 - x0 - 20), y = y0 + 14 + (i * 19) % (y1 - y0 - 22); t += `<path d="M${f1(x)} ${f1(y + 6)} L${f1(x)} ${f1(y - 6)} M${f1(x)} ${f1(y)} l-5 -4 M${f1(x)} ${f1(y + 3)} l5 -4" stroke="${sombre(c, 0.3)}" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/>`; }
      for (let k = 0; k < 5; k++) { const x = b.cx - b.rx * 0.6 + k * b.rx * 0.3; t += `<circle cx="${f1(x)}" cy="${f1(b.cy - b.ry * 0.92)}" r="${4 + (k % 2) * 2}" fill="#6fcf5a" opacity="0.75"/>`; }
    } else {
      for (let y = y0 + 10, r = 0; y < y1; y += 13, r++) for (let x = x0 + (r % 2 ? 4 : 11); x < x1; x += 14) t += `<path d="M${f1(x)} ${f1(y)} l3 -6" stroke="${sombre(c, 0.25)}" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>`;
    }
    // Liseré de lumière sur le haut du corps
    const lisere = `<${b.el} ${b.svg} transform="translate(2 6)" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.22"/>`;
    return `<g clip-path="url(#${id})">${t}${lisere}</g>`;
  }
  // Décor de biome derrière la créature (fiche, combat) : ciel, sol et quelques éléments
  const DECORS = {
    parc: { ciel: ['#3d6fb8', '#9fd3ff'], sol: '#58b04a', sol2: '#3f8f3a' },
    foret: { ciel: ['#1f3b4d', '#5d8f7a'], sol: '#2f6b3a', sol2: '#22512c' },
    eau: { ciel: ['#2a4f8f', '#8fd6ff'], sol: '#2b8fd0', sol2: '#1f6fb0' },
    ville: { ciel: ['#3b3f6b', '#b9a7d6'], sol: '#7a7f99', sol2: '#5d6280' },
    champ: { ciel: ['#e0884a', '#ffd68a'], sol: '#d9a93a', sol2: '#b8862a' }
  };
  function decor(biome, id) {
    const d = DECORS[biome]; if (!d) return '';
    let s = `<linearGradient id="${id}ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${d.ciel[0]}"/><stop offset="1" stop-color="${d.ciel[1]}"/></linearGradient>`;
    s = `<defs>${s}</defs><rect x="0" y="0" width="200" height="200" fill="url(#${id}ciel)"/>`;
    if (biome === 'parc') s += `<path d="M0 150 Q50 118 100 140 T200 132 L200 200 L0 200 Z" fill="${d.sol2}"/>` + `<circle cx="160" cy="40" r="14" fill="#fff6c2" opacity="0.9"/>` + [[24, 188], [60, 194], [150, 190], [182, 196]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#ffffff"/><circle cx="${x}" cy="${y}" r="1.3" fill="#ffd93d"/>`).join('');
    if (biome === 'foret') s += [[18, 1.1], [52, 0.8], [150, 0.9], [186, 1.2]].map(([x, k]) => `<path d="M${x} ${f1(160 - 90 * k)} L${f1(x + 22 * k)} 160 L${f1(x - 22 * k)} 160 Z" fill="${d.sol2}" opacity="0.85"/>`).join('') + [[40, 60], [120, 36], [170, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#e7f59a" opacity="0.8"/>`).join('');
    if (biome === 'eau') s += `<rect x="0" y="150" width="200" height="50" fill="${d.sol2}"/>` + [158, 172, 186].map((y, k) => `<path d="M${k * 9} ${y} q12 -6 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#bff4ff" stroke-width="2" opacity="0.45"/>`).join('') + `<path d="M182 156 L180 110 M188 156 L190 120 M176 156 L170 124" stroke="#2f6b3a" stroke-width="3" stroke-linecap="round"/>`;
    if (biome === 'ville') s += [[0, 96, 30], [34, 70, 26], [64, 110, 22], [140, 84, 28], [172, 60, 30]].map(([x, h, w]) => `<rect x="${x}" y="${160 - h}" width="${w}" height="${h}" fill="${d.sol2}" opacity="0.8"/>` + `<rect x="${x + 6}" y="${168 - h}" width="5" height="6" fill="#ffe66b" opacity="0.7"/>`).join('');
    if (biome === 'champ') s += `<circle cx="40" cy="58" r="18" fill="#fff1b0" opacity="0.85"/>` + [0, 1, 2, 3, 4, 5].map(k => `<path d="M${k * 40 - 20} 200 L${100 + (k - 2.5) * 14} 150" stroke="${d.sol2}" stroke-width="3" opacity="0.6"/>`).join('');
    return s + `<path d="M0 ${SOL - 10} Q100 ${SOL - 22} 200 ${SOL - 10} L200 200 L0 200 Z" fill="${d.sol}" opacity="0.92"/>`;
  }
  function dessiner(code, options) {
    options = options || {};
    const f = G().lire(code);
    if (!f) return '';
    const g = []; for (let i = 0; i < 28; i += 2) g.push(+code.slice(i, i + 2));
    const d = v => Math.floor(v / 10), u = v => v % 10;
    const maladies = (f.maladies || []).map(m => m.id), a = id => maladies.indexOf(id) >= 0;
    const partie = ((f.maladies || []).find(m => m.id === 'trisomie-m') || {}).partie;
    // Albinisme : blanc aux yeux roses ; mélanisme : tout noir ; yeux vairons : une couleur par œil
    // Chromatique (rare) : teinte décalée et reflets irisés
    const c = options.chroma ? CHROMA[u(g[0])] : a('albinisme') ? '#f4f1ea' : a('melanisme') ? '#34374f' : TEINTES[u(g[0])];
    TRAIT = melange(sombre(c, 0.62), TRAIT_BASE, 0.45); // contour teinté, plus doux qu'un trait noir
    const pupilles = a('albinisme') ? ['#ff5f8f', '#ff5f8f'] : a('vairons') ? ['#2f8bff', '#9a5b26'] : null;
    const b = corps(d(g[0]));
    const dessins = f.synergies.map(s => s.dessin);
    // Ailes : celles du gène, ou celles qu'une synergie fait pousser
    let typeAiles = g[4] === 0 ? null : d(g[4]);
    if (typeAiles === null && dessins.indexOf('ailes') >= 0) typeAiles = 2;
    const volant = ['vol', 'plané', 'lévitation'].indexOf(f.locomotion.exprime) >= 0;
    const sansPattes = g[3] === 0 || d(g[3]) === 4;
    // Sans pattes, le corps se pose au sol ; en vol, la créature flotte au-dessus de son ombre
    const decalage = volant ? -16 : sansPattes ? Math.round(SOL - 4 - b.bas) : 0;
    const echelle = f1(Math.min(1.15, (0.74 + g[10] / 99 * 0.36) * (a('trisomie-a') ? 1.18 : a('nanisme') ? 0.84 : 1))); // trisomie Aptitudes : gigantisme ; nanisme : plus petit
    // Silhouette : plus trapue ou plus élancée selon l'unité du gène des pattes (héritée comme le reste)
    const sx = f1((0.9 + u(g[3]) * 0.025) * 100) / 100, sy = f1(100 / Math.sqrt(sx)) / 100;
    const id = 'h' + code + (options.id || '');
    const [tx, ty] = b.tete;
    const fx = effets(dessins, b, tx, ty, c, id);

    const corpsSvg = forme(b.el, `url(#${id}g)`, b.svg);
    // Volume : ombre en bas à droite, ventre clair, reflet en haut à gauche
    const ventre = `<g clip-path="url(#${id})"><ellipse cx="${f1(b.cx + b.rx * 0.3)}" cy="${f1(b.cy + b.ry * 0.85)}" rx="${f1(b.rx * 1.1)}" ry="${f1(b.ry * 0.55)}" fill="${sombre(c, 0.35)}" opacity="0.3"/>` +
      `<ellipse cx="${b.cx}" cy="${f1(b.cy + b.ry * 0.55)}" rx="${f1(b.rx * 0.62)}" ry="${f1(b.ry * 0.42)}" fill="${clair(c, 0.45)}" opacity="0.85"/></g>`;
    const facettes = b.facettes ? `<path d="M100 62 L100 170 M54 92 L146 144 M146 92 L54 144" stroke="${clair(c, 0.5)}" stroke-width="2" opacity="0.7"/>` : '';
    const reflet = `<ellipse cx="${b.cx - b.rx * 0.35}" cy="${b.cy - b.ry * 0.45}" rx="${Math.min(14, b.rx * 0.25)}" ry="${Math.min(8, b.ry * 0.18)}" fill="#ffffff" opacity="0.45" transform="rotate(-25 ${b.cx - b.rx * 0.35} ${b.cy - b.ry * 0.45})"/>`;

    // Trisomie Morphologie : la partie concernée est en double
    const double = p2 => partie === p2;
    const decale = (svgPartie, dx, dy) => `<g transform="translate(${dx} ${dy})">${svgPartie}</g>`;
    // Trisomie Écologie : aura double et petits éclairs
    const survolte = a('trisomie-e') ? `<ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx + 26}" ry="${b.ry + 24}" fill="none" stroke="${AURA[f.element]}" stroke-width="3" opacity="0.55"/>` +
      `<ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx + 36}" ry="${b.ry + 34}" fill="none" stroke="${AURA[f.element]}" stroke-width="2" stroke-dasharray="6 6" opacity="0.45"/>` : '';
    const eclairs = a('trisomie-e') ? [[b.cx - b.rx - 14, b.cy - b.ry], [b.cx + b.rx + 6, b.cy - b.ry + 30]].map(([x, y]) => `<path d="M${x} ${y} l6 -10 l-2 8 l7 -2 l-8 12 l2 -8 Z" fill="#ffe66b" stroke="${TRAIT}" stroke-width="1.5" stroke-linejoin="round"/>`).join('') : '';
    // Allergie : boutons rouges ; os fragiles : pansement en croix ; insomnie : petite lune au-dessus de la tête
    const boutons = a('allergie') ? `<g clip-path="url(#${id})">` + [[-0.4, -0.2], [0.15, -0.45], [0.45, 0.1], [-0.15, 0.35], [0.05, 0]].map(([x, y]) => `<circle cx="${f1(b.cx + b.rx * x)}" cy="${f1(b.cy + b.ry * y)}" r="4.5" fill="#e5484d" stroke="#fff" stroke-width="1" opacity="0.9"/>`).join('') + '</g>' : '';
    const pansement = a('fragilite') ? `<g transform="translate(${f1(b.cx + b.rx * 0.35)} ${f1(b.cy + b.ry * 0.2)}) rotate(-30)"><rect x="-13" y="-4.5" width="26" height="9" rx="3" fill="#f2d3a8" stroke="${TRAIT}" stroke-width="1.2"/><rect x="-4.5" y="-13" width="9" height="26" rx="3" fill="#f2d3a8" stroke="${TRAIT}" stroke-width="1.2"/></g>` : '';
    const lune = a('insomnie') ? `<g transform="translate(${f1(tx + 34)} ${f1(ty - 44)}) scale(1.6)"><path d="M0 -9 A9 9 0 1 0 8 5 A7 7 0 1 1 0 -9 Z" fill="#ffe08a" stroke="${TRAIT}" stroke-width="1.2"/><circle cx="13" cy="-8" r="1.6" fill="#ffe08a"/></g>` : '';
    const creature =
      survolte + fx.derriere +
      (typeAiles !== null && double('ailes') ? decale(ailes(typeAiles, b, sombre(c, 0.1)), -14, 12) : '') +
      (typeAiles !== null ? '<g class="a-ailes">' + ailes(typeAiles, b, c) + '</g>' : '') +
      (g[2] !== 0 && double('queue') ? decale(queue(d(g[2]), b.queue[0], b.queue[1], sombre(c, 0.1)), 4, 16) : '') +
      (g[2] === 0 ? '' : '<g class="a-queue">' + queue(d(g[2]), b.queue[0], b.queue[1], c) + '</g>') +
      (g[3] !== 0 && double('pattes') ? decale(pattes(d(g[3]), b, sombre(c, 0.25)), 17, -4) : '') +
      (g[3] === 0 ? '' : pattes(d(g[3]), b, c)) +
      (double('tete') ? `<g transform="translate(${f1(tx - 30)} ${f1(ty + 4)}) scale(0.78) translate(${-tx} ${-ty})">${tete(d(g[1]), tx, ty, sombre(c, 0.08), g[9], f.traits, pupilles)}</g>` : '') +
      corpsSvg + ventre + (g[2] === 0 ? '' : motif(u(g[2]), b, c, id)) + texture(f.element, b, c, id) + facettes + reflet +
      medaillon(f.element, f1(b.cx - b.rx * 0.42), f1(b.cy - b.ry * 0.05)) + boutons + pansement +
      (double('corps') ? forme('ellipse', c, `cx="${b.cx - b.rx * 0.25}" cy="${b.cy - b.ry * 0.85}" rx="${f1(b.rx * 0.38)}" ry="${f1(b.ry * 0.32)}"`) : '') +
      (typeAiles === 3 ? elytres(b, c) : '') +
      `<g transform="translate(${tx} ${ty}) scale(1.1) translate(${-tx} ${-ty})">` + tete(d(g[1]), tx, ty, c, g[9], f.traits, pupilles, { id, element: f.element, regime: f.regime, degrade: `url(#${id}g)`, fond: c, yeux: u(g[1]) % 5, bouche: u(g[1]) }) + '</g>' +
      fx.devant + eclairs + lune;

    // Ombre douce au sol, cerclée de la couleur de l'élément
    const ombre = `<ellipse cx="100" cy="${SOL + 2}" rx="${volant ? 40 : 60}" ry="${volant ? 8 : 12}" fill="url(#${id}s)"/>` +
      `<ellipse cx="100" cy="${SOL + 2}" rx="${volant ? 30 : 46}" ry="${volant ? 5 : 8}" fill="none" stroke="${AURA[f.element]}" stroke-width="2" opacity="0.55"/>`;
    // Rang gagné en combat : socle doré (2), étoiles (3), couronne d'étoiles et halo (4)
    const rang = options.rang || 0;
    const etoile = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z" fill="#ffc94a" stroke="${TRAIT}" stroke-width="1.5" stroke-linejoin="round"/>`;
    const socle = rang >= 2 ? `<ellipse cx="100" cy="${SOL + 2}" rx="${volant ? 36 : 54}" ry="${volant ? 7 : 11}" fill="none" stroke="#ffc94a" stroke-width="3" opacity="0.9"/>` : '';
    const halo = rang >= 4 ? `<circle cx="100" cy="100" r="92" fill="url(#${id}h)" opacity="0.6"/>` : '';
    const etoiles = rang >= 3 ? etoile(24, 40, 8) + etoile(176, 52, 6) + (rang >= 4 ? etoile(160, 20, 7) + etoile(38, 16, 5) : '') : '';
    // Chromatique : petites étincelles irisées autour
    const irise = options.chroma ? [[30, 70, 7, '#ff9bf0'], [170, 90, 6, '#8ff3ff'], [150, 24, 5, '#fff59b'], [48, 30, 4.5, '#b4a1ff']].map(([x, y, r, col]) => `<path class="a-scintille" d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="${col}" stroke="#ffffff" stroke-width="1"/>`).join('') : '';
    const taille = options.taille ? ` width="${options.taille}" height="${options.taille}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"${taille} role="img" aria-label="${f.espece.nom}">` +
      `<defs><clipPath id="${id}"><${b.el} ${b.svg}/></clipPath>` +
      (options.chroma
        ? `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6f6"/><stop offset="0.35" stop-color="${c}"/><stop offset="0.7" stop-color="#9ff1ff"/><stop offset="1" stop-color="${sombre(c, 0.15)}"/></linearGradient>`
        : `<radialGradient id="${id}g" cx="0.35" cy="0.3" r="0.85"><stop offset="0" stop-color="${clair(c, 0.4)}"/><stop offset="0.55" stop-color="${c}"/><stop offset="1" stop-color="${sombre(c, 0.2)}"/></radialGradient>`) +
      `<radialGradient id="${id}s"><stop offset="0" stop-color="#000000" stop-opacity="0.45"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="${id}h"><stop offset="0.45" stop-color="#ffe66b" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe66b" stop-opacity="0"/></radialGradient></defs>` + (options.decor ? decor(options.decor, id) : '') + halo + ombre + socle +
      `<g transform="translate(100 ${SOL}) scale(${f1(echelle * sx * 100) / 100} ${f1(echelle * sy * 100) / 100}) translate(-100 ${-SOL + decalage})"><g class="a-corps${volant ? ' vole' : ''}" style="transform-origin: 100px ${SOL}px">${creature}</g></g>` + etoiles + irise + '</svg>';
  }

  const api = { svg, TEINTES, DECORS };
  if (enNode) module.exports = api;
  else racine.Dessin = api;
})(typeof self !== 'undefined' ? self : this);
