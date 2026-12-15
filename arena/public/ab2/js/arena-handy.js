// KB I (3BFP3) · Handy-Übung „Sterbephasen zuordnen“ mit Arena · Anmeldung (Vorname + Klasse), Zuordnung (7 Sätze, 2 Herzen),
// dann als Überraschung das Artillerie-Spiel: Warteraum mit Zielscheibe, Runden (übernommen aus der Krisen-Arena, 3BFP2_ETH_Krise).
// Spielkern aus KBS-Cannonhill (nach „Cannonhill“ von Dirk Plate); vereinfacht: nur Raketen, kein Wind, kein Wetter, 60 s.
// Warteraum (seit 15.12.2026): Nach „Los“ ist man sofort in der Lobby und schießt auf Zielscheiben, bis eine Runde startet;
// nach jeder Runde geht es dorthin zurück. Im Hochformat wird die Spielansicht um 90° gedreht (Klasse „gedreht“) –
// so steht sie quer, auch auf dem iPhone und mit Drehsperre.

import { verbinde, neueId, speicher } from './verbindung.js';
import { NetzSpiel } from './spiel/netzspiel.js';
import { Zeichner, ladeBilder, steinTextur } from './spiel/zeichner.js';
import { KANONE, MAX_LEBENSENERGIE, BILDER_PRO_SEKUNDE, SPIELERFARBEN } from './spiel/regeln.js';
import { schuetzeVorZoomUndMarkieren } from './iphone.js';
import { BotLenker } from './bots.js';
import { Uebung } from './uebung.js';
import { PHASEN, KARTE } from './karten.js';

schuetzeVorZoomUndMarkieren();

const $ = (id) => document.getElementById(id);
const FARBNAMEN = ['Rot', 'Grün', 'Blau', 'Gelb', 'Orange', 'Lila', 'Türkis', 'Pink'];
const KLASSEN = { 1: '3BFP3/1', 2: '3BFP3/2', test: '🧪 Test' };
const TEST = new URLSearchParams(location.search).get('klasse') === 'test'; // Testversion mit Computergegnern
const SPEICHER = TEST ? 'kb1-ab2-arena-test' : 'kb1-ab2-arena';

const gespeichert = (() => {
  try { return JSON.parse(speicher.lies(SPEICHER) || '{}') || {}; } catch { return {}; }
})();
const urlKlasse = new URLSearchParams(location.search).get('klasse');

const z = {
  id: typeof gespeichert.id === 'string' ? gespeichert.id : neueId().replace(/[^A-Za-z0-9-]/g, ''),
  vorname: gespeichert.vorname || '',
  initial: gespeichert.initial || '',
  klasse: TEST ? 'test' : /^[12]$/.test(urlKlasse || '') ? urlKlasse : (/^[12]$/.test(gespeichert.klasse || '') ? gespeichert.klasse : ''),
  nr: null,
  name: '',
  zu: null,              // Stand der Zuordnung vom Server { reihe, pos, herzen, gesamt, pauseInMs }
  pauseZiel: null,
  wartet: false,         // Antwort unterwegs
  warteAufWeiter: false, // Erklärung nach richtiger Antwort steht noch da
  verbindung: null,
  letzteAntwort: 0,
  info: null,            // letzte Nachricht 'zustand'
  netz: null,            // laufende Partie
  ergebnis: null,
  rausGemeldet: false,
  rausZeit: 0,
  letzteRunde: '',
  zeichner: null,
  botLenker: null,
  wachSperre: null,
  eingabeGeplant: false,
  countdownZiel: null,
  cpuZiel: null,
  treffer: 0,            // Treffer auf Zielscheiben im Warteraum
};
const bilderLaden = ladeBilder().catch(() => null);

function merken() {
  speicher.schreib(SPEICHER, JSON.stringify({ id: z.id, vorname: z.vorname, initial: z.initial, klasse: z.klasse }));
}

// --- Anmeldung -----------------------------------------------------------------------

function start() {
  if (TEST) {
    document.body.classList.add('test');
    $('test-hinweis').hidden = false;
    $('klassenwahl').hidden = true;
    $('klassen-titel').hidden = true;
    $('test-neu').hidden = false;
    $('test-neu-spiel').hidden = false;
  }
  $('feld-vorname').value = z.vorname;
  $('feld-initial').value = z.initial;
  zeigeKlasse();
  baueKnoepfe();
  if (z.vorname && z.klasse && gespeichert.id) return verbindeNeu(false);
  zeige('anmeldung');
}

function zeigeKlasse() {
  document.querySelectorAll('#klassenwahl button').forEach((k) => k.classList.toggle('gewaehlt', k.dataset.klasse === z.klasse));
  $('raum-anzeige').textContent = KLASSEN[z.klasse] || '';
}

