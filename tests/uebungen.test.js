/* Automatischer Test aller Übungen in Handygröße und der Lehrerseiten (Playwright, Chromium).
 * Aufruf (im Repository-Ordner):  node tests/uebungen.test.js
 * Teil A: Übungen ohne Fortschrittsanzeige (serverAdresse leer) – Tipp, Zusammenfassung,
 *         Durchklicken, Zurücksetzen, kein waagerechtes Scrollen, keine fremden Anfragen.
 * Teil B: mit Fortschrittsanzeige – Namenseingabe, Senden des Fortschritts (nachgebildeter Server).
 * Teil C: Lehrerseiten – Schlüssel, Anzeige der Namen und Zahlen, Entfernen, Leeren. */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DOCS = path.join(__dirname, '..', 'docs');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const SERVER = 'https://fortschritt.test';
const SCHLUESSEL = 'test-schluessel';
const IDS = ['tb2ab1x', 'tb2ab1y', 'tb2ab1z'];
const ID = 'tb2ab1x', ID2 = 'tb2ab1y', ID3 = 'tb2ab1z', RAUM = 'tb2-ab1', LEHRER = 'lehrer-tb2-ab1.html';

function webserver() {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(DOCS, p);
      if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPEN[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => ok(s));
  });
}

// Nachgebildeter Server mit der echten Worker-Logik (Kopie in tests/server-logik.mjs)
const fortschrittsServer = require('./server-nachbau');

