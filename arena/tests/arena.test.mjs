// Tests für die Arena (KB I, AB Sterbephasen): Zuordnung, Namen, Map-Aufteilung und eine echte Simulation
// (Server-Objekt + Bot-Handys mit dem echten Spielkern, verkürzte Runden).
//   node arena/tests/arena.test.mjs
import { register } from 'node:module';
register('./cf-stub.mjs', import.meta.url);
const A = await import('../worker/arena.js');
const K = await import('../public/ab2/js/karten.js');
const { NetzSpiel } = await import('../public/ab2/js/spiel/netzspiel.js');

let ok = 0, fehler = 0;
function pruefe(bed, text) {
  if (bed) ok++;
  else { fehler++; console.log('✗', text); }
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Zuordnung ------------------------------------------------------------------------
const RICHTIG = Object.fromEntries(K.KARTEN.map((k) => [k.id, k.phase]));
const FALSCH = (id) => K.PHASEN.map((p) => p.k).find((k) => k !== RICHTIG[id]);
pruefe(K.KARTEN.length === 7 && K.HERZEN === 2 && K.PAUSE_MS === 15000, '7 Sätze, 2 Herzen, 15 s Pause');
pruefe(K.KARTEN.every((k) => K.PHASEN.some((p) => p.k === k.phase) && k.erklaerung && k.tipp), 'jede Karte hat Phase, Erklärung und Tipp');
pruefe(new Set(K.KARTEN.map((k) => k.phase)).size === 5, 'alle fünf Phasen kommen vor');
pruefe(K.KARTEN.every((k) => !k.tipp.includes(K.PHASEN.find((p) => p.k === k.phase).name)), 'Tipps verraten die Phase nicht');
{
  const zu = A.neueZuordnung();
  pruefe(zu.reihe.length === 7 && new Set(zu.reihe).size === 7 && zu.herzen === 2 && zu.pos === 0, 'neue Zuordnung: alle 7, 2 Herzen');
  const reihen = new Set(Array.from({ length: 30 }, () => A.neueZuordnung().reihe.join()));
  pruefe(reihen.size > 20, 'Reihenfolge zufällig: ' + reihen.size + ' verschiedene in 30 Versuchen');
  const t0 = 1000000;
  const a = zu.reihe[0];
  pruefe(!A.antwortPruefen(zu, zu.reihe[1], RICHTIG[zu.reihe[1]], t0).gueltig, 'falsche Karte wird ignoriert');
  let e = A.antwortPruefen(zu, a, FALSCH(a), t0);
  pruefe(e.gueltig && !e.richtig && zu.herzen === 1 && zu.pos === 0, 'falsch → 1 Herz weniger, gleiche Karte');
  e = A.antwortPruefen(zu, a, RICHTIG[a], t0);
  pruefe(e.richtig && zu.pos === 1 && !e.fertig, 'richtig → nächste Karte');
  const b = zu.reihe[1];
  e = A.antwortPruefen(zu, b, FALSCH(b), t0);
  pruefe(e.neuStart && zu.pos === 0 && zu.herzen === 2 && zu.pauseBis === t0 + 15000, 'kein Herz mehr → Pause, von vorn mit vollen Herzen');
  pruefe(!A.antwortPruefen(zu, zu.reihe[0], RICHTIG[zu.reihe[0]], t0 + 14000).gueltig, 'während der Pause keine Antwort');
  for (let i = 0; i < 7; i++) e = A.antwortPruefen(zu, zu.reihe[zu.pos], RICHTIG[zu.reihe[zu.pos]], t0 + 16000);
  pruefe(e.fertig && zu.pos === 7, 'nach der Pause: alle 7 richtig → fertig');
  pruefe(A.zuStand(zu, t0).pauseInMs > 0 && A.zuStand(zu, t0 + 20000).pauseInMs === 0 && A.zuStand(zu).gesamt === 7, 'zuStand');
}

// --- Namen ---------------------------------------------------------------------------
pruefe(A.normalisiereName('lena', 'm') === 'Lena M.', 'Name mit Initial');
pruefe(A.normalisiereName('  lena ', '') === 'Lena', 'Vorname allein');
pruefe(A.normalisiereName('L', '') === null, 'zu kurz');
pruefe(A.normalisiereName('Lena1', '') === null, 'Ziffern abgelehnt');
pruefe(A.normalisiereName('Ana-Maria', 'k') === 'Ana-Maria K.', 'Bindestrich');

// --- Maps ----------------------------------------------------------------------------
const groessen = (n) => A.teileMaps([...Array(n).keys()]).map((g) => g.length);
pruefe(JSON.stringify(groessen(1)) === '[]', '1 → keine Map');
pruefe(JSON.stringify(groessen(2)) === '[2]', '2 → eine Map');
pruefe(JSON.stringify(groessen(4)) === '[4]', '4 → eine Map');
pruefe(JSON.stringify(groessen(5)) === '[3,2]', '5 → 3+2');
pruefe(JSON.stringify(groessen(9)) === '[3,3,3]', '9 → 3+3+3');
pruefe(JSON.stringify(groessen(20)) === '[4,4,4,4,4]', '20 → 5 Maps');
for (let n = 2; n <= 60; n++) pruefe(groessen(n).every((g) => g >= 2 && g <= 4) && groessen(n).reduce((a, b) => a + b, 0) === n, `Aufteilung ${n}`);

// --- Simulation ----------------------------------------------------------------------
A.OPTIONEN.ende = 14;       // verkürzt für den Test (echt: 60 s)
A.OPTIONEN.suddenDeath = 8;
A.ZEITEN.sammelnMs = 5000;  // im ersten Teil verkürzt; die echten 15 s werden weiter unten geprüft

function fakeCtx() {
  const store = new Map();
  let alarm = null;
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => void store.set(k, structuredClone(v)),
      getAlarm: async () => alarm,
      setAlarm: async (t) => void (alarm = t),
      deleteAll: async () => store.clear(),
    },
    blockConcurrencyWhile: (fn) => fn(),
    store,
  };
}