document.querySelectorAll('#klassenwahl button').forEach((k) =>
  k.addEventListener('click', () => {
    z.klasse = k.dataset.klasse;
    zeigeKlasse();
  }),
);

$('anmelde-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const vorname = $('feld-vorname').value.replace(/\s+/g, ' ').trim();
  const initial = $('feld-initial').value.trim();
  if (!/^\p{L}[\p{L}' -]{1,14}$/u.test(vorname)) {
    $('anmelde-fehler').textContent = 'Bitte Ihren Vornamen eingeben (nur Buchstaben).';
    return $('feld-vorname').focus();
  }
  if (initial && !/^\p{L}$/u.test(initial)) {
    $('anmelde-fehler').textContent = 'Beim Nachnamen nur den ersten Buchstaben eingeben.';
    return $('feld-initial').focus();
  }
  if (!z.klasse) {
    $('anmelde-fehler').textContent = 'Bitte Ihre Klasse antippen.';
    return;
  }
  $('anmelde-fehler').textContent = '';
  // Neuer Name → neue Kennung (sonst würde der alte Eintrag weiterbenutzt)
  if (vorname !== z.vorname || initial !== z.initial) z.id = neueId().replace(/[^A-Za-z0-9-]/g, '');
  z.vorname = vorname;
  z.initial = initial;
  merken();
  vollbildAn();
  verbindeNeu(false);
});

function verbindeNeu(bestaetigt) {
  z.verbindung?.beende();
  z.info = null;
  z.letzteAntwort = performance.now();
  z.verbindung = verbinde({
    pfad: `/api/arena?klasse=${z.klasse}`,
    beimOeffnen: () => sende({ typ: 'hallo', rolle: 'handy', id: z.id, vorname: z.vorname, initial: z.initial || undefined, bestaetigt }),
    beiNachricht: verarbeite,
    beiStatus: (status, code) => {
      $('verbindung').className = `punkt ${status}`;
      if (status === 'zu' && code === 4003) info('📱', 'Anderes Gerät', 'Sie spielen jetzt auf einem anderen Gerät weiter.');
    },
  });
  halteWach();
  if ($('rahmen').hidden === false && !$('anmeldung').hidden) info('⏳', 'Verbinde …', '');
}

function sende(n) {
  return z.verbindung?.sende(n);
}

function zeigeNamensfrage(name) {
  zeige('anmeldung');
  const fehler = $('anmelde-fehler');
  fehler.textContent = '';
  const text = document.createElement('span');
  text.textContent = `„${name}“ ist schon angemeldet. Sind Sie das? `;
  const ja = document.createElement('button');
  ja.type = 'button';
  ja.className = 'klein';
  ja.textContent = 'Ja, das bin ich';
  ja.onclick = () => {
    fehler.textContent = '';
    verbindeNeu(true);
  };
  const nein = document.createElement('button');
  nein.type = 'button';
  nein.className = 'klein leise';
  nein.textContent = 'Nein';
  nein.onclick = () => {
    fehler.textContent = 'Dann ergänzen Sie bitte den ersten Buchstaben Ihres Nachnamens.';
    $('feld-initial').focus();
  };
  fehler.append(text, ja, ' ', nein);
}

// --- Nachrichten vom Server ---------------------------------------------------------

function verarbeite(n) {
  z.letzteAntwort = performance.now();
  switch (n.typ) {
    case 't':
      if (z.netz && n.s === z.netz.id) z.netz.takt(n.n, n.e);
      return;
    case 'willkommen':
      z.nr = n.nr;
      z.name = n.name;
      document.querySelectorAll('.mein-name').forEach((el) => (el.textContent = n.name));
      if (n.zuordnung) setzeZuordnung(n.zuordnung);
      if (!n.schloss) {
        z.warteAufWeiter = false;
        zeigeZuordnung();
        zeige('schloss');
      }
      return;
    case 'zustand':
      z.info = n;
      z.countdownZiel = n.startInMs == null ? null : performance.now() + n.startInMs;
      z.cpuZiel = n.cpuInMs == null ? null : performance.now() + n.cpuInMs;
      return zeigePhase();
    case 'antwort':
      return zuAntwort(n);
    case 'zuordnung':
      z.wartet = false;
      setzeZuordnung(n.zuordnung);
      if (!z.warteAufWeiter) zeigeZuordnung();
      return;
    case 'spiel':
      return starteSpiel(n);
    case 'ergebnis':
      if (z.netz && n.s === z.netz.id) z.ergebnis = n;
      return;
    case 'abbruch':   // CPU-Runde abgebrochen: jemand ist in die Lobby gekommen
      if (z.netz && !z.netz.lokal && n.s === z.netz.id) z.netz.abgebrochen = true;
      return;
    case 'lenker':   // dieses Handy steuert jetzt die Computergegner (Testversion bzw. CPU)
      if (z.netz && n.s === z.netz.id && n.nr === z.nr && !z.botLenker) starteBots(z.netz.info);
      return;
    case 'namensfrage':
      z.verbindung?.beende();
      return zeigeNamensfrage(n.name);
    case 'uebernommen':
      if (typeof n.id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(n.id)) {
        z.id = n.id;
        merken();
      }
      return;
    case 'abgelehnt':
      z.verbindung?.beende();
      $('anmelde-fehler').textContent = n.grund || 'Anmeldung nicht möglich.';
      return zeige('anmeldung');
    case 'entfernt':
      z.verbindung?.beende();
      z.id = neueId().replace(/[^A-Za-z0-9-]/g, '');
      z.zu = null;
      z.warteAufWeiter = false;
      merken();
      beendeSpiel();
      $('anmelde-fehler').textContent = n.geleert ? 'Die Lehrkraft hat die Liste geleert. Sie können sich neu anmelden.' : 'Die Lehrkraft hat Sie aus der Liste genommen. Sie können sich neu anmelden.';
      return zeige('anmeldung');
  }
}

