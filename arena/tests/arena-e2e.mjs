// Browser-Test der Handy-Übung „Sterbephasen zuordnen“ mit Arena (Handys + Beamer) mit Playwright;
// der Server (Durable Object) läuft hier im Testprozess.
//   python3 -m http.server 8788 -d arena/public &   dann:   NODE_PATH=<playwright> node arena/tests/arena-e2e.mjs
import { register, createRequire } from 'node:module';
register('./cf-stub.mjs', import.meta.url);
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const A = await import('../worker/arena.js');
const K = await import('../public/ab2/js/karten.js');

A.OPTIONEN.ende = 16;
A.OPTIONEN.suddenDeath = 10;
A.ZEITEN.cpuWartenMs = 600000;
A.ZEITEN.sammelnMs = 4000;
const BASIS = process.env.BASIS || 'http://localhost:8788';
const BILDER = process.env.BILDER || '/tmp/arena-e2e';
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, fehler = 0;
const pruefe = (b, t) => (b ? ok++ : (fehler++, console.log('✗', t)));

const store = new Map();
const ctx = { storage: { get: async (k) => store.get(k), put: async (k, v) => void store.set(k, v), getAlarm: async () => 1, setAlarm: async () => {}, deleteAll: async () => store.clear() }, blockConcurrencyWhile: (f) => f() };
const raum = new A.ArenaRaum(ctx, {});
await raum.geladen;

async function verbindeArena(page) {
  await page.routeWebSocket(/\/api\/arena/, (route) => {
    const hoerer = { message: [], close: [] };
    let offen = true;
    const server = {
      addEventListener: (t, fn) => hoerer[t] && hoerer[t].push(fn),
      send: (text) => { if (offen) route.send(text); },
      close: (code, grund) => { if (!offen) return; offen = false; route.close({ code, reason: grund }); hoerer.close.forEach((f) => f()); },
    };
    route.onMessage((m) => hoerer.message.forEach((f) => f({ data: String(m) })));
    route.onClose(() => { if (!offen) return; offen = false; hoerer.close.forEach((f) => f()); });
    raum.verbinde(server);
  });
}

const browser = await chromium.launch();
const fehlerLog = [];
async function seite(opts, url) {
  const c = await browser.newContext(opts);
  const p = await c.newPage();
  await p.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('Test')); });
  p.on('pageerror', (e) => fehlerLog.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && fehlerLog.push(m.text()));
  await verbindeArena(p);
  await p.goto(BASIS + url);
  return p;
}
const handy = { ...devices['Pixel 7'] };
const phaseVonText = (t) => K.KARTEN.find((k) => k.text === t)?.phase;
const knopf = (p, k) => p.locator(`#zu-knoepfe button[data-phase="${k}"]`);
const falscheVon = (k) => K.PHASEN.map((x) => x.k).find((x) => x !== k);

async function anmelden(p, vorname) {
  await p.fill('#feld-vorname', vorname);
  if (await p.isVisible('#klassenwahl')) await p.click('#klassenwahl button[data-klasse="2"]');
  await p.click('#anmelde-form button[type=submit]');
  await p.waitForSelector('#schloss:not([hidden])');
  await p.waitForFunction(() => document.getElementById('zu-text').textContent.length > 10);
}

/** alle Karten richtig zuordnen (mit „Weiter“) */
async function alleRichtig(p) {
  for (let i = 0; i < 7; i++) {
    const t = await p.textContent('#zu-text');
    await knopf(p, phaseVonText(t)).click();
    await p.waitForSelector('#zu-weiter:not([hidden])');
    if (i < 6) {
      await p.click('#zu-weiter');
      await p.waitForFunction((alt) => document.getElementById('zu-text').textContent !== alt, t);
    }
  }
}

// Beamer vor dem Start: nichts vom Spiel
const beamer = await seite({ viewport: { width: 1280, height: 720 } }, '/ab2/beamer.html?klasse=2');
await beamer.waitForSelector('.ab-url');
pruefe((await beamer.textContent('.ab-url')).includes('/ab2/?klasse=2'), 'Beamer zeigt Handy-Adresse');
pruefe((await beamer.textContent('h1')).includes('Handy-Übung') && !(await beamer.textContent('body')).includes('Arena'), 'Beamer verrät nichts vom Spiel');

// Handy 1: Anmeldung und Zuordnung
const h1 = await seite(handy, '/ab2/');
pruefe((await h1.title()) === 'Handy-Übung' && (await h1.textContent('#logo')) === 'Handy-Übung', 'Handy sieht aus wie eine normale Übung');
pruefe((await h1.textContent('#klassenwahl')).includes('3BFP3/2'), 'Klassen 3BFP3');
await anmelden(h1, 'Lena');
pruefe((await h1.textContent('#zu-fortschritt')) === 'Satz 1 von 7' && (await h1.textContent('#zu-herzen')) === '❤️❤️', 'Satz 1 von 7, zwei Herzen');
pruefe((await h1.locator('#zu-knoepfe button').count()) === 5, 'fünf Phasen-Knöpfe');
await h1.screenshot({ path: `${BILDER}/1_handy_zuordnung.png` });