/** Ein Socket-Paar: server = was das Durable Object sieht, client = Test-Seite */
function paar() {
  const hoerer = { message: [], close: [], error: [] };
  const client = { inbox: [], offen: true, beiNachricht: null, code: null };
  const server = {
    addEventListener: (t, fn) => hoerer[t].push(fn),
    send: (text) => {
      if (!client.offen) throw new Error('zu');
      const n = JSON.parse(text);
      client.inbox.push(n);
      client.beiNachricht?.(n);
    },
    close: (code) => {
      if (!client.offen) return;
      client.offen = false;
      client.code = code;
      hoerer.close.forEach((fn) => fn());
    },
  };
  client.sende = (n) => client.offen && hoerer.message.forEach((fn) => fn({ data: JSON.stringify(n) }));
  client.trenne = () => { client.offen = false; hoerer.close.forEach((fn) => fn()); };
  return { server, client };
}

const ctx = fakeCtx();
const raum = new A.ArenaRaum(ctx, {});
await raum.geladen;

function beamer() {
  const { server, client } = paar();
  raum.verbinde(server);
  client.sende({ typ: 'hallo', rolle: 'beamer' });
  client.letzterStand = () => [...client.inbox].reverse().find((n) => n.typ === 'stand');
  return client;
}

/** Bot-Handy: meldet sich an, rechnet die Partien mit dem echten Spielkern, stellt zufällig ein */
function bot(vorname, initial, id) {
  const { server, client } = paar();
  const b = { client, vorname, id: id || 'bot-' + vorname.toLowerCase() + '-0001', nr: null, netz: null, zustand: null, siege: 0, ergebnisse: [], pruefsummen: new Map(), raus: 0, runden: new Set() };
  raum.verbinde(server);
  client.beiNachricht = (n) => {
    if (n.typ === 'willkommen') { b.nr = n.nr; b.name = n.name; b.schlossOffen = n.schloss; b.zu = n.zuordnung; }
    if (n.typ === 'zustand') {
      b.zustand = n;
      if (n.zustand === 'lobby' && b.netz) b.netz = null;
    }
    if (n.typ === 'antwort') { b.antwort = n; b.zu = n.zuordnung; }
    if (n.typ === 'zuordnung') b.zu = n.zuordnung;
    if (n.typ === 'spiel') {
      b.runden.add(n.s);
      b.netz = new NetzSpiel(n, {
        beiEnde: (e) => { b.pruefsummen.set(n.s, e.h); client.sende({ typ: 'ende', s: n.s, ...e }); },
      });
      b.rausGemeldet = false;
    }
    if (n.typ === 't' && b.netz && n.s === b.netz.id) b.netz.takt(n.n, n.e);
    if (n.typ === 'ergebnis') b.ergebnisse.push(n);
  };
  client.sende({ typ: 'hallo', rolle: 'handy', id: b.id, vorname, initial });
  b.schritt = (jetzt) => {
    if (!b.netz) return;
    b.netz.laufe(jetzt);
    const s = b.netz.spiel;
    const p = s.panzer.find((q) => q.nr === b.nr);
    if (Math.random() < 0.02) client.sende({ typ: 'e', s: b.netz.id, w: Math.floor(Math.random() * 77), k: 10 + Math.floor(Math.random() * 41) });
    if (p && !p.aktiv && s.phase !== 'ende' && !b.rausGemeldet) { b.rausGemeldet = true; b.raus++; client.sende({ typ: 'raus', s: b.netz.id }); }
  };
  return b;
}

