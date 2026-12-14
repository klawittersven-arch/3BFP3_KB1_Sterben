/* Einstieg „In welcher Reihenfolge?“ – Beamer (ohne Kennwort; die SuS bekommen diesen Link nicht).
 * 1. Sammeln: QR-Code + wer schon abgegeben hat (Reihenfolgen bleiben verdeckt – niemand schreibt ab).
 * 2. „📊 Ergebnis zeigen“: Verteilung je Platz (Zuerst … Am Ende), häufigste Reihenfolgen; Abgabe ist dann gesperrt.
 * 3. „🎓 Kübler-Ross zeigen“: Reihenfolge nach Kübler-Ross mit Phasennamen + wie viele genau so sortiert haben
 *    (Impuls: Sind alle anderen falsch? Muss es immer so ablaufen?). Die Handys zeigen dann beide Reihenfolgen.
 * Namen antippen: entfernen. Menü: Vollbild, QR groß, Liste leeren, andere Klasse. */
import { qrcode } from '/ab2/js/vendor/qrcode.mjs';
import { PLATZ_NAMEN, el, bildKachel, api, alsBuchstaben } from './gemeinsam.js';

const parameter = new URLSearchParams(location.search);
const klasse = parameter.get('klasse');
const buehne = document.getElementById('buehne');
const KLASSEN = { 1: '3BFP3/1', 2: '3BFP3/2', test: 'Test' };
let stand = null;
let namenZeigen = false;
let menueOffen = false;

const handyUrl = () => location.origin + '/einstieg/' + (klasse === 'test' ? '?klasse=test' : '');

function qrSvg(url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: `QR-Code: ${url}` });
}

function knopf(text, fn, klasseName) {
  const b = el('button', klasseName || '', text);
  b.type = 'button';
  b.onclick = fn;
  return b;
}

async function lehrer(aktion, name) {
  try {
    const r = await api('lehrer', klasse, { aktion, name });
    if (r.ok) { stand = r.daten; zeichne(); }
  } catch (e) { /* nächster Abruf holt es nach */ }
}

function kopf() {
  const k = el('header', 'e-bkopf');
  k.append(el('span', 'e-logo', 'In welcher Reihenfolge?'), el('span', 'e-bklasse', KLASSEN[klasse] || ''));
  const zahl = el('span', 'e-bzahl', stand ? `${stand.abgegeben} abgegeben` : '');
  const menue = knopf('☰', () => { menueOffen = !menueOffen; zeichne(); }, 'leise');
  k.append(zahl, menue);
  if (menueOffen) {
    const m = el('div', 'e-menue');
    m.append(
      knopf('⛶ Vollbild', () => { menueOffen = false; document.documentElement.requestFullscreen?.().catch(() => {}); zeichne(); }, 'leise'),
      knopf('🔳 QR-Code groß', () => { menueOffen = false; zeigeQrGross(); zeichne(); }, 'leise'),
      knopf('🧹 Liste leeren …', () => bestaetige('Alle Namen und Reihenfolgen löschen?', () => lehrer('leeren')), 'leise'),
      knopf('🔁 Andere Klasse', () => { location.search = ''; }, 'leise'),
    );
    k.append(m);
  }
  return k;
}

function bestaetige(frage, jaFn) {
  menueOffen = false;
  const hg = el('div', 'e-dialog-hg');
  const box = el('div', 'e-dialog');
  box.append(el('p', null, frage));
  const reihe = el('div', 'e-reihe');
  reihe.append(knopf('Ja', () => { hg.remove(); jaFn(); }), knopf('Abbrechen', () => { hg.remove(); zeichne(); }, 'leise'));
  box.append(reihe);
  hg.append(box);
  document.body.append(hg);
}