// falsch → Tipp, ein Herz weg, gleiche Karte
const t1 = await h1.textContent('#zu-text');
const richtig1 = phaseVonText(t1);
await knopf(h1, falscheVon(richtig1)).click();
await h1.waitForSelector('#zu-rueckmeldung.falsch');
pruefe((await h1.textContent('#zu-rueckmeldung')).includes('Tipp:') && (await h1.textContent('#zu-herzen')) === '❤️🤍', 'falsch → Tipp, ein Herz weg');
pruefe(!(await h1.textContent('#zu-rueckmeldung')).includes(K.PHASEN.find((x) => x.k === richtig1).name), 'Tipp verrät die Lösung nicht');
await h1.screenshot({ path: `${BILDER}/2_handy_falsch.png` });
// richtig → Erklärung, Weiter
await knopf(h1, richtig1).click();
await h1.waitForSelector('#zu-weiter:not([hidden])');
pruefe((await h1.textContent('#zu-rueckmeldung')).startsWith('✅ Richtig!'), 'richtig → Erklärung');
await h1.screenshot({ path: `${BILDER}/3_handy_richtig.png` });
await h1.click('#zu-weiter');
await h1.waitForFunction(() => document.getElementById('zu-fortschritt').textContent === 'Satz 2 von 7');
// noch einmal falsch → keine Herzen → Pause
const t2 = await h1.textContent('#zu-text');
await knopf(h1, falscheVon(phaseVonText(t2))).click();
await h1.waitForSelector('#zu-rueckmeldung.pause');
pruefe((await h1.textContent('#zu-rueckmeldung')).includes('Keine Herzen mehr') && (await h1.isDisabled('#zu-knoepfe button >> nth=0')), 'keine Herzen → Pause, Knöpfe gesperrt');
await h1.screenshot({ path: `${BILDER}/4_handy_pause.png` });
await warte(600);
pruefe((await beamer.textContent('.ab-liste')).includes('Pause'), 'Beamer zeigt die Pause');
pruefe((await beamer.textContent('.ab-fehler')).includes('Häufige Fehler'), 'Beamer zeigt häufige Fehler');
await beamer.screenshot({ path: `${BILDER}/5_beamer_vorher.png` });
// Pause abkürzen (im Test), Seite neu laden: wieder bei Satz 1 mit vollen Herzen
raum.spieler.values().next().value.zu.pauseBis = 0;
await h1.reload();
await h1.waitForSelector('#schloss:not([hidden])');
await h1.waitForFunction(() => document.getElementById('zu-fortschritt').textContent === 'Satz 1 von 7');
pruefe((await h1.textContent('#zu-herzen')) === '❤️❤️', 'nach der Pause: von vorn, volle Herzen');

// alle richtig → Überraschung
await alleRichtig(h1);
pruefe((await h1.textContent('#zu-weiter')).includes('Geschafft'), 'letzte Karte: „Geschafft – weiter“');
await h1.click('#zu-weiter');
await h1.waitForSelector('#info:not([hidden])');
pruefe((await h1.textContent('#info-titel')).includes('Überraschung') && (await h1.textContent('#info-text')).includes('Die Übung ist noch nicht zu Ende'), 'Überraschung nach der Zuordnung');
pruefe((await h1.textContent('#logo')) === 'Arena' && (await h1.title()) === 'Arena', 'jetzt heißt es Arena');
await h1.screenshot({ path: `${BILDER}/6_handy_ueberraschung.png` });
await warte(500);
pruefe((await beamer.textContent('h1')).includes('Bestenliste') && (await beamer.textContent('.ab-seite h2')).includes('Arena'), 'Beamer zeigt jetzt die Bestenliste');
await beamer.screenshot({ path: `${BILDER}/7_beamer_nachher.png` });

// Übung (Zielscheibe) wird angezeigt
await h1.click('#info-knopf');
await h1.waitForSelector('#spielansicht:not([hidden])');
pruefe(await h1.isVisible('#uebung-hinweis'), 'Übung mit Zielscheibe startet');
await warte(800);
await h1.screenshot({ path: `${BILDER}/8_handy_uebung.png` });

pruefe(fehlerLog.length === 0, 'keine Fehler in der Konsole: ' + fehlerLog.join(' | '));
await browser.close();
clearInterval(raum.schleife);
console.log(`${ok} Prüfungen bestanden, ${fehler} fehlgeschlagen`);
process.exit(fehler ? 1 : 0);