/** alle 7 Sätze richtig zuordnen */
function loese(b) {
  for (let i = 0; i < 7 && b.zu && b.zu.pos < b.zu.gesamt; i++) {
    const id = b.zu.reihe[b.zu.pos];
    b.client.sende({ typ: 'antwort', karte: id, phase: RICHTIG[id] });
  }
}

const tafel = beamer();
const bots = [bot('Lena', ''), bot('Tom', ''), bot('Ali', ''), bot('Mia', ''), bot('Ben', '')];
pruefe(bots.every((b) => b.nr), 'alle angemeldet');
pruefe(bots[0].name === 'Lena' && !bots[0].schlossOffen, 'Name und Schloss zu');

// gleicher Vorname → Namensfrage, mit Initial geht es
const doppelt = paar();
raum.verbinde(doppelt.server);
doppelt.client.sende({ typ: 'hallo', rolle: 'handy', id: 'bot-zweite-lena-01', vorname: 'lena' });
pruefe(doppelt.client.inbox.some((n) => n.typ === 'namensfrage' && n.name === 'Lena') && doppelt.client.code === 4005, 'gleicher Vorname → Namensfrage');
const lenaK = bot('Lena', 'k', 'bot-lena-k-000001');
pruefe(lenaK.name === 'Lena K.', 'mit Anfangsbuchstabe zugelassen');

// Zuordnung: falsch → Herz weg, zweimal falsch → Pause; Beamer zählt die Fehler
{
  const id0 = bots[0].zu.reihe[0];
  bots[0].client.sende({ typ: 'antwort', karte: id0, phase: FALSCH(id0) });
  pruefe(bots[0].antwort && !bots[0].antwort.richtig && bots[0].zu.herzen === 1, 'falsch → ein Herz weg');
  bots[0].client.sende({ typ: 'antwort', karte: id0, phase: FALSCH(id0) });
  pruefe(bots[0].antwort.neuStart && bots[0].zu.pauseInMs > 14000 && bots[0].zu.herzen === 2, 'zweimal falsch → 15 s Pause, neue Runde');
  const id1 = bots[0].zu.reihe[0];
  bots[0].client.sende({ typ: 'antwort', karte: id1, phase: RICHTIG[id1] });
  pruefe(bots[0].zu.pos === 0, 'während der Pause wird nicht gewertet');
  await warte(300);
  const f = tafel.letzterStand().fehler;
  pruefe(f && f[0] && f[0].anzahl === 2 && f[0].text === K.KARTE[id0].text, 'Beamer: häufige Fehler');
  pruefe(tafel.letzterStand().spieler.find((x) => x.name === 'Lena').zu.pause === true, 'Beamer sieht die Pause');
  raum.spieler.get(bots[0].id).zu.pauseBis = 0;
}
for (const b of bots) loese(b);
pruefe(bots.every((b) => b.antwort.fertig && b.zustand?.schloss), 'alle haben die Zuordnung geschafft');
pruefe(bots.every((b) => b.zustand.tutorial === false) && raum.lobby().length === 0, 'erst Übung, noch nicht in der Lobby');
await warte(300);
pruefe(raum.countdownBis === null && raum.partien.size === 0, 'während der Übung startet nichts');
for (const b of bots) b.client.sende({ typ: 'tutorial' });
pruefe(bots.every((b) => b.zustand.tutorial === true && b.zustand.zustand === 'lobby'), 'nach der Übung in der Lobby');
loese(lenaK);
lenaK.client.sende({ typ: 'tutorial' });

// Countdown → Maps
await warte(300);
pruefe(raum.countdownBis !== null, 'Countdown läuft (≥ 2 in der Lobby)');
pruefe(bots.every((b) => b.zustand.startInMs > 0), 'Handys sehen den Countdown');
pruefe(tafel.letzterStand()?.startInMs > 0, 'Beamer sieht den Countdown');

