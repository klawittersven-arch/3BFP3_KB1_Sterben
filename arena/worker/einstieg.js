/* KB I (3BFP3) · Einstieg zum AB „Sterbephasen nach Kübler-Ross“ – Durable Object „EinstiegRaum“.
 * Think-Pair-Share mit den fünf Fabel-Bildern („Der Tod und der Sterbende“): Jede Person bringt die Bilder am Handy
 * in ihre Reihenfolge (In welcher Reihenfolge erlebt ein Mensch diese Gefühle?). Der Beamer zeigt zuerst nur, wer
 * abgegeben hat, dann die Verteilung der Klasse und zum Schluss den Vergleich mit dem Modell von Kübler-Ross.
 * Ein Raum je Klasse und Tag (kein Raumcode), nach 16 Stunden wird alles gelöscht. Lehrkraft-Funktionen ohne Kennwort.
 *   GET  /api/einstieg/stand?klasse=…[&name=…]   Stand (Beamer alles, Handy nur Phase + eigene Reihenfolge)
 *   POST /api/einstieg/anmelden?klasse=…        { vorname, initial, geraet, bestaetigt }
 *   POST /api/einstieg/abgabe?klasse=…          { name, geraet, reihenfolge: [5 Bildnummern] }
 *   POST /api/einstieg/lehrer?klasse=…          { aktion: 'sammeln'|'ergebnis'|'aufloesen'|'leeren'|'entfernen', name } */
import { DurableObject } from 'cloudflare:workers';
import { normalisiereName } from './arena.js';

/* Interne Bildnummern (angezeigt werden Buchstaben wie auf den Folien, siehe public/einstieg/js/gemeinsam.js):
 * 1 = V bittet um Zeit · 2 = Z ruhig · 3 = W Wut · 4 = D traurig · 5 = N wehrt ab. Kübler-Ross: N – W – V – D – Z */
export const KUEBLER_ROSS = [5, 3, 1, 4, 2];
export const PHASEN = ['1. Nicht-Wahrhaben-Wollen', '2. Wut', '3. Verhandeln', '4. Depression', '5. Zustimmung'];
const MAX_PERSONEN = 60;
const AKTION_PHASE = { sammeln: 'sammeln', ergebnis: 'ergebnis', aufloesen: 'aufgeloest' };

export function gueltigeReihenfolge(r) {
  return Array.isArray(r) && r.length === 5 && r.every((n) => Number.isInteger(n) && n >= 1 && n <= 5) && new Set(r).size === 5;
}

/** Auswertung für den Beamer: je Platz die Bilder mit Anzahl, häufigste Reihenfolgen, Treffer mit Kübler-Ross. */
export function auswertung(reihenfolgen) {
  const plaetze = [0, 1, 2, 3, 4].map((p) => {
    const zahl = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of reihenfolgen) zahl[r[p]]++;
    return Object.entries(zahl).map(([bild, anzahl]) => ({ bild: +bild, anzahl })).sort((a, b) => b.anzahl - a.anzahl || a.bild - b.bild);
  });
  const haeufig = new Map();
  for (const r of reihenfolgen) { const k = r.join('-'); haeufig.set(k, (haeufig.get(k) || 0) + 1); }
  const reihen = [...haeufig.entries()].map(([k, anzahl]) => ({ reihenfolge: k.split('-').map(Number), anzahl }))
    .sort((a, b) => b.anzahl - a.anzahl || a.reihenfolge.join('').localeCompare(b.reihenfolge.join('')));
  const kr = KUEBLER_ROSS.join('-');
  return {
    anzahl: reihenfolgen.length,
    plaetze,
    reihen: reihen.slice(0, 5),
    verschiedene: reihen.length,
    wieKueblerRoss: haeufig.get(kr) || 0,
  };
}