/** Welche Ansicht passt gerade? */
function zeigePhase() {
  const i = z.info;
  if (!i) return;
  $('meine-siege').textContent = i.siege;
  if (!i.schloss) {
    beendeSpiel();
    if (!z.warteAufWeiter) zeigeZuordnung();
    return zeige('schloss');
  }
  if (z.warteAufWeiter) return zeige('schloss');   // erst die letzte Erklärung lesen, dann „Weiter“
  enthuelle();
  if (!i.tutorial) {
    // Erst die Überraschung; „Los“ bringt in den Warteraum (die Bestätigung vom Server kommt gleich)
    if (z.netz?.lokal) return zeige('spiel');
    return zeigeUeberraschung();
  }
  if (i.phase === 'beendet') {
    beendeSpiel();
    const siege = i.siege === 1 ? '1 Sieg' : i.siege ? `${i.siege} Siege` : 'keinen Sieg';
    if (i.platz === 1) return info('🏆', 'Sie haben gewonnen!', `Platz 1 mit ${siege}. Glückwunsch! Schauen Sie auf den Beamer.`);
    if (i.platz) return info(['', '🏆', '🥇', '🥈', '🥉', '👍'][i.platz] || '🎉', `Platz ${i.platz}`, `Sie haben ${siege}. Schauen Sie auf den Beamer.`);
    return info('🏁', 'Das Spiel ist beendet', i.siege ? `Sie haben ${siege}. Schauen Sie auf den Beamer.` : 'Schauen Sie auf den Beamer – wer hat gewonnen?');
  }
  if (i.zustand === 'spiel') {
    if (z.netz && !z.netz.lokal && z.netz.id === i.partie) return zeige('spiel');
    if (z.netz?.lokal) return zeige('spiel');   // die Runde kommt gleich – so lange weiter Zielscheibe
    $('lobby-text').textContent = 'Gleich geht\'s los …';
    $('lobby-countdown').hidden = true;
    return zeige('lobby');
  }
  // Lobby = Warteraum mit Zielscheibe (auch nach jeder Runde)
  if (z.netz && !z.netz.lokal) beendeSpiel();
  zeigeLobby();
  if (z.netz?.lokal) return zeige('spiel');
  zeige('lobby');   // kurz, bis die Zielscheibe aufgebaut ist
  starteUebung();
}

/** Was passiert gerade in der Lobby? (für Warteraum-Leiste und Lobby-Seite) */
function warteText() {
  const i = z.info;
  if (!i) return '';
  if (i.zustand === 'spiel') return 'Gleich geht\'s los …';
  const sek = (ziel) => Math.max(1, Math.ceil((ziel - performance.now()) / 1000));
  // kurz halten: steht im Steuerpult (Handy quer: wenig Platz) und viele SuS sind keine Muttersprachler
  if (z.countdownZiel !== null) {
    const s = sek(z.countdownZiel);
    return TEST || i.lobby >= 4 ? `▶ Start in ${s} s!` : `▶ Start in ${s} s · ${i.lobby} Personen`;
  }
  if (TEST) return 'Gleich geht es gegen die Computergegner.';
  if (i.lobby <= 1 && z.cpuZiel !== null) return `⏳ Warten auf eine zweite Person – sonst in ${sek(z.cpuZiel)} s gegen den Computer`;
  if (i.lobby <= 1) return '⏳ Warten auf eine zweite Person …';
  return `⏳ ${i.lobby} Personen warten`;
}

