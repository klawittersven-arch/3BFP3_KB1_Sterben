/* Anmeldung mit Namen und Senden des Fortschritts an die Beamer-Anzeige.
 * Dieselbe Datei steckt in mehreren Apps (Parkinson, Sterben …) – bei Änderungen überall gleich halten.
 *
 * Regeln (seit Dezember 2026):
 *  - Der Vorname allein reicht („Lena“). Gibt es den Vornamen im Raum schon, fragt die App nach:
 *    „Sind Sie das?“ – sonst muss der erste Buchstabe des Nachnamens dazu („Lena K.“).
 *  - Der Server führt Einträge nach Namen zusammen (zweiter Browser = derselbe Eintrag) und
 *    lässt den Stand nie zurückgehen (wer fertig war, bleibt fertig).
 *  - Ohne Verbindung geht es trotzdem weiter; gesendet wird, sobald das Netz wieder da ist.
 *
 * Aufruf:  var anm = KB1Anmeldung({ server, raum, texte, sperrwoerter, bereich, zeile, uebung, stand, aktiv,
 *                                    schluessel, klassen });
 *          anm.sende()   – nach jeder Antwort aufrufen
 *   stand()     liefert { uebung, geloest, gesamt, erster, falsch, … } – alle Felder werden mitgeschickt
 *   schluessel  (optional) Speicherplätze { name, geraet, bestaetigt, klasse } – Standard: kb1-parkinson-…
 *   klassen     (optional) [{ kuerzel, name }] – dann wählen die SuS ihre Klasse, Raum = Klasse + '-' + raum */
