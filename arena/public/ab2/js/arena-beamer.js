// KB I (3BFP3) · Handy-Übung „Sterbephasen zuordnen“ mit Arena · Beamer: QR-Code, Stand der Zuordnung und häufige Fehler,
// danach Bestenliste nach Siegen, ⛔ keine Medaille, Entfernen, „Spiel beenden“ → Siegerehrung.
// Kein Kennwort (die SuS bekommen den Beamer-Link nicht). Eine Arena je Klasse und Tag: /ab2/beamer?klasse=1 bzw. 2

import { verbinde } from './verbindung.js';
import { qrcode } from './vendor/qrcode.mjs';

const KLASSEN = { 1: '3BFP3/1', 2: '3BFP3/2', test: 'Testversion' };
const PHASENNAME = { N: 'Nicht-Wahrhaben-Wollen', W: 'Wut', V: 'Verhandeln', D: 'Depression', Z: 'Zustimmung' };
const MEDAILLEN = ['', '🏆', '🥇', '🥈', '🥉', '👍'];
const params = new URLSearchParams(location.search);
const KLASSE = /^([12]|test)$/.test(params.get('klasse') || '') ? params.get('klasse') : null;
const buehne = document.getElementById('buehne');

let stand = null;
let verbindung = null;
let menue = null;
let leerenFragen = false;
let countdownZiel = null;
let verbindungsStatus = 'verbinde';

const el = (tag, klasse, text) => {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
};

function handyUrl() {
  return `${location.origin}/ab2/?klasse=${KLASSE}`;
}

// --- Klassenwahl --------------------------------------------------------------------

if (!KLASSE) {
  buehne.replaceChildren();
  const box = el('div', 'ab-ehrung');
  box.style.paddingTop = '18vh';
  box.append(el('h1', null, 'Handy-Übung – welche Klasse?'));
  const wahl = el('div', 'ab-wahl');
  for (const [k, name] of Object.entries(KLASSEN).filter(([k]) => k !== 'test')) {
    const b = el('button', null, name);
    b.onclick = () => (location.search = `?klasse=${k}`);
    wahl.append(b);
  }
  box.append(wahl);
  buehne.append(box);
} else {
  document.title = `Handy-Übung ${KLASSEN[KLASSE]} (Beamer)`;
  verbindung = verbinde({
    pfad: `/api/arena?klasse=${KLASSE}`,
    beimOeffnen: () => verbindung.sende({ typ: 'hallo', rolle: 'beamer' }),
    beiNachricht: (n) => {
      if (n.typ === 'stand') {
        stand = n;
        countdownZiel = n.startInMs == null ? null : performance.now() + n.startInMs;
        zeichne();
      }
    },
    beiStatus: (status) => {
      verbindungsStatus = status;
      const p = document.getElementById('ab-verbindung');
      if (p) p.className = `punkt ${status}`;
    },
  });
  setInterval(() => verbindung.offen && verbindung.sende({ typ: 'ping', t: performance.now() }), 5000);
  setInterval(zeigeCountdown, 250);
  zeichne();
}

function sende(n) {
  verbindung?.sende(n);
}

// --- Rangliste -------------------------------------------------------------------------

function rangliste() {
  const alle = stand ? stand.spieler : [];
  const offen = alle.filter((s) => s.schloss).sort((a, b) => b.siege - a.siege || a.runden - b.runden || a.name.localeCompare(b.name, 'de'));
  const zu = alle.filter((s) => !s.schloss).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  // Platz mit Gleichstand: 1 + Zahl derer mit mehr Siegen (nur wer Medaillen bekommen darf und mindestens 1 Sieg hat)
  const wertbar = offen.filter((s) => !s.keineMedaille && s.siege > 0);
  for (const s of offen) {
    s.platz = !s.keineMedaille && s.siege > 0 ? 1 + wertbar.filter((x) => x.siege > s.siege).length : null;
  }
  return { offen, zu };
}