function zeigeLobby() {
  const i = z.info;
  if (!i) return;
  const text = warteText();
  $('lobby-text').textContent = [z.letzteRunde, text].filter(Boolean).join(' ');
  const cd = $('lobby-countdown');
  if (z.countdownZiel !== null) {
    cd.hidden = false;
    cd.textContent = String(Math.max(1, Math.ceil((z.countdownZiel - performance.now()) / 1000)));
  } else cd.hidden = true;
  // Leiste im Warteraum (Zielscheibe)
  const siege = i.siege === 1 ? '1 Sieg' : `${i.siege} Siege`;
  $('warte-letzte').textContent = [z.letzteRunde, `🏆 ${siege} · 🎯 ${z.treffer} Treffer`].filter(Boolean).join(' · ');
  $('warte-text').textContent = text;
  $('warte-leiste').classList.toggle('gleich', z.countdownZiel !== null);
}
setInterval(() => {
  if (!$('lobby').hidden || (z.netz?.lokal && !$('spielansicht').hidden)) zeigeLobby();
  if (!$('schloss').hidden) zeigePause();
}, 200);

function info(bild, titel, text, knopf = null) {
  $('info-knopf').hidden = !knopf;
  if (knopf) {
    $('info-knopf').textContent = knopf.text;
    $('info-knopf').onclick = knopf.aktion;
  }
  $('info-bild').textContent = bild;
  $('info-titel').textContent = titel;
  $('info-text').textContent = text;
  zeige('info');
}

function zeige(ansicht) {
  const imSpiel = ansicht === 'spiel';
  document.body.classList.toggle('im-spiel', imSpiel);
  $('rahmen').hidden = imSpiel;
  $('spielansicht').hidden = !imSpiel;
  for (const id of ['anmeldung', 'schloss', 'lobby', 'info']) $(id).hidden = id !== ansicht;
  passeDrehungAn();
  zeigeVollbildKnoepfe();
  dreheQuer(imSpiel);
}

/** Hochformat im Spiel: Spielansicht um 90° gedreht zeigen (steht dann quer – das Handy wird von selbst gedreht).
 *  Dreht der Browser mit (automatisches Drehen an), ist es echtes Querformat und die Drehung fällt weg. */
function passeDrehungAn() {
  const imSpiel = document.body.classList.contains('im-spiel');
  document.body.classList.toggle('gedreht', imSpiel && window.innerHeight > window.innerWidth);
  if (imSpiel) z.zeichner?.passeGroesseAn();
}

// --- Zuordnung: Sterbephasen ---------------------------------------------------------------

function baueKnoepfe() {
  const feld = $('zu-knoepfe');
  feld.replaceChildren();
  for (const p of PHASEN) {
    const k = document.createElement('button');
    k.type = 'button';
    k.dataset.phase = p.k;
    const nr = document.createElement('span');
    nr.className = 'zu-nr';
    nr.textContent = `${p.nr}`;
    const zusatz = document.createElement('span');
    zusatz.className = 'zu-zusatz';
    zusatz.textContent = ` (${p.zusatz})`;
    k.append(nr, document.createTextNode(p.name), zusatz);
    k.addEventListener('click', () => waehle(p.k, k));
    feld.append(k);
  }
}

function setzeZuordnung(zu) {
  if (!zu || !Array.isArray(zu.reihe)) return;
  z.zu = zu;
  z.pauseZiel = zu.pauseInMs > 0 ? performance.now() + zu.pauseInMs : null;
}

function aktuelleKarte() {
  return z.zu && KARTE[z.zu.reihe[z.zu.pos]];
}

function herzenText(n) {
  const voll = Math.max(0, n);
  return '❤️'.repeat(voll) + '🤍'.repeat(Math.max(0, 2 - voll));
}

function zeigeZuordnung() {
  const zu = z.zu;
  const rm = $('zu-rueckmeldung');
  $('zu-weiter').hidden = true;
  document.querySelectorAll('#zu-knoepfe button').forEach((b) => { b.disabled = false; b.className = ''; });
  if (!zu) {
    $('zu-text').textContent = 'Verbinde …';
    return;
  }
  $('zu-herzen').textContent = herzenText(zu.herzen);
  if (zeigePause()) return;
  const karte = aktuelleKarte();
  $('zu-fortschritt').textContent = `Satz ${Math.min(zu.pos + 1, zu.gesamt)} von ${zu.gesamt}`;
  $('zu-text').textContent = karte ? karte.text : '';
  $('zu-frage').hidden = false;
  rm.hidden = true;
}

