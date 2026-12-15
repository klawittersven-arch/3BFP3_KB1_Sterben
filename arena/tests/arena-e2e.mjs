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

// „Los geht's“ → sofort in der Lobby, Warteraum mit Zielscheibe (Handy im Hochformat → Ansicht gedreht)
pruefe((await h1.textContent('#info-text')).includes('quer') && (await h1.textContent('#info-knopf')).includes('Los'), 'Überraschung: Handy quer halten, Knopf „Los geht\'s“');
await h1.click('#info-knopf');
await h1.waitForSelector('#spielansicht:not([hidden])');
await warte(500);
const lena = [...raum.spieler.values()].find((s) => s.name === 'Lena');
pruefe(lena.tutorial && raum.lobby().includes(lena), 'nach „Los“ sofort in der Lobby (ohne Treffer)');
pruefe(await h1.isVisible('#uebung-hinweis') && await h1.isVisible('#warte-leiste'), 'Zielscheibe mit Tipp und Warte-Leiste');
pruefe(await h1.evaluate(() => !!document.getElementById('uebung-hinweis').closest('.steuerpult')), 'Tipp steht im Steuerpult, nicht über dem Spielfeld');
pruefe((await h1.textContent('#warte-text')).includes('zweite Person'), 'Warte-Leiste: wartet auf eine zweite Person');
pruefe((await h1.textContent('#partie-name')) === 'Zielscheibe', 'Kopf: Zielscheibe');
// Hochformat: gedreht und bildschirmfüllend
const dreh = await h1.evaluate(() => {
  const r = document.getElementById('spielansicht').getBoundingClientRect();
  const c = document.getElementById('spiel');
  return { gedreht: document.body.classList.contains('gedreht'), b: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight, cw: c.clientWidth, ch: c.clientHeight };
});
pruefe(dreh.gedreht && Math.abs(dreh.b - dreh.vw) <= 2 && Math.abs(dreh.h - dreh.vh) <= 2, 'Hochformat: Spielansicht gedreht, füllt den Bildschirm: ' + JSON.stringify(dreh));
pruefe(dreh.cw > dreh.ch, 'Spielfeld liegt quer (breiter als hoch)');
await warte(800);
await h1.screenshot({ path: `${BILDER}/8_handy_warteraum_hochformat.png` });
// Schieberegler funktioniert auch gedreht (Ziehen entlang des gedrehten Reglers)
{
  const vorher = Number(await h1.inputValue('#kraft'));
  const box = await h1.locator('#kraft').boundingBox();   // gedreht: schmal und hoch
  const x = box.x + box.width / 2;
  await h1.mouse.move(x, box.y + box.height * 0.5);
  await h1.mouse.down();
  await h1.mouse.move(x, box.y + box.height * 0.9, { steps: 8 });
  await h1.mouse.up();
  const nachher = Number(await h1.inputValue('#kraft'));
  pruefe(box.height > box.width && nachher > vorher + 5, `Kraft-Regler gedreht ziehen: ${vorher} → ${nachher}`);
}
// Drehen auf Querformat → keine Drehung mehr
await h1.setViewportSize({ width: 915, height: 412 });
await warte(300);
pruefe(!(await h1.evaluate(() => document.body.classList.contains('gedreht'))), 'Querformat: keine Drehung');
await h1.screenshot({ path: `${BILDER}/9_handy_warteraum_quer.png` });
// Neu laden im Warteraum → direkt wieder Zielscheibe (keine Überraschung mehr)
await h1.reload();
await h1.waitForSelector('#spielansicht:not([hidden])');
pruefe(await h1.isVisible('#warte-leiste') && !(await h1.isVisible('#info')), 'neu laden → wieder Zielscheibe');
await warte(500);
pruefe((await beamer.textContent('.ab-liste')).includes('wartet'), 'Beamer: „wartet 🎯“');
pruefe((await beamer.textContent('.ab-start')).includes('(1)'), 'Beamer: „Alle in die Arena (1)“');

// Zweites Handy (quer) kommt dazu → Countdown im Warteraum → beide spielen
const h2 = await seite({ ...devices['Pixel 7 landscape'] }, '/ab2/');
await anmelden(h2, 'Omar');
await alleRichtig(h2);
await h2.click('#zu-weiter');
await h2.waitForSelector('#info-knopf:not([hidden])');
await h2.click('#info-knopf');
await h2.waitForSelector('#spielansicht:not([hidden])');
await h1.waitForFunction(() => document.getElementById('warte-text').textContent.includes('Start in'));
pruefe(await h1.evaluate(() => document.getElementById('warte-leiste').classList.contains('gleich')), 'Warte-Leiste zeigt den Countdown (grün)');
await h2.screenshot({ path: `${BILDER}/10_handy2_countdown.png` });
await h1.waitForFunction(() => document.getElementById('partie-name').textContent.startsWith('Map'), null, { timeout: 8000 });
await h2.waitForFunction(() => document.getElementById('partie-name').textContent.startsWith('Map'), null, { timeout: 8000 });
pruefe(!(await h1.isVisible('#warte-leiste')) && !(await h1.isVisible('#uebung-hinweis')), 'in der Runde: keine Warte-Leiste, kein Tipp');
await warte(3500);
await h1.screenshot({ path: `${BILDER}/11_handy_runde.png` });
// Runde zu Ende (16 s) → zurück an die Zielscheibe, mit „Letzte Runde …“
await h1.waitForFunction(() => document.getElementById('partie-name').textContent === 'Zielscheibe', null, { timeout: 30000 });
pruefe(await h1.isVisible('#warte-leiste') && (await h1.textContent('#warte-letzte')).length > 5, 'nach der Runde zurück an die Zielscheibe: ' + (await h1.textContent('#warte-letzte')));
await beamer.screenshot({ path: `${BILDER}/12_beamer_start.png` });

pruefe(fehlerLog.filter((f) => !f.includes('404')).length === 0, 'keine Fehler in der Konsole: ' + fehlerLog.join(' | '));
await browser.close();
clearInterval(raum.schleife);
console.log(`${ok} Prüfungen bestanden, ${fehler} fehlgeschlagen`);
process.exit(fehler ? 1 : 0);
