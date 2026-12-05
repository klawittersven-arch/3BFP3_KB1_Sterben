// KOPIE von 3BFP3_KB1_Parkinson/server/src/logik.js (Logik des gemeinsamen Workers) – nur für die Tests. Bei Änderungen dort hier neu kopieren.
// Reine Logik (ohne Cloudflare-Abhängigkeiten) – so lässt sie sich auch lokal mit Node testen.
//
// Aufbau der Daten eines Raums (Version 2):
//   { v: 2,
//     personen: { "<name klein>": { id, name, t, geraete: [Kennung, …], uebungen: { <uebung>: { geloest, gesamt, erster, falsch, t, fertig? } } } },
//     geraete:  { <Kennung>: "<name klein>" } }
//
// Warum nach Namen und nicht nach Gerät?
//  - Öffnet jemand eine Übung in einem zweiten Browser (z. B. Mini-Browser einer Scanner-App) oder speichert der
//    Browser gar nichts, bekommt das Handy eine neue Kennung. Früher entstand dann ein zweiter Eintrag mit demselben
//    Namen. Jetzt landet alles beim selben Namen.
//  - Der Stand einer Übung geht nie zurück: Wer fertig war und den QR-Code noch einmal scannt (neuer Tab, 0 von 10),
//    bleibt am Beamer fertig. (Neustarts nach „keine Herzen mehr“ werden so ebenfalls nicht angezeigt.)
//  - Gleicher Vorname: Wer nur den Vornamen eingibt, den es im Raum schon gibt, wird gefragt, ob er das ist –
//    sonst muss er den ersten Buchstaben des Nachnamens ergänzen (Antwort 409 mit „konflikt“).

export const AUFBEWAHRUNG_MS = 12 * 60 * 60 * 1000; // nach 12 Stunden ohne Aktivität löschen
export const MAX_PERSONEN = 120;
export const MAX_UEBUNGEN = 12;
export const MAX_GERAETE_JE_PERSON = 10;