(async () => {
  global.window = {};
  eval(fs.readFileSync(path.join(DOCS, 'inhalte.js'), 'utf8') + ';global.I = INHALTE;');
  const s = await webserver();
  const basis = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch();
  let ok = 0, nok = 0;
  const pruefe = (bed, text) => { if (bed) ok++; else { nok++; console.log('  ✗ ' + text); } };

  function beobachte(page, fehler, erlaubt) {
    page.on('console', m => { if (m.type() === 'error') fehler.push(m.text()); });
    page.on('pageerror', e => fehler.push(String(e)));
    page.on('request', r => { if (!r.url().startsWith(basis) && !(erlaubt && r.url().startsWith(erlaubt))) fehler.push('fremde Anfrage: ' + r.url()); });
  }

  // Hilfen für die Übung mit zwei Schritten und Herzen (Karten werden gemischt – Zugriff über data-nr)
  const U0 = I[ID];
  const karteNr = (page, nr) => page.locator(`.karte[data-nr="${nr}"]`);
  const kartenDaten = nr => U0.karten.find(k => k.nummer === nr);
  const falsch1 = k => U0.knoepfe.map(b => b.kuerzel).find(x => ![].concat(k.richtig).includes(x));
  const falsch2 = k => U0.zweiterSchritt.knoepfe.map(b => b.kuerzel).find(x => ![].concat(k.bedarf).includes(x));
  async function loese(page, nr, o = {}) {
    const k = kartenDaten(nr), el = karteNr(page, nr);
    if (o.fehler1) await el.locator(`button[data-schritt="1"][data-kuerzel="${o.fehler1}"]`).click();
    await el.locator(`button[data-schritt="1"][data-kuerzel="${[].concat(k.richtig)[0]}"]`).click();
    if (o.fehler2) await el.locator(`button[data-schritt="2"][data-kuerzel="${o.fehler2}"]`).click();
    await el.locator(`button[data-schritt="2"][data-kuerzel="${[].concat(k.bedarf)[0]}"]`).click();
  }
  async function freischalten(page) {
    for (const [i, a] of U0.freischalten.aufgaben.entries()) {
      await page.locator(`.frei-knopf[data-zeile="${i}"][data-kuerzel="${[].concat(a.richtig)[0]}"]`).click();
    }
    await page.click('#frei-pruefen');
  }
  async function reihenfolge(page) { return page.$$eval('.karte', els => els.map(e => Number(e.getAttribute('data-nr')))); }

  // Wortgitter: Lage aller Wörter aus dem angezeigten Gitter lesen und Regeln prüfen
  const U3 = I[ID3];
  async function gitterLesen(page) {
    return page.evaluate(({ woerter, n }) => {
      const z = [...document.querySelectorAll('#gitter .zelle')].map(e => e.textContent);
      const R = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
      const lagen = {}, anzahl = {};
      let waagerecht = 0;
      for (const w0 of woerter) {
        const w = [...w0];
        anzahl[w0] = 0;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (let d = 0; d < 8; d++) {
          const [dr, dc] = R[d], r1 = r + dr * (w.length - 1), c1 = c + dc * (w.length - 1);
          if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
          let k = 0;
          while (k < w.length && z[(r + dr * k) * n + c + dc * k] === w[k]) k++;
          if (k < w.length) continue;
          anzahl[w0]++;
          if (d === 0 || d === 1) lagen[w0] = { a: r * n + c, e: r1 * n + c1, alle: w.map((_, k) => (r + dr * k) * n + c + dc * k), d };
          if (d === 0) waagerecht++;
        }
      }
      return { zellen: z.length, lagen, anzahl, waagerecht, text: z.join('') };
    }, { woerter: U3.woerter, n: U3.groesse });
  }
  async function zelleMitte(page, i) {
    const b = await page.locator(`#gitter .zelle[data-i="${i}"]`).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  }
  async function wische(page, a, e) {
    await page.locator('#gitter').scrollIntoViewIfNeeded();
    const [x1, y1] = await zelleMitte(page, a), [x2, y2] = await zelleMitte(page, e);
    await page.mouse.move(x1, y1); await page.mouse.down();
    await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up();
  }
  async function tippeZelle(page, i) { await page.locator(`#gitter .zelle[data-i="${i}"]`).click(); }

  /* ---------------- Teil A: Übung ohne Fortschrittsanzeige ---------------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    // Teil A prüft die Übung ohne Server – die eingetragene Adresse wird hier geleert.
    await ctx.route('**/einstellungen.js', async route => {
      const antwort = await route.fetch();
      const text = (await antwort.text()).replace(/serverAdresse: '[^']*'/, "serverAdresse: ''");
      await route.fulfill({ response: antwort, body: text });
    });
    const page = await ctx.newPage();
    const fehler = [];
    beobachte(page, fehler);
    await page.goto(basis + ID + '.html');
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    pruefe(await page.locator('#name-bereich').isHidden(), 'A: ohne Server keine Namenseingabe');
    // ---- Freischalten: erst die Buchstaben aus Aufgabe 1 ----
    pruefe(await page.locator('.freischalten').isVisible() && await page.locator('#karten').isHidden() && await page.locator('.fortschritt').isHidden(), 'F: zuerst Abfrage von Aufgabe 1, Karten und Fortschritt verborgen');
    pruefe(await page.locator('#frei-pruefen').isDisabled(), 'F: Prüfen erst, wenn alle fünf gewählt sind');
    for (const [i, a] of U0.freischalten.aufgaben.entries()) {
      const b = i === 0 ? U0.freischalten.knoepfe.find(x => ![].concat(a.richtig).includes(x)) : [].concat(a.richtig)[0];
      await page.locator(`.frei-knopf[data-zeile="${i}"][data-kuerzel="${b}"]`).click();
    }
    await page.click('#frei-pruefen');
    const meld = await page.locator('#frei-meldung').innerText();
    pruefe(meld.includes('Mindestens ein Buchstabe') && /Sekunden/.test(meld) && !meld.includes('Nr. 1'), 'F: Fehler → Sperre mit Countdown, ohne zu verraten, welcher falsch ist');
    pruefe(await page.locator('.frei-knopf:enabled').count() === 0 && await page.locator('#frei-pruefen').isDisabled(), 'F: während der Sperre nichts anklickbar');
    await page.reload();
    pruefe(await page.locator('.frei-knopf:enabled').count() === 0 && (await page.locator('#frei-meldung').innerText()).includes('Sekunden'), 'F: Neuladen hebt die Sperre nicht auf');
    await page.evaluate(() => localStorage.setItem('kb1-sterben-sperre-tb2ab1x', String(Date.now() - 1000)));
    await page.reload();
    pruefe(await page.locator('.frei-knopf:enabled').count() === 30 && (await page.locator('#frei-meldung').innerText()).includes('noch einmal'), 'F: nach Ablauf der Sperre neuer Versuch möglich');
    await freischalten(page);
    pruefe(await page.locator('.freischalten').count() === 0 && await page.locator('#karten').isVisible() && await page.locator('.fortschritt').isVisible(), 'F: alles richtig → Teil 1 freigeschaltet');
    await page.reload();
    pruefe(await page.locator('.freischalten').count() === 0 && await page.locator('#karten').isVisible(), 'F: Freischaltung bleibt nach Neuladen');
    pruefe(await page.locator('.karte').count() === U0.karten.length, 'A: Anzahl Karten');
    pruefe(await page.locator('.schritt2:visible').count() === 0, 'A: Schritt 2 anfangs verborgen');
    pruefe(await page.locator('.herz.voll').count() === 2, 'A: Teil 1 mit zwei Herzen');
    let ordnung = await reihenfolge(page);
    pruefe(ordnung.slice().sort((a, b) => a - b).join() === U0.karten.map(k => k.nummer).join(), 'A: Reihenfolge ist eine Mischung aller Karten');
    pruefe((await page.locator('.karte .nummer').allInnerTexts()).join() === '1,2,3,4,5,6,7,8,9,10', 'A: angezeigte Nummern laufen 1–10');
    pruefe(!(await page.content()).includes(U0.merksatz.slice(0, 40)), 'A: Zusammenfassung steht nicht vorab im Text');

    // Fehler in Schritt 1 → Tipp, ein Herz weg
    const nr0 = ordnung[0], k0 = kartenDaten(nr0), el0 = karteNr(page, nr0);
    await el0.locator(`button[data-schritt="1"][data-kuerzel="${falsch1(k0)}"]`).click();
    pruefe((await el0.locator('.rueckmeldung').innerText()).includes('Tipp'), 'A: Tipp nach falscher Antwort in Schritt 1');
    pruefe(await page.locator('.herz.voll').count() === 1, 'A: Fehler kostet ein Herz');
    // Schritt 1 richtig → Schritt 2 erscheint, Erklärung noch nicht
    await el0.locator(`button[data-schritt="1"][data-kuerzel="${[].concat(k0.richtig)[0]}"]`).click();
    pruefe(await el0.locator('.schritt2').isVisible(), 'A: nach Schritt 1 erscheint Schritt 2');
    pruefe(!(await el0.innerText()).includes(k0.erklaerung.replace(/\*\*/g, '').slice(0, 30)), 'A: Erklärung erst nach Schritt 2');
    pruefe((await el0.locator('.rueckmeldung').innerText()).includes('Schritt 2'), 'A: Hinweis auf Schritt 2');
    // zweiter und dritter Fehler → keine Herzen mehr → Neustart nötig
    const falscheB = U0.zweiterSchritt.knoepfe.map(b => b.kuerzel).filter(x => ![].concat(k0.bedarf).includes(x));
    await el0.locator(`button[data-schritt="2"][data-kuerzel="${falscheB[0]}"]`).click();
    pruefe(await page.locator('.herzen-weg').isVisible(), 'A: keine Herzen mehr → Hinweis erscheint');
    pruefe(await page.locator('.antwort:enabled').count() === 0, 'A: ohne Herzen keine Antworten mehr möglich');
    await page.reload();
    pruefe(await page.locator('.herzen-weg').isVisible(), 'A: Neuladen füllt die Herzen nicht auf');
    pruefe(await page.locator('#herzen-neu').isDisabled() && /\((1[45]) s\)/.test(await page.locator('#herzen-neu').innerText()) && /Sekunden/.test(await page.locator('#herzen-pause').innerText()),
      'A: „Von vorne beginnen“ 15 s gesperrt (Countdown), auch nach Neuladen');
    // neuer Tab (leerer sessionStorage): die Pause läuft trotzdem weiter
    const tab2 = await ctx.newPage();
    await tab2.goto(basis + ID + '.html');
    pruefe(await tab2.locator('.herzen-weg').isVisible() && await tab2.locator('#herzen-neu').isDisabled(), 'A: neuer Tab kürzt die Pause nicht ab');
    await tab2.close();
    await page.waitForFunction(() => !document.querySelector('#herzen-neu').disabled, null, { timeout: 20000 });
    pruefe(/neu beginnen/.test(await page.locator('#herzen-pause').innerText()), 'A: nach der Pause ist der Knopf frei');
    await page.click('#herzen-neu');
    pruefe(await page.locator('.herzen-weg').count() === 0 && await page.locator('.herz.voll').count() === 2, 'A: Neustart mit zwei Herzen');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('0 von') && await page.locator('.schritt2:visible').count() === 0, 'A: Neustart setzt alle Karten zurück');

    // alles richtig → Abschluss
    ordnung = await reihenfolge(page);
    for (const nr of ordnung) await loese(page, nr);
    const bereich = page.locator('#merksatz-bereich');
    pruefe(await bereich.isVisible() && (await bereich.innerText()).includes('Das Wichtigste in Kürze'), 'A: Zusammenfassung erscheint');
    pruefe((await bereich.innerText()).includes(U0.danach.replace(/\*\*/g, '').slice(0, 25)), 'A: Hinweis, wie es weitergeht');
    pruefe((await bereich.innerText()).includes('10 von 10'), 'A: beim ersten Versuch 10 von 10');
    pruefe(await page.locator('.weiter').first().isVisible() && (await page.locator('.weiter').innerText()).includes('Übung abgeschlossen!'), 'A: Kasten „Übung abgeschlossen!“');
    const vorMerksatz = await page.evaluate(() => { const w = document.querySelector('.weiter'), m = document.querySelector('.abschluss .merksatz'); return !!(w && m && (w.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    pruefe(vorMerksatz, 'A: Weiter-Hinweis steht vor der Zusammenfassung');
    pruefe((await karteNr(page, 10).locator('.rueckmeldung').innerText()).includes('Schneiderin') === false && (await karteNr(page, 10).locator('.rueckmeldung').innerText()).includes('Zuhören'), 'A: Erklärung nach Schritt 2');
    pruefe(await page.locator('a[href]').count() === 1 && (await page.locator('a.weiter-knopf').getAttribute('href')) === ID2 + '.html', 'A: nur ein Link – „Weiter zu Teil 2“');
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    pruefe(breit, 'A: kein waagerechtes Scrollen bei 360 px');
    const ueberlapp = await page.evaluate(() => {
      const gruppen = [...document.querySelectorAll('.karte')[0].querySelectorAll('.knoepfe')];
      return gruppen.some(g => {
        const b = [...g.querySelectorAll('.antwort')].map(x => x.getBoundingClientRect());
        for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
          const a = b[i], c = b[j];
          if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) return true;
        }
        return false;
      });
    });
    pruefe(!ueberlapp, 'A: Antwortknöpfe überlappen nicht');
    const abgeschnitten = await page.evaluate(() => [...document.querySelectorAll('.knoepfe-stapel .wort')].some(w => w.scrollWidth > w.clientWidth + 1));
    pruefe(!abgeschnitten, 'A: STAPEL-Wörter passen in die Knöpfe');
    await page.reload();
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('10 von'), 'A: Stand nach Neuladen erhalten');
    await page.click('#noch-einmal');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('0 von'), 'A: Noch einmal üben setzt zurück');
    // mit genau einem Fehler geht es noch
    ordnung = await reihenfolge(page);
    for (const [i, nr] of ordnung.entries()) await loese(page, nr, i === 0 ? { fehler2: falsch2(kartenDaten(nr)) } : {});
    pruefe(await page.locator('.herz.voll').count() === 1 && (await bereich.innerText()).includes('9 von 10'), 'A: mit einem Fehler fertig (ein Herz übrig, 9 von 10)');

    // ---- Teil 2: STAPEL auswendig ----
    const U2 = I[ID2];
    await page.click('a.weiter-knopf');
    await page.waitForURL('**/' + ID2 + '.html');
    pruefe(await page.locator('.karte').count() === 6, 'A2: sechs Karten');
    pruefe(await page.locator('.hilfe').count() === 0, 'A2: keine STAPEL-Hilfe in Teil 2');
    pruefe(await page.locator('.herz.voll').count() === 1, 'A2: ein Herz');
    pruefe((await page.locator('#anweisung').innerText()).includes('ohne'), 'A2: Hinweis „ohne auf dem AB nachzusehen“');
    const ord2 = await reihenfolge(page);
    const kA = U2.karten.find(k => k.nummer === ord2[0]), elA = karteNr(page, ord2[0]);
    const falschA = U2.knoepfe.map(b => b.kuerzel).filter(x => x !== kA.richtig);
    await elA.locator(`button[data-kuerzel="${falschA[0]}"]`).click();
    const rmA = await elA.locator('.rueckmeldung').innerText();
    pruefe(rmA.includes('Noch nicht richtig') && !rmA.includes('Tipp'), 'A2: nach Fehler kein Tipp');
    pruefe(await page.locator('.herzen-weg').isVisible() && (await page.locator('.herzen-weg').innerText()).includes('Teil 1 bleibt gelöst'), 'A2: ein Fehler → nur Teil 2 von vorne');
    await page.click('#herzen-neu');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('0 von 6') && await page.locator('.herz.voll').count() === 1, 'A2: Teil 2 neu mit einem Herz');
    const ord2b = await reihenfolge(page);
    const kA2 = U2.karten.find(k => k.nummer === ord2b[0]);
    await karteNr(page, ord2b[0]).locator(`button[data-kuerzel="${kA2.richtig}"]`).click();
    pruefe((await karteNr(page, ord2b[0]).locator('.rueckmeldung').innerText()).includes(kA2.richtig + ' wie'), 'A2: „Richtig! S wie …“');
    for (const nr of (await reihenfolge(page)).filter(n => n !== ord2b[0])) {
      const k = U2.karten.find(x => x.nummer === nr);
      await karteNr(page, nr).locator(`button[data-kuerzel="${k.richtig}"]`).click();
    }
    pruefe((await page.locator('#merksatz-bereich').innerText()).includes('Sie kennen STAPEL'), 'A2: Abschluss Teil 2');
    pruefe(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'A2: kein waagerechtes Scrollen');
    const ueber2 = await page.evaluate(() => {
      const b = [...document.querySelector('.karte .knoepfe').querySelectorAll('.antwort')].map(x => x.getBoundingClientRect());
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
        const a = b[i], c = b[j];
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) return true;
      }
      return b.some(r => r.width < 40);
    });
    pruefe(!ueber2, 'A2: sechs Buchstaben-Knöpfe nebeneinander, groß genug');
    await page.goto(basis + ID + '.html');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('10 von'), 'A2: Teil 1 bleibt gelöst');

    // ---- Teil 3: Wortgitter ----
    await page.goto(basis + ID2 + '.html');
    pruefe(await page.locator('a.weiter-knopf').getAttribute('href') === ID3 + '.html', 'A3: Teil 2 führt weiter zu Teil 3');
    await page.click('a.weiter-knopf');
    await page.waitForURL('**/' + ID3 + '.html');
    let L = await gitterLesen(page);
    pruefe(L.zellen === 196, 'A3: Gitter 14 × 14');
    pruefe(Object.values(L.anzahl).every(x => x === 1), 'A3: jedes Wort steht genau einmal im Gitter: ' + JSON.stringify(L.anzahl));
    pruefe(Object.keys(L.lagen).length === 16 && L.waagerecht === 8, 'A3: 8 Wörter → und 8 Wörter ↓ (nichts schräg/rückwärts)');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('0 von 16'), 'A3: „0 von 16 gefunden“');
    pruefe((await page.locator('#wortliste li').allInnerTexts()).join(' ').includes('LEBENSQUALITÄT'), 'A3: Wortliste mit Umlauten sichtbar');
    const W = U3.woerter;
    // (1) wischen
    await wische(page, L.lagen[W[0]].a, L.lagen[W[0]].e);
    pruefe((await page.locator('#gitter-meldung').innerText()).includes(W[0]), 'A3: Wischen markiert ein Wort');
    pruefe(await page.locator('#wortliste li.gefunden').count() === 1, 'A3: Wort in der Liste abgehakt');
    // rückwärts wischen zählt auch
    await wische(page, L.lagen[W[1]].e, L.lagen[W[1]].a);
    pruefe(await page.locator('#wortliste li.gefunden').count() === 2, 'A3: auch vom letzten zum ersten Buchstaben wischen');
    // falsch wischen
    const l2 = L.lagen[W[2]];
    await wische(page, l2.a, l2.alle[l2.alle.length - 2]);
    pruefe((await page.locator('#gitter-meldung').innerText()).includes('kein gesuchtes Wort') && await page.locator('#wortliste li.gefunden').count() === 2, 'A3: halbes Wort zählt nicht');
    // (2) ersten und letzten Buchstaben antippen
    await tippeZelle(page, l2.a);
    pruefe((await page.locator('#gitter-meldung').innerText()).includes('letzten Buchstaben') && await page.locator('.zelle.anfang').count() === 1, 'A3: Antippen merkt den Anfang');
    await tippeZelle(page, l2.e);
    pruefe(await page.locator('#wortliste li.gefunden').count() === 3, 'A3: Anfang + Ende antippen markiert das Wort');
    // (3) alle Buchstaben nacheinander antippen
    for (const i of L.lagen[W[3]].alle) await tippeZelle(page, i);
    pruefe(await page.locator('#wortliste li.gefunden').count() === 4, 'A3: alle Buchstaben antippen markiert das Wort');
    // Anfang durch erneutes Antippen aufheben
    await tippeZelle(page, L.lagen[W[4]].a); await tippeZelle(page, L.lagen[W[4]].a);
    pruefe(await page.locator('.zelle.anfang, .zelle.auswahl').count() === 0, 'A3: Anfang noch einmal antippen hebt die Auswahl auf');
    // schon gefundenes Wort
    await wische(page, L.lagen[W[0]].a, L.lagen[W[0]].e);
    pruefe((await page.locator('#gitter-meldung').innerText()).includes('schon gefunden') && await page.locator('#wortliste li.gefunden').count() === 4, 'A3: schon gefundenes Wort zählt nicht doppelt');
    // Neuladen: gleiches Gitter, Stand bleibt
    await page.reload();
    const L2 = await gitterLesen(page);
    pruefe(L2.text === L.text && (await page.locator('#fortschritt-text').innerText()).startsWith('4 von 16'), 'A3: nach Neuladen gleiches Gitter und 4 von 16');
    pruefe(await page.locator('#noch-einmal').isHidden(), 'A3: „Neues Gitter“ erst nach dem Lösen');
    pruefe(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'A3: kein waagerechtes Scrollen');
    const zb = await page.locator('#gitter .zelle').first().boundingBox();
    pruefe(zb.width >= 22, 'A3: Zellen groß genug zum Antippen (' + Math.round(zb.width) + ' px)');
    await page.screenshot({ path: path.join(__dirname, 'handy-wortgitter.png'), fullPage: true });
    for (const w of W.slice(4)) await wische(page, L.lagen[w].a, L.lagen[w].e);
    pruefe((await page.locator('#merksatz-bereich').innerText()).includes('alle 16 Begriffe'), 'A3: Abschluss nach 16 Wörtern');
    pruefe(await page.evaluate(id => !!JSON.parse(localStorage.getItem('kb1-sterben-geloest') || '{}')[id], ID3), 'A3: Teil 3 als gelöst gemerkt');
    // Fabel zum Schluss: erst das Bild, dann der Text
    await page.waitForFunction(() => { const b = document.querySelector('#fabel .fabel-bild'); return b && b.complete && b.naturalWidth > 0; });
    pruefe(await page.locator('#fabel .fabel-bild').isVisible(), 'A3: Fabel-Bild erscheint nach dem Lösen');
    pruefe(await page.evaluate(() => { const b = document.querySelector('#fabel .fabel-bild'), h = document.querySelector('#fabel h2'); return !!(b && h && (b.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'A3: erst das Bild, dann der Text der Fabel');
    pruefe((await page.locator('#fabel').innerText()).includes('Wer dem Tod am nächsten ist') && await page.locator('#fabel li').count() === 5, 'A3: Fabeltext vollständig (mit Aufzählung)');
    pruefe((await page.locator('.weiter-text').innerText()).includes('Fabel'), 'A3: Anweisung, die Fabel zu lesen');
    pruefe(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'A3: Fabel ohne waagerechtes Scrollen');
    await page.locator('#fabel').screenshot({ path: path.join(__dirname, 'handy-fabel.png') });
    await page.click('#noch-einmal');
    L = await gitterLesen(page);
    pruefe(L.text !== L2.text && (await page.locator('#fortschritt-text').innerText()).startsWith('0 von 16') && Object.values(L.anzahl).every(x => x === 1), 'A3: neues Gitter, von vorne');
    // ohne Teil 1 ist Teil 2 gesperrt
    const ctx2 = await browser.newContext({ viewport: { width: 360, height: 740 } });
    await ctx2.route('**/einstellungen.js', async route => {
      const antwort = await route.fetch();
      await route.fulfill({ response: antwort, body: (await antwort.text()).replace(/serverAdresse: '[^']*'/, "serverAdresse: ''").replace(/herzenPauseSekunden: \d+/, 'herzenPauseSekunden: 0') });
    });
    const p2 = await ctx2.newPage();
    await p2.goto(basis + ID2 + '.html');
    pruefe(await p2.locator('.karte').count() === 0 && (await p2.locator('#anweisung').innerText()).includes('zuerst'), 'A2: ohne Teil 1 ist Teil 2 gesperrt');
    await p2.goto(basis + ID3 + '.html');
    pruefe(await p2.locator('#gitter').count() === 0 && (await p2.locator('#anweisung').innerText()).includes('Teil 1 und Teil 2'), 'A3: ohne Teil 2 ist Teil 3 gesperrt');
    await ctx2.close();

    await page.goto(basis + 'index.html');
    pruefe(await page.locator('a[href]').count() === 0, 'Startseite: keine Links zu den Übungen');
    pruefe((await page.locator('main').innerText()).includes('QR-Code'), 'Startseite: Hinweis auf den QR-Code');
    await page.goto(basis + LEHRER);
    pruefe((await page.locator('#l-inhalt').innerText()).includes('Noch nicht eingerichtet'), 'Lehrerseite ohne Server: Hinweis zur Einrichtung');
    pruefe(fehler.length === 0, 'Teil A: keine Konsolenfehler / fremden Anfragen: ' + fehler.join(' | '));
    await ctx.close();
  }

  /* ---------------- Teil B: Namenseingabe und Fortschritt senden ---------------- */
  const fs1 = await fortschrittsServer(SCHLUESSEL, path.join(__dirname, 'server-logik.mjs'));
  async function kontextMitServer(optionen) {
    const ctx = await browser.newContext(optionen);
    await ctx.route('**/einstellungen.js', async route => {
      const antwort = await route.fetch();
      const text = (await antwort.text()).replace(/serverAdresse: '[^']*'/, `serverAdresse: '${SERVER}/'`).replace(/herzenPauseSekunden: \d+/, 'herzenPauseSekunden: 0');
      await route.fulfill({ response: antwort, body: text });
    });
    await ctx.route(SERVER + '/**', r => fs1.route(r));
    return ctx;
  }
  const schueler = [];
  {
    const ctx = await kontextMitServer({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const fehler = [];
    beobachte(page, fehler, SERVER);
    await page.goto(basis + ID + '.html');
    pruefe(await page.locator('#name-bereich').isVisible(), 'B: Namenseingabe erscheint');
    pruefe(await page.locator('#uebung-teil').isHidden(), 'B: Karten erst nach dem Namen');
    for (const falscherName of ['L', 'L K.', 'Arsch K.', '<b>x</b> K.', 'Lena 2']) {
      await page.fill('#name-feld', falscherName);
      await page.click('#name-form button[type=submit]');
      pruefe(await page.locator('#name-fehler').isVisible() && await page.locator('#uebung-teil').isHidden(), `B: ungültiger Name abgelehnt: ${falscherName}`);
    }
    await page.fill('#name-feld', '  lena   kraus ');
    await page.click('#name-form button[type=submit]');
    await page.waitForTimeout(200);
    pruefe(await page.locator('#uebung-teil').isVisible(), 'B: Karten nach gültigem Namen sichtbar');
    pruefe((await page.locator('#name-zeile').innerText()).includes('Lena K.'), 'B: Name wird zu „Lena K.“');
    await freischalten(page);
    await page.waitForTimeout(200);
    pruefe(fs1.posts.length >= 1 && fs1.posts[fs1.posts.length - 1].name === 'Lena K.' && fs1.posts[fs1.posts.length - 1].geloest === 0, 'B: Anmeldung wird gesendet (0 gelöst)');
    for (const nr of [1, 2, 3, 4, 5, 6]) await loese(page, nr, nr === 2 ? { fehler1: 'P' } : {});
    await page.waitForTimeout(200);
    const letzter = fs1.posts[fs1.posts.length - 1];
    pruefe(letzter.geloest === 6 && letzter.raum === RAUM && letzter.uebung === ID && letzter.gesamt === 10, 'B: Fortschritt 6/10 gesendet');
    pruefe(JSON.stringify(letzter.falsch) === JSON.stringify(['2-P']) && letzter.erster === 5, 'B: Fehler beim ersten Versuch (Karte 2, gewählte Antwort) gesendet: ' + JSON.stringify(letzter.falsch));
    pruefe(/^[a-f0-9]{32}$/.test(letzter.geraet), 'B: zufällige Geräte-Kennung');
    await page.goto(basis + ID + '.html');
    pruefe(await page.locator('#name-bereich').isHidden() && (await page.locator('#name-zeile').innerText()).includes('Lena K.'), 'B: Name bleibt gespeichert');
    pruefe((await page.locator('#fortschritt-text').innerText()).startsWith('6 von'), 'B: Stand bleibt erhalten');
    await page.click('#name-aendern');
    pruefe(await page.locator('#name-bereich').isVisible(), 'B: Name lässt sich ändern');
    await page.fill('#name-feld', 'Anna-Lena K.');
    await page.click('#name-form button[type=submit]');
    await page.waitForTimeout(200);
    pruefe((await page.locator('#name-zeile').innerText()).includes('Anna-Lena K.'), 'B: geänderter Name');
    for (const nr of [7, 8, 9, 10]) await loese(page, nr);
    await page.waitForTimeout(200);
    pruefe(fs1.posts[fs1.posts.length - 1].geloest === 10, 'B: fertige Übung gesendet');
    // Teil 2: drei Karten, eine davon mit Fehler
    await page.click('a.weiter-knopf');
    await page.waitForURL('**/' + ID2 + '.html');
    await karteNr(page, 3).locator('button[data-kuerzel="S"]').click();
    await page.click('#herzen-neu');
    for (const nr of [1, 2, 3]) {
      const k = I[ID2].karten.find(x => x.nummer === nr);
      await karteNr(page, nr).locator(`button[data-kuerzel="${k.richtig}"]`).click();
    }
    await page.waitForTimeout(200);
    const t2 = fs1.posts[fs1.posts.length - 1];
    pruefe(t2.uebung === ID2 && t2.raum === RAUM && t2.gesamt === 6 && t2.geloest === 3 && JSON.stringify(t2.falsch) === JSON.stringify(['3-S']), 'B: Teil 2 sendet eigenen Fortschritt: ' + JSON.stringify(t2));
    for (const nr of [4, 5, 6]) {
      const k = I[ID2].karten.find(x => x.nummer === nr);
      await karteNr(page, nr).locator(`button[data-kuerzel="${k.richtig}"]`).click();
    }
    await page.click('a.weiter-knopf');
    await page.waitForURL('**/' + ID3 + '.html');
    pruefe(await page.locator('#name-bereich').isHidden() && (await page.locator('#name-zeile').innerText()).includes('Anna-Lena K.'), 'B: Teil 3 ohne neue Namenseingabe');
    const LB = await gitterLesen(page);
    for (const w of U3.woerter.slice(0, 5)) await wische(page, LB.lagen[w].a, LB.lagen[w].e);
    await page.waitForTimeout(200);
    const t3 = fs1.posts[fs1.posts.length - 1];
    pruefe(t3.uebung === ID3 && t3.raum === RAUM && t3.gesamt === 16 && t3.geloest === 5 && t3.erster === 5 && t3.falsch.length === 0, 'B: Teil 3 sendet gefundene Wörter: ' + JSON.stringify(t3));
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    pruefe(breit, 'B: kein waagerechtes Scrollen');
    pruefe(fehler.length === 0, 'Teil B: keine Konsolenfehler / fremden Anfragen: ' + fehler.join(' | '));
    await page.screenshot({ path: path.join(__dirname, 'handy-name.png') });
    await ctx.close();

    // Weitere Schüler (für die Lehreransicht)
    const namen = [['Tim B.', 10, {}], ['Mia S.', 3, { 1: { fehler1: 'N' } }], ['Jonas W.', 10, { 2: { fehler2: 'T' } }]];
    for (const [n, anzahl, fehlerJe] of namen) {
      const c = await kontextMitServer({ viewport: { width: 360, height: 740 } });
      const p = await c.newPage();
      await p.goto(basis + ID + '.html');
      await p.fill('#name-feld', n);
      await p.click('#name-form button[type=submit]');
      await freischalten(p);
      for (let nr = 1; nr <= anzahl; nr++) await loese(p, nr, fehlerJe[nr] || {});
      await p.waitForTimeout(150);
      schueler.push(n);
      await c.close();
    }
  }

  /* ---------------- Teil C: Lehrerseite ---------------- */
  {
    const ctx = await kontextMitServer({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    const fehler = [];
    beobachte(page, fehler, SERVER);
    page.on('dialog', d => d.accept());
    await page.goto(basis + LEHRER);
    pruefe(await page.locator('#l-feld').isVisible(), 'C: ohne Schlüssel erscheint die Eingabe');
    await page.fill('#l-feld', 'falsch');
    await page.click('#l-form button');
    await page.waitForTimeout(300);
    pruefe((await page.locator('#l-inhalt').innerText()).includes('stimmt nicht'), 'C: falscher Schlüssel wird gemeldet');
    await page.goto(basis + LEHRER + '#k=' + SCHLUESSEL);
    await page.waitForSelector('.l-karte[data-uebung="' + ID + '"]');
    pruefe(!page.url().includes(SCHLUESSEL), 'C: Schlüssel verschwindet aus der Adresszeile');
    pruefe(await page.locator('.l-spalte').count() === 3 && await page.locator('.l-ziel').count() === 1, 'C: drei Spalten (Teil 1–3) und Spalte „Ziel“');
    const tops = await page.$$eval('.l-spalte, .l-ziel', els => els.map(e => Math.round(e.getBoundingClientRect().top)));
    pruefe(tops.length === 4 && new Set(tops).size === 1, 'C: vier Spalten nebeneinander (1280 px)');
    const sp = (id) => page.locator('.l-spalte[data-uebung="' + id + '"]');
    const namenIn = async (loc) => (await loc.locator('.l-pille .l-name').allInnerTexts());
    pruefe(JSON.stringify(await namenIn(sp(ID))) === '["Mia S."]' && (await sp(ID).locator('.l-pille').innerText()).includes('3/10'), 'C: Teil 1 nur noch, wer gerade dort ist (Mia S. 3/10)');
    pruefe(/^1 gerade hier · 3 fertig/.test(await sp(ID).locator('.l-zahl').innerText()), 'C: Teil 1: „1 gerade hier · 3 fertig“');
    pruefe(JSON.stringify((await namenIn(sp(ID2))).sort()) === '["Jonas W.","Tim B."]', 'C: Teil 2: Tim B. und Jonas W. (Teil 1 fertig, Teil 2 noch nicht begonnen)');
    pruefe((await sp(ID3).locator('.l-pille').allInnerTexts()).join(' ').includes('5/16') && (await sp(ID3).locator('h2').innerText()).includes('Wortgitter'), 'C: Teil 3: Anna-Lena K. 5/16');
    pruefe(await page.locator('.l-pille').count() === 4, 'C: jeder Name steht nur einmal');
    pruefe((await page.locator('.l-ziel').innerText()).includes('0 von 4'), 'C: Ziel: noch niemand fertig');
    const block1 = page.locator('.l-oft-block').first();
    const oft = await block1.locator('.l-oft li').allInnerTexts();
    pruefe((await block1.locator('h3').innerText()).includes('Teil 1') && oft.length === 2 && oft[0].startsWith('Karte 2 · 2×') && oft[1].startsWith('Karte 1 · 1×'), 'C: „Oft falsch“ unter den Spalten, häufigster Fehler Karte 2: ' + oft.join(' | '));
    pruefe(!(await page.locator('.l-oft-leiste').innerText()).includes('Wortgitter'), 'C: Wortgitter ohne „Oft falsch“');
    await block1.locator('.l-oft-knopf').first().click();
    const ansicht = page.locator('.l-besprechen');
    pruefe(await ansicht.isVisible(), 'C: Besprechen-Ansicht öffnet sich');
    pruefe((await ansicht.locator('.l-b-aussage').innerText()).includes('Frau Lang'), 'C: Besprechen zeigt Karte 2');
    const gew = ansicht.locator('.l-b-gewaehlt');
    pruefe(await gew.count() === 2 && (await gew.nth(0).innerText()).includes('Passt') && (await gew.nth(1).innerText()).includes('T – Tod'), 'C: gewählte falsche Antworten aus beiden Schritten');
    pruefe(await ansicht.locator('.l-b-erklaerung').isHidden(), 'C: Erklärung vor dem Auflösen verborgen');
    pruefe(!(await ansicht.innerText()).includes('Lena') && !(await ansicht.innerText()).includes('Jonas'), 'C: Besprechen ohne Namen');
    await page.screenshot({ path: path.join(__dirname, 'lehrer-besprechen.png') });
    await page.click('#l-b-auf');
    pruefe(await ansicht.locator('.l-b-erklaerung').isVisible() && await page.locator('.l-aufgeloest .l-b-loesung').count() === 2, 'C: Auflösen zeigt Lösung beider Schritte und Erklärung');
    await page.screenshot({ path: path.join(__dirname, 'lehrer-aufgeloest.png') });
    await page.click('#l-b-weiter');
    pruefe((await ansicht.locator('.l-b-kopf').innerText()).includes('Karte 1'), 'C: Nächste Karte');
    await page.keyboard.press('Escape');
    pruefe(await page.locator('.l-besprechen').count() === 0, 'C: Besprechen schließen mit Esc');
    pruefe((await page.locator('#l-status').innerText()).includes('4 angemeldet'), 'C: Statuszeile');
    fs1.setze(RAUM, 'Paul F.', { [ID]: { geloest: 10, gesamt: 10, erster: 10, falsch: [], t: Date.now() } });
    await page.waitForTimeout(5600);
    pruefe((await namenIn(sp(ID2))).includes('Paul F.'), 'C: Anzeige aktualisiert sich selbst (Paul F. in Teil 2)');
    await sp(ID2).locator('.l-pille', { hasText: 'Paul F.' }).locator('.l-weg').click({ force: true });
    await page.waitForTimeout(400);
    pruefe(!(await namenIn(sp(ID2))).includes('Paul F.'), 'C: Name entfernt');
    // Ziel: 12 sind mit allem fertig (in anderer Reihenfolge eingetragen) → Top 10 nach Uhrzeit, Pokal und Medaillen
    const t0 = new Date(2026, 11, 8, 13, 40).getTime();
    const fertige = ['Kemal', 'Anna W.', 'Peter B.', 'Julia R.', 'Max', 'Nora', 'Ole K.', 'Ida M.', 'Sara', 'Leon', 'Emma S.', 'Tom'];
    const minute = { 'Peter B.': 1, 'Anna W.': 4, 'Kemal': 5, 'Julia R.': 7, 'Max': 8, 'Nora': 9, 'Ole K.': 11, 'Ida M.': 12, 'Sara': 14, 'Leon': 18, 'Emma S.': 20, 'Tom': 21 };
    for (const n of fertige) {
      const f = t0 + minute[n] * 60000, u = {};
      u[ID] = { geloest: 10, gesamt: 10, erster: n === 'Max' ? 3 : 9, falsch: [], t: f, fertig: f - 300000 };
      u[ID2] = { geloest: 6, gesamt: 6, erster: 6, falsch: [], t: f, fertig: f - 120000 };
      u[ID3] = { geloest: 16, gesamt: 16, erster: 16, falsch: [], t: f + 999999, fertig: f };
      fs1.setze(RAUM, n, u);
    }
    await page.waitForTimeout(5600);
    const rang = await page.locator('.l-rang .l-platz').allInnerTexts();
    const ok10 = rang.length === 10 && rang[0].includes('Peter B.') && rang[0].includes('13:41') && rang[1].includes('Anna W.') && rang[9].includes('Emma S.');
    pruefe(ok10, 'C: Ziel: Top 10 in der Reihenfolge des Fertigwerdens (Uhrzeit), Durchgeklickte (⚠) dahinter: ' + rang.map(x => x.replace(/\s+/g, ' ')).join(' | '));
    const preise = await page.locator('.l-rang .l-preis').allInnerTexts();
    pruefe(preise[0] === '🏆' && preise[1] === '🥇' && preise[2] === '🥈' && preise[3] === '🥉' && preise[4] === '👍' && preise[5] === '', 'C: Platz 1 Pokal, 2–4 Gold/Silber/Bronze, Platz 5 👍, ab 6 ohne');
    pruefe((await page.locator('.l-auch').innerText()).includes('Tom, Max ⚠'), 'C: ab Platz 11 „Auch fertig: …“ ohne Platz (Durchgeklickte am Ende)');
    pruefe(await page.locator('.l-rang .l-platz', { hasText: 'Max' }).count() === 0, 'C: Durchgeklickter (⚠) nicht unter den ersten 10');
    // „Keine Medaille“: Namen antippen → ⛔, die Plätze rücken nach; nochmal antippen hebt es auf
    await page.locator('.l-rang .l-name-knopf', { hasText: 'Peter B.' }).click();
    await page.waitForTimeout(300);
    let rangN = await page.locator('.l-rang .l-platz').allInnerTexts();
    pruefe(rangN[0].includes('Anna W.') && (await page.locator('.l-rang .l-preis').first().innerText()) === '🏆' &&
      (await page.locator('.l-auch').innerText()).includes('⛔ Peter B.'), 'C: ⛔ Peter B. – Anna W. rückt auf Platz 1 (🏆)');
    await page.locator('.l-auch .l-name-knopf', { hasText: 'Peter B.' }).click();
    await page.waitForTimeout(300);
    rangN = await page.locator('.l-rang .l-platz').allInnerTexts();
    pruefe(rangN[0].includes('Peter B.') && !(await page.locator('.l-auch').innerText()).includes('⛔'), 'C: ⛔ aufgehoben – Peter B. wieder Platz 1');
    pruefe(await page.locator('.l-pille').count() === 4, 'C: Fertige stehen nicht mehr in den Teil-Spalten');
    await page.screenshot({ path: path.join(__dirname, 'lehrer-tb2-ab1.png') });
    // Siegerehrung
    await page.click('#l-sieger');
    const sg = page.locator('.l-sieger');
    pruefe(await sg.isVisible() && await sg.locator('.l-verdeckt').count() === 4, 'C: Siegerehrung öffnet sich, Plätze 1–4 verdeckt');
    pruefe((await page.locator('#l-s-weiter').innerText()).includes('Platz 4'), 'C: zuerst Platz 4 aufdecken');
    await page.keyboard.press('Space');
    pruefe(!(await sg.locator('[data-platz="4"]').getAttribute('class')).includes('l-verdeckt') && (await sg.locator('[data-platz="4"]').innerText()).includes('Julia R.'), 'C: Platz 4 (Julia R., Bronze) aufgedeckt');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    pruefe(await sg.locator('.l-verdeckt').count() === 1 && (await sg.locator('.l-stufe-2').innerText()).includes('Anna W.'), 'C: Platz 3 und 2 aufgedeckt, Platz 1 noch verdeckt');
    await page.click('#l-s-weiter');
    await page.waitForTimeout(300);
    pruefe(await sg.locator('.l-verdeckt').count() === 0 && (await sg.locator('.l-stufe-1 .l-s-name').innerText()) === 'Peter B.' && (await sg.locator('.l-stufe-1 .l-s-preis').innerText()) === '🏆', 'C: Platz 1 mit Pokal: Peter B.');
    pruefe(await page.locator('#l-s-weiter').isHidden(), 'C: danach kein Aufdecken-Knopf mehr');
    await page.screenshot({ path: path.join(__dirname, 'lehrer-siegerehrung.png') });
    await page.keyboard.press('Escape');
    pruefe(await page.locator('.l-sieger').count() === 0, 'C: Siegerehrung schließen mit Esc');
    await page.goto(basis + LEHRER);
    await page.waitForSelector('.l-pille');
    await page.click('#l-leeren');
    await page.waitForTimeout(400);
    pruefe(await page.locator('.l-pille').count() === 0, 'C: Liste geleert');
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    pruefe(breit, 'C: kein waagerechtes Scrollen');
    const echteFehler = fehler.filter(f => !/status of 401/.test(f));
    pruefe(echteFehler.length === 0, 'Teil C: keine Konsolenfehler / fremden Anfragen: ' + echteFehler.join(' | '));
    await ctx.close();
  }

  await browser.close();
  s.close();
  console.log(`${ok} Prüfungen bestanden, ${nok} fehlgeschlagen`);
  process.exit(nok ? 1 : 0);
})();