/** Ohne Herzen: Pause mit Countdown. Gibt true zurück, solange die Pause läuft. */
function zeigePause() {
  if (z.pauseZiel === null) return false;
  const rest = Math.ceil((z.pauseZiel - performance.now()) / 1000);
  const rm = $('zu-rueckmeldung');
  if (rest > 0) {
    rm.hidden = false;
    rm.className = 'zu-rueckmeldung pause';
    rm.textContent = `💔 Keine Herzen mehr. In ${rest} Sekunden beginnen Sie von vorn – in neuer Reihenfolge.`;
    $('zu-fortschritt').textContent = 'Pause';
    $('zu-text').textContent = '⏸ Kurze Pause – gleich geht es mit Satz 1 weiter.';
    document.querySelectorAll('#zu-knoepfe button').forEach((b) => (b.disabled = true));
    $('zu-frage').hidden = true;
    $('zu-weiter').hidden = true;
    return true;
  }
  z.pauseZiel = null;
  if (!z.warteAufWeiter && z.zu) zeigeZuordnung();
  return false;
}

function waehle(phase, knopf) {
  const karte = aktuelleKarte();
  if (!karte || z.wartet || z.warteAufWeiter || z.pauseZiel !== null) return;
  if (!sende({ typ: 'antwort', karte: karte.id, phase })) {
    const rm = $('zu-rueckmeldung');
    rm.hidden = false;
    rm.className = 'zu-rueckmeldung falsch';
    rm.textContent = 'Keine Verbindung – bitte gleich noch einmal antippen.';
    return;
  }
  z.wartet = true;
  z.gewaehlt = knopf;
}

function zuAntwort(n) {
  z.wartet = false;
  const karte = KARTE[n.karte];
  const rm = $('zu-rueckmeldung');
  const knopf = z.gewaehlt;
  setzeZuordnung(n.zuordnung);
  $('zu-herzen').textContent = herzenText(z.zu ? z.zu.herzen : 0);
  if (n.richtig) {
    z.warteAufWeiter = true;
    document.querySelectorAll('#zu-knoepfe button').forEach((b) => {
      b.disabled = true;
      b.className = b.dataset.phase === karte?.phase ? 'zu-richtig' : '';
    });
    rm.hidden = false;
    rm.className = 'zu-rueckmeldung richtig';
    rm.textContent = `✅ Richtig! ${karte ? karte.erklaerung : ''}`;
    $('zu-frage').hidden = true;
    $('zu-weiter').textContent = n.fertig ? 'Geschafft – weiter 🎉' : 'Weiter →';
    $('zu-weiter').hidden = false;
    return;
  }
  if (n.neuStart) {
    z.warteAufWeiter = false;
    $('zu-herzen').textContent = herzenText(0);
    zeigePause();
    return;
  }
  if (knopf) { knopf.className = 'zu-falsch'; knopf.disabled = true; }
  rm.hidden = false;
  rm.className = 'zu-rueckmeldung falsch';
  rm.textContent = `❌ Leider falsch – ein Herz ist weg. Tipp: ${karte ? karte.tipp : ''}`;
}

$('zu-weiter').addEventListener('click', () => {
  z.warteAufWeiter = false;
  if (z.info && z.info.schloss) return zeigePhase();   // alle 7 geschafft → Überraschung
  zeigeZuordnung();
});

// --- Die eigene Runde ---------------------------------------------------------------

async function starteSpiel(daten) {
  const bilder = await bilderLaden;
  if (!bilder) return info('⚠️', 'Bilder konnten nicht laden', 'Bitte Seite neu laden.');
  const textur = steinTextur(bilder);
  if (!z.zeichner) z.zeichner = new Zeichner($('spiel'), bilder, { namenPx: 8 });
  z.zeichner.eigeneNr = z.nr;

  if (z.netz && z.netz.id === daten.s) {
    z.netz.baueAuf(daten); // Wiedereinstieg: alles nachrechnen
  } else {
    z.ergebnis = null;
    z.rausGemeldet = false;
    z.rausZeit = 0;
    z.netz = new NetzSpiel(daten, {
      steinTextur: textur,
      beiEnde: (e) => sende({ typ: 'ende', s: daten.s, ...e }),
      nachBild: (spiel) => {
        z.botLenker?.nachBild(spiel);
        z.zeichner.nachBild(spiel);
      },
      lueckeEntdeckt: () => sende({ typ: 'nachholen', s: daten.s }),
    });
  }
  if (Array.isArray(daten.bots) && daten.bots.length && daten.lenker === z.nr && !z.botLenker) starteBots(daten);
  if (daten.ergebnis) z.ergebnis = { s: daten.s, sieger: daten.ergebnis.sieger, name: daten.spieler.find((p) => p.nr === daten.ergebnis.sieger)?.name };
  z.startZeit = performance.now() + (daten.startInMs || 0);

  const spiel = z.netz.spiel;
  const ich = spiel.panzer.findIndex((p) => p.nr === z.nr);
  const p = spiel.panzer[ich];
  $('partie-name').textContent = daten.name;
  $('meine-farbe').textContent = ich >= 0 ? `Sie sind ${FARBNAMEN[ich]}` : '';
  $('meine-farbe').style.setProperty('--farbe', ich >= 0 ? `rgb(${SPIELERFARBEN[ich].join(',')})` : 'transparent');
  if (p) {
    $('winkel').value = p.kanone;
    $('kraft').value = p.kraft;
  }
  if (z.info?.partie === daten.s) zeigePhase();
}