function antwort(daten, status = 200) {
  return new Response(JSON.stringify(daten), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}

export class EinstiegRaum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.d = null;
  }

  async daten() {
    if (!this.d) this.d = (await this.ctx.storage.get('d')) || { phase: 'sammeln', personen: {} };
    return this.d;
  }

  async speichern() {
    await this.ctx.storage.put('d', this.d);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 16 * 3600 * 1000);
  }

  async alarm() {
    // Nach 16 Stunden: alles löschen (ein Raum gilt nur für einen Tag)
    await this.ctx.storage.deleteAll();
    this.d = null;
  }

  standBeamer(d) {
    const personen = Object.entries(d.personen).map(([name, p]) => ({ name, fertig: !!p.reihenfolge, seit: p.zeit || 0 }))
      .sort((a, b) => (a.seit || Infinity) - (b.seit || Infinity) || a.name.localeCompare(b.name, 'de'));
    const out = { phase: d.phase, personen, abgegeben: personen.filter((p) => p.fertig).length };
    if (d.phase !== 'sammeln') {
      const liste = Object.entries(d.personen).filter(([, p]) => p.reihenfolge);
      out.auswertung = auswertung(liste.map(([, p]) => p.reihenfolge));
      out.reihenfolgen = liste.map(([name, p]) => ({ name, reihenfolge: p.reihenfolge })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    }
    if (d.phase === 'aufgeloest') out.kueblerRoss = { reihenfolge: KUEBLER_ROSS, phasen: PHASEN };
    return out;
  }

  standHandy(d, name) {
    const p = d.personen[name];
    const out = { phase: d.phase, bekannt: !!p, meine: p ? p.reihenfolge || null : null };
    if (d.phase === 'aufgeloest') out.kueblerRoss = { reihenfolge: KUEBLER_ROSS, phasen: PHASEN };
    return out;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const aktion = url.pathname.replace(/\/+$/, '').split('/').pop();
    const d = await this.daten();

    if (request.method === 'GET' && aktion === 'stand') {
      const name = url.searchParams.get('name');
      return antwort(name ? this.standHandy(d, name) : this.standBeamer(d));
    }
    if (request.method !== 'POST') return antwort({ fehler: 'nicht erlaubt' }, 405);
    let b;
    try { b = await request.json(); } catch (e) { return antwort({ fehler: 'ungültige Daten' }, 400); }
    if (!b || typeof b !== 'object') return antwort({ fehler: 'ungültige Daten' }, 400);

    if (aktion === 'anmelden') {
      const name = normalisiereName(b.vorname, b.initial);
      if (!name) return antwort({ fehler: 'name' }, 400);
      const geraet = typeof b.geraet === 'string' ? b.geraet.slice(0, 40) : '';
      const p = d.personen[name];
      if (p && p.geraet !== geraet && !b.bestaetigt) return antwort({ konflikt: true, name });
      if (!p && Object.keys(d.personen).length >= MAX_PERSONEN) return antwort({ fehler: 'voll' }, 409);
      if (p) p.geraet = geraet;
      else d.personen[name] = { geraet, reihenfolge: null, zeit: 0 };
      await this.speichern();
      return antwort({ ok: true, name, ...this.standHandy(d, name) });
    }

    if (aktion === 'abgabe') {
      const p = d.personen[b.name];
      if (!p) return antwort({ fehler: 'unbekannt' }, 404);
      if (p.geraet !== b.geraet) return antwort({ fehler: 'geraet' }, 409);
      if (d.phase !== 'sammeln') return antwort({ fehler: 'gesperrt', ...this.standHandy(d, b.name) }, 409);
      if (!gueltigeReihenfolge(b.reihenfolge)) return antwort({ fehler: 'reihenfolge' }, 400);
      p.reihenfolge = b.reihenfolge.slice();
      p.zeit = p.zeit || Date.now();
      await this.speichern();
      return antwort({ ok: true, ...this.standHandy(d, b.name) });
    }

    if (aktion === 'lehrer') {
      if (Object.hasOwn(AKTION_PHASE, b.aktion)) d.phase = AKTION_PHASE[b.aktion];
      else if (b.aktion === 'leeren') { d.personen = {}; d.phase = 'sammeln'; }
      else if (b.aktion === 'entfernen' && typeof b.name === 'string') delete d.personen[b.name];
      else return antwort({ fehler: 'aktion' }, 400);
      await this.speichern();
      return antwort(this.standBeamer(d));
    }
    return antwort({ fehler: 'nicht gefunden' }, 404);
  }
}