// Bots laufen lassen (60 Bilder/s wie im Browser)
const takt = setInterval(() => { const j = performance.now(); for (const b of [...bots, lenaK]) b.schritt(j); }, 16);
await warte(5500);
const maps1 = [...raum.partien.values()];
pruefe(maps1.length === 2 && maps1.every((p) => p.mitglieder.length === 3), '6 Spieler → 2 Maps à 3');
pruefe([...bots, lenaK].every((b) => b.netz), 'alle haben ein Spiel');

// Wer jetzt dazukommt, wartet in der Lobby (kein Einstieg in laufende Runden)
const spaet = bot('Zoe', '');
loese(spaet);
spaet.client.sende({ typ: 'tutorial' });
const takt2 = setInterval(() => spaet.schritt(performance.now()), 16);
pruefe(spaet.zustand.zustand === 'lobby' && !spaet.netz, 'Nachzügler wartet in der Lobby');

// Runden bis zum Ende laufen lassen (14 s + Vorlauf + Nachlauf)
await warte(21000);
const alle = [...bots, lenaK, spaet];
const ersteRunden = maps1.map((p) => p.id);
pruefe(maps1.every((p) => p.ergebnis), 'beide Maps haben einen Sieger: ' + maps1.map((p) => p.ergebnis && p.ergebnis.name + ' (' + p.ergebnis.grund + ')').join(', '));
console.log('Runde 1:', maps1.map((p) => p.ergebnis && p.ergebnis.name + ' (' + p.ergebnis.grund + ', Takt ' + p.takt + ')').join(' · '), '– raus:', alle.map((b) => b.name + ':' + b.raus).join(' '));
const summeSiege = [...raum.spieler.values()].reduce((a, s) => a + s.siege, 0);
pruefe(summeSiege >= 2, 'Siege gutgeschrieben: ' + summeSiege);
// Gleiche Prüfsumme bei allen, die das Ende einer Partie erlebt haben
for (const pid of ersteRunden) {
  const h = alle.map((b) => b.pruefsummen.get(pid)).filter((x) => x !== undefined);
  pruefe(h.length >= 1 && h.every((x) => x === h[0]), `Partie ${pid}: alle rechnen gleich (${h.length} Meldungen)`);
}
pruefe(alle.some((b) => b.raus > 0) || maps1.every((p) => p.ergebnis.grund === 'zeit'), 'Zerstörte gehen zurück in die Lobby (oder Zeitende)');
pruefe(spaet.runden.size >= 1, 'Nachzügler spielt inzwischen mit');
const st = tafel.letzterStand();
pruefe(st && st.spieler.length === 7 && st.spieler.filter((s) => s.schloss).length === 7, 'Beamer-Stand vollständig');

// ⛔ und Spiel beenden → Siegerehrung
const bester = [...raum.spieler.values()].sort((a, b) => b.siege - a.siege)[0];
tafel.sende({ typ: 'medaille', id: bester.id, keine: true });
pruefe(raum.spieler.get(bester.id).keineMedaille, '⛔ gesetzt');
tafel.sende({ typ: 'beenden' });
pruefe(raum.phase === 'beendet' && raum.partien.size === 0, 'Spiel beendet, keine Maps');
const bBester = alle.find((b) => b.id === bester.id);
pruefe(bBester.zustand.phase === 'beendet' && bBester.zustand.platz === null, '⛔ → kein Platz');
const mitPlatz = alle.filter((b) => b.zustand.platz);
pruefe(mitPlatz.length >= 1 && mitPlatz.every((b) => b.zustand.platz >= 1), 'Plätze verteilt: ' + mitPlatz.map((b) => b.name + ' ' + b.zustand.platz).join(', '));
await warte(6000);
pruefe(raum.partien.size === 0, 'nach dem Beenden startet nichts mehr');
tafel.sende({ typ: 'medaille', id: bester.id, keine: false });
pruefe(bBester.zustand.platz === 1, '⛔ zurückgenommen → wieder Platz 1');

// Weiterspielen
tafel.sende({ typ: 'weiter' });
await warte(400);
pruefe(raum.phase === 'offen' && raum.countdownBis !== null, 'Weiterspielen → Countdown');

// Entfernen
tafel.sende({ typ: 'entfernen', id: spaet.id });
pruefe(!raum.spieler.has(spaet.id) && spaet.client.inbox.some((n) => n.typ === 'entfernt'), 'Entfernen');