function zeigeQrGross() {
  const gross = el('div', 'e-qr-gross');
  const qr = el('div', 'e-qr');
  qr.innerHTML = qrSvg(handyUrl());
  gross.append(qr, el('p', null, handyUrl().replace(/^https?:\/\//, '')));
  gross.onclick = () => gross.remove();
  document.body.append(gross);
}

function namenListe(mitReihen) {
  const box = el('div', 'e-namen');
  const reihen = new Map((stand.reihenfolgen || []).map((r) => [r.name, r.reihenfolge]));
  for (const p of stand.personen) {
    const chip = el('button', 'e-chip' + (p.fertig ? ' fertig' : ''), (p.fertig ? '✓ ' : '… ') + p.name + (mitReihen && reihen.get(p.name) ? '   ' + alsBuchstaben(reihen.get(p.name)) : ''));
    chip.type = 'button';
    chip.title = 'Antippen: entfernen';
    chip.onclick = () => bestaetige(`„${p.name}“ entfernen?`, () => lehrer('entfernen', p.name));
    box.append(chip);
  }
  if (!stand.personen.length) box.append(el('p', 'e-leise', 'Noch niemand angemeldet.'));
  return box;
}

function ansichtSammeln() {
  const w = el('div', 'e-sammeln');
  const links = el('div', 'e-qr-spalte');
  const qr = el('div', 'e-qr');
  qr.innerHTML = qrSvg(handyUrl());
  links.append(qr, el('p', 'e-url', handyUrl().replace(/^https?:\/\//, '')));
  const rechts = el('div', 'e-info');
  rechts.append(el('h1', null, 'Ein Mensch erfährt: Er stirbt bald.'));
  rechts.append(el('p', 'e-gross', 'In welcher Reihenfolge erlebt er diese Gefühle?'));
  const schritte = el('ol', 'e-schritte');
  for (const t of ['QR-Code scannen', 'Bilder in Ihrer Reihenfolge antippen', 'Abschicken – und überlegen: Warum?']) schritte.append(el('li', null, t));
  rechts.append(schritte);
  rechts.append(el('div', 'e-zahl-gross', `${stand.abgegeben} von ${stand.personen.length} abgegeben`));
  rechts.append(namenListe(false));
  rechts.append(knopf('📊 Ergebnis zeigen', () => lehrer('ergebnis'), 'e-gross-knopf'));
  w.append(links, rechts);
  return w;
}

function ansichtErgebnis() {
  const a = stand.auswertung;
  const w = el('div', 'e-ergebnis');
  w.append(el('h1', null, `So hat die Klasse sortiert (${a.anzahl} ${a.anzahl === 1 ? 'Abgabe' : 'Abgaben'})`));
  const spalten = el('div', 'e-spalten');
  a.plaetze.forEach((liste, i) => {
    const sp = el('div', 'e-spalte');
    sp.append(el('div', 'e-spalte-kopf', PLATZ_NAMEN[i]));
    for (const { bild, anzahl } of liste) {
      if (!anzahl) continue;
      const z = el('div', 'e-zaehler');
      const balken = el('div', 'e-balken');
      balken.style.setProperty('--anteil', a.anzahl ? anzahl / a.anzahl : 0);
      balken.append(el('span', null, String(anzahl)));
      z.append(bildKachel(bild, true), balken);
      sp.append(z);
    }
    spalten.append(sp);
  });
  w.append(spalten);
  const unten = el('div', 'e-unten');
  const haeufig = el('div', 'e-haeufig');
  haeufig.append(el('div', 'e-feldtitel', `Häufigste Reihenfolgen · ${a.verschiedene} verschiedene`));
  for (const r of a.reihen.slice(0, 3)) {
    const z = el('div', 'e-reihe-bilder');
    r.reihenfolge.forEach((n, i) => { if (i) z.append(el('span', 'e-pfeil', '→')); z.append(bildKachel(n, true)); });
    z.append(el('strong', 'e-mal', `${r.anzahl}×`));
    haeufig.append(z);
  }
  unten.append(haeufig);
  const steuer = el('div', 'e-steuer');
  steuer.append(
    knopf('🎓 Kübler-Ross zeigen', () => lehrer('aufloesen'), 'e-gross-knopf'),
    knopf(namenZeigen ? '👤 Namen ausblenden' : '👤 Namen zeigen', () => { namenZeigen = !namenZeigen; zeichne(); }, 'leise'),
    knopf('🔙 Weiter sammeln', () => lehrer('sammeln'), 'leise'),
  );
  unten.append(steuer);
  w.append(unten);
  if (namenZeigen) w.append(namenListe(true));
  return w;
}

function ansichtAufgeloest() {
  const a = stand.auswertung;
  const kr = stand.kueblerRoss;
  const w = el('div', 'e-ergebnis');
  w.append(el('h1', null, 'So sieht es Elisabeth Kübler-Ross'));
  const reihe = el('div', 'e-kr-gross');
  kr.reihenfolge.forEach((n, i) => {
    const z = el('div', 'e-kr-karte');
    z.append(bildKachel(n, false, true), el('div', 'e-kr-name', kr.phasen[i]));
    reihe.append(z);
  });
  w.append(reihe);
  const andere = a.anzahl - a.wieKueblerRoss;
  const stat = el('div', 'e-stat');
  stat.append(
    el('div', 'e-stat-zahl', `${a.wieKueblerRoss} von ${a.anzahl}`),
    el('div', null, 'haben genau diese Reihenfolge gewählt.'),
    el('div', 'e-stat-frage', andere > 0 ? `${andere} haben anders sortiert – sind die falsch? 🤔` : 'Muss es immer so ablaufen? 🤔'),
  );
  w.append(stat);
  const steuer = el('div', 'e-steuer');
  steuer.append(knopf('📊 Zurück zum Ergebnis', () => lehrer('ergebnis'), 'leise'), knopf('🔙 Weiter sammeln', () => lehrer('sammeln'), 'leise'));
  w.append(steuer);
  return w;
}

function klassenWahl() {
  buehne.replaceChildren();
  const w = el('div', 'e-wahl');
  w.append(el('h1', null, 'Einstieg „In welcher Reihenfolge?“ – Klasse wählen'));
  for (const [k, n] of Object.entries(KLASSEN)) {
    const b = el('a', 'e-gross-knopf', n);
    b.href = '?klasse=' + k;
    w.append(b);
  }
  buehne.append(w);
}

function zeichne() {
  if (!stand) return;
  buehne.replaceChildren(kopf());
  if (stand.phase === 'aufgeloest' && stand.kueblerRoss && stand.auswertung) buehne.append(ansichtAufgeloest());
  else if (stand.phase !== 'sammeln' && stand.auswertung) buehne.append(ansichtErgebnis());
  else buehne.append(ansichtSammeln());
}

async function abfragen() {
  try {
    const r = await api('stand', klasse);
    if (r.ok) {
      const neu = JSON.stringify(r.daten);
      if (neu !== JSON.stringify(stand)) { stand = r.daten; if (!document.querySelector('.e-dialog-hg')) zeichne(); }
    }
  } catch (e) { /* kurz offline */ }
  setTimeout(abfragen, 2000);
}

if (!KLASSEN[klasse]) klassenWahl();
else abfragen();
