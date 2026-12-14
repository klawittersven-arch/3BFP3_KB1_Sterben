/* Einstieg „In welcher Reihenfolge?“ – Handy.
 * Vorname (+ Anfangsbuchstabe nur, wenn der Vorname in der Klasse schon vergeben ist) und Klasse → die fünf Fabel-Bilder
 * in eine Reihenfolge tippen → nach dem 5. Bild automatisch abschicken (ändern, solange gesammelt wird) → nach der Auflösung am Beamer:
 * Reihenfolge nach Kübler-Ross neben der eigenen. Kein Richtig/Falsch – es geht ums Nachdenken. */
import { BILDER, PLATZ_NAMEN, el, bildKachel, api } from './gemeinsam.js';

const SPEICHER = 'kb1-sterben-einstieg';
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const parameter = new URLSearchParams(location.search);
const testKlasse = parameter.get('klasse') === 'test';

const $ = (id) => document.getElementById(id);
let zustand = ladeZustand();     // { name, klasse, geraet, datum }
let auswahl = [];                // angetippte Bilder in Reihenfolge
let stand = null;                // letzter Stand vom Server
let bearbeiten = false;          // „Reihenfolge ändern“ gedrückt
let gewaehlteKlasse = testKlasse ? 'test' : null;
let bestaetigen = false;
let sendet = false;              // Abgabe läuft – keine weiteren Eingaben

function ladeZustand() {
  try {
    const z = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
    if (z && z.datum === heute && z.name && z.klasse) return z;
    return { geraet: (z && z.geraet) || neueKennung() };
  } catch (e) { return { geraet: neueKennung() }; }
}
function speichere() { try { localStorage.setItem(SPEICHER, JSON.stringify(zustand)); } catch (e) { /* privates Fenster – geht trotzdem */ } }
function neueKennung() {
  try { return crypto.randomUUID(); } catch (e) { return 'g' + Math.random().toString(36).slice(2) + Date.now().toString(36); }
}

function zeige(id) {
  for (const s of ['anmeldung', 'sortieren', 'abgegeben', 'aufloesung']) $(s).hidden = s !== id;
  $('mein-name').textContent = zustand.name ? '👤 ' + zustand.name : '';
}

/* ---------- Anmeldung ---------- */
function anmeldungZeigen() {
  zeige('anmeldung');
  $('klassen-block').hidden = testKlasse;
  $('konflikt').hidden = true;
  $('anmelde-knopf').hidden = false;
}

for (const b of document.querySelectorAll('#klassenwahl button')) {
  b.onclick = () => {
    gewaehlteKlasse = b.dataset.klasse;
    for (const x of document.querySelectorAll('#klassenwahl button')) x.classList.toggle('gewaehlt', x === b);
    $('anmelde-fehler').textContent = '';
  };
}

$('anmelde-form').onsubmit = (e) => { e.preventDefault(); anmelden(); };
$('konflikt-ja').onclick = () => { bestaetigen = true; anmelden(); };
$('konflikt-nein').onclick = () => {
  $('konflikt').hidden = true;
  $('anmelde-knopf').hidden = false;
  $('anmelde-fehler').textContent = 'Bitte geben Sie auch den ersten Buchstaben Ihres Nachnamens ein.';
  $('feld-initial').focus();
};