// Wiederverbinden mit gleicher Kennung behält Name, Siege und Schloss
const tomVorher = raum.spieler.get(bots[1].id).siege;
bots[1].client.trenne();
const tomNeu = bot('Tom', '', bots[1].id);
pruefe(tomNeu.schlossOffen && raum.spieler.get(bots[1].id).siege === tomVorher, 'Wiederverbinden behält Schloss und Siege');

// Speichern übersteht Neustart
await warte(700);
const raum2 = new A.ArenaRaum(ctx, {});
await raum2.geladen;
pruefe(raum2.spieler.size === raum.spieler.size && raum2.spieler.get(bots[1].id).schloss, 'Neustart: Namen, Siege, Schloss bleiben');

// Liste leeren
tafel.sende({ typ: 'leeren' });
pruefe(raum.spieler.size === 0 && bots[2].client.inbox.some((n) => n.typ === 'entfernt' && n.geleert), 'Liste leeren');

// Ab 2 Wartenden: 15 s auf weitere warten; mit 4 nur noch 5 s
A.ZEITEN.sammelnMs = 15000;
const sammler = [bot('Ole', ''), bot('Pia', '')];
for (const b of sammler) { loese(b); b.client.sende({ typ: 'tutorial' }); }
await warte(300);
pruefe(raum.countdownBis - Date.now() > 13500 && raum.countdownBis - Date.now() <= 15000, '2 in der Lobby → 15 s sammeln: ' + (raum.countdownBis - Date.now()));
pruefe(sammler[0].zustand.startInMs > 13000 && sammler[0].zustand.lobby === 2, 'Handy sieht 15-s-Countdown und 2 Wartende');
await warte(3000);
const dazu = [bot('Ria', ''), bot('Sam', '')];
loese(dazu[0]); dazu[0].client.sende({ typ: 'tutorial' });
await warte(300);
pruefe(raum.countdownBis - Date.now() > 10000 && sammler[0].zustand.lobby === 3, '3. Person kommt dazu, Countdown läuft weiter: ' + (raum.countdownBis - Date.now()));
loese(dazu[1]); dazu[1].client.sende({ typ: 'tutorial' });
await warte(300);
pruefe(raum.countdownBis - Date.now() <= 5000 && raum.countdownBis - Date.now() > 4000, '4 da → nur noch 5 s: ' + (raum.countdownBis - Date.now()));
pruefe(sammler[1].zustand.startInMs <= 5000, 'Handys bekommen den kürzeren Countdown');
await warte(5000);
const vierer = [...raum.partien.values()].find((p) => p.mitglieder.length === 4);
pruefe(vierer && [...sammler, ...dazu].every((b) => vierer.mitglieder.includes(b.id)), 'alle 4 gemeinsam auf einer Map');

// Allein in der Lobby → nach 30 s (hier verkürzt: 8 s) Runde gegen „CPU“
A.ZEITEN.cpuWartenMs = 8000;
const solo = bot('Nora', '');
loese(solo);
solo.client.sende({ typ: 'tutorial' });
const takt3 = setInterval(() => solo.schritt(performance.now()), 16);
await warte(500);
pruefe(solo.zustand.cpuInMs > 6000 && solo.zustand.cpuInMs <= 8000, 'Handy sieht CPU-Countdown: ' + solo.zustand.cpuInMs);
pruefe(![...raum.partien.values()].some((p) => p.mitglieder.includes(solo.id)), 'erst warten');
await warte(8200);
const cpuMap = [...raum.partien.values()].find((p) => p.mitglieder.includes(solo.id));
const cpu = cpuMap && cpuMap.mitglieder.map((id) => raum.spieler.get(id)).find((x) => x.cpu);
pruefe(cpuMap && cpuMap.mitglieder.length === 2 && cpu && cpu.name === 'CPU', 'nach 15 s: Map gegen CPU');
pruefe(solo.runden.size === 1 && solo.netz, 'Nora spielt');
const spielNachricht = solo.client.inbox.find((n) => n.typ === 'spiel');
pruefe(spielNachricht && spielNachricht.stufe === 'leicht' && spielNachricht.lenker === solo.nr && spielNachricht.bots.includes(cpu.nr), 'CPU: leicht, Handy steuert');
pruefe(!tafel.letzterStand().spieler.some((x) => x.name === 'CPU'), 'CPU nicht in der Bestenliste');
await warte(300);
pruefe(tafel.letzterStand().spieler.find((x) => x.id === solo.id)?.gegenCpu === true, 'Beamer sieht „gegen CPU“');