(function () {
  'use strict';

  var VERSION = 2;
  var WARTEZEIT_MS = 6000;

  // ---------- Speicher: localStorage, sonst sessionStorage, sonst nur im Arbeitsspeicher ----------
  var notfall = {};
  function lager(art) { try { var s = window[art]; s.setItem('kb1-test', '1'); s.removeItem('kb1-test'); return s; } catch (e) { return null; } }
  var dauer = lager('localStorage'), sitzung = lager('sessionStorage');
  function lies(k) {
    var w = null;
    try { if (dauer) w = dauer.getItem(k); } catch (e) { w = null; }
    if (w === null) { try { if (sitzung) w = sitzung.getItem(k); } catch (e) { w = null; } }
    if (w === null && notfall.hasOwnProperty(k)) w = notfall[k];
    return w;
  }
  function schreib(k, v) {
    notfall[k] = v;
    try { if (dauer) { dauer.setItem(k, v); return; } } catch (e) { /* weiter */ }
    try { if (sitzung) sitzung.setItem(k, v); } catch (e) { /* egal */ }
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function ersetze(s, w) { return String(s).replace(/\{(\w)\}/g, function (m, k) { return w[k] !== undefined ? w[k] : m; }); }
  function gross(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

  // „lena“ → „Lena“ · „lena kraus“ → „Lena K.“ · „Lena Ka“ → „Lena Ka.“ · ungültig → null
  function normalisiere(roh, sperrwoerter) {
    var t = String(roh || '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    if (!t) return null;
    var teile = t.split(' '), name;
    if (teile.length === 1) {
      name = gross(teile[0]);
    } else {
      var letzt = teile.pop();
      var kurz = /^\p{L}{1,2}$/u.test(letzt) ? letzt : letzt.charAt(0);
      name = gross(teile.join(' ')) + ' ' + kurz.charAt(0).toUpperCase() + kurz.slice(1).toLowerCase() + '.';
    }
    // Vorname mindestens 2 Buchstaben, Kürzel des Nachnamens 1–2 Buchstaben
    var m = name.match(/^(.+?)(?: (\p{L}{1,2})\.)?$/u);
    if (name.length > 24 || !m || !/^\p{L}[\p{L}' -]*\p{L}$/u.test(m[1])) return null;
    var flach = name.toLowerCase().replace(/[^\p{L}]/gu, '');
    var sperr = (sperrwoerter || []).some(function (w) { return flach.indexOf(w) >= 0; });
    return sperr ? null : name;
  }
  function schluessel(name) { return String(name).toLocaleLowerCase('de'); }
  function vorname(name) { return String(name).replace(/ \p{L}{1,2}\.$/u, ''); }

  var kennung = null, GERAET = 'kb1-parkinson-geraet';
  function geraetId() {
    if (kennung) return kennung;
    var g = lies(GERAET);
    if (!g || !/^[a-f0-9]{16,64}$/.test(g)) {
      var b = new Uint8Array(16);
      try { window.crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
      g = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      schreib(GERAET, g);
    }
    kennung = g;   // bleibt in dieser Seite gleich, auch wenn der Browser nichts speichern kann
    return g;
  }
  window.KB1Anmeldung = function (o) {
    var A = o.texte, SERVER = String(o.server || '').replace(/\/+$/, '');
    var S = o.schluessel || {};
    var NAME = S.name || 'kb1-parkinson-name';
    var BESTAETIGT = S.bestaetigt || 'kb1-parkinson-bestaetigt'; // je Raum: dieser Name gehört zu diesem Browser
    var KLASSE = S.klasse || 'kb1-parkinson-klasse';
    GERAET = S.geraet || GERAET;
    var KLASSEN = o.klassen && o.klassen.length ? o.klassen : null;
    var name = null, klasse = null, bestaetigt = false, wiederholung = null, laeuft = false, nochmal = false;
    var api = { sende: function () {}, name: function () { return name; }, geraet: geraetId };
    if (!SERVER || !o.raum || o.aktiv === false) return api;

    function klasseName(k) { var x = (KLASSEN || []).filter(function (y) { return y.kuerzel === k; })[0]; return x ? x.name : null; }
    function raum() { return KLASSEN ? klasse + '-' + o.raum : o.raum; }
    function bestaetigtListe() { try { return JSON.parse(lies(BESTAETIGT) || '{}') || {}; } catch (e) { return {}; } }
    var gespeichert = normalisiere(lies(NAME), o.sperrwoerter);
    if (KLASSEN) { klasse = lies(KLASSE); if (!klasseName(klasse)) { klasse = null; gespeichert = null; } }
    function istBestaetigt() { return bestaetigt || (name && bestaetigtListe()[raum()] === schluessel(name)); }
    function merkeBestaetigt() {
      bestaetigt = true;
      var l = bestaetigtListe(); l[raum()] = schluessel(name);
      schreib(BESTAETIGT, JSON.stringify(l));
    }

    // ---------- Senden ----------
    function daten(mitBestaetigung) {
      var s = o.stand(), d = {};
      for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) d[k] = s[k];
      d.falsch = (s.falsch || []).slice(0, 50);
      d.raum = raum(); d.geraet = geraetId(); d.name = name;
      d.v = VERSION; d.bestaetigt = !!mitBestaetigung;
      return d;
    }
    // fertig(art, inhalt): 'ok' | 'konflikt' (inhalt = {art, namen}) | 'ungueltig' | 'netz'
    function post(mitBestaetigung, fertig) {
      var erledigt = false;
      var ende = function (art, inhalt) { if (!erledigt) { erledigt = true; fertig(art, inhalt); } };
      var uhr = setTimeout(function () { ende('netz'); }, WARTEZEIT_MS);
      try {
        fetch(SERVER + '/fortschritt', {
          method: 'POST', headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(daten(mitBestaetigung)), keepalive: true
        }).then(function (r) {
          clearTimeout(uhr);
          if (r.status === 409) return r.json().then(function (j) { ende('konflikt', j && j.konflikt); }, function () { ende('netz'); });
          if (r.status === 400) return ende('ungueltig');
          ende(r.ok || r.status === 429 ? 'ok' : 'netz');
        }).catch(function () { clearTimeout(uhr); ende('netz'); });
      } catch (e) { clearTimeout(uhr); ende('netz'); }
    }
    function sende() {
      if (!name) return;
      if (laeuft) { nochmal = true; return; }   // eine Meldung nach der anderen
      laeuft = true;
      post(istBestaetigt(), function (art, inhalt) {
        laeuft = false;
        if (art === 'ok') { merkeBestaetigt(); }
        else if (art === 'konflikt') { nochmal = false; zeigeKonflikt(inhalt); return; }
        else if (art === 'netz') { spaeter(); }
        if (nochmal) { nochmal = false; sende(); }
      });
    }
    function spaeter() { // ohne Verbindung: in 10 s noch einmal den aktuellen Stand senden
      if (wiederholung) return;
      wiederholung = setTimeout(function () { wiederholung = null; sende(); }, 10000);
    }
    api.sende = sende;

    // ---------- Anzeige ----------
    function zeigeUebung() {
      o.bereich.hidden = true;
      o.bereich.innerHTML = '';
      o.uebung.hidden = false;
      o.zeile.hidden = false;
      o.zeile.innerHTML = esc(ersetze(A.nameAnzeige, { x: name, y: klasseName(klasse) || '' })) +
        ' · <button type="button" class="link-knopf" id="name-aendern">' + esc(A.nameAendern) + '</button>';
      document.getElementById('name-aendern').addEventListener('click', function () { frage(name, null); });
    }
    function verdecke() {
      o.uebung.hidden = true;
      o.zeile.hidden = true;
      o.bereich.hidden = false;
    }
    // Name übernehmen, beim Server anmelden und je nach Antwort weiter oder nachfragen
    function anmelden(neu, mitBestaetigung, knopf) {
      if (knopf) { knopf.disabled = true; knopf.textContent = A.nameWarten || '…'; }
      var alt = name;
      name = neu;
      bestaetigt = false;
      post(mitBestaetigung || istBestaetigt(), function (art, inhalt) {
        if (art === 'konflikt') { zeigeKonflikt(inhalt); return; }
        if (art === 'ungueltig') { name = alt; frage(neu, null, A.nameFehler); return; }
        schreib(NAME, name);
        if (art === 'ok') merkeBestaetigt(); else spaeter();
        zeigeUebung();
      });
    }
    function frage(vorschlag, hinweis, fehler) {
      verdecke();
      o.bereich.innerHTML = '<h2>' + esc(A.nameTitel) + '</h2>' +
        (hinweis ? '<p class="name-hinweis">' + fmt(hinweis) + '</p>' : '<p>' + fmt(A.nameText) + '</p>') +
        '<form id="name-form" novalidate><label for="name-feld" class="unsichtbar">Name</label>' +
        '<input id="name-feld" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="30" placeholder="' + esc(A.nameBeispiel) + '" value="' + esc(vorschlag || '') + '">' +
        (KLASSEN ? '<fieldset class="klassen"><legend>' + esc(A.klasseFrage) + '</legend>' + KLASSEN.map(function (k) {
          return '<label class="klasse-wahl"><input type="radio" name="klasse" value="' + esc(k.kuerzel) + '"' +
            (k.kuerzel === klasse ? ' checked' : '') + '><span>' + esc(k.name) + '</span></label>';
        }).join('') + '</fieldset>' : '') +
        '<p class="name-fehler" id="name-fehler" role="alert"' + (fehler ? '' : ' hidden') + '>' + esc(fehler || '') + '</p>' +
        '<button type="submit" class="knopf">' + esc(A.nameKnopf) + '</button></form>' +
        '<p class="hinweis-klein">' + esc(A.nameDatenschutz) + '</p>';
      var feld = document.getElementById('name-feld');
      if (hinweis) { try { feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length); } catch (e) { /* egal */ } }
      document.getElementById('name-form').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var n = normalisiere(feld.value, o.sperrwoerter), f = document.getElementById('name-fehler');
        if (!n) { f.textContent = A.nameFehler; f.hidden = false; feld.focus(); return; }
        if (KLASSEN) {
          var gew = o.bereich.querySelector('input[name=klasse]:checked');
          if (!gew || !klasseName(gew.value)) { f.textContent = A.klasseFehler; f.hidden = false; return; }
          if (gew.value !== klasse) { klasse = gew.value; schreib(KLASSE, klasse); }
        }
        anmelden(n, false, ev.target.querySelector('button[type=submit]'));
      });
    }
    // Rückfrage, wenn es den Namen (oder Vornamen) im Raum schon gibt
    function zeigeKonflikt(k) {
      if (!k || !k.namen || !k.namen.length) { frage(name, null); return; }
      verdecke();
      var eigener = name;
      var text = k.art === 'gleich'
        ? ersetze(A.konfliktGleich, { x: k.namen[0] })
        : ersetze(A.konfliktVorname, { v: vorname(eigener), x: k.namen.map(function (n) { return '„' + n + '“'; }).join(', ') });
      var ja = k.namen.map(function (n, i) {
        return '<button type="button" class="knopf konflikt-ja" data-i="' + i + '">' +
          esc(k.art === 'gleich' ? A.konfliktJa : ersetze(A.konfliktJaName, { x: n })) + '</button>';
      }).join('');
      o.bereich.innerHTML = '<h2>' + esc(A.konfliktTitel) + '</h2><p>' + fmt(text) + '</p>' +
        '<div class="konflikt-knoepfe">' + ja +
        '<button type="button" class="knopf knopf-zweit konflikt-nein" id="konflikt-nein">' + esc(A.konfliktNein) + '</button></div>';
      Array.prototype.forEach.call(o.bereich.querySelectorAll('.konflikt-ja'), function (b) {
        b.addEventListener('click', function () { anmelden(k.namen[Number(b.getAttribute('data-i'))], true, b); });
      });
      document.getElementById('konflikt-nein').addEventListener('click', function () {
        var mitKuerzel = / \p{L}{1,2}\.$/u.test(eigener);
        var v = vorname(eigener);
        frage(mitKuerzel ? eigener.replace(/\.$/, '') : v + ' ',
          ersetze(mitKuerzel ? A.zweiterBuchstabe : A.nachnameNoetig, { v: v }));
      });
    }

    if (gespeichert) { name = gespeichert; zeigeUebung(); sende(); }
    else frage('', null);
    return api;
  };
  window.KB1Anmeldung.normalisiere = normalisiere;
})();