async function anmelden() {
  const vorname = $('feld-vorname').value.trim();
  const initial = $('feld-initial').value.trim();
  $('anmelde-fehler').textContent = '';
  if (!vorname) { $('anmelde-fehler').textContent = 'Bitte geben Sie Ihren Vornamen ein.'; return; }
  if (!gewaehlteKlasse) { $('anmelde-fehler').textContent = 'Bitte wählen Sie Ihre Klasse.'; return; }
  $('anmelde-knopf').disabled = true;
  try {
    const r = await api('anmelden', gewaehlteKlasse, { vorname, initial, geraet: zustand.geraet, bestaetigt: bestaetigen });
    const d = r.daten;
    if (d.konflikt) {
      $('konflikt-text').textContent = `Den Namen „${d.name}“ gibt es in Ihrer Klasse schon. Sind Sie das – zum Beispiel auf einem anderen Handy?`;
      $('konflikt').hidden = false;
      $('anmelde-knopf').hidden = true;
      return;
    }
    if (!r.ok) {
      $('anmelde-fehler').textContent = d.fehler === 'name' ? 'Bitte nur Buchstaben eingeben (Vorname: mindestens 2 Buchstaben).'
        : d.fehler === 'voll' ? 'Die Liste ist voll. Bitte melden Sie sich bei Ihrer Lehrkraft.' : 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
      return;
    }
    zustand = { name: d.name, klasse: gewaehlteKlasse, geraet: zustand.geraet, datum: heute };
    speichere();
    bestaetigen = false;
    neuerStand(d);
  } catch (e) {
    $('anmelde-fehler').textContent = 'Keine Verbindung. Bitte prüfen Sie das WLAN und versuchen Sie es noch einmal.';
  } finally { $('anmelde-knopf').disabled = false; }
}

/* ---------- Sortieren ---------- */
function sortierenZeigen() {
  zeige('sortieren');
  zeichneSortieren();
}

function zeichneSortieren() {
  const plaetze = $('plaetze');
  plaetze.replaceChildren();
  PLATZ_NAMEN.forEach((name, i) => {
    const li = el('li', 'e-platz' + (auswahl[i] ? ' voll' : ''));
    li.append(el('span', 'e-platz-name', name));
    if (auswahl[i]) {
      const k = bildKachel(auswahl[i], true);
      li.append(k);
      li.title = 'Antippen zum Entfernen';
      li.onclick = () => { if (sendet) return; auswahl.splice(i, 1); zeichneSortieren(); };
    } else li.append(el('span', 'e-platz-leer', i === auswahl.length ? '?' : ''));
    plaetze.append(li);
  });
  const bilder = $('bilder');
  bilder.replaceChildren();
  for (const n of BILDER) {
    const k = bildKachel(n);
    const pos = auswahl.indexOf(n);
    if (pos >= 0) { k.classList.add('benutzt'); k.append(el('span', 'e-benutzt', PLATZ_NAMEN[pos])); }
    k.onclick = () => {
      if (sendet) return;
      if (pos >= 0) auswahl.splice(pos, 1);
      else if (auswahl.length < 5) auswahl.push(n);
      zeichneSortieren();
      if (auswahl.length === 5) abschicken();   // kein Knopf nötig – das vergessen die SuS sonst
    };
    bilder.append(k);
  }
  $('abschicken').hidden = true;
  $('sortier-fehler').textContent = '';
}

$('von-vorn').onclick = () => { if (sendet) return; auswahl = []; zeichneSortieren(); };
$('abschicken').onclick = () => abschicken();

async function abschicken() {
  if (auswahl.length !== 5 || sendet) return;
  sendet = true;
  $('sende-status').hidden = false;
  $('abschicken').hidden = true;
  $('sortier-fehler').textContent = '';
  const fehlgeschlagen = (text) => {
    $('sortier-fehler').textContent = text;
    $('abschicken').hidden = false;     // nur bei Fehler: „Noch einmal senden“
  };
  try {
    const r = await api('abgabe', zustand.klasse, { name: zustand.name, geraet: zustand.geraet, reihenfolge: auswahl });
    if (!r.ok) {
      const f = r.daten.fehler;
      if (f === 'unbekannt' || f === 'geraet') { abmelden(); return; }
      if (f === 'gesperrt') { neuerStand(r.daten); return; }
      fehlgeschlagen('Das hat nicht geklappt. Bitte noch einmal senden.');
      return;
    }
    bearbeiten = false;
    neuerStand(r.daten);
  } catch (e) {
    fehlgeschlagen('Keine Verbindung. Bitte noch einmal senden.');
  } finally {
    sendet = false;
    $('sende-status').hidden = true;
  }
}

