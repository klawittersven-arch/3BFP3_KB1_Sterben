/* Programmlogik des Wortgitters (Teil 3). Alle Texte und Wörter stehen in inhalte.js.
 * Wort markieren – drei Wege, alle gelten:
 *   (1) über das Wort wischen, (2) ersten und letzten Buchstaben antippen, (3) alle Buchstaben nacheinander antippen.
 * Name, Geräte-Kennung und Senden wie in app.js (gleiche Speicherplätze), damit niemand den Namen neu eingeben muss. */
(function () {
  'use strict';

  var A = INHALTE.allgemein;
  var E = window.EINSTELLUNGEN || {};
  var id = document.body.getAttribute('data-uebung');
  var U = INHALTE[id];
  var N = Number(U.groesse) || 14;
  var WOERTER = U.woerter.map(function (w) { return String(w).normalize('NFC').toUpperCase(); });
  var SPEICHER = 'kb1-sterben-' + id;
  var GELOEST = 'kb1-sterben-geloest';
  var NAME = 'kb1-parkinson-name';
  var GERAET = 'kb1-parkinson-geraet';
  var SERVER = String(E.serverAdresse || '').replace(/\/+$/, '');

  // ---------- Hilfsfunktionen ----------
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function ersetze(s, w) { return String(s).replace(/\{(\w)\}/g, function (m, k) { return w[k] !== undefined ? w[k] : m; }); }
  function lade(schluessel, art) {
    try { var s = (art || window.sessionStorage).getItem(schluessel); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function speichere(schluessel, wert, art) {
    try { (art || window.sessionStorage).setItem(schluessel, JSON.stringify(wert)); } catch (e) { /* ohne Speicher geht es auch */ }
  }
  function lokal() { try { return window.localStorage; } catch (e) { return null; } }
  function $(i) { return document.getElementById(i); }

  // ---------- Name und Fortschrittsanzeige (wie app.js) ----------
  function normalisiereName(roh) {
    var t = String(roh || '').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(.+) (\S)[^ ]*$/);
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
    var g = S.gefunden.length;
    var daten = { raum: U.raum, uebung: id, geraet: geraetId(), name: name, geloest: g, gesamt: WOERTER.length, erster: g, falsch: [] };
    try {
      fetch(SERVER + '/fortschritt', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(daten), keepalive: true
      }).then(function (r) { if (!r.ok) throw new Error('Status ' + r.status); }).catch(spaeter);
    } catch (e) { spaeter(); }
  }
  function spaeter() {
    if (wiederholung) return;
    wiederholung = setTimeout(function () { wiederholung = null; sende(); }, 10000);
  }

  // ---------- Gitter bauen (aus einem Startwert – nach dem Neuladen dasselbe Gitter) ----------
  function zufallVon(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Richtungen [Zeile, Spalte]: gebaut wird nur mit 0 (→) und 1 (↓); die übrigen dienen der Prüfung,
  // dass kein Wort zufällig noch einmal (rückwärts oder schräg) im Gitter steht.
  var RICHTUNGEN = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
  function mischen(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function vorkommen(feld, w) {
    var anzahl = 0;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      if (feld[r][c] !== w[0]) continue;
      for (var i = 0; i < 8; i++) {
        var dr = RICHTUNGEN[i][0], dc = RICHTUNGEN[i][1];
        var r1 = r + dr * (w.length - 1), c1 = c + dc * (w.length - 1);
        if (r1 < 0 || r1 >= N || c1 < 0 || c1 >= N) continue;
        for (var k = 1; k < w.length; k++) if (feld[r + dr * k][c + dc * k] !== w[k]) break;
        if (k === w.length) anzahl++;
      }
    }
    return anzahl;
  }
  function gitterBauen(seed) {
    var woerter = WOERTER.map(function (w) { return Array.from(w); })
      .sort(function (a, b) { return b.length - a.length || (a.join('') < b.join('') ? -1 : 1); });
    var fuell = Array.from(WOERTER.join(''));   // Füllbuchstaben aus den Wörtern selbst → mehr falsche Spuren
    for (var runde = 0; runde < 120; runde++) {
      var rnd = zufallVon(seed + runde * 7919);
      var plan = woerter.map(function (w, i) { return i % 2; });
      mischen(plan, rnd);
      var feld = [], r, c;
      for (r = 0; r < N; r++) { feld.push([]); for (c = 0; c < N; c++) feld[r].push(''); }
      var lagen = {};
      var ok = woerter.every(function (w, wi) {
        var reihe = [plan[wi], 1 - plan[wi]];   // erst die geplante Richtung, dann die andere
        for (var ri = 0; ri < 2; ri++) {
          var dr = RICHTUNGEN[reihe[ri]][0], dc = RICHTUNGEN[reihe[ri]][1], moeglich = [];
          for (var r0 = 0; r0 < N; r0++) for (var c0 = 0; c0 < N; c0++) {
            if (r0 + dr * (w.length - 1) >= N || c0 + dc * (w.length - 1) >= N) continue;
            var passt = true;
            for (var k = 0; k < w.length; k++) { var x = feld[r0 + dr * k][c0 + dc * k]; if (x && x !== w[k]) { passt = false; break; } }
            if (passt) moeglich.push([r0, c0]);
          }
          if (!moeglich.length) continue;
          var wahl = moeglich[Math.floor(rnd() * moeglich.length)], zellen = [];
          for (k = 0; k < w.length; k++) {
            feld[wahl[0] + dr * k][wahl[1] + dc * k] = w[k];
            zellen.push((wahl[0] + dr * k) * N + (wahl[1] + dc * k));
          }
          lagen[w.join('')] = zellen;
          return true;
        }
        return false;
      });
      if (!ok) continue;
      // wie angekündigt: genau die Hälfte waagerecht, die Hälfte senkrecht
      var waagerecht = 0;
      for (var wort in lagen) if (lagen[wort][1] - lagen[wort][0] === 1) waagerecht++;
      if (waagerecht * 2 !== woerter.length) continue;
      for (var versuch = 0; versuch < 30; versuch++) {
        var voll = feld.map(function (zeile) {
          return zeile.map(function (x) { return x || fuell[Math.floor(rnd() * fuell.length)]; });
        });
        var eindeutig = woerter.every(function (w) { return vorkommen(voll, w) === 1; });
        if (eindeutig) return { feld: voll, lagen: lagen };
      }
    }
    return null;
  }
  function neuerStartwert() {
    var b = new Uint32Array(1);
    try { window.crypto.getRandomValues(b); } catch (e) { b[0] = Math.floor(Math.random() * 4294967295); }
    return b[0];
  }

  // ---------- Zustand ----------
  function leererZustand() { return { v: 1, seed: neuerStartwert(), gefunden: [] }; }
  function gueltig(x) {
    return x && x.v === 1 && typeof x.seed === 'number' && Array.isArray(x.gefunden) &&
      x.gefunden.every(function (w) { return WOERTER.indexOf(w) >= 0; });
  }
  var S = lade(SPEICHER);
  if (!gueltig(S)) S = leererZustand();
  var G = gitterBauen(S.seed);
  while (!G) { S = leererZustand(); G = gitterBauen(S.seed); }
  speichere(SPEICHER, S);

  // ---------- Seite aufbauen ----------
  var kopf = U.kopfzeile || A.kopfzeile;
  document.title = U.titel + ' – ' + kopf;
  $('kopfzeile').textContent = kopf + ' · ' + U.ab;
  $('titel').textContent = U.titel;
  $('anweisung').innerHTML = fmt(U.anweisung);
  var nameBereich = $('name-bereich'), nameZeile = $('name-zeile'), uebungTeil = $('uebung-teil');
  var box = $('karten'), bereich = $('merksatz-bereich'), nochmal = $('noch-einmal');
  nochmal.textContent = U.neuesGitter;
  nochmal.hidden = true;

  // Voraussetzung (Teil 3 erst nach Teil 2)
  var gesperrt = false;
  if (U.voraussetzung) {
    var gl = lade(GELOEST, lokal()) || {};
    if (!gl[U.voraussetzung]) {
      gesperrt = true;
      $('anweisung').innerHTML = fmt(U.voraussetzungText || A.voraussetzungText);
      $('anweisung').className = 'anweisung gesperrt';
      document.querySelector('.fortschritt').hidden = true;
    }
  }

  var zellen = [], meldung = null, liste = null, gitter = null;
  function aufbauen() {
    box.innerHTML = '<p class="gitter-hinweis">' + fmt(U.markieren) + '</p>' +
      '<div class="gitter" id="gitter" style="--n:' + N + '" aria-label="Wortgitter, ' + N + ' mal ' + N + ' Buchstaben"></div>' +
      '<p class="gitter-meldung" id="gitter-meldung" role="status" aria-live="polite"></p>' +
      '<h2 class="wortliste-titel">' + esc(U.listeTitel) + '</h2><ul class="wortliste" id="wortliste"></ul>';
    gitter = $('gitter'); meldung = $('gitter-meldung'); liste = $('wortliste');
    zellen = [];
    var html = '';
    for (var i = 0; i < N * N; i++) html += '<div class="zelle" data-i="' + i + '">' + esc(G.feld[Math.floor(i / N)][i % N]) + '</div>';
    gitter.innerHTML = html;
    zellen = Array.prototype.slice.call(gitter.querySelectorAll('.zelle'));
    liste.innerHTML = WOERTER.map(function (w) {
      return '<li data-wort="' + esc(w) + '"><span class="haken-zeichen" aria-hidden="true"></span>' + esc(w) + '</li>';
    }).join('');
    gitter.addEventListener('pointerdown', runter);
    gitter.addEventListener('pointermove', bewegen);
    gitter.addEventListener('pointerup', hoch);
    gitter.addEventListener('pointercancel', abbrechen);
    gitter.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ---------- Auswahl ----------
  var anfang = null;          // angetippter erster Buchstabe (Index) oder null
  var zug = null;             // laufendes Wischen: { start, aktuell }
  var markiert = [];          // aktuell hervorgehobene Zellen
  // Zellen auf gerader Linie zwischen a und b (nur waagerecht oder senkrecht, Reihenfolge von links/oben), sonst null
  function strecke(a, b) {
    var ra = Math.floor(a / N), ca = a % N, rb = Math.floor(b / N), cb = b % N, z = [], k;
    if (ra === rb) { for (k = Math.min(ca, cb); k <= Math.max(ca, cb); k++) z.push(ra * N + k); return z; }
    if (ca === cb) { for (k = Math.min(ra, rb); k <= Math.max(ra, rb); k++) z.push(k * N + ca); return z; }
    return null;
  }
  function welchesWort(z) {
    var schl = z.join(',');
    for (var w in G.lagen) if (G.lagen[w].join(',') === schl) return w;
    return null;
  }
  function hebeHervor(z, art) {
    markiert.forEach(function (i) { zellen[i].classList.remove('auswahl', 'anfang'); });
    markiert = z || [];
    markiert.forEach(function (i, n) { zellen[i].classList.add(art === 'anfang' && n === 0 ? 'anfang' : 'auswahl'); });
  }
  function sage(text, art) {
    meldung.innerHTML = text ? fmt(text) : '';
    meldung.className = 'gitter-meldung' + (art ? ' ' + art : '');
  }
  function daneben(z) {
    z.forEach(function (i) { zellen[i].classList.add('daneben'); });
    setTimeout(function () { z.forEach(function (i) { zellen[i].classList.remove('daneben'); }); }, 600);
  }
  // Prüft eine Strecke. Rückgabe: true, wenn ein (neues oder schon gefundenes) Wort getroffen wurde.
  function pruefe(z) {
    var w = z && z.length > 1 ? welchesWort(z) : null;
    if (!w) return false;
    if (S.gefunden.indexOf(w) >= 0) { sage(ersetze(U.schonText, { w: w })); return true; }
    S.gefunden.push(w);
    speichere(SPEICHER, S);
    zeichne(w);
    sage('✓ ' + ersetze(U.gefundenText, { w: w }), 'richtig');
    sende();
    return true;
  }
  function tippe(i) {
    if (anfang === null) { anfang = i; hebeHervor([i], 'anfang'); sage(U.anfangText); return; }
    if (i === anfang) { anfang = null; hebeHervor([]); sage(''); return; }
    var z = strecke(anfang, i);
    if (!z) { anfang = i; hebeHervor([i], 'anfang'); sage(U.anfangText); return; }
    if (pruefe(z)) { anfang = null; hebeHervor([]); return; }
    // noch kein Wort: Anfang bleibt (so geht auch „alle Buchstaben nacheinander antippen“)
    hebeHervor(anfang === z[0] ? z : z.slice().reverse(), 'anfang');
    sage(U.weiterTippenText);
  }
  function zelleBei(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el || !el.classList || !el.classList.contains('zelle')) return null;
    return Number(el.getAttribute('data-i'));
  }
  function runter(e) {
    var i = zelleBei(e.clientX, e.clientY);
    if (i === null || alleGefunden()) return;
    e.preventDefault();
    try { gitter.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    zug = { start: i, aktuell: i, gewischt: false };
  }
  function bewegen(e) {
    if (!zug) return;
    var i = zelleBei(e.clientX, e.clientY);
    if (i === null || i === zug.aktuell) return;
    zug.aktuell = i;
    if (i !== zug.start) zug.gewischt = true;
    if (!zug.gewischt) return;
    var z = strecke(zug.start, i);
    hebeHervor(z ? (z[0] === zug.start ? z : z.slice().reverse()) : [zug.start], 'anfang');
  }
  function hoch(e) {
    if (!zug) return;
    var i = zelleBei(e.clientX, e.clientY);
    if (i !== null) zug.aktuell = i;
    var z = zug.gewischt ? strecke(zug.start, zug.aktuell) : null;
    var start = zug.start, gewischt = zug.gewischt && zug.aktuell !== zug.start;
    zug = null;
    if (!gewischt) { tippe(start); return; }
    anfang = null;
    hebeHervor([]);
    if (!pruefe(z)) { if (z) daneben(z); sage(U.danebenText, 'falsch'); }
  }
  function abbrechen() { zug = null; hebeHervor(anfang === null ? [] : [anfang], 'anfang'); }

  // ---------- Anzeige ----------
  function alleGefunden() { return S.gefunden.length >= WOERTER.length; }
  function zeichne(neu) {
    S.gefunden.forEach(function (w) {
      G.lagen[w].forEach(function (i) { zellen[i].classList.add('gefunden'); });
      var li = liste.querySelector('li[data-wort="' + w + '"]');
      if (li) { li.className = 'gefunden'; li.querySelector('.haken-zeichen').textContent = '✓'; }
    });
    if (neu) G.lagen[neu].forEach(function (i) {
      zellen[i].classList.remove('neu'); void zellen[i].offsetWidth; zellen[i].classList.add('neu');
    });
    var g = S.gefunden.length, n = WOERTER.length;
    $('fortschritt-text').textContent = ersetze(U.fortschritt, { x: g, y: n });
    $('fortschritt-balken').style.width = (100 * g / n) + '%';
    gitter.classList.toggle('fertig', g >= n);
    if (g < n) { bereich.hidden = true; bereich.innerHTML = ''; nochmal.hidden = true; return; }
    bereich.hidden = false;
    bereich.className = 'abschluss';
    bereich.innerHTML = '<div class="weiter" role="status"><p class="weiter-titel"><span aria-hidden="true">✓</span> ' +
      esc(A.fertigTitel) + '</p><p class="weiter-text">' + fmt(U.danach) + '</p></div>';
    nochmal.hidden = false;
    var l = lokal();
    if (l) { var geloest = lade(GELOEST, l) || {}; geloest[id] = Date.now(); speichere(GELOEST, geloest, l); }
    if (neu) setTimeout(function () {
      try { bereich.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { bereich.scrollIntoView(); }
    }, 250);
  }
  nochmal.addEventListener('click', function () {
    S = leererZustand();
    G = gitterBauen(S.seed);
    while (!G) { S = leererZustand(); G = gitterBauen(S.seed); }
    speichere(SPEICHER, S);
    anfang = null; markiert = [];
    aufbauen();
    zeichne(null);
    sage('');
    sende();
    window.scrollTo(0, 0);
  });

  if (!gesperrt) {
    aufbauen();
    zeichne(null);
  } else {
    nochmal.hidden = true;
  }

  // ---------- Namenseingabe (wie app.js) ----------
  function zeigeName() {
    nameZeile.hidden = false;
    nameZeile.innerHTML = esc(ersetze(A.nameAnzeige, { x: name })) +
      ' · <button type="button" class="link-knopf" id="name-aendern">' + esc(A.nameAendern) + '</button>';
    $('name-aendern').addEventListener('click', frageName);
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
    var feld = $('name-feld');
    $('name-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var n = normalisiereName(feld.value), f = $('name-fehler');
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