const RAUM = /^[a-z0-9-]{1,20}$/;
const UEBUNG = /^[a-z0-9]{1,12}$/;
const GERAET = /^[a-f0-9]{16,64}$/;
// Vorname allein („Lena“, „Anna-Lena“) oder mit Kürzel des Nachnamens („Lena K.“, „Lena Ka.“)
const NAME = /^\p{L}[\p{L}' -]{0,22}\p{L}\.?$/u;
const VORNAME = /^\p{L}[\p{L}' -]*\p{L}$/u; // mindestens 2 Buchstaben
const FALSCH = /^\d{1,3}-[A-Z]{1,6}$/; // Kartennummer und zuerst gewählte falsche Antwort, z. B. "2-F"

function ganzzahl(x, min, max) {
  return Number.isInteger(x) && x >= min && x <= max;
}

export function pruefeRaum(raum) {
  return typeof raum === 'string' && RAUM.test(raum);
}

// Name zerlegen: Schlüssel (klein), Vorname (klein) und – falls vorhanden – Kürzel des Nachnamens
export function nameTeile(name) {
  const schl = String(name).replace(/\s+/g, ' ').trim().toLocaleLowerCase('de');
  const m = schl.match(/^(.+) (\p{L}{1,2})\.$/u);
  return m ? { schl, vorname: m[1], kuerzel: m[2] } : { schl, vorname: schl.replace(/\.$/, ''), kuerzel: '' };
}

// Prüft einen Fortschritts-Eintrag vom Handy. Gibt { fehler } oder { eintrag } zurück.
export function pruefeEintrag(d) {
  if (!d || typeof d !== 'object') return { fehler: 'keine Daten' };
  if (!pruefeRaum(d.raum)) return { fehler: 'raum' };
  if (typeof d.uebung !== 'string' || !UEBUNG.test(d.uebung)) return { fehler: 'uebung' };
  if (typeof d.geraet !== 'string' || !GERAET.test(d.geraet)) return { fehler: 'geraet' };
  const name = typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim() : '';
  if (name.length < 2 || name.length > 24 || !NAME.test(name) || !VORNAME.test(nameTeile(name).vorname)) return { fehler: 'name' };
  if (!ganzzahl(d.gesamt, 1, 100) || !ganzzahl(d.geloest, 0, d.gesamt) || !ganzzahl(d.erster, 0, d.gesamt)) {
    return { fehler: 'zahlen' };
  }
  const falsch = Array.isArray(d.falsch) ? d.falsch : [];
  if (falsch.length > 50 || !falsch.every((x) => typeof x === 'string' && FALSCH.test(x))) return { fehler: 'falsch' };
  return {
    eintrag: {
      raum: d.raum, uebung: d.uebung, geraet: d.geraet, name,
      geloest: d.geloest, gesamt: d.gesamt, erster: d.erster, falsch: [...new Set(falsch)],
      // neue Handys (v ≥ 2) können Rückfragen zum Namen beantworten; ältere nicht (siehe eintragen)
      v: Number.isInteger(d.v) ? d.v : 1,
      bestaetigt: d.bestaetigt === true
    }
  };
}

// Alte Daten (ein Eintrag je Gerät) in den neuen Aufbau übernehmen – gleiche Namen werden zusammengeführt.
export function umbauen(alt) {
  if (alt && alt.v === 2 && alt.personen && alt.geraete) return alt;
  const neu = { v: 2, personen: {}, geraete: {} };
  for (const [g, p] of Object.entries(alt || {})) {
    if (!p || typeof p.name !== 'string' || !p.uebungen) continue;
    const { schl } = nameTeile(p.name);
    let ziel = neu.personen[schl];
    if (!ziel) ziel = neu.personen[schl] = { id: p.id, name: p.name, t: p.t, geraete: [], uebungen: {} };
    ziel.t = Math.max(ziel.t || 0, p.t || 0);
    for (const [u, s] of Object.entries(p.uebungen)) ziel.uebungen[u] = besser(ziel.uebungen[u], s);
    if (GERAET.test(g)) { ziel.geraete.push(g); neu.geraete[g] = schl; }
  }
  return neu;
}

export function leer() { return { v: 2, personen: {}, geraete: {} }; }

// Stand einer Übung zusammenführen: Der höhere Stand gewinnt (bei Gleichstand der neue),
// falsche erste Versuche werden gesammelt. So geht „fertig“ nie verloren.
// „fertig“ = Zeitpunkt, an dem die Übung zum ersten Mal ganz gelöst war (für die Reihenfolge am Beamer);
// er bleibt, auch wenn später noch Meldungen kommen.
export function besser(alt, neu) {
  const falsch = [...new Set([...((alt && alt.falsch) || []), ...(neu.falsch || [])])].slice(0, 50);
  const nimmNeu = !alt || neu.gesamt !== alt.gesamt || neu.geloest >= alt.geloest;
  const basis = nimmNeu ? neu : alt;
  const e = { geloest: basis.geloest, gesamt: basis.gesamt, erster: basis.erster, falsch, t: Math.max((alt && alt.t) || 0, neu.t || 0) };
  if (e.geloest >= e.gesamt) {
    const frueher = alt && alt.gesamt === e.gesamt && alt.geloest >= alt.gesamt ? (alt.fertig || alt.t) : 0;
    e.fertig = frueher || (nimmNeu ? neu.fertig || neu.t : alt.t) || e.t;
  }
  return e;
}

// Entfernt Einträge, die älter als die Aufbewahrungszeit sind. Gibt true zurück, wenn sich etwas geändert hat.
export function aufraeumen(daten, jetzt) {
  let geaendert = false;
  for (const [schl, p] of Object.entries(daten.personen)) {
    if (!p || jetzt - p.t > AUFBEWAHRUNG_MS) { delete daten.personen[schl]; geaendert = true; }
  }
  for (const [g, schl] of Object.entries(daten.geraete)) {
    if (!daten.personen[schl]) { delete daten.geraete[g]; geaendert = true; }
  }
  return geaendert;
}

// Gerät von seiner bisherigen Person lösen. Hatte diese Person kein anderes Gerät, wird ihr Stand
// in die neue Person übernommen und der alte Name gelöscht (z. B. Tippfehler im Namen korrigiert).
function loese(daten, g, neuSchl) {
  const altSchl = daten.geraete[g];
  if (!altSchl || altSchl === neuSchl) return;
  const alt = daten.personen[altSchl];
  delete daten.geraete[g];
  if (!alt) return;
  alt.geraete = alt.geraete.filter((x) => x !== g);
  if (alt.geraete.length === 0) {
    const ziel = daten.personen[neuSchl];
    if (ziel) for (const [u, s] of Object.entries(alt.uebungen)) ziel.uebungen[u] = besser(ziel.uebungen[u], s);
    delete daten.personen[altSchl];
  }
}

function verknuepfe(daten, g, schl) {
  const p = daten.personen[schl];
  if (!p.geraete.includes(g)) p.geraete.push(g);
  while (p.geraete.length > MAX_GERAETE_JE_PERSON) delete daten.geraete[p.geraete.shift()];
  daten.geraete[g] = schl;
}

// Trägt einen geprüften Eintrag ein. kurzId() liefert eine zufällige Kennung für die Lehreransicht.
// Rückgabe: { ok: true } · { konflikt: { art, namen } } · { voll: true }
export function eintragen(daten, e, jetzt, kurzId) {
  const { schl, vorname, kuerzel } = nameTeile(e.name);
  const bisher = daten.geraete[e.geraet];
  let p = daten.personen[schl];

  if (bisher !== schl) {
    // eigene bisherige Person zählt nicht als „schon vergeben“ (Name geändert)
    if (p) {
      // Gleicher Name auf einem anderen Gerät: Ist das dieselbe Person (zweiter Browser) – oder jemand anderes?
      // Ältere Handys (v1) verlangen immer den Nachnamen-Buchstaben → gleicher Name = dieselbe Person.
      if (!e.bestaetigt && e.v >= 2) return { konflikt: { art: 'gleich', namen: [p.name] } };
    } else {
      if (!kuerzel) {
        // Nur Vorname: Gibt es den Vornamen schon (mit Nachnamen-Buchstaben)? Dann nachfragen.
        const gleiche = Object.entries(daten.personen)
          .filter(([s, x]) => s !== bisher && nameTeile(x.name).vorname === vorname)
          .map(([, x]) => x.name).sort();
        if (gleiche.length) return { konflikt: { art: 'vorname', namen: gleiche.slice(0, 6) } };
      }
      if (Object.keys(daten.personen).length >= MAX_PERSONEN) return { voll: true };
      p = daten.personen[schl] = { id: kurzId(), name: e.name, t: jetzt, geraete: [], uebungen: {} };
    }
    if (!p.uebungen[e.uebung] && Object.keys(p.uebungen).length >= MAX_UEBUNGEN) return { voll: true };
    loese(daten, e.geraet, schl);
    verknuepfe(daten, e.geraet, schl);
  }
  if (!p.uebungen[e.uebung] && Object.keys(p.uebungen).length >= MAX_UEBUNGEN) return { voll: true };
  p.name = e.name;
  p.t = jetzt;
  p.uebungen[e.uebung] = besser(p.uebungen[e.uebung],
    { geloest: e.geloest, gesamt: e.gesamt, erster: e.erster, falsch: e.falsch, t: jetzt });
  return { ok: true };
}

// Stand für die Lehreransicht – ohne Geräte-Kennungen der Handys.
export function stand(daten, jetzt) {
  return {
    jetzt,
    eintraege: Object.values(daten.personen).map((p) => ({ id: p.id, name: p.name, t: p.t, uebungen: p.uebungen }))
  };
}

export function entfernen(daten, id) {
  for (const [schl, p] of Object.entries(daten.personen)) {
    if (p.id === id) {
      for (const g of p.geraete) delete daten.geraete[g];
      delete daten.personen[schl];
      return true;
    }
  }
  return false;
}

// Vergleich in konstanter Zeit (für den Lehrer-Schlüssel)
export function gleich(a, b) {
  a = String(a || ''); b = String(b || '');
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}