// Neu antippen (leer beginnen): Nach dem 5. Bild wird die neue Reihenfolge automatisch abgeschickt; bis dahin gilt die alte.
$('aendern').onclick = () => { bearbeiten = true; auswahl = []; sortierenZeigen(); };

/** Große Bilder untereinander (Seite „Abgeschickt!“) – zum Erklären am Platz, man scrollt durch. */
function listeZeichnen(ziel, reihe) {
  const schluessel = reihe.join('');
  if (ziel.dataset.reihe === schluessel) return;   // nur neu zeichnen, wenn sich die Reihenfolge geändert hat (sonst springt das Bild beim Scrollen)
  ziel.dataset.reihe = schluessel;
  ziel.replaceChildren();
  reihe.forEach((n, i) => {
    if (i) ziel.append(el('div', 'e-pfeil-runter', '↓'));
    const karte = el('div', 'e-listen-platz');
    karte.append(el('div', 'e-listen-name', PLATZ_NAMEN[i]), bildKachel(n));
    ziel.append(karte);
  });
}

function reiheZeichnen(ziel, reihe) {
  ziel.replaceChildren();
  reihe.forEach((n, i) => {
    if (i) ziel.append(el('span', 'e-pfeil', '→'));
    ziel.append(bildKachel(n, true));
  });
}

/* ---------- Stand vom Server ---------- */
function neuerStand(d) {
  stand = d;
  if (!zustand.name) return anmeldungZeigen();
  if (d.bekannt === false) return abmelden();
  if (d.phase === 'aufgeloest' && d.kueblerRoss) {
    zeige('aufloesung');
    const kr = $('kr-reihe');
    kr.replaceChildren();
    d.kueblerRoss.reihenfolge.forEach((n, i) => {
      const z = el('div', 'e-kr-zeile');
      z.append(bildKachel(n, true), el('span', 'e-kr-name', d.kueblerRoss.phasen[i]));
      kr.append(z);
    });
    $('vergleich-karte').hidden = !d.meine;
    if (d.meine) reiheZeichnen($('meine-reihe-2'), d.meine);
    return;
  }
  if (d.meine && !bearbeiten) {
    zeige('abgegeben');
    $('scroll-hinweis').hidden = false;
    listeZeichnen($('meine-reihe'), d.meine);
    const offen = d.phase === 'sammeln';
    $('aendern').hidden = !offen;
    $('abgegeben-text').innerHTML = offen
      ? '🤔 <strong>Warum diese Reihenfolge?</strong><br>Erklären Sie es gleich Ihrer Nachbarin oder Ihrem Nachbarn.'
      : '👀 <strong>Schauen Sie jetzt auf den Beamer.</strong>';
    return;
  }
  if (d.phase !== 'sammeln') {
    zeige('abgegeben');
    $('scroll-hinweis').hidden = true;
    $('meine-reihe').dataset.reihe = '';
    $('meine-reihe').replaceChildren(el('p', null, 'Die Abgabe ist geschlossen.'));
    $('aendern').hidden = true;
    $('abgegeben-text').innerHTML = '👀 <strong>Schauen Sie jetzt auf den Beamer.</strong>';
    bearbeiten = false;
    return;
  }
  if ($('sortieren').hidden) sortierenZeigen();
}

function abmelden() {
  zustand = { geraet: zustand.geraet };
  speichere();
  auswahl = [];
  bearbeiten = false;
  anmeldungZeigen();
}

async function abfragen() {
  if (zustand.name) {
    try {
      const r = await api('stand', zustand.klasse, null, { name: zustand.name });
      if (r.ok) neuerStand(r.daten);
    } catch (e) { /* kurz offline – beim nächsten Mal */ }
  }
  setTimeout(abfragen, 3000);
}

if (zustand.name) {
  $('feld-vorname').value = '';
  zeige('sortieren');
  $('sortieren').hidden = true;
} else anmeldungZeigen();
abfragen();
