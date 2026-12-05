/* Programmlogik der Übungen (Zuordnen mit sofortiger Rückmeldung).
 * Alle Texte stehen in inhalte.js – hier muss für Textänderungen nichts angepasst werden. */
(function () {
  'use strict';

  var A = INHALTE.allgemein;
  var E = window.EINSTELLUNGEN || {};
  var id = document.body.getAttribute('data-uebung');
  var U = INHALTE[id];
  var Z = U.zweiterSchritt || null;   // optional: zweite Frage je Karte (z. B. Bedürfnis aus STAPEL)
  var HERZEN = Number(U.herzen) || 0; // 0 = ohne Herzen; sonst: bei 0 Herzen beginnt die Übung von vorne
  // Übungsstände getrennt von der Parkinson-App (gleiche Domain klawittersven-arch.github.io).
  // Name und Geräte-Kennung bewusst gemeinsam: Wer den Namen schon eingegeben hat, muss es nicht noch einmal.
  var SPEICHER = 'kb1-sterben-' + id;
  var GELOEST = 'kb1-sterben-geloest';
  var NAME = 'kb1-parkinson-name';
  var GERAET = 'kb1-parkinson-geraet';
  var SERVER = String(E.serverAdresse || '').replace(/\/+$/, '');

  // ---------- Hilfsfunktionen ----------
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(s) { // **fett** → <strong>
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function ersetze(s, w) {
    return s.replace(/\{(\w)\}/g, function (m, k) { return w[k] !== undefined ? w[k] : m; });
  }
  function richtigeListe(k) { return Array.isArray(k.richtig) ? k.richtig : [k.richtig]; }
  function bedarfListe(k) { return Array.isArray(k.bedarf) ? k.bedarf : [k.bedarf]; }
  function erklaerungFuer(k, kuerzel) {
    if (k.erklaerung && typeof k.erklaerung === 'object') return k.erklaerung[kuerzel] || '';
    return k.erklaerung || '';
  }
  function lade(schluessel, art) {
    try { var s = (art || window.sessionStorage).getItem(schluessel); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function speichere(schluessel, wert, art) {
    try { (art || window.sessionStorage).setItem(schluessel, JSON.stringify(wert)); } catch (e) { /* ohne Speicher geht es auch */ }
  }
  function lokal() { try { return window.localStorage; } catch (e) { return null; } }

  // ---------- Name und Fortschrittsanzeige ----------
  // Name: „Vorname X.“ – nur nötig, wenn in einstellungen.js eine serverAdresse steht.
  function normalisiereName(roh) {
    var t = String(roh || '').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(.+) (\S)[^ ]*$/); // „Lena Kraus“ wird zu „Lena K.“
    if (!m) return null;
    var vor = m[1].charAt(0).toUpperCase() + m[1].slice(1);
    var name = vor + ' ' + m[2].toUpperCase() + '.';
    if (name.length > 24 || !/^\p{L}[\p{L}' -]*\p{L} \p{L}\.$/u.test(name)) return null;
    var flach = name.toLowerCase().replace(/[^\p{L}]/gu, '');
    var sperr = (E.sperrwoerter || []).some(function (w) { return flach.indexOf(w) >= 0; });
    return sperr ? null : name;
  }
  function geraetId() {
    var l = lokal(), g = null;
    try { g = l && l.getItem(GERAET); } catch (e) { g = null; }
    if (g && /^[a-f0-9]{16,64}$/.test(g)) return g;
    var b = new Uint8Array(16);
    try { window.crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
    g = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    try { if (l) l.setItem(GERAET, g); } catch (e) { /* egal */ }
    return g;
  }
  function gespeicherterName() {
    var l = lokal();
    try { return l ? normalisiereName(l.getItem(NAME)) : null; } catch (e) { return null; }
  }
  var name = SERVER ? gespeicherterName() : null;
  var wiederholung = null;

  function sende() {
    if (!SERVER || !name || !U.raum || gesperrt) return;
    var daten = {
      raum: U.raum, uebung: id, geraet: geraetId(), name: name,
      geloest: anzahlGeloest(), gesamt: U.karten.length, erster: anzahlErsterVersuch(),
      // je Karte und Schritt die zuerst gewählte falsche Antwort, z. B. "2-P" oder "2-BS" (zweiter Schritt);
      // bleibt auch nach einem Neustart (keine Herzen mehr) erhalten – für die Besprechung am Beamer
      falsch: Object.keys(S.fehler).map(function (k) { return k.split('|')[0] + '-' + S.fehler[k]; }).slice(0, 50)
    };
    var ok = function (r) { if (!r.ok) throw new Error('Status ' + r.status); };
    try {
      fetch(SERVER + '/fortschritt', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(daten), keepalive: true
      }).then(ok).catch(spaeter);
    } catch (e) { spaeter(); }
  }
  function spaeter() { // ohne Verbindung: in 10 s noch einmal den aktuellen Stand senden
    if (wiederholung) return;
    wiederholung = setTimeout(function () { wiederholung = null; sende(); }, 10000);
  }

  // ---------- Zustand ----------
  // S.karten[i]: s1/s2 = erster/zweiter Schritt gelöst, falsch/falsch2 = falsche Antworten je Schritt
  function neueReihenfolge() {
    var r = U.karten.map(function (k, i) { return i; });
    if (U.mischen) {
      for (var i = r.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = r[i]; r[i] = r[j]; r[j] = t; }
    }
    return r;
  }
  function leererZustand(fehler) {
    return {
      v: 2, herzen: HERZEN, reihenfolge: neueReihenfolge(), fehler: fehler || {},
      karten: U.karten.map(function () { return { s1: false, s2: false, falsch: [], falsch2: [], gewaehlt: null, gewaehlt2: null }; })
    };
  }
  function gueltig(x) {
    if (!x || x.v !== 2 || !x.karten || x.karten.length !== U.karten.length || !x.reihenfolge || !x.fehler) return false;
    var r = x.reihenfolge.slice().sort(function (a, b) { return a - b; });
    return r.length === U.karten.length && r.every(function (v, i) { return v === i; });
  }
  function istGeloest(z) { return Z ? (z.s1 && z.s2) : z.s1; }
  var S = lade(SPEICHER);
  if (!gueltig(S)) S = leererZustand();

  // ---------- Seite aufbauen ----------
  var kopf = U.kopfzeile || A.kopfzeile; // Übungen späterer Themenblöcke haben eine eigene Kopfzeile
  document.title = U.titel + ' – ' + kopf;
  document.getElementById('kopfzeile').textContent = kopf + ' · ' + U.ab;
  document.getElementById('titel').textContent = U.titel;
  document.getElementById('anweisung').innerHTML = fmt(U.anweisung);
  document.getElementById('noch-einmal').textContent = A.nochEinmal;
  var nameBereich = document.getElementById('name-bereich');
  var nameZeile = document.getElementById('name-zeile');
  var uebungTeil = document.getElementById('uebung-teil');

  if (U.hilfe) {
    var d = document.createElement('details');
    d.className = 'hilfe';
    d.innerHTML = '<summary>' + esc(U.hilfe.titel) + '</summary><ul>' +
      U.hilfe.punkte.map(function (p) { return '<li>' + fmt(p) + '</li>'; }).join('') + '</ul>';
    document.getElementById('hilfe-platz').appendChild(d);
  }

  // Lange Beschriftungen: Knöpfe auf schmalen Handys untereinander statt nebeneinander
  var laengste = Math.max.apply(null, U.knoepfe.map(function (b) { return b.text.length; }));
  var lang = (U.knoepfe.length >= 3 && laengste > 6) || laengste > 16;
  // Vier Knöpfe mit mittellangen Beschriftungen: auf dem Handy 2 × 2 statt untereinander
  var zweiMalZwei = U.knoepfe.length === 4 && laengste <= 16;

  // Voraussetzung (z. B. Teil 2 erst nach Teil 1): ohne gelöste Vorübung keine Karten
  var gesperrt = false;
  if (U.voraussetzung) {
    var gl = lade(GELOEST, lokal()) || {};
    if (!gl[U.voraussetzung]) {
      gesperrt = true;
      document.getElementById('anweisung').innerHTML = fmt(A.voraussetzungText);
      document.getElementById('anweisung').className = 'anweisung gesperrt';
      document.getElementById('noch-einmal').hidden = true;
    }
  }

  var kartenBox = document.getElementById('karten');
  var kartenEl = [];

  function knopfHtml(b, schritt) {
    var inhalt = schritt === 2
      ? '<span class="beschriftung"><strong class="buchstabe">' + esc(b.kuerzel) + '</strong><span class="wort">' + esc(b.text) + '</span></span>'
      : '<span class="beschriftung">' + esc(b.text) + '</span>';
    return '<button type="button" class="antwort" data-schritt="' + schritt + '" data-kuerzel="' + esc(b.kuerzel) + '">' +
      '<span class="symbol" aria-hidden="true"></span>' + inhalt + '</button>';
  }
  (gesperrt ? [] : U.karten).forEach(function (k, i) {
    var el = document.createElement('section');
    el.className = 'karte';
    el.setAttribute('data-nr', k.nummer);
    el.setAttribute('aria-labelledby', 'k' + i + '-text');
    el.innerHTML =
      '<p class="karte-text" id="k' + i + '-text"><span class="nummer"></span>' + fmt(k.text) + '</p>' +
      '<div class="knoepfe knoepfe-' + U.knoepfe.length + (zweiMalZwei ? ' knoepfe-2x2' : (lang ? ' knoepfe-lang' : '')) + '" role="group" aria-label="Antwort zu dieser Karte">' +
      U.knoepfe.map(function (b) { return knopfHtml(b, 1); }).join('') + '</div>' +
      (Z ? '<div class="schritt2" hidden><p class="schritt2-frage"><span class="schritt-nr">2</span>' + fmt(Z.frage) + '</p>' +
        '<div class="knoepfe knoepfe-stapel" role="group" aria-label="' + esc(Z.frage) + '">' +
        Z.knoepfe.map(function (b) { return knopfHtml(b, 2); }).join('') + '</div></div>' : '') +
      '<div class="rueckmeldung" role="status" aria-live="polite"></div>';
    kartenBox.appendChild(el);
    kartenEl.push(el);
    Array.prototype.forEach.call(el.querySelectorAll('.antwort'), function (btn) {
      btn.addEventListener('click', function () {
        antworte(i, btn.getAttribute('data-kuerzel'), Number(btn.getAttribute('data-schritt')));
      });
    });
  });
  function ordne() { // Karten in der (gemischten) Reihenfolge anzeigen und durchnummerieren
    if (gesperrt) return;
    S.reihenfolge.forEach(function (i, pos) {
      kartenBox.appendChild(kartenEl[i]);
      kartenEl[i].querySelector('.nummer').textContent = pos + 1;
    });
  }

  // ---------- Herzen ----------
  var herzAnzeige = null, herzWeg = null;
  if (HERZEN && !gesperrt) {
    herzAnzeige = document.createElement('span');
    herzAnzeige.className = 'herzen';
    herzAnzeige.id = 'herzen';
    document.querySelector('.fortschritt').appendChild(herzAnzeige);
  }
  function zeigeHerzen(verloren) {
    if (!herzAnzeige) return;
    var h = '';
    for (var n = 0; n < HERZEN; n++) h += n < S.herzen ? '<span class="herz voll">♥</span>' : '<span class="herz leer">♡</span>';
    herzAnzeige.innerHTML = h;
    herzAnzeige.setAttribute('aria-label', ersetze(A.herzenLabel || 'Herzen: {x} von {y}', { x: S.herzen, y: HERZEN }));
    herzAnzeige.setAttribute('role', 'img');
    if (verloren) {
      herzAnzeige.classList.remove('wackeln');
      void herzAnzeige.offsetWidth;
      herzAnzeige.classList.add('wackeln');
    }
    var aus = HERZEN && S.herzen <= 0;
    Array.prototype.forEach.call(document.querySelectorAll('.antwort'), function (b) { if (aus) b.disabled = true; });
    if (aus && !herzWeg) {
      herzWeg = document.createElement('div');
      herzWeg.className = 'herzen-weg';
      herzWeg.setAttribute('role', 'alertdialog');
      herzWeg.setAttribute('aria-modal', 'true');
      herzWeg.setAttribute('aria-labelledby', 'herzen-weg-titel');
      herzWeg.innerHTML = '<div class="herzen-weg-box"><p class="herzen-weg-symbol" aria-hidden="true">💔</p>' +
        '<h2 id="herzen-weg-titel">' + esc(A.herzenWegTitel) + '</h2>' +
        '<p>' + fmt(ersetze(U.herzenWegText || A.herzenWegText, { x: HERZEN })) + '</p>' +
        '<button type="button" class="knopf" id="herzen-neu">' + esc(A.herzenWegKnopf) + '</button></div>';
      document.body.appendChild(herzWeg);
      document.getElementById('herzen-neu').addEventListener('click', zuruecksetzen);
      document.getElementById('herzen-neu').focus();
    }
    if (!aus && herzWeg) { herzWeg.parentNode.removeChild(herzWeg); herzWeg = null; }
  }

  // ---------- Antworten ----------
  function merkeFehler(k, schritt, kuerzel) {
    var schl = k.nummer + '|' + schritt;
    if (!S.fehler[schl]) S.fehler[schl] = (schritt === 2 ? 'B' : '') + kuerzel;
  }
  function antworte(i, kuerzel, schritt) {
    if (HERZEN && S.herzen <= 0) return;
    var k = U.karten[i], z = S.karten[i], fehler = false;
    if (schritt === 2) {
      if (!Z || !z.s1 || z.s2 || z.falsch2.indexOf(kuerzel) >= 0) return;
      if (bedarfListe(k).indexOf(kuerzel) >= 0) { z.s2 = true; z.gewaehlt2 = kuerzel; }
      else { z.falsch2.push(kuerzel); merkeFehler(k, 2, kuerzel); fehler = true; }
    } else {
      if (z.s1 || z.falsch.indexOf(kuerzel) >= 0) return;
      if (richtigeListe(k).indexOf(kuerzel) >= 0) { z.s1 = true; z.gewaehlt = kuerzel; }
      else { z.falsch.push(kuerzel); merkeFehler(k, 1, kuerzel); fehler = true; }
    }
    if (fehler && HERZEN) S.herzen = Math.max(0, S.herzen - 1);
    speichere(SPEICHER, S);
    zeichneKarte(i);
    zeigeHerzen(fehler);
    aktualisiere(true);
    sende();
    if (schritt === 1 && z.s1 && Z && !(HERZEN && S.herzen <= 0)) {
      var erster = kartenEl[i].querySelector('.schritt2 .antwort');
      if (erster) try { erster.focus({ preventScroll: true }); } catch (e) { /* egal */ }
    }
  }

  function zeichneKnoepfe(el, schritt, falsch, geloest, gewaehlt) {
    Array.prototype.forEach.call(el.querySelectorAll('.antwort[data-schritt="' + schritt + '"]'), function (btn) {
      var ku = btn.getAttribute('data-kuerzel');
      var sym = btn.querySelector('.symbol');
      btn.classList.remove('ist-richtig', 'ist-falsch');
      btn.disabled = false;
      sym.textContent = '';
      if (falsch.indexOf(ku) >= 0) { btn.classList.add('ist-falsch'); btn.disabled = true; sym.textContent = '✗'; }
      if (geloest) {
        btn.disabled = true;
        if (ku === gewaehlt) { btn.classList.add('ist-richtig'); sym.textContent = '✓'; }
      }
    });
  }
  function zeichneKarte(i) {
    var k = U.karten[i], z = S.karten[i], el = kartenEl[i];
    var rm = el.querySelector('.rueckmeldung');
    var fertig = istGeloest(z);
    zeichneKnoepfe(el, 1, z.falsch, z.s1, z.gewaehlt);
    var s2 = el.querySelector('.schritt2');
    if (s2) {
      s2.hidden = !z.s1;
      zeichneKnoepfe(el, 2, z.falsch2, z.s2, z.gewaehlt2);
    }
    var tippAktiv = !fertig && ((!z.s1 && z.falsch.length > 0) || (z.s1 && z.falsch2.length > 0));
    el.classList.toggle('karte-richtig', fertig);
    el.classList.toggle('karte-tipp', tippAktiv);
    if (fertig) {
      rm.className = 'rueckmeldung richtig';
      rm.innerHTML = '<p class="rm-kopf"><span aria-hidden="true">✓</span> ' + esc(A.richtigText) + '</p><p>' + fmt(erklaerungFuer(k, z.gewaehlt)) + '</p>';
    } else if (z.s1 && z.falsch2.length) {
      rm.className = 'rueckmeldung falsch';
      rm.innerHTML = '<p class="rm-kopf"><span aria-hidden="true">✗</span> ' + esc(A.falschText) + '</p><p><strong>' + esc(A.tippVorwort) + '</strong> ' + fmt(k.tipp2 || Z.tipp) + '</p>';
    } else if (z.s1) {
      rm.className = 'rueckmeldung zwischen';
      rm.innerHTML = '<p class="rm-kopf"><span aria-hidden="true">✓</span> ' + esc(A.richtigText) + ' ' + esc(A.schritt2Hinweis || '') + '</p>';
    } else if (z.falsch.length) {
      rm.className = 'rueckmeldung falsch';
      rm.innerHTML = '<p class="rm-kopf"><span aria-hidden="true">✗</span> ' + esc(A.falschText) + '</p>' +
        (k.tipp ? '<p><strong>' + esc(A.tippVorwort) + '</strong> ' + fmt(k.tipp) + '</p>' : '');
    } else {
      rm.className = 'rueckmeldung';
      rm.innerHTML = '';
    }
  }

  function anzahlGeloest() { return S.karten.filter(istGeloest).length; }
  function anzahlErsterVersuch() {
    return S.karten.filter(function (z) { return istGeloest(z) && !z.falsch.length && !z.falsch2.length; }).length;
  }

  function aktualisiere(frisch) {
    if (gesperrt) { document.querySelector('.fortschritt').hidden = true; return; }
    var n = U.karten.length, g = anzahlGeloest();
    document.getElementById('fortschritt-text').textContent = ersetze(A.fortschritt, { x: g, y: n });
    document.getElementById('fortschritt-balken').style.width = (100 * g / n) + '%';
    var bereich = document.getElementById('merksatz-bereich');
    if (g < n) { bereich.hidden = true; bereich.innerHTML = ''; return; }

    var erster = anzahlErsterVersuch();
    var mind = U.mindestens || 0;
    bereich.hidden = false;
    if (erster < mind) {
      bereich.className = 'durchklicken';
      bereich.innerHTML = '<h2>' + esc(A.durchklickenTitel) + '</h2><p>' +
        esc(ersetze(A.durchklickenText, { x: erster, y: n, z: mind })) + '</p>' +
        '<button type="button" class="knopf" id="neu-start">' + esc(A.durchklickenKnopf) + '</button>';
      document.getElementById('neu-start').addEventListener('click', zuruecksetzen);
    } else {
      bereich.className = 'abschluss';
      bereich.innerHTML =
        '<div class="weiter" role="status"><p class="weiter-titel"><span aria-hidden="true">✓</span> ' + esc(A.fertigTitel) + '</p>' +
        (U.danach ? '<p class="weiter-text">' + fmt(U.danach) + '</p>' : '') +
        (U.weiter ? '<a class="knopf weiter-knopf" href="' + esc(U.weiter.ziel) + '.html">' + esc(U.weiter.text) + '</a>' : '') + '</div>' +
        '<div class="merksatz"><h2><span aria-hidden="true">📝</span> ' + esc(A.merksatzUeberschrift) + '</h2>' +
        '<p class="merksatz-text">' + fmt(U.merksatz) + '</p>' +
        '<p class="erster-versuch">' + esc(ersetze(A.ersterVersuch, { x: erster, y: n })) + '</p></div>';
      var l = lokal();
      if (l) {
        var geloest = lade(GELOEST, l) || {};
        geloest[id] = Date.now();
        speichere(GELOEST, geloest, l);
      }
    }
    if (frisch) {
      setTimeout(function () {
        try { bereich.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { bereich.scrollIntoView(); }
      }, 150);
    }
  }

  function zuruecksetzen() {
    S = leererZustand(S.fehler);
    speichere(SPEICHER, S);
    var l = lokal();
    if (l) {
      var geloest = lade(GELOEST, l) || {};
      delete geloest[id];
      speichere(GELOEST, geloest, l);
    }
    ordne();
    kartenEl.forEach(function (el, i) { zeichneKarte(i); });
    zeigeHerzen(false);
    aktualisiere(false);
    sende();
    window.scrollTo(0, 0);
  }

  document.getElementById('noch-einmal').addEventListener('click', zuruecksetzen);

  ordne();
  kartenEl.forEach(function (el, i) { zeichneKarte(i); });
  zeigeHerzen(false);
  aktualisiere(false);

  // ---------- Freischalten: Lösungen aus Aufgabe 1 vom Arbeitsblatt abfragen ----------
  // Erst wenn alle Buchstaben stimmen, startet die Übung. Bei einem Fehler: Sperre (Sekunden),
  // ohne zu verraten, welcher Buchstabe falsch ist. Sperre und Freischaltung überstehen ein Neuladen.
  var FREI = U.freischalten || null;
  var FREI_SCHL = 'kb1-sterben-frei-' + id, SPERRE_SCHL = 'kb1-sterben-sperre-' + id;
  function lsLies(k) { var l = lokal(); try { return l ? l.getItem(k) : null; } catch (e) { return null; } }
  function lsSchreib(k, v) { var l = lokal(); try { if (l) { if (v === null) l.removeItem(k); else l.setItem(k, v); } } catch (e) { /* egal */ } }
  var verdeckt = ['#anweisung', '#hilfe-platz', '#karten', '#noch-einmal', '.fortschritt'];
  function zeigeUebung(an) {
    verdeckt.forEach(function (sel) { var e = document.querySelector(sel); if (e) e.hidden = !an; });
    if (an) aktualisiere(false); else document.getElementById('merksatz-bereich').hidden = true;
  }
  if (FREI && !gesperrt && lsLies(FREI_SCHL) !== '1') {
    zeigeUebung(false);
    var wahl = {};
    var frei = document.createElement('section');
    frei.className = 'freischalten';
    frei.innerHTML = '<h2>' + esc(FREI.titel) + '</h2><p>' + fmt(FREI.text) + '</p>' +
      FREI.aufgaben.map(function (a, ai) {
        return '<div class="frei-zeile"><p class="frei-nr" id="frei-nr-' + ai + '">' + esc(FREI.zeile.replace('{x}', a.nr)) + '</p>' +
          '<div class="knoepfe knoepfe-6" role="group" aria-labelledby="frei-nr-' + ai + '">' +
          FREI.knoepfe.map(function (b) {
            return '<button type="button" class="antwort frei-knopf" aria-pressed="false" data-zeile="' + ai + '" data-kuerzel="' + esc(b) + '">' + esc(b) + '</button>';
          }).join('') + '</div></div>';
      }).join('') +
      '<button type="button" class="knopf frei-pruefen" id="frei-pruefen" disabled>' + esc(FREI.knopf) + '</button>' +
      '<p class="frei-meldung" id="frei-meldung" role="alert" hidden></p>';
    uebungTeil.insertBefore(frei, document.getElementById('anweisung'));
    var pruefKnopf = document.getElementById('frei-pruefen');
    var meldung = document.getElementById('frei-meldung');
    var uhr = null;
    var alleKnoepfe = function () { return frei.querySelectorAll('.frei-knopf'); };
    var setzeGesperrt = function (an) {
      Array.prototype.forEach.call(alleKnoepfe(), function (b) { b.disabled = an; });
      pruefKnopf.disabled = an || Object.keys(wahl).length < FREI.aufgaben.length;
    };
    var pruefeSperre = function () {
      var bis = Number(lsLies(SPERRE_SCHL)) || 0, rest = Math.ceil((bis - Date.now()) / 1000);
      if (rest > 0) {
        setzeGesperrt(true);
        meldung.hidden = false;
        meldung.className = 'frei-meldung falsch';
        meldung.innerHTML = fmt(FREI.fehlerText) + '<br><strong class="frei-uhr">' + esc(FREI.warteText.replace('{x}', rest)) + '</strong>';
        if (!uhr) uhr = setInterval(pruefeSperre, 1000);
      } else {
        if (uhr) { clearInterval(uhr); uhr = null; }
        if (bis) {
          lsSchreib(SPERRE_SCHL, null);
          meldung.hidden = false;
          meldung.className = 'frei-meldung';
          meldung.innerHTML = fmt(FREI.nochmalText);
        }
        setzeGesperrt(false);
      }
    };
    Array.prototype.forEach.call(alleKnoepfe(), function (b) {
      b.addEventListener('click', function () {
        var z = b.getAttribute('data-zeile');
        wahl[z] = b.getAttribute('data-kuerzel');
        Array.prototype.forEach.call(frei.querySelectorAll('.frei-knopf[data-zeile="' + z + '"]'), function (x) {
          var an = x === b;
          x.classList.toggle('ist-gewaehlt', an);
          x.setAttribute('aria-pressed', an ? 'true' : 'false');
        });
        pruefKnopf.disabled = Object.keys(wahl).length < FREI.aufgaben.length;
      });
    });
    pruefKnopf.addEventListener('click', function () {
      var ok = FREI.aufgaben.every(function (a, ai) { return [].concat(a.richtig).indexOf(wahl[ai]) >= 0; });
      if (ok) {
        lsSchreib(FREI_SCHL, '1');
        lsSchreib(SPERRE_SCHL, null);
        if (uhr) { clearInterval(uhr); uhr = null; }
        frei.parentNode.removeChild(frei);
        zeigeUebung(true);
        window.scrollTo(0, 0);
      } else {
        lsSchreib(SPERRE_SCHL, String(Date.now() + 1000 * (FREI.sperreSekunden || 20)));
        pruefeSperre();
      }
    });
    pruefeSperre();
  }

  // ---------- Namenseingabe ----------
  function zeigeName() {
    nameZeile.hidden = false;
    nameZeile.innerHTML = esc(ersetze(A.nameAnzeige, { x: name })) +
      ' · <button type="button" class="link-knopf" id="name-aendern">' + esc(A.nameAendern) + '</button>';
    document.getElementById('name-aendern').addEventListener('click', frageName);
  }
  function frageName() {
    uebungTeil.hidden = true;
    nameZeile.hidden = true;
    nameBereich.hidden = false;
    nameBereich.innerHTML = '<h2>' + esc(A.nameTitel) + '</h2><p>' + fmt(A.nameText) + '</p>' +
      '<form id="name-form" novalidate><label for="name-feld" class="unsichtbar">Name</label>' +
      '<input id="name-feld" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="30" placeholder="' + esc(A.nameBeispiel) + '" value="' + esc(name || '') + '">' +
      '<p class="name-fehler" id="name-fehler" role="alert" hidden></p>' +
      '<button type="submit" class="knopf">' + esc(A.nameKnopf) + '</button></form>' +
      '<p class="hinweis-klein">' + esc(A.nameDatenschutz) + '</p>';
    var feld = document.getElementById('name-feld');
    document.getElementById('name-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var n = normalisiereName(feld.value);
      var f = document.getElementById('name-fehler');
      if (!n) { f.textContent = A.nameFehler; f.hidden = false; feld.focus(); return; }
      name = n;
      var l = lokal();
      try { if (l) l.setItem(NAME, n); } catch (e) { /* egal */ }
      nameBereich.hidden = true;
      nameBereich.innerHTML = '';
      uebungTeil.hidden = false;
      zeigeName();
      sende();
    });
  }
  if (SERVER && !gesperrt) {
    if (name) { zeigeName(); sende(); } else { frageName(); }
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* egal */ });
  }
})();