/** Computergegner (Testversion bzw. „CPU“) von diesem Handy aus steuern */
function starteBots(daten) {
  const menschen = daten.spieler.map((p) => p.nr).filter((nr) => !daten.bots.includes(nr));
  z.botLenker = new BotLenker(daten.bots, menschen, (e) => sende({ typ: 'e', s: daten.s, w: e.w, k: e.k, bot: e.nr }), daten.stufe);
}

// --- Überraschung und Warteraum mit Zielscheibe --------------------------------------------

/** Nach der Zuordnung: Aus der Handy-Übung wird das Spiel. */
function enthuelle() {
  if (!document.body.classList.contains('verdeckt')) return;
  document.body.classList.remove('verdeckt');
  $('logo').textContent = 'Arena';
  document.title = 'Arena';
}

function zeigeUeberraschung() {
  info('🎉', 'Überraschung!', 'Die Übung ist noch nicht zu Ende: Gleich treten Sie in einem Artillerie-Spiel gegen Ihre Mitschülerinnen und Mitschüler an. Wer die meisten Siege holt, gewinnt das Spiel!\n\n📱 Halten Sie Ihr Handy dafür quer.\n🎯 Bis die anderen da sind, schießen Sie auf eine Zielscheibe. Die Runde startet dann von selbst.', {
    text: 'Los geht\'s 🎯',
    aktion: () => {
      vollbildAn();
      sende({ typ: 'tutorial' });   // ab jetzt in der Lobby – die Zielscheibe ist der Warteraum
      starteUebung();
    },
  });
}

/** Zielscheibe im Warteraum (läuft nur auf dem Handy). Startet eine Runde, ersetzt sie die Zielscheibe. */
async function starteUebung() {
  if (z.netz) {
    if (z.netz.lokal) zeige('spiel');
    return;
  }
  const bilder = await bilderLaden;
  if (!bilder) return info('⚠️', 'Bilder konnten nicht laden', 'Bitte Seite neu laden.');
  // inzwischen eine Runde gestartet, das Spiel beendet oder die Person entfernt?
  const i = z.info;
  if (z.netz || (i && (i.phase === 'beendet' || !i.schloss || i.zustand === 'spiel'))) return;
  if (!z.zeichner) z.zeichner = new Zeichner($('spiel'), bilder, { namenPx: 8 });
  z.zeichner.eigeneNr = z.nr;
  const uebung = new Uebung({ nr: z.nr, name: z.name, steinTextur: steinTextur(bilder) });
  uebung.nachBild = (spiel) => z.zeichner.nachBild(spiel);
  uebung.beiTreffer = () => {
    z.treffer++;
    sende({ typ: 'tutorial' });   // schadet nicht, falls „Los“ nicht angekommen ist
    setTimeout(() => naechsteZielscheibe(uebung), 2500);
  };
  z.netz = uebung;
  z.ergebnis = null;
  z.rausGemeldet = true; // an der Zielscheibe gibt es kein „raus“
  const p = uebung.ich;
  $('partie-name').textContent = 'Zielscheibe';
  $('meine-farbe').textContent = `Sie sind ${FARBNAMEN[0]}`;
  $('meine-farbe').style.setProperty('--farbe', `rgb(${SPIELERFARBEN[0].join(',')})`);
  $('winkel').value = p.kanone;
  $('kraft').value = p.kraft;
  zeigeLobby();
  zeige('spiel');
}

/** Nach einem Treffer (oder wenn der eigene Panzer kaputt ist): neue Zielscheibe – außer es läuft inzwischen eine Runde. */
function naechsteZielscheibe(alt) {
  if (z.netz !== alt) return;
  z.netz = null;
  starteUebung();
}

function beendeSpiel() {
  z.botLenker = null;
  $('uebung-hinweis').hidden = true;
  $('warte-leiste').hidden = true;
  if (z.netz?.lokal) {
    // Zielscheibe endet: „Letzte Runde“ bleibt, wie sie war
  } else if (z.netz) {
    const spiel = z.netz.spiel;
    const e = z.ergebnis;
    if (z.netz.abgebrochen) z.letzteRunde = '👥 Jemand ist dazugekommen!';
    else if (e && e.sieger === z.nr) z.letzteRunde = '🏆 Letzte Runde gewonnen – +1 Sieg!';
    else if (e?.name) z.letzteRunde = `Letzte Runde: ${e.name} hat gewonnen.`;
    else if (spiel.panzer.find((q) => q.nr === z.nr && !q.aktiv)) z.letzteRunde = '💥 Letzte Runde: Ihr Panzer wurde zerstört.';
    else z.letzteRunde = '';
  }
  z.netz = null;
  z.ergebnis = null;
}