function medaille(s) {
  if (s.keineMedaille) return '⛔';
  return s.platz && s.platz <= 5 ? MEDAILLEN[s.platz] : '';
}

/** Bis jemand die Zuordnung geschafft hat, verrät der Beamer nichts vom Spiel (die SuS denken an eine normale Handy-Übung). */
function verraten() {
  return !!stand && stand.spieler.some((s) => s.schloss && !s.bot);
}

function status(s) {
  if (s.schloss && !s.bot && !s.tutorial && s.verbunden) return '🎉 liest Überraschung';
  if (s.bot) return s.zustand === 'spiel' ? `🤖 ${s.map || 'Map'}` : '🤖 Lobby';
  if (!s.verbunden) return 'offline';
  if (!s.schloss) {
    if (!s.zu) return '📝 Zuordnung';
    if (s.zu.pause) return '⏸ Pause (keine Herzen)';
    return `📝 ${s.zu.pos}/${s.zu.gesamt} ${'❤️'.repeat(Math.max(0, s.zu.herzen))}`;
  }
  if (s.zustand === 'spiel') return s.gegenCpu ? '🤖 gegen CPU' : `🎮 ${s.map || 'Map'}`;
  return '⏳ wartet 🎯';
}

// --- Zeichnen ------------------------------------------------------------------------

function zeichne() {
  if (!KLASSE) return;
  buehne.replaceChildren();
  const raster = el('div', 'ab-raster');
  raster.append(seitenleiste(), stand && stand.phase === 'beendet' ? siegerehrung() : bestenliste());
  buehne.append(raster);
  zeigeCountdown();
}

