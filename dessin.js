/* Hybridex : dessin d'une créature à partir de son génome (ticket #4).
   Style cartoon : contour épais, couleurs saturées, gros yeux. Le même code donne toujours le même dessin.
   Dessin.svg(code) renvoie le texte d'un <svg> (viewBox 0 0 200 200).
   Utilisable dans le navigateur (window.Dessin) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;

  const TRAIT = '#1b1f3b';
  const TEINTES = ['#ff5a5f', '#ff9f43', '#ffd93d', '#6bdc5a', '#2fd6c3', '#4aa3ff', '#9b6bff', '#ff7ac6', '#c68a5a', '#a9b1c7'];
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
  const forme = (el, couleur, extra) => `<${el} fill="${couleur}" stroke="${TRAIT}" stroke-width="4" stroke-linejoin="round" ${extra || ''}/>`;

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
  function tete(type, x, y, c, temperament, traits, pupilles) {
    const r = 25, ivoire = '#fff1c9';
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
    const rouges = traits.indexOf('chasseur') >= 0;
    pupilles = pupilles || [];
    let n = 0;
    const oeil = (ox, oy, rr) => `<circle cx="${ox}" cy="${oy}" r="${rr}" fill="#ffffff" stroke="${TRAIT}" stroke-width="2.5"/>` +
      `<circle cx="${ox + rr * 0.3}" cy="${oy + rr * 0.1}" r="${rr * 0.55}" fill="${pupilles[n++] || (rouges ? '#ff3b5c' : TRAIT)}"/>` +
      `<circle cx="${ox + rr * 0.5}" cy="${oy - rr * 0.25}" r="${rr * 0.2}" fill="#ffffff"/>`;
    const yeux = type === 9 ? oeil(x + 4, y - 4, 13) : oeil(x - 2, y - 5, 7.5) + oeil(x + 14, y - 7, 7.5);
    const sourcils = temperament >= 80 && type !== 9 ? `<path d="M${x - 9} ${y - 16} L${x + 3} ${y - 12} M${x + 8} ${y - 15} L${x + 21} ${y - 20}" stroke="${TRAIT}" stroke-width="3" stroke-linecap="round"/>` : '';
    const joue = `<ellipse cx="${x + 2}" cy="${y + 9}" rx="6" ry="3.5" fill="#ff7ac6" opacity="0.5"/>`;
    const bouche = type === 7 || type === 3 ? '' : `<path d="M${x + 8} ${y + 10} Q${x + 13} ${y + 14} ${x + 18} ${y + 9}" fill="none" stroke="${TRAIT}" stroke-width="2.5" stroke-linecap="round"/>`;
    return avant + forme('circle', c, `cx="${x}" cy="${y}" r="${r}"`) + joue + apres + yeux + sourcils + bouche;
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
        case 'givre': devant += [[30, 40], [165, 60], [160, 150]].map(([x, y]) => `<path d="M${x - 7} ${y} L${x + 7} ${y} M${x} ${y - 7} L${x} ${y + 7} M${x - 5} ${y - 5} L${x + 5} ${y + 5} M${x - 5} ${y + 5} L${x + 5} ${y - 5}" stroke="#bff4ff" stroke-width="2.5" stroke-linecap="round"/>`).join(''); break;
        default: break;
      }
    });
    return { derriere, devant };
  }

  // ---------- Assemblage ----------
  function svg(code, options) {
    options = options || {};
    const f = G().lire(code);
    if (!f) return '';
    const g = []; for (let i = 0; i < 28; i += 2) g.push(+code.slice(i, i + 2));
    const d = v => Math.floor(v / 10), u = v => v % 10;
    const maladies = (f.maladies || []).map(m => m.id), a = id => maladies.indexOf(id) >= 0;
    const partie = ((f.maladies || []).find(m => m.id === 'trisomie-m') || {}).partie;
    // Albinisme : blanc aux yeux roses ; mélanisme : tout noir ; yeux vairons : une couleur par œil
    const c = a('albinisme') ? '#f4f1ea' : a('melanisme') ? '#34374f' : TEINTES[u(g[0])];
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
    const echelle = f1(Math.min(1.15, (0.74 + g[10] / 99 * 0.36) * (a('trisomie-a') ? 1.18 : 1))); // trisomie Aptitudes : gigantisme
    const id = 'h' + code + (options.id || '');
    const [tx, ty] = b.tete;
    const fx = effets(dessins, b, tx, ty, c, id);

    const corpsSvg = forme(b.el, c, b.svg);
    const ventre = `<g clip-path="url(#${id})"><ellipse cx="${b.cx}" cy="${b.cy + b.ry * 0.55}" rx="${b.rx * 0.65}" ry="${b.ry * 0.45}" fill="${clair(c)}"/></g>`;
    const facettes = b.facettes ? `<path d="M100 62 L100 170 M54 92 L146 144 M146 92 L54 144" stroke="${clair(c, 0.5)}" stroke-width="2" opacity="0.7"/>` : '';
    const reflet = `<ellipse cx="${b.cx - b.rx * 0.35}" cy="${b.cy - b.ry * 0.45}" rx="${Math.min(14, b.rx * 0.25)}" ry="${Math.min(8, b.ry * 0.18)}" fill="#ffffff" opacity="0.45" transform="rotate(-25 ${b.cx - b.rx * 0.35} ${b.cy - b.ry * 0.45})"/>`;

    // Trisomie Morphologie : la partie concernée est en double
    const double = p2 => partie === p2;
    const decale = (svgPartie, dx, dy) => `<g transform="translate(${dx} ${dy})">${svgPartie}</g>`;
    // Trisomie Écologie : aura double et petits éclairs
    const survolte = a('trisomie-e') ? `<ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx + 26}" ry="${b.ry + 24}" fill="none" stroke="${AURA[f.element]}" stroke-width="3" opacity="0.55"/>` +
      `<ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx + 36}" ry="${b.ry + 34}" fill="none" stroke="${AURA[f.element]}" stroke-width="2" stroke-dasharray="6 6" opacity="0.45"/>` : '';
    const eclairs = a('trisomie-e') ? [[b.cx - b.rx - 14, b.cy - b.ry], [b.cx + b.rx + 6, b.cy - b.ry + 30]].map(([x, y]) => `<path d="M${x} ${y} l6 -10 l-2 8 l7 -2 l-8 12 l2 -8 Z" fill="#ffe66b" stroke="${TRAIT}" stroke-width="1.5" stroke-linejoin="round"/>`).join('') : '';
    const creature =
      survolte + fx.derriere +
      (typeAiles !== null && double('ailes') ? decale(ailes(typeAiles, b, sombre(c, 0.1)), -14, 12) : '') +
      (typeAiles !== null ? ailes(typeAiles, b, c) : '') +
      (g[2] !== 0 && double('queue') ? decale(queue(d(g[2]), b.queue[0], b.queue[1], sombre(c, 0.1)), 4, 16) : '') +
      (g[2] === 0 ? '' : queue(d(g[2]), b.queue[0], b.queue[1], c)) +
      (g[3] !== 0 && double('pattes') ? decale(pattes(d(g[3]), b, sombre(c, 0.25)), 17, -4) : '') +
      (g[3] === 0 ? '' : pattes(d(g[3]), b, c)) +
      (double('tete') ? `<g transform="translate(${f1(tx - 30)} ${f1(ty + 4)}) scale(0.78) translate(${-tx} ${-ty})">${tete(d(g[1]), tx, ty, sombre(c, 0.08), g[9], f.traits, pupilles)}</g>` : '') +
      corpsSvg + ventre + (g[2] === 0 ? '' : motif(u(g[2]), b, c, id)) + facettes + reflet +
      (double('corps') ? forme('ellipse', c, `cx="${b.cx - b.rx * 0.25}" cy="${b.cy - b.ry * 0.85}" rx="${f1(b.rx * 0.38)}" ry="${f1(b.ry * 0.32)}"`) : '') +
      (typeAiles === 3 ? elytres(b, c) : '') +
      tete(d(g[1]), tx, ty, c, g[9], f.traits, pupilles) +
      fx.devant + eclairs;

    const ombre = `<ellipse cx="100" cy="${SOL + 2}" rx="${volant ? 34 : 52}" ry="${volant ? 6 : 9}" fill="${AURA[f.element]}" opacity="${volant ? 0.3 : 0.45}"/>`;
    const taille = options.taille ? ` width="${options.taille}" height="${options.taille}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"${taille} role="img" aria-label="${f.espece.nom}">` +
      `<defs><clipPath id="${id}"><${b.el} ${b.svg}/></clipPath><radialGradient id="${id}h"><stop offset="0.45" stop-color="#ffe66b" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe66b" stop-opacity="0"/></radialGradient></defs>` + ombre +
      `<g transform="translate(100 ${SOL}) scale(${echelle}) translate(-100 ${-SOL + decalage})">${creature}</g></svg>`;
  }

  const api = { svg, TEINTES };
  if (enNode) module.exports = api;
  else racine.Dessin = api;
})(typeof self !== 'undefined' ? self : this);
