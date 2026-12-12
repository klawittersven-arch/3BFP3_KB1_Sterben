// Testversion der Arena: eine Person + Computergegner (Bots werden vom Handy der Person gesteuert).
//   node tests/arena-testmodus.test.mjs
import { register } from 'node:module';
register('./cf-stub.mjs', import.meta.url);
const A = await import('../worker/arena.js');
const K = await import('../public/ab2/js/karten.js');
const { NetzSpiel } = await import('../public/ab2/js/spiel/netzspiel.js');
const { BotLenker } = await import('../public/ab2/js/bots.js');

let ok = 0, fehler = 0;
const pruefe = (b, t) => (b ? ok++ : (fehler++, console.log('✗', t)));
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
A.OPTIONEN.ende = 20;
A.OPTIONEN.suddenDeath = 14;

const store = new Map();
const ctx = { storage: { get: async (k) => store.get(k), put: async (k, v) => void store.set(k, structuredClone(v)), getAlarm: async () => 1, setAlarm: async () => {}, deleteAll: async () => store.clear() }, blockConcurrencyWhile: (f) => f() };
const raum = new A.ArenaRaum(ctx, {});
await raum.geladen;
raum.test = true; // wie fetch(?klasse=test)

function paar() {
  const hoerer = { message: [], close: [], error: [] };
  const client = { inbox: [], offen: true, beiNachricht: null };
  const server = {
    addEventListener: (t, fn) => hoerer[t].push(fn),
    send: (text) => { if (!client.offen) throw new Error('zu'); const n = JSON.parse(text); client.inbox.push(n); client.beiNachricht?.(n); },
    close: () => { if (!client.offen) return; client.offen = false; hoerer.close.forEach((f) => f()); },
  };
  client.sende = (n) => client.offen && hoerer.message.forEach((f) => f({ data: JSON.stringify(n) }));
  return { server, client };
}

// Handy der Lehrkraft (spielt selbst nicht, lässt nur die Bots laufen und meldet „raus“)
const { server, client } = paar();
const h = { netz: null, lenker: null, nr: null, runden: [], botEingaben: 0, raus: 0, zustand: null };
client.beiNachricht = (n) => {
  if (n.typ === 'willkommen') h.nr = n.nr;
  if (n.typ === 'zustand') { h.zustand = n; if (n.zustand === 'lobby') { h.netz = null; h.lenker = null; } }
  if (n.typ === 'spiel') {
    h.runden.push(n);
    h.netz = new NetzSpiel(n, { beiEnde: (e) => client.sende({ typ: 'ende', s: n.s, ...e }), nachBild: (s) => h.lenker?.nachBild(s) });
    if (n.lenker === h.nr) h.lenker = new BotLenker(n.bots, n.spieler.map((p) => p.nr).filter((x) => !n.bots.includes(x)), (e) => { h.botEingaben++; client.sende({ typ: 'e', s: n.s, w: e.w, k: e.k, bot: e.nr }); });
    h.raus = false;
  }
  if (n.typ === 't' && h.netz && n.s === h.netz.id) h.netz.takt(n.n, n.e);
};
raum.verbinde(server);
client.sende({ typ: 'hallo', rolle: 'handy', id: 'lehrer-test-0001', vorname: 'Sven' });
{ // alle 7 Sätze richtig zuordnen
  const zu = raum.spieler.get('lehrer-test-0001').zu;
  for (let i = 0; i < 7; i++) { const id = zu.reihe[zu.pos]; client.sende({ typ: 'antwort', karte: id, phase: K.KARTE[id].phase }); }
}
client.sende({ typ: 'tutorial' });
await warte(300);
pruefe(raum.countdownBis !== null, 'eine Person reicht für den Countdown');
const schleife = setInterval(() => {
  if (!h.netz) return;
  h.netz.laufe(performance.now());
  const s = h.netz.spiel, p = s.panzer.find((q) => q.nr === h.nr);
  if (p && !p.aktiv && s.phase !== 'ende' && !h.raus) { h.raus = true; const best = s.panzer.filter((q) => q.aktiv).sort((a, b) => b.energie - a.energie)[0]; client.sende({ typ: 'raus', s: h.netz.id, testSieger: best ? best.nr : undefined }); }
}, 16);
await warte(5600);
const r1 = h.runden[0];
pruefe(r1 && r1.spieler.length === 4 && r1.bots.length === 3 && r1.lenker === h.nr, 'Map mit 3 Bots, Lenker = Lehrkraft');
pruefe(r1 && r1.spieler.filter((p) => p.name.startsWith('Bot ')).length === 3, 'Bot-Namen');
await warte(9000);
pruefe(h.botEingaben >= 3, 'Bots stellen ein: ' + h.botEingaben + ' Eingaben');
const p1 = raum.partien.get(r1.s);
pruefe(!p1 || p1.verlauf.some(([, e]) => e.some((x) => r1.bots.includes(x[0]))), 'Bot-Eingaben im Verlauf');
// warten bis zur zweiten Runde (Lehrkraft raus → Map endet sofort, oder Runde endet nach 20 s)
for (let i = 0; i < 60 && h.runden.length < 2; i++) await warte(500);
pruefe(h.runden.length >= 2, 'zweite Runde startet automatisch');
await warte(4000);
pruefe(h.botEingaben >= 6, 'Bots stellen auch in Runde 2 ein: ' + h.botEingaben);
const bots = [...raum.spieler.values()].filter((s) => s.bot);
pruefe(bots.length === 3, 'Bots werden wiederverwendet (' + bots.length + ')');
pruefe([...raum.spieler.values()].reduce((a, x) => a + x.siege, 0) >= 1, 'Runde 1 hat einen Sieger');
console.log('Siege:', [...raum.spieler.values()].map((s) => s.name + ' ' + s.siege).join(', '), '| Runde 1:', raum.partien.get(r1.s) ? 'läuft noch' : 'beendet');

// Lehrkraft trennt die Verbindung → nach 5 s endet die Map, Bots zurück in die Lobby
server.close();
await warte(6500);
pruefe(raum.partien.size === 0, 'ohne echte Person endet die Map');
pruefe([...raum.spieler.values()].filter((s) => s.bot).every((b) => b.zustand === 'lobby'), 'Bots wieder in der Lobby');
pruefe(raum.countdownBis === null && raum.schleife === null, 'nichts läuft mehr');

clearInterval(schleife);
clearInterval(raum.schleife);
console.log(`${ok} Prüfungen bestanden, ${fehler} fehlgeschlagen`);
process.exit(fehler ? 1 : 0);
