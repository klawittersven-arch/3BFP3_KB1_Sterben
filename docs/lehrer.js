/* Lehrerseite für den Beamer: zeigt live, wie weit die Klasse mit den Übungen eines Arbeitsblatts ist.
 * Aufruf: lehrer-tb2-ab1.html#k=IHR-SCHLÜSSEL (der Schlüssel wird danach nur in diesem Browser gespeichert
 * und aus der Adresszeile entfernt, damit er auf dem Beamer nicht zu sehen ist). */
(function () {
  'use strict';

  var E = window.EINSTELLUNGEN || {};
  var SERVER = String(E.serverAdresse || '').replace(/\/+$/, '');
  var SEKUNDEN = Math.max(2, Number(E.aktualisierenSekunden) || 5);
  var raum = document.body.getAttribute('data-raum');
  var UEBUNGEN = Object.keys(INHALTE).filter(function (k) { return INHALTE[k].raum === raum; });
  // gleicher Speicherplatz wie in der Parkinson-App: Der Schlüssel ist im Browser schon bekannt.
  var SCHLUESSEL_SPEICHER = 'kb1-parkinson-lehrer-schluessel';

  var inhalt = document.getElementById('l-inhalt');
  var status = document.getElementById('l-status');
  var fuss = document.getElementById('l-fuss');
  var letzterStand = null, timer = null, schluessel = null;
  var fehlerJeUebung = {}; // uid → [{ nr, anzahl, wahl: {kuerzel: anzahl} }] (für die Besprechung)

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function kurz(s, n) {
    s = String(s).replace(/\*\*/g, '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function uhrzeit(ms) {
    var d = new Date(ms);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }
  function lokal() { try { return window.localStorage; } catch (e) { return null; } }

  // ---------- Schlüssel ----------
  function leseSchluessel() {
    var m = location.hash.match(/k=([^&]+)/);
    var l = lokal();
    if (m) {
      var k = decodeURIComponent(m[1]);
      try { if (l) l.setItem(SCHLUESSEL_SPEICHER, k); } catch (e) { /* egal */ }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
      return k;
    }
    try { return l ? l.getItem(SCHLUESSEL_SPEICHER) : null; } catch (e) { return null; }
  }

  function frageSchluessel(meldung) {
    stoppe();
    inhalt.className = 'l-inhalt';
    inhalt.innerHTML = '<section class="l-karte l-schmal"><h2>Lehrer-Schlüssel</h2>' +
      (meldung ? '<p class="l-fehler">' + esc(meldung) + '</p>' : '') +
      '<p>Geben Sie den Schlüssel ein, den Sie im Cloudflare-Dashboard als <code>LEHRER_SCHLUESSEL</code> hinterlegt haben.</p>' +
      '<form id="l-form"><input id="l-feld" type="password" autocomplete="off" aria-label="Lehrer-Schlüssel">' +
      '<button type="submit" class="l-knopf">Anzeigen</button></form></section>';
    fuss.innerHTML = '';
    document.getElementById('l-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var k = document.getElementById('l-feld').value.trim();
      if (!k) return;
      schluessel = k;
      var l = lokal();
      try { if (l) l.setItem(SCHLUESSEL_SPEICHER, k); } catch (e) { /* egal */ }
      starte();
    });
  }

  // ---------- Server ----------
  function hole() {
    var url = SERVER + '/stand?raum=' + encodeURIComponent(raum) + '&k=' + encodeURIComponent(schluessel);
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (r.status === 401) { frageSchluessel('Der Schlüssel stimmt nicht.'); throw new Error('401'); }
      if (r.status === 503) { throw new Error('Auf dem Server ist noch kein LEHRER_SCHLUESSEL hinterlegt.'); }
      if (!r.ok) throw new Error('Server antwortet mit ' + r.status);
      return r.json();
    }).then(function (daten) {
      letzterStand = daten;
      zeichne(daten);
      status.textContent = 'Stand ' + uhrzeit(daten.jetzt || Date.now()) + ' · ' + daten.eintraege.length +
        ' angemeldet · aktualisiert alle ' + SEKUNDEN + ' s';
      status.className = 'l-status';
    }).catch(function (e) {
      if (e && e.message === '401') return;
      status.textContent = (e && e.message && e.message.indexOf('LEHRER') >= 0 ? e.message :
        'Keine Verbindung zum Server') + (letzterStand ? ' – angezeigt wird der letzte Stand' : '');
      status.className = 'l-status l-warnung';
    });
  }

  function sende(pfad, daten) {
    return fetch(SERVER + pfad, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(Object.assign({ raum: raum, k: schluessel }, daten || {}))
    });
  }

  // ---------- Anzeige ----------
  // Jede Person steht nur EINMAL am Beamer: bei der Übung, an der sie gerade arbeitet.
  // Wer alle Übungen fertig hat, steht in der Spalte „Ziel“ – in der Reihenfolge des Fertigwerdens (Top 10).
  var PREISE = ['🥇', '🥈', '🥉', '👍'];   // Platz 1–3 Gold/Silber/Bronze, Platz 4 Daumen hoch, danach keins (⚠ und ⛔ bekommen keins)
  // „Keine Medaille“: Namen im Ziel antippen → ⛔ (z. B. QR-Code zu früh gescannt). Bleibt, auch wenn die Person
  // am Handy neu lädt (gemerkt nach Name, nur in diesem Browser, höchstens 12 Stunden; „Liste leeren“ hebt alles auf).
  var SPERR_SCHL = 'keine-medaille:' + raum;
  var SPERR_DAUER = 12 * 3600 * 1000;
  function nameSchl(n) { return String(n || '').toLowerCase().replace(/[.\s]+/g, ' ').trim(); }
  function ladeSperren() {
    var s = {};
    try { s = JSON.parse(window.localStorage.getItem(SPERR_SCHL) || '{}') || {}; } catch (e) { s = {}; }
    var jetzt = Date.now();
    Object.keys(s).forEach(function (n) { if (!(jetzt - s[n] < SPERR_DAUER)) delete s[n]; });
    return s;
  }
  function speichereSperren(s) { try { window.localStorage.setItem(SPERR_SCHL, JSON.stringify(s)); } catch (e) { /* ohne Speicher nur bis zum Neuladen */ } }
  var sperren = ladeSperren();
  function gesperrt(name) { return !!sperren[nameSchl(name)]; }
  var TOP = 10;
  var zielListe = [];
  function anzahlVon(U) { return U.karten ? U.karten.length : (U.woerter || []).length; }
  function hhmm(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function einordnen(eintraege) {
    var spalten = {};
    UEBUNGEN.forEach(function (uid) { spalten[uid] = []; });
    var ziel = [];
    eintraege.forEach(function (p) {
      var u = p.uebungen || {}, um = 0, klick = false, offen = [];
      UEBUNGEN.forEach(function (uid) {
        var U = INHALTE[uid], n = anzahlVon(U), s = u[uid];
        var g = s ? Math.min(s.geloest, n) : -1;
        if (g >= n) {
          um = Math.max(um, s.fertig || s.t || 0);
          if (U.karten && s.erster < (U.mindestens || 0)) klick = true;
        } else offen.push({ uid: uid, g: g, n: n, t: s ? s.t : 0 });
      });
      if (!offen.length) { ziel.push({ p: p, um: um, klick: klick, gesperrt: gesperrt(p.name) }); return; }
      // aktuell: die zuletzt bearbeitete offene Übung – sonst die erste offene
      var aktiv = offen.filter(function (o) { return o.g >= 0; }).sort(function (a, b) { return b.t - a.t; })[0] || offen[0];
      spalten[aktiv.uid].push({ p: p, g: aktiv.g, n: aktiv.n });
    });
    UEBUNGEN.forEach(function (uid) {
      spalten[uid].sort(function (a, b) { return (b.g - a.g) || a.p.name.localeCompare(b.p.name, 'de'); });
    });
    // Wer durchgeklickt hat (⚠) oder keine Medaille bekommt (⛔), steht hinter allen anderen – die Plätze rücken nach.
    ziel.sort(function (a, b) {
      return ((a.klick || a.gesperrt) - (b.klick || b.gesperrt)) || (a.um - b.um) || a.p.name.localeCompare(b.p.name, 'de');
    });
    return { spalten: spalten, ziel: ziel };
  }
  function nameKnopf(z) {
    return '<button type="button" class="l-name-knopf" data-name="' + esc(z.p.name) + '" title="' +
      (z.gesperrt ? 'Antippen: Medaille wieder erlauben' : 'Antippen: keine Medaille (z. B. zu früh gescannt)') + '">' + esc(z.p.name) + '</button>';
  }
  function wegKnopf(p) {
    return '<button type="button" class="l-weg" data-id="' + esc(p.id) + '" data-name="' + esc(p.name) + '" aria-label="' + esc(p.name) + ' entfernen">×</button>';
  }
  function zeichne(daten) {
    var e = einordnen(daten.eintraege);
    zielListe = e.ziel;
    var alle = daten.eintraege.length;
    var spaltenHtml = UEBUNGEN.map(function (uid) {
      var U = INHALTE[uid], liste = e.spalten[uid], n = anzahlVon(U);
      var geschafft = daten.eintraege.filter(function (p) { var s = (p.uebungen || {})[uid]; return s && s.geloest >= n; }).length;
      var pillen = liste.map(function (z) {
        var anteil = z.g > 0 ? Math.round(100 * z.g / z.n) : 0;
        return '<li class="l-pille ' + (z.g > 0 ? 'l-dabei' : 'l-offen') + '" style="--anteil:' + anteil + '%">' +
          '<span class="l-name">' + esc(z.p.name) + '</span><span class="l-stand">' + (z.g >= 0 ? z.g + '/' + z.n : '–') + '</span>' +
          wegKnopf(z.p) + '</li>';
      }).join('');
      return '<section class="l-karte l-spalte" data-uebung="' + uid + '">' +
        '<h2>' + esc(U.titel) + '</h2>' +
        '<p class="l-zahl"><strong>' + liste.length + '</strong> gerade hier' +
        (geschafft ? ' <span class="l-dabei-text">· ' + geschafft + ' fertig</span>' : '') + '</p>' +
        (liste.length ? '<ul class="l-pillen">' + pillen + '</ul>' : '<p class="l-leer">' + (alle ? 'Niemand mehr hier.' : 'Noch niemand angemeldet.') + '</p>') +
        '</section>';
    }).join('');
    var top = e.ziel.slice(0, TOP), rest = e.ziel.slice(TOP);
    var zielHtml = '<section class="l-karte l-ziel" data-uebung="ziel">' +
      '<h2><span aria-hidden="true">🏁</span> Ziel</h2>' +
      '<p class="l-zahl"><strong>' + e.ziel.length + '</strong> von ' + alle + ' mit allem fertig</p>' +
      (top.length ? '<ol class="l-rang">' + top.map(function (z, i) {
        return '<li class="l-platz' + (i < 4 ? ' l-platz-' + (i + 1) : '') + '">' +
          '<span class="l-nr">' + (i + 1) + '.</span>' +
          '<span class="l-preis" aria-hidden="true">' + (z.gesperrt ? '⛔' : z.klick ? '' : PREISE[i] || '') + '</span>' +
          '<span class="l-name">' + nameKnopf(z) + (z.klick ? ' <span class="l-warn" title="beim ersten Versuch zu oft falsch">⚠</span>' : '') + '</span>' +
          '<span class="l-um">' + (z.um ? hhmm(z.um) : '') + '</span>' + wegKnopf(z.p) + '</li>';
      }).join('') + '</ol>' : '<p class="l-leer">Wer alle Teile gelöst hat, erscheint hier.</p>') +
      (rest.length ? '<p class="l-auch"><strong>Auch fertig:</strong> ' + rest.map(function (z) {
        return (z.gesperrt ? '⛔ ' : '') + nameKnopf(z) + (z.klick ? ' ⚠' : '');
      }).join(', ') + '</p>' : '') +
      '</section>';
    // Welche Karten waren beim ersten Versuch am häufigsten falsch – und welche Antwort wurde gewählt?
    var oftBloecke = UEBUNGEN.map(function (uid) {
      var U = INHALTE[uid];
      if (!U.karten) { fehlerJeUebung[uid] = []; return ''; }
      var zaehler = {};
      daten.eintraege.forEach(function (p) {
        var s = (p.uebungen || {})[uid];
        if (!s || !s.falsch) return;
        s.falsch.forEach(function (x) {
          var teile = String(x).split('-'), nr = Number(teile[0]);
          if (!nr) return;
          var o = zaehler[nr] = zaehler[nr] || { nr: nr, anzahl: 0, wahl: {} };
          o.anzahl++;
          if (teile[1]) o.wahl[teile[1]] = (o.wahl[teile[1]] || 0) + 1;
        });
      });
      var liste = Object.keys(zaehler).map(function (nr) { return zaehler[nr]; })
        .sort(function (a, b) { return b.anzahl - a.anzahl || a.nr - b.nr; });
      fehlerJeUebung[uid] = liste;
      if (!liste.length) return '';
      return '<div class="l-oft-block"><h3>' + esc(U.titel) + '</h3><ol class="l-oft">' +
        liste.slice(0, 3).map(function (o, i) {
          var karte = U.karten.filter(function (k) { return k.nummer === o.nr; })[0];
          return '<li><button type="button" class="l-oft-knopf" data-uebung="' + uid + '" data-index="' + i + '">' +
            '<strong>Karte ' + o.nr + ' · ' + o.anzahl + '×</strong> ' + esc(kurz(karte ? karte.text : '', 70)) + '</button></li>';
        }).join('') + '</ol></div>';
    }).join('');
    inhalt.className = 'l-inhalt l-bahnen';
    inhalt.style.setProperty('--spalten', UEBUNGEN.length + 1);
    inhalt.innerHTML = spaltenHtml + zielHtml +
      (oftBloecke ? '<section class="l-karte l-oft-leiste"><h2>Oft falsch beim ersten Versuch <span class="l-klein">– antippen zum Besprechen</span></h2>' +
        '<div class="l-oft-raster">' + oftBloecke + '</div></section>' : '');
    Array.prototype.forEach.call(inhalt.querySelectorAll('.l-oft-knopf'), function (b) {
      b.addEventListener('click', function () {
        besprechen(b.getAttribute('data-uebung'), Number(b.getAttribute('data-index')));
      });
    });
    Array.prototype.forEach.call(inhalt.querySelectorAll('.l-name-knopf'), function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute('data-name'), schon = gesperrt(name);
        if (!window.confirm(schon ? '„' + name + '“ darf wieder eine Medaille bekommen?' : '„' + name + '“ bekommt keine Medaille (⛔)?')) return;
        sperren = ladeSperren();
        if (schon) delete sperren[nameSchl(name)]; else sperren[nameSchl(name)] = Date.now();
        speichereSperren(sperren);
        if (letzterStand) zeichne(letzterStand);
      });
    });
    Array.prototype.forEach.call(inhalt.querySelectorAll('.l-weg'), function (b) {
      b.addEventListener('click', function () {
        if (!window.confirm('„' + b.getAttribute('data-name') + '“ von der Liste entfernen?')) return;
        sende('/entfernen', { id: b.getAttribute('data-id') }).then(hole, hole);
      });
    });
  }

  // ---------- Siegerehrung: Treppchen, Plätze nacheinander aufdecken ----------
  // Stand beim Öffnen wird festgehalten (die Reihenfolge ändert sich während der Ehrung nicht).
  var sieger = null;
  function siegerehrung() {
    var liste = zielListe.filter(function (z) { return !z.klick && !z.gesperrt; }).slice(0, 4);
    sieger = { liste: liste, offen: liste.length, el: document.createElement('div') };
    var el = sieger.el;
    el.className = 'l-sieger';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Siegerehrung');
    var stufe = function (platz) {
      var z = liste[platz - 1];
      if (!z) return '<div class="l-stufe l-stufe-' + platz + ' l-stufe-leer"><div class="l-block">' + platz + '</div></div>';
      return '<div class="l-stufe l-stufe-' + platz + ' l-verdeckt" data-platz="' + platz + '">' +
        '<div class="l-person"><span class="l-s-preis" aria-hidden="true">' + PREISE[platz - 1] + '</span>' +
        '<span class="l-s-name">' + esc(z.p.name) + '</span><span class="l-s-um">' + (z.um ? hhmm(z.um) + ' Uhr' : '') + '</span>' +
        '<span class="l-s-frage" aria-hidden="true">?</span></div><div class="l-block">' + platz + '</div></div>';
    };
    var vierter = liste[3] ? '<p class="l-vierter l-verdeckt" data-platz="4"><span class="l-s-frage" aria-hidden="true">Platz 4: ?</span>' +
      '<span class="l-s-inhalt">4. ' + PREISE[3] + ' ' + esc(liste[3].p.name) + (liste[3].um ? ' · ' + hhmm(liste[3].um) + ' Uhr' : '') + '</span></p>' : '';
    el.innerHTML = '<div class="l-b-kopf"><span>Siegerehrung · ' + esc(document.title.replace(/ · Fortschritt$/, '')) + '</span>' +
      '<button type="button" class="l-knopf l-zweit" id="l-s-zu">Schließen</button></div>' +
      (liste.length ? '<div class="l-podest">' + stufe(2) + stufe(1) + stufe(3) + '</div>' + vierter +
        '<div class="l-b-leiste l-s-leiste"><button type="button" class="l-knopf" id="l-s-weiter"></button></div>'
        : '<p class="l-s-leer">Noch ist niemand mit allem fertig.</p>') +
      '<canvas class="l-konfetti" aria-hidden="true"></canvas>';
    document.body.appendChild(el);
    document.getElementById('l-s-zu').addEventListener('click', siegerZu);
    var w = document.getElementById('l-s-weiter');
    if (w) w.addEventListener('click', aufdecken);
    document.addEventListener('keydown', siegerTasten);
    beschrifte();
    (w || document.getElementById('l-s-zu')).focus();
  }
  function beschrifte() {
    var w = document.getElementById('l-s-weiter');
    if (!w) return;
    if (sieger.offen > 0) w.textContent = 'Platz ' + sieger.offen + ' aufdecken';
    else w.hidden = true;
  }
  function aufdecken() {
    if (!sieger || sieger.offen < 1) return;
    var t = sieger.el.querySelector('[data-platz="' + sieger.offen + '"]');
    if (t) t.classList.remove('l-verdeckt');
    if (sieger.offen === 1) konfetti(sieger.el.querySelector('.l-konfetti'));
    sieger.offen--;
    beschrifte();
  }
  function siegerZu() {
    if (!sieger) return;
    document.removeEventListener('keydown', siegerTasten);
    if (sieger.el.parentNode) sieger.el.parentNode.removeChild(sieger.el);
    sieger = null;
  }
  function siegerTasten(ev) {
    if (ev.key === 'Escape') siegerZu();
    else if (ev.key === ' ' || ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === 'PageDown') { ev.preventDefault(); aufdecken(); }
  }
  function konfetti(c) {
    if (!c || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var ctx = c.getContext && c.getContext('2d');
    if (!ctx) return;
    c.width = c.clientWidth; c.height = c.clientHeight;
    var farben = ['#1B6E35', '#3F6C72', '#D98B00', '#C62828', '#F2C14E', '#25434B'];
    var teile = [];
    for (var i = 0; i < 160; i++) {
      teile.push({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5, vx: (Math.random() - 0.5) * 4,
        vy: 2 + Math.random() * 4, r: 4 + Math.random() * 6, f: farben[i % farben.length], w: Math.random() * 6 });
    }
    var start = Date.now();
    (function schritt() {
      if (!sieger || !c.isConnected) return;
      ctx.clearRect(0, 0, c.width, c.height);
      teile.forEach(function (t) {
        t.x += t.vx; t.y += t.vy; t.w += 0.1;
        ctx.fillStyle = t.f;
        ctx.fillRect(t.x, t.y, t.r, t.r * (0.4 + 0.6 * Math.abs(Math.sin(t.w))));
      });
      if (Date.now() - start < 4500) window.requestAnimationFrame(schritt); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  // ---------- Besprechen: eine Karte groß auf dem Beamer ----------
  // Zeigt die Aussage und bei den falschen Antworten, wie viele sie zuerst gewählt haben.
  // Die richtige Antwort bleibt verdeckt, bis „Auflösen“ geklickt wird. Keine Namen.
  var ansicht = null;
  function besprechen(uid, index) {
    var liste = (fehlerJeUebung[uid] || []).slice();
    if (!liste.length) return;
    index = Math.max(0, Math.min(index, liste.length - 1));
    var U = INHALTE[uid];
    var o = liste[index];
    var k = U.karten.filter(function (x) { return x.nummer === o.nr; })[0];
    if (!k) return;
    var richtige = Array.isArray(k.richtig) ? k.richtig : [k.richtig];
    if (!ansicht) {
      ansicht = document.createElement('div');
      ansicht.className = 'l-besprechen';
      ansicht.setAttribute('role', 'dialog');
      ansicht.setAttribute('aria-modal', 'true');
      document.body.appendChild(ansicht);
      document.addEventListener('keydown', tasten);
    }
    ansicht.setAttribute('data-uebung', uid);
    ansicht.setAttribute('data-index', index);
    var knoepfe = U.knoepfe.map(function (b) {
      var n = o.wahl[b.kuerzel] || 0;
      var istRichtig = richtige.indexOf(b.kuerzel) >= 0;
      return '<div class="l-b-antwort' + (istRichtig ? ' l-b-loesung' : '') + (n ? ' l-b-gewaehlt' : '') + '">' +
        '<span class="l-b-text">' + esc(b.text) + '</span>' +
        '<span class="l-b-zahl">' + (n ? n + '× zuerst gewählt' : '') + '</span></div>';
    }).join('');
    // zweiter Schritt (z. B. Bedürfnis aus STAPEL): Fehler sind als "B" + Kürzel gespeichert
    var Z2 = U.zweiterSchritt;
    var knoepfe2 = '';
    if (Z2) {
      var bedarf = Array.isArray(k.bedarf) ? k.bedarf : [k.bedarf];
      knoepfe2 = '<p class="l-b-schritt">' + esc(Z2.frage) + '</p><div class="l-b-knoepfe l-b-knoepfe-2">' + Z2.knoepfe.map(function (b) {
        var n = o.wahl['B' + b.kuerzel] || 0;
        var istRichtig = bedarf.indexOf(b.kuerzel) >= 0;
        return '<div class="l-b-antwort' + (istRichtig ? ' l-b-loesung' : '') + (n ? ' l-b-gewaehlt' : '') + '">' +
          '<span class="l-b-text">' + esc(b.kuerzel + ' – ' + b.text) + '</span>' +
          '<span class="l-b-zahl">' + (n ? n + '× zuerst gewählt' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    var gewaehlt = U.knoepfe.filter(function (b) { return o.wahl[b.kuerzel]; });
    var frage = gewaehlt.length === 1 ? 'Was spricht für „' + gewaehlt[0].text + '“ – und was dagegen?' :
      'Was spricht für die gewählten Antworten – und was dagegen?';
    var erklaerung = typeof k.erklaerung === 'object' ? (k.erklaerung[richtige[0]] || '') : (k.erklaerung || '');
    ansicht.innerHTML = '<div class="l-b-kopf"><span>' + esc(U.titel) + ' · Karte ' + o.nr + ' · beim ersten Versuch ' +
      o.anzahl + '× falsch</span><button type="button" class="l-knopf l-zweit" id="l-b-zu">Schließen</button></div>' +
      '<p class="l-b-aussage">' + esc(k.text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') + '</p>' +
      '<div class="l-b-knoepfe">' + knoepfe + '</div>' + knoepfe2 +
      '<p class="l-b-frage">' + esc(frage) + '</p>' +
      '<div class="l-b-erklaerung" hidden><strong>✓ Lösung:</strong> ' +
      esc(erklaerung).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') + '</div>' +
      '<div class="l-b-leiste">' +
      '<button type="button" class="l-knopf" id="l-b-auf">Auflösen</button>' +
      (index > 0 ? '<button type="button" class="l-knopf l-zweit" id="l-b-zurueck">← Vorherige Karte</button>' : '') +
      (index < liste.length - 1 ? '<button type="button" class="l-knopf l-zweit" id="l-b-weiter">Nächste Karte →</button>' : '') +
      '</div>';
    document.getElementById('l-b-zu').addEventListener('click', schliesse);
    document.getElementById('l-b-auf').addEventListener('click', aufloesen);
    var z = document.getElementById('l-b-zurueck'), w = document.getElementById('l-b-weiter');
    if (z) z.addEventListener('click', function () { besprechen(uid, index - 1); });
    if (w) w.addEventListener('click', function () { besprechen(uid, index + 1); });
    document.getElementById('l-b-auf').focus();
  }
  function aufloesen() {
    if (!ansicht) return;
    ansicht.classList.add('l-aufgeloest');
    ansicht.querySelector('.l-b-erklaerung').hidden = false;
    ansicht.querySelector('.l-b-frage').hidden = true;
    var b = document.getElementById('l-b-auf');
    if (b) b.hidden = true;
  }
  function schliesse() {
    if (!ansicht) return;
    document.removeEventListener('keydown', tasten);
    ansicht.parentNode.removeChild(ansicht);
    ansicht = null;
  }
  function tasten(ev) {
    if (!ansicht) return;
    var uid = ansicht.getAttribute('data-uebung'), i = Number(ansicht.getAttribute('data-index'));
    if (ev.key === 'Escape') schliesse();
    else if (ev.key === 'ArrowRight' && document.getElementById('l-b-weiter')) besprechen(uid, i + 1);
    else if (ev.key === 'ArrowLeft' && document.getElementById('l-b-zurueck')) besprechen(uid, i - 1);
  }

  function zeichneFuss() {
    fuss.innerHTML = '<button type="button" class="l-knopf" id="l-sieger"><span aria-hidden="true">🏆</span> Siegerehrung</button> ' +
      '<button type="button" class="l-knopf l-zweit" id="l-leeren">Liste leeren (neue Stunde)</button> ' +
      '<button type="button" class="l-knopf l-zweit" id="l-schluessel">Schlüssel ändern</button>' +
      '<p class="l-hinweis">Namen und Fortschritt werden nach spätestens 12 Stunden automatisch gelöscht. ' +
      'Jeder Name steht nur bei der Übung, an der die Person gerade arbeitet. ⚠ = fertig, aber beim ersten Versuch zu oft falsch (durchgeklickt?). 🥇 🥈 🥉 👍 = Platz 1 bis 4 im Ziel (nicht bei ⚠) · Namen im Ziel antippen = ⛔ keine Medaille (z. B. zu früh gescannt).</p>';
    document.getElementById('l-sieger').addEventListener('click', siegerehrung);
    document.getElementById('l-leeren').addEventListener('click', function () {
      if (!window.confirm('Alle Namen und Fortschritte für dieses Arbeitsblatt löschen?')) return;
      sperren = {};
      speichereSperren(sperren);
      sende('/leeren').then(hole, hole);
    });
    document.getElementById('l-schluessel').addEventListener('click', function () {
      var l = lokal();
      try { if (l) l.removeItem(SCHLUESSEL_SPEICHER); } catch (e) { /* egal */ }
      schluessel = null;
      frageSchluessel();
    });
  }

  function stoppe() { if (timer) { clearInterval(timer); timer = null; } }
  function starte() {
    stoppe();
    inhalt.innerHTML = '<p class="l-leer">Lade …</p>';
    zeichneFuss();
    hole();
    timer = setInterval(hole, SEKUNDEN * 1000);
  }

  if (!SERVER) {
    inhalt.innerHTML = '<section class="l-karte l-schmal"><h2>Noch nicht eingerichtet</h2>' +
      '<p>Tragen Sie in <code>docs/einstellungen.js</code> bei <code>serverAdresse</code> die Adresse Ihres Cloudflare-Workers ein ' +
      '(siehe README, Abschnitt „Fortschrittsanzeige einrichten“).</p></section>';
    return;
  }
  schluessel = leseSchluessel();
  if (schluessel) starte(); else frageSchluessel();
  window.addEventListener('hashchange', function () {
    if (!/k=/.test(location.hash)) return;
    schluessel = leseSchluessel();
    starte();
  });
})();