// Eingaben höchstens zehnmal pro Sekunde senden
function planeEingabe() {
  if (z.eingabeGeplant) return;
  z.eingabeGeplant = true;
  setTimeout(() => {
    z.eingabeGeplant = false;
    const netz = z.netz;
    if (!netz) return;
    const e = { w: Number($('winkel').value), k: Number($('kraft').value) };
    if (netz.lokal) netz.eingabe(e);
    else sende({ typ: 'e', s: netz.id, ...e });
  }, 100);
}

$('winkel').addEventListener('input', planeEingabe);
$('kraft').addEventListener('input', planeEingabe);
document.querySelectorAll('[data-schritt]').forEach((knopf) => {
  knopf.addEventListener('click', () => {
    const feld = $(knopf.dataset.schritt);
    feld.value = Number(feld.value) + Number(knopf.dataset.wert);
    planeEingabe();
  });
});

// --- Anzeige ------------------------------------------------------------------------------

function schleife(jetzt) {
  requestAnimationFrame(schleife);
  const netz = z.netz;
  if (!netz || $('spielansicht').hidden) return;
  netz.laufe(jetzt);
  z.zeichner.zeichne(netz.spiel);
  if (netz.lokal) netz.zeichneZiel(z.zeichner.ctx, z.zeichner.massstab, jetzt);
  aktualisiereAnzeige(netz.spiel, jetzt);
}
requestAnimationFrame(schleife);

function aktualisiereAnzeige(spiel, jetzt) {
  document.body.classList.toggle('uebt', !!z.netz?.lokal);   // Zielscheibe: kompakteres Steuerpult (CSS)
  const p = spiel.panzer.find((q) => q.nr === z.nr);
  const [kx, ky] = KANONE[Number($('winkel').value)];
  $('winkel-wert').textContent = `${Math.round(Math.atan2(-ky, kx) * (180 / Math.PI))}°`;
  $('kraft-wert').textContent = $('kraft').value;
  $('energie-wert').textContent = p ? `${Math.round((Math.max(0, p.energie) / MAX_LEBENSENERGIE) * 100)} %` : '–';

  if (z.netz?.lokal) return uebungsAnzeige(z.netz);
  $('uebung-hinweis').hidden = true;
  $('warte-leiste').hidden = true;
  const vorStart = spiel.bild === 0;
  if (vorStart) {
    const sekunden = Math.max(0, Math.ceil((z.startZeit - performance.now()) / 1000));
    $('salve-zahl').textContent = sekunden ? String(sekunden) : '…';
  } else if (spiel.bilderBisSalve != null && spiel.phase === 'laeuft') {
    $('salve-zahl').textContent = (spiel.bilderBisSalve / BILDER_PRO_SEKUNDE).toFixed(1).replace('.', ',');
  } else {
    $('salve-zahl').textContent = '–';
  }

  $('hinweis-vollbild').hidden = !(vorStart && vollbildNoetig());
  const e = z.ergebnis;
  if (vorStart) {
    hinweis('🎯', 'Gleich geht\'s los!', 'Winkel und Kraft einstellen – alle 3 Sekunden wird automatisch gefeuert.');
  } else if (e) {
    if (e.sieger === z.nr) hinweis('🏆', 'Sie haben gewonnen!', '+1 Sieg – gleich geht es zurück in die Lobby.');
    else hinweis('🏆', `${e.name || 'Jemand'} gewinnt!`, 'Gleich geht es zurück in die Lobby.');
  } else if (spiel.phase === 'ende') {
    hinweis('🏁', 'Runde vorbei', 'Gleich geht es zurück in die Lobby.');
  } else if (p && !p.aktiv) {
    hinweis('💥', 'Sie sind raus', 'Zurück in die Lobby – gleich kommt die nächste Runde.');
    // Kurz zeigen, dann zurück in die Lobby (die anderen spielen weiter)
    if (!z.rausZeit) z.rausZeit = jetzt;
    if (!z.rausGemeldet && jetzt - z.rausZeit > 2000) {
      z.rausGemeldet = true;
      const nachricht = { typ: 'raus', s: z.netz.id };
      if (TEST) {
        // Testversion: Die Runde endet ohne Sie – der Bot mit der meisten Energie bekommt den Sieg
        const bester = spiel.panzer.filter((q) => q.aktiv).sort((a, b) => b.energie - a.energie)[0];
        if (bester) nachricht.testSieger = bester.nr;
      }
      sende(nachricht);
    }
  } else {
    $('spiel-hinweis').hidden = true;
  }
}