function seitenleiste() {
  const seite = el('aside', 'ab-seite');
  const kopf = el('div', 'ab-karte');
  const titel = el('h2');
  titel.append(el('span', null, `${verraten() ? 'Arena' : 'Sterbephasen zuordnen'} · ${KLASSEN[KLASSE]} `), Object.assign(el('span', `punkt ${verbindungsStatus}`), { id: 'ab-verbindung' }));
  kopf.append(titel);
  const qr = el('div', 'ab-qr');
  qr.innerHTML = qrSvg(handyUrl());
  qr.title = 'QR-Code groß zeigen';
  qr.onclick = zeigeQrGross;
  kopf.append(qr, el('div', 'ab-url', handyUrl().replace(/^https?:\/\//, '')));
  seite.append(kopf);

  const { offen, zu } = rangliste();
  const zahlen = el('div', 'ab-karte ab-zahlen');
  const zahl = (wert, text) => {
    const d = el('div');
    d.append(el('strong', null, String(wert)), el('small', null, text));
    return d;
  };
  const inLobby = offen.filter((s) => s.verbunden && s.zustand === 'lobby').length;
  zahlen.append(zahl(offen.length + zu.length, 'angemeldet'), zahl(offen.length, 'alle 7 richtig'));
  if (verraten()) zahlen.append(zahl(stand ? stand.maps : 0, 'Maps laufen'));
  else zahlen.style.gridTemplateColumns = '1fr 1fr';
  seite.append(zahlen);
  if (stand && stand.fehler && stand.fehler.length && stand.phase !== 'beendet') {
    const f = el('div', 'ab-karte ab-fehler');
    f.append(el('h2', null, 'Häufige Fehler'));
    const ul = el('ul');
    for (const x of stand.fehler.slice(0, 3)) {
      const li = el('li');
      li.append(el('span', null, x.text), el('small', null, ` → ${PHASENNAME[x.phase] || x.phase} · ${x.anzahl}× falsch`));
      ul.append(li);
    }
    f.append(ul);
    seite.append(f);
  }
  const cd = el('div', 'ab-countdown');
  cd.id = 'ab-countdown';
  seite.append(cd);
  if (stand && stand.phase !== 'beendet') cd.dataset.lobby = String(inLobby);

  const knoepfe = el('div', 'ab-knoepfe');
  // Startschuss: alle, die fertig sind, sofort gemeinsam ins Spiel (die Automatik bleibt)
  if (verraten() && stand.phase !== 'beendet') {
    const bereit = stand.bereit || 0;
    const start = el('button', 'ab-start', `▶ Alle in die Arena (${bereit})`);
    start.title = 'Alle, die gerade warten, gegen die CPU spielen oder die Überraschung lesen, kommen sofort auf Maps (je höchstens 4).';
    start.disabled = bereit === 0;
    start.onclick = () => sende({ typ: 'start' });
    knoepfe.append(start);
  }
  if (!stand || stand.phase !== 'beendet') {
    const ende = el('button', null, verraten() ? '🏁 Spiel beenden' : '🏁 Beenden');
    ende.onclick = () => sende({ typ: 'beenden' });
    knoepfe.append(ende);
  } else {
    const weiter = el('button', null, '▶ Weiterspielen');
    weiter.onclick = () => sende({ typ: 'weiter' });
    knoepfe.append(weiter);
  }
  const mehr = el('button', 'leise', '☰ Menü');
  mehr.onclick = (e) => {
    e.stopPropagation();
    zeigeHauptmenue(mehr);
  };
  knoepfe.append(mehr);
  seite.append(knoepfe);
  if (verraten()) seite.append(el('div', 'ab-urheber', 'Spiel nach „Cannonhill“ von Dirk Plate (Programmierung) und Heiko Plate (Sound); Grafiken mit Erlaubnis. Spielkern aus KBS-Cannonhill.'));
  return seite;
}

function zeigeCountdown() {
  const cd = document.getElementById('ab-countdown');
  if (!cd) return;
  if (!stand || stand.phase === 'beendet') return (cd.textContent = '');
  if (countdownZiel !== null) {
    const s = Math.max(1, Math.ceil((countdownZiel - performance.now()) / 1000));
    cd.textContent = `Neue Runde startet in ${s} …`;
  } else if (Number(cd.dataset.lobby) === 1) cd.textContent = '1 Person wartet in der Lobby';
  else cd.textContent = '';
}

function bestenliste() {
  const haupt = el('main', 'ab-haupt');
  const h = el('h1', null, verraten() ? 'Bestenliste' : 'Handy-Übung');
  h.append(el('small', null, verraten() ? 'nach Siegen' : 'Teilnehmende'));
  haupt.append(h);
  const { offen, zu } = rangliste();
  if (!offen.length && !zu.length) {
    haupt.append(el('p', 'ab-leer', 'Noch niemand da. QR-Code auf dem Arbeitsblatt scannen, Vornamen eingeben, Klasse wählen.'));
    return haupt;
  }
  const liste = el('ul', 'ab-liste');
  for (const s of [...offen, ...zu]) liste.append(zeile(s));
  haupt.append(liste);
  return haupt;
}

function zeile(s) {
  const li = el('li', s.verbunden ? '' : 'offline');
  li.append(el('span', 'platz', s.schloss ? medaille(s) : ''), el('span', 'name', s.name), el('span', 'status', status(s)), el('span', 'siege', s.schloss ? String(s.siege) : ''));
  li.title = 'Antippen: keine Medaille oder entfernen';
  li.onclick = (e) => {
    e.stopPropagation();
    zeigePersonenmenue(s, li);
  };
  return li;
}

function siegerehrung() {
  const haupt = el('main', 'ab-haupt ab-ehrung');
  haupt.append(el('h1', null, '🏆 Siegerehrung'));
  const { offen } = rangliste();
  const gewertet = offen.filter((s) => s.platz);
  if (!gewertet.length) {
    haupt.append(el('p', 'ab-leer', 'Noch keine Siege – einfach weiterspielen!'));
    return haupt;
  }
  const podest = el('div', 'podest');
  const stufe = (platz, klasse) => {
    const leute = gewertet.filter((s) => s.platz === platz);
    if (!leute.length) return null;
    const d = el('div', `stufe ${klasse}`);
    d.append(el('div', 'emoji', MEDAILLEN[platz]), el('div', 'name', leute.map((s) => s.name).join(', ')), el('div', 'siege', `Platz ${platz} · ${siegeText(leute[0].siege)}`));
    for (const s of leute) d.addEventListener('click', (e) => { e.stopPropagation(); zeigePersonenmenue(s, d); });
    return d;
  };
  const plaetze = [...new Set(gewertet.map((s) => s.platz))].sort((a, b) => a - b);
  const [p1, p2, p3] = plaetze;
  const reihe = [p2 && stufe(p2, 's2'), stufe(p1, 's1'), p3 && stufe(p3, 's3')].filter(Boolean);
  podest.append(...reihe);
  haupt.append(podest);
  const rest = gewertet.filter((s) => s.platz > (p3 || p2 || p1));
  if (rest.length) {
    const p = el('p', 'weitere');
    p.textContent = rest.map((s) => `${MEDAILLEN[s.platz] || ''} ${s.name} (${siegeText(s.siege)})`.trim()).join(' · ');
    haupt.append(p);
  }
  return haupt;
}

const siegeText = (n) => (n === 1 ? '1 Sieg' : `${n} Siege`);

// --- Menüs ------------------------------------------------------------------------------

function schliesseMenue() {
  menue?.remove();
  menue = null;
  leerenFragen = false;
}
document.addEventListener('click', () => schliesseMenue());

function oeffneMenue(an, knoepfe, titel) {
  schliesseMenue();
  menue = el('div', 'ab-menue');
  if (titel) menue.append(el('div', 'titel', titel));
  for (const [text, fn, klasse] of knoepfe) {
    const b = el('button', klasse || 'leise', text);
    b.onclick = (e) => {
      e.stopPropagation();
      fn();
    };
    menue.append(b);
  }
  menue.onclick = (e) => e.stopPropagation();
  document.body.append(menue);
  const r = an.getBoundingClientRect();
  const h = menue.offsetHeight;
  menue.style.left = `${Math.min(r.left, innerWidth - menue.offsetWidth - 10)}px`;
  menue.style.top = `${r.bottom + 6 + h > innerHeight ? Math.max(10, r.top - h - 6) : r.bottom + 6}px`;
}

function zeigePersonenmenue(s, an) {
  oeffneMenue(
    an,
    [
      [s.keineMedaille ? '✅ Medaille wieder erlauben' : '⛔ Keine Medaille', () => sende({ typ: 'medaille', id: s.id, keine: !s.keineMedaille })],
      ['🗑 Entfernen …', () => oeffneMenue(an, [['Ja, entfernen', () => sende({ typ: 'entfernen', id: s.id }), ''], ['Abbrechen', schliesseMenue]], `${s.name} entfernen?`)],
    ],
    s.name,
  );
}

function zeigeHauptmenue(an) {
  oeffneMenue(an, [
    ['⛶ Vollbild', () => { schliesseMenue(); document.documentElement.requestFullscreen?.().catch(() => {}); }],
    ['🔳 QR-Code groß', () => { schliesseMenue(); zeigeQrGross(); }],
    ['🧹 Liste leeren …', () => oeffneMenue(an, [['Ja, Liste leeren', () => sende({ typ: 'leeren' }), ''], ['Abbrechen', schliesseMenue]], 'Alle Namen und Siege löschen?')],
    ['🔁 Andere Klasse', () => (location.search = '')],
  ]);
}

function zeigeQrGross() {
  const gross = el('div', 'ab-gross');
  const qr = el('div', 'ab-qr');
  qr.innerHTML = qrSvg(handyUrl());
  gross.append(qr, el('p', null, handyUrl().replace(/^https?:\/\//, '')));
  gross.onclick = () => gross.remove();
  document.body.append(gross);
}

function qrSvg(url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: `QR-Code: ${url}` });
}
