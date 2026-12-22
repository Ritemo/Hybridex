/* Tests de la musique d'ambiance : node tests/musique.js */
const assert = require('assert');
const M = require('../musique.js');
let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
test('trois ambiances bien formées', () => {
  ['carte', 'labo', 'combat'].forEach(k => {
    const t = M.THEMES[k];
    assert.ok(t.bpm > 40 && t.bpm < 180);
    assert.strictEqual(t.accords.length, 4);
    assert.ok(t.gamme.length >= 5 && t.volume > 0 && t.volume < 0.1);
  });
});
console.log(n + ' tests réussis');