function uebungsAnzeige(u) {
  const s = u.spiel;
  $('salve-zahl').textContent = s.bilderBisSalve != null ? (s.bilderBisSalve / BILDER_PRO_SEKUNDE).toFixed(1).replace('.', ',') : '–';
  $('warte-leiste').hidden = false;
  $('uebung-hinweis').hidden = u.getroffen;
  $('uebung-hinweis').textContent = u.einschlaege ? u.text : '🎯 Treffen Sie die Zielscheibe! Alle 3 Sekunden wird geschossen.';
  $('uebung-hinweis').dataset.einschlaege = String(u.einschlaege);
  $('hinweis-vollbild').hidden = true;
  if (u.getroffen) hinweis('🎯', 'Treffer!', 'Super! Gleich kommt die nächste Zielscheibe – bis die Runde startet.');
  else if (!u.ich.aktiv) {
    // eigener Schuss hat den eigenen Panzer zerstört: neue Zielscheibe statt festzuhängen
    hinweis('💥', 'Eigener Panzer kaputt', 'Gleich kommt eine neue Zielscheibe.');
    if (!u.neuGeplant) {
      u.neuGeplant = true;
      setTimeout(() => naechsteZielscheibe(u), 2500);
    }
  } else $('spiel-hinweis').hidden = true;
}

function hinweis(bild, titel, text) {
  $('hinweis-bild').textContent = bild;
  $('hinweis-titel').textContent = titel;
  $('hinweis-text').textContent = text;
  $('spiel-hinweis').hidden = false;
}

// --- Vollbild -------------------------------------------------------------------------------

const vollbildApi = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const alsApp = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const iPhone = /iPhone|iPod/.test(navigator.userAgent);

function imVollbild() {
  return alsApp || !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function vollbildNoetig() {
  return !imVollbild() && vollbildApi;
}
/** Muss direkt aus einem Fingertipp heraus aufgerufen werden. */
function vollbildAn(ereignis) {
  if (imVollbild()) return;
  if (!vollbildApi) {
    if (iPhone && ereignis) $('iphone-hilfe').showModal();
    return;
  }
  const wurzel = document.documentElement;
  try {
    const anfrage = wurzel.requestFullscreen ? wurzel.requestFullscreen({ navigationUI: 'hide' }) : wurzel.webkitRequestFullscreen?.();
    Promise.resolve(anfrage)
      .then(() => dreheQuer(!$('spielansicht').hidden))
      .catch(() => {});
  } catch {
    // nicht erlaubt
  }
}
function zeigeVollbildKnoepfe() {
  const noetig = vollbildNoetig();
  document.querySelectorAll('[data-vollbild]').forEach((knopf) => {
    if (knopf.id !== 'hinweis-vollbild') knopf.hidden = !noetig;
  });
}
function dreheQuer(an) {
  try {
    if (an && document.fullscreenElement) screen.orientation?.lock?.('landscape')?.catch?.(() => {});
    else if (!an) screen.orientation?.unlock?.();
  } catch {
    // nicht unterstützt
  }
}
document.querySelectorAll('[data-vollbild]').forEach((knopf) => knopf.addEventListener('click', vollbildAn));
document.addEventListener('fullscreenchange', zeigeVollbildKnoepfe);
document.addEventListener('webkitfullscreenchange', zeigeVollbildKnoepfe);

// --- Verbindung wach halten -----------------------------------------------------------

setInterval(() => {
  const v = z.verbindung;
  if (!v?.offen) return;
  sende({ typ: 'ping', t: performance.now() });
  if (performance.now() - z.letzteAntwort > 6000) v.erneuern();
}, 1000);

async function halteWach() {
  if (!('wakeLock' in navigator)) return;
  if (z.wachSperre && !z.wachSperre.released) return;
  try {
    z.wachSperre = await navigator.wakeLock.request('screen');
  } catch {
    // dann eben ohne
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  z.verbindung?.jetztNeu();
  if (z.verbindung) halteWach();
});
document.addEventListener('pointerdown', () => z.verbindung && halteWach());
window.addEventListener('resize', passeDrehungAn);
window.addEventListener('orientationchange', () => setTimeout(passeDrehungAn, 150));

// Testversion: noch einmal ganz von vorn (neue Anmeldung, Zuordnung von vorn)
for (const id of ['test-neu', 'test-neu-spiel']) {
  $(id).addEventListener('click', () => {
    speicher.loesche(SPEICHER);
    location.reload();
  });
}

start();
