// Prüft den Einstieg „In welcher Reihenfolge?“ (Durable Object EinstiegRaum) ohne wrangler.
//   node arena/tests/einstieg.test.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./cf-stub.mjs', import.meta.url);
const { EinstiegRaum, auswertung, gueltigeReihenfolge, KUEBLER_ROSS } = await import('../worker/einstieg.js');

function speicherNachbau() {
  const m = new Map();
  let alarm = null;
  return {
    get: async (k) => structuredClone(m.get(k)),
    put: async (k, v) => { m.set(k, structuredClone(v)); },
    deleteAll: async () => m.clear(),
    getAlarm: async () => alarm,
    setAlarm: async (t) => { alarm = t; },
  };
}
const raum = new EinstiegRaum({ storage: speicherNachbau() }, {});
const post = (aktion, daten) => raum.fetch(new Request(`https://x/api/einstieg/${aktion}?klasse=test`, { method: 'POST', body: JSON.stringify(daten) })).then(async (r) => ({ status: r.status, d: await r.json() }));
const get = (name) => raum.fetch(new Request(`https://x/api/einstieg/stand?klasse=test${name ? '&name=' + encodeURIComponent(name) : ''}`)).then((r) => r.json());

assert.ok(gueltigeReihenfolge([1, 2, 3, 4, 5]));
assert.ok(!gueltigeReihenfolge([1, 1, 3, 4, 5]));
assert.ok(!gueltigeReihenfolge([1, 2, 3, 4]));
assert.ok(!gueltigeReihenfolge([0, 2, 3, 4, 5]));

let r = await post('anmelden', { vorname: 'lena', initial: '', geraet: 'a' });
assert.equal(r.d.name, 'Lena');
r = await post('anmelden', { vorname: 'Lena', initial: '', geraet: 'b' });
assert.equal(r.d.konflikt, true, 'gleicher Vorname auf anderem Gerät → Rückfrage');
r = await post('anmelden', { vorname: 'Lena', initial: 'k', geraet: 'b' });
assert.equal(r.d.name, 'Lena K.');
r = await post('anmelden', { vorname: 'x', geraet: 'c' });
assert.equal(r.status, 400);
r = await post('anmelden', { vorname: 'Tom', geraet: 'c' });
assert.equal(r.d.ok, true);

r = await post('abgabe', { name: 'Lena', geraet: 'a', reihenfolge: KUEBLER_ROSS });
assert.equal(r.d.ok, true);
r = await post('abgabe', { name: 'Lena', geraet: 'falsch', reihenfolge: KUEBLER_ROSS });
assert.equal(r.status, 409);
r = await post('abgabe', { name: 'Lena K.', geraet: 'b', reihenfolge: [1, 2, 3, 4, 5] });
assert.equal(r.d.ok, true);
r = await post('abgabe', { name: 'Tom', geraet: 'c', reihenfolge: [5, 3, 1, 2, 4] });
assert.equal(r.d.ok, true);

let b = await get();
assert.equal(b.phase, 'sammeln');
assert.equal(b.abgegeben, 3);
assert.equal(b.auswertung, undefined, 'beim Sammeln keine Reihenfolgen am Beamer');

r = await post('lehrer', { aktion: 'ergebnis' });
assert.equal(r.d.auswertung.anzahl, 3);
assert.equal(r.d.auswertung.wieKueblerRoss, 1);
assert.equal(r.d.auswertung.plaetze[0][0].bild, 5, 'Bild 5 am häufigsten zuerst');
r = await post('abgabe', { name: 'Tom', geraet: 'c', reihenfolge: [1, 2, 3, 4, 5] });
assert.equal(r.status, 409, 'nach „Ergebnis zeigen“ ist die Abgabe gesperrt');

let h = await get('Lena');
assert.equal(h.kueblerRoss, undefined, 'Handy sieht Kübler-Ross erst nach der Auflösung');
r = await post('lehrer', { aktion: 'aufloesen' });
assert.deepEqual(r.d.kueblerRoss.reihenfolge, KUEBLER_ROSS);
h = await get('Lena');
assert.deepEqual(h.meine, KUEBLER_ROSS);
assert.equal(h.kueblerRoss.phasen.length, 5);

r = await post('lehrer', { aktion: 'entfernen', name: 'Tom' });
assert.equal(r.d.personen.length, 2);
h = await get('Tom');
assert.equal(h.bekannt, false);
r = await post('lehrer', { aktion: 'leeren' });
assert.equal(r.d.personen.length, 0);
assert.equal(r.d.phase, 'sammeln');

const a = auswertung([[5, 3, 1, 4, 2], [5, 3, 1, 4, 2], [1, 2, 3, 4, 5]]);
assert.equal(a.reihen[0].anzahl, 2);
assert.equal(a.verschiedene, 2);
console.log('Einstieg: alle Prüfungen bestanden');