// Kommt jemand in die Lobby, während Nora gegen die CPU spielt → CPU-Runde abbrechen, die beiden spielen gegeneinander
A.ZEITEN.sammelnMs = 3000;
const neu = bot('Ute', '');
loese(neu);
const takt4 = setInterval(() => neu.schritt(performance.now()), 16);
neu.client.sende({ typ: 'tutorial' });
await warte(300);
pruefe(!cpuMap.laeuft && solo.client.inbox.some((n) => n.typ === 'abbruch' && n.s === cpuMap.id), 'CPU-Runde abgebrochen, Handy bekommt „abbruch“');
pruefe(solo.zustand.zustand === 'lobby' && raum.lobby().length === 2 && raum.countdownBis !== null, 'beide in der Lobby, Countdown läuft');
pruefe(raum.spieler.get(solo.id).siege === 0 && raum.spieler.get(cpu.id).siege === 0, 'Abbruch zählt für niemanden als Sieg');
await warte(3500);
const gemeinsam = [...raum.partien.values()].find((p) => p.laeuft && p.mitglieder.includes(solo.id));
pruefe(gemeinsam && gemeinsam.mitglieder.includes(neu.id) && !gemeinsam.cpu, 'Nora und Ute spielen gegeneinander (ohne CPU)');
clearInterval(takt3);
clearInterval(takt4);

// Beamer „▶ Alle in die Arena“: Wartende, CPU-Spielende und wer noch die Überraschung liest – sofort, ohne Countdown
tafel.sende({ typ: 'leeren' });
A.ZEITEN.sammelnMs = 15000;
A.ZEITEN.cpuWartenMs = 30000;
const ganz = [bot('Vera', ''), bot('Will', ''), bot('Xenia', ''), bot('Yusuf', ''), bot('Zeki', '')];
for (const b of ganz) loese(b);
for (const b of ganz.slice(0, 3)) b.client.sende({ typ: 'tutorial' });   // 3 warten, 2 lesen noch die Überraschung
const zuordnungNochNicht = bot('Ömer', '');                                // noch bei der Zuordnung → bleibt draußen
await warte(400);
const st2 = tafel.letzterStand();
pruefe(st2.bereit === 5, 'Beamer: 5 bereit (3 warten, 2 lesen die Überraschung): ' + st2.bereit);
pruefe(raum.countdownBis !== null && raum.partien.size === 0, 'vorher: Countdown läuft, noch keine Map');
tafel.sende({ typ: 'start' });
const maps3 = [...raum.partien.values()].filter((p) => p.laeuft);
pruefe(maps3.length === 2 && maps3.map((p) => p.mitglieder.length).sort().join() === '2,3', 'Start → sofort 2 Maps (3 + 2): ' + maps3.map((p) => p.mitglieder.length));
pruefe(ganz.every((b) => maps3.some((p) => p.mitglieder.includes(b.id))) && ganz.every((b) => b.zustand.tutorial && b.zustand.zustand === 'spiel'), 'alle 5 spielen, auch die von der Überraschungsseite');
pruefe(!maps3.some((p) => p.mitglieder.includes(zuordnungNochNicht.id)) && raum.countdownBis === null, 'wer noch zuordnet, bleibt draußen; kein Countdown mehr');
// allein → sofort gegen die CPU
tafel.sende({ typ: 'leeren' });
const allein = bot('Anja', '');
loese(allein);
allein.client.sende({ typ: 'tutorial' });
tafel.sende({ typ: 'start' });
const soloMap = [...raum.partien.values()].find((p) => p.laeuft && p.mitglieder.includes(allein.id));
pruefe(soloMap && soloMap.cpu && soloMap.mitglieder.length === 2, 'Start mit nur 1 Person → sofort gegen die CPU');
// nach „Spiel beenden“ startet der Knopf nichts
tafel.sende({ typ: 'beenden' });
tafel.sende({ typ: 'start' });
pruefe(raum.partien.size === 0, 'nach „Spiel beenden“ startet „Alle in die Arena“ nichts');

clearInterval(takt);
clearInterval(takt2);
clearInterval(raum.schleife);
clearInterval(raum2.schleife);
console.log(`${ok} Prüfungen bestanden, ${fehler} fehlgeschlagen`);
process.exit(fehler ? 1 : 0);
