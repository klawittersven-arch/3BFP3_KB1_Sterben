/* KB I (3BFP3) · Arena zum AB „Sterbephasen nach Kübler-Ross“ – Durable Object „ArenaRaum“.
 * Übernommen aus der Krisen-Arena (Repository 3BFP2_ETH_Krise); statt des Code-Schlosses kommt eine Zuordnungsübung.
 * Eine Arena je Klasse und Tag (kein Raumcode). Ablauf:
 *   Handy: Vorname + Klasse → Zuordnung (7 Sätze von Sterbenden je einer Sterbephase zuordnen, 2 Herzen) → Überraschung →
 *   Übung (Zielscheibe) → Lobby. Der Server prüft jede Antwort (Daten: public/ab2/js/karten.js).
 *   Sobald 2 oder mehr in der Lobby sind: Countdown, dann Maps mit höchstens 4 Panzern (mehrere gleichzeitig).
 *   Eine Runde dauert 60 s (Geschossregen ab 50 s). Wer stirbt, geht zurück in die Lobby; am Ende auch der Gewinner (+1 Sieg).
 *   Beamer: erst Stand der Zuordnung und häufige Fehler, dann Bestenliste nach Siegen, ⛔ keine Medaille, entfernen,
 *   „Spiel beenden“ → Siegerehrung, „Liste leeren“.
 * „schloss“ heißt hier: die Zuordnung ist geschafft (der Name blieb aus der Krisen-Arena, damit der Spielteil unverändert bleibt).
 * Der Server rechnet das Spiel nicht selbst (wie KBS-Cannonhill): Er gibt den Takt vor (20/s) und verteilt die Eingaben;
 * jedes Handy einer Map rechnet die Partie bit-genau gleich und meldet das Ergebnis. Spielkern: KBS-Cannonhill (Dirk Plate).
 *
 * Warteraum (seit 15.12.2026): Nach der Überraschung tippt die Person auf „Los“ – das Handy meldet „tutorial“ und sie ist
 * sofort in der Lobby. Während sie wartet, schießt sie auf dem Handy auf Zielscheiben (läuft nur dort, ohne Server-Takt).
 * Startet eine Runde, holt der Server sie direkt aus der Zielscheibe ins Spiel. (Vorher kam man erst nach einem Treffer
 * in die Lobby – in der 3BFP3/1 blieben so 8 von 11 in der Übung hängen.) Ab 2 Wartenden: 15 s auf weitere warten (bei 4 nur noch 5 s).
 * CPU: Wer 30 s allein in der Lobby wartet, spielt gegen einen einfachen Computergegner „CPU“
 * (gesteuert vom eigenen Handy, erscheint nicht in der Bestenliste). Kommt währenddessen jemand in die Lobby,
 * wird die CPU-Runde abgebrochen (Nachricht „abbruch“) – dann spielen die beiden gegeneinander.
 * Beamer „▶ Alle in die Arena“ (Nachricht „start“): alle Wartenden, wer gegen die CPU spielt und wer noch auf der
 * Überraschungsseite ist, kommen sofort auf Maps (je höchstens 4); allein → gegen die CPU. Die Automatik bleibt.
 *
 * Testversion (klasse=test): eigene Arena mit Computergegnern („Bot …“). Eine Person reicht für eine Runde; die Maps werden
 * mit Bots auf 4 aufgefüllt. Die Bots steuert das Handy der ersten echten Person der Map („Lenker“, public/ab2/js/bots.js). */
import { DurableObject } from 'cloudflare:workers';
import { KARTEN, KARTE, HERZEN, PAUSE_MS, mische } from '../public/ab2/js/karten.js';

const TAKT_MS = 50;              // 20 Takte pro Sekunde
const VORLAUF_MS = 2500;         // Laden und Aufbauen vor dem ersten Takt
const NACHLAUF_TAKTE = 60;       // nach dem Ergebnis noch 3 s (Explosionen ausklingen lassen)
const MAX_JE_MAP = 4;
const MAX_SPIELER = 60;
const MAX_EINGABEN_PRO_TAKT = 4;
export const ZEITEN = {          // (Tests ändern das)
  sammelnMs: 15000,   // ab 2 Wartenden so lange auf eine 3. und 4. Person warten
  vollMs: 5000,       // sind 4 da (eine volle Map), startet es spätestens nach 5 s; so auch in der Testversion
  cpuWartenMs: 30000, // so lange allein in der Lobby → Runde gegen „CPU“
};
const BOT_NAMEN = ['Bot Ada', 'Bot Ben', 'Bot Cem', 'Bot Dora', 'Bot Emil', 'Bot Fiona', 'Bot Gül', 'Bot Hugo', 'Bot Ida', 'Bot Jan', 'Bot Kira', 'Bot Leo'];
export const OPTIONEN = { alleWaffen: false, wind: false, wetter: false, suddenDeath: 50, ende: 60 };

/* Zuordnung: jede Person bekommt die 7 Karten in eigener, zufälliger Reihenfolge. */
export function neueZuordnung(zufall = Math.random) {
  return { reihe: mische(KARTEN.map((k) => k.id), zufall), pos: 0, herzen: HERZEN, pauseBis: 0 };
}

/** Eine Antwort prüfen (verändert zu). Ergebnis: { gueltig, richtig, fertig, neuStart }. */
export function antwortPruefen(zu, karte, phase, jetzt = Date.now(), zufall = Math.random) {
  if (!zu || jetzt < zu.pauseBis || karte !== zu.reihe[zu.pos] || !KARTE[karte]) return { gueltig: false };
  if (KARTE[karte].phase === phase) {
    zu.pos++;
    return { gueltig: true, richtig: true, fertig: zu.pos >= zu.reihe.length };
  }
  zu.herzen--;
  if (zu.herzen <= 0) {
    Object.assign(zu, neueZuordnung(zufall), { pauseBis: jetzt + PAUSE_MS });
    return { gueltig: true, richtig: false, neuStart: true };
  }
  return { gueltig: true, richtig: false };
}

export function zuStand(zu, jetzt = Date.now()) {
  return { reihe: zu.reihe, pos: zu.pos, herzen: zu.herzen, gesamt: zu.reihe.length, pauseInMs: Math.max(0, zu.pauseBis - jetzt) };
}

export function normalisiereName(vorname, initial) {
  if (typeof vorname !== 'string' || (initial !== undefined && initial !== null && typeof initial !== 'string')) return null;
  const v = vorname.normalize('NFC').replace(/\s+/g, ' ').trim();
  const i = (initial || '').normalize('NFC').trim();
  if (!/^\p{L}[\p{L}' -]{0,14}$/u.test(v) || (i && !/^\p{L}$/u.test(i)) || (!i && v.length < 2)) return null;
  const gross = v.charAt(0).toLocaleUpperCase('de') + v.slice(1);
  return i ? gross + ' ' + i.toLocaleUpperCase('de') + '.' : gross;
}

/* Lobby gerecht auf Maps verteilen: so wenige Maps wie nötig (je höchstens 4), Größen möglichst gleich, nie allein. */
export function teileMaps(ids) {
  const n = ids.length;
  if (n < 2) return [];
  const maps = Math.ceil(n / MAX_JE_MAP);
  const basis = Math.floor(n / maps), rest = n % maps;
  const out = [];
  let k = 0;
  for (let m = 0; m < maps; m++) { const g = basis + (m < rest ? 1 : 0); out.push(ids.slice(k, k + g)); k += g; }
  return out;
}

function sende(ws, nachricht) { sendeText(ws, JSON.stringify(nachricht)); }
function sendeText(ws, text) { try { ws.send(text); } catch (e) { /* zu – das Handy holt beim Wiederverbinden alles nach */ } }

export class ArenaRaum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.spieler = new Map();      // id → { id, nr, name, ws, schloss, zu, siege, runden, zustand: 'lobby'|'spiel', partie, lobbySeit, keineMedaille }
    this.fehler = {};              // Karten-ID → Zahl der falschen Antworten (für „Häufige Fehler“ am Beamer)
    this.beamer = new Set();
    this.partien = new Map();
    this.naechsteNr = 1;
    this.naechstePartie = 1;
    this.phase = 'offen';          // 'offen' | 'beendet'
    this.countdownBis = null;
    this.letzteLobbyZahl = 0;
    this.schleife = null;
    this.standGeplant = false;
    this.speichernGeplant = false;
    this.geladen = this.ctx.blockConcurrencyWhile(() => this.laden());
  }

  /* Namen, Siege, Zuordnung und Fehlerzahlen überstehen einen Neustart des Objekts (Verbindungen nicht). */
  async laden() {
    const d = await this.ctx.storage.get('arena');
    if (!d) return;
    this.phase = d.phase === 'beendet' ? 'beendet' : 'offen';
    this.naechsteNr = d.naechsteNr || 1;
    this.test = !!d.test;
    this.fehler = d.fehler || {};
    for (const s of d.spieler || []) this.spieler.set(s.id, { ...s, zu: s.zu || neueZuordnung(), ws: null, zustand: 'lobby', partie: null, lobbySeit: Date.now() });
  }
  speichernBald() {
    if (this.speichernGeplant) return;
    this.speichernGeplant = true;
    setTimeout(() => {
      this.speichernGeplant = false;
      const spieler = [...this.spieler.values()].map((s) => ({ id: s.id, nr: s.nr, name: s.name, schloss: s.schloss, zu: s.zu, siege: s.siege, runden: s.runden, keineMedaille: !!s.keineMedaille, bot: !!s.bot, cpu: !!s.cpu, tutorial: !!s.tutorial }));
      this.ctx.storage.put('arena', { phase: this.phase, naechsteNr: this.naechsteNr, spieler, test: !!this.test, fehler: this.fehler }).catch(() => {});
    }, 500);
  }

  async fetch(request) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
    await this.geladen;
    if (new URL(request.url).searchParams.get('klasse') === 'test') this.test = true;
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    this.verbinde(server);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 16 * 3600 * 1000);
    return new Response(null, { status: 101, webSocket: client });
  }

  async alarm() {
    // Nach 16 Stunden: alles löschen (eine Arena gilt nur für einen Tag)
    for (const s of this.spieler.values()) { try { s.ws && s.ws.close(4004, 'abgelaufen'); } catch (e) { /* zu */ } }
    for (const ws of this.beamer) { try { ws.close(4004, 'abgelaufen'); } catch (e) { /* zu */ } }
    this.spieler.clear(); this.partien.clear(); this.beamer.clear();
    await this.ctx.storage.deleteAll();
  }

  /* ---------------- Verbindungen ---------------- */

  verbinde(ws) {
    let rolle = null;
    ws.addEventListener('message', (ereignis) => {
      if (typeof ereignis.data !== 'string' || ereignis.data.length > 4096) return;
      let n;
      try { n = JSON.parse(ereignis.data); } catch (e) { return; }
      if (!n || typeof n !== 'object') return;
      if (n.typ === 'ping') return sende(ws, { typ: 'pong', t: n.t });
      if (!rolle) {
        if (n.typ === 'hallo') rolle = n.rolle === 'beamer' ? this.begruesseBeamer(ws) : this.begruesseHandy(ws, n);
        return;
      }
      if (rolle.art === 'handy') this.vomHandy(rolle.spieler, n);
      else this.vomBeamer(n);
    });
    const weg = () => {
      if (rolle && rolle.art === 'handy' && rolle.spieler.ws === ws) { rolle.spieler.ws = null; this.standBald(); this.planeSchleife(); }
      else if (rolle && rolle.art === 'beamer') this.beamer.delete(ws);
    };
    ws.addEventListener('close', weg);
    ws.addEventListener('error', weg);
  }

  begruesseBeamer(ws) {
    this.beamer.add(ws);
    sende(ws, { typ: 'willkommen' });
    this.sendeStand();
    this.planeSchleife();
    return { art: 'beamer' };
  }

  begruesseHandy(ws, n) {
    const id = typeof n.id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(n.id) ? n.id : null;
    if (!id) return this.lehneAb(ws, 'Ungültige Anmeldung – bitte Seite neu laden.');
    let s = this.spieler.get(id);
    if (s) {
      if (s.ws && s.ws !== ws) { try { s.ws.close(4003, 'Neu verbunden'); } catch (e) { /* zu */ } }
      s.ws = ws;
    } else {
      const name = normalisiereName(n.vorname, n.initial);
      if (!name) return this.lehneAb(ws, 'Bitte Ihren Vornamen eingeben (nur Buchstaben).');
      const klein = name.toLocaleLowerCase('de');
      const gleich = [...this.spieler.values()].find((x) => x.name.toLocaleLowerCase('de') === klein);
      if (gleich && n.bestaetigt !== true) {
        sende(ws, { typ: 'namensfrage', name: gleich.name });
        try { ws.close(4005, 'namensfrage'); } catch (e) { /* zu */ }
        return null;
      }
      if (gleich) {
        s = gleich;
        if (s.ws && s.ws !== ws) { try { s.ws.close(4003, 'Neu verbunden'); } catch (e) { /* zu */ } }
        s.ws = ws;
        sende(ws, { typ: 'uebernommen', id: s.id });
      } else {
        if (this.spieler.size >= MAX_SPIELER) return this.lehneAb(ws, 'Die Arena ist voll.');
        s = { id, nr: this.naechsteNr++, name, ws, schloss: false, zu: neueZuordnung(), tutorial: false, siege: 0, runden: 0, zustand: 'lobby', partie: null, lobbySeit: Date.now(), keineMedaille: false };
        this.spieler.set(id, s);
        this.speichernBald();
      }
    }
    sende(ws, { typ: 'willkommen', nr: s.nr, name: s.name, schloss: s.schloss, zuordnung: zuStand(s.zu) });
    const p = s.partie && this.partien.get(s.partie);
    if (p && p.laeuft && s.zustand === 'spiel') this.sendeSpiel(ws, p);
    else if (s.zustand === 'spiel') { s.zustand = 'lobby'; s.partie = null; s.lobbySeit = Date.now(); }
    this.sendeZustand(s);
    this.standBald();
    this.planeSchleife();
    return { art: 'handy', spieler: s };
  }

  lehneAb(ws, grund) {
    sende(ws, { typ: 'abgelehnt', grund });
    try { ws.close(4004, 'abgelehnt'); } catch (e) { /* zu */ }
    return null;
  }

  /* ---------------- Nachrichten ---------------- */

  vomHandy(s, n) {
    if (n.typ === 'antwort') return this.antwort(s, n.karte, n.phase);
    if (n.typ === 'tutorial') {   // Übung geschafft → jetzt in die Lobby
      if (s.schloss && !s.tutorial) {
        s.tutorial = true; s.zustand = 'lobby'; s.partie = null; s.lobbySeit = Date.now();
        this.speichernBald(); this.standBald(); this.planeSchleife();
      }
      return this.sendeZustand(s);
    }
    const p = typeof n.s === 'string' ? this.partien.get(n.s) : undefined;
    if (!p || !p.mitglieder.includes(s.id)) return;
    switch (n.typ) {
      case 'e':
        if (n.bot !== undefined) return this.nimmBotEingabe(p, s, n);
        return this.nimmEingabe(p, s, n);
      case 'nachholen': if (s.ws && s.partie === p.id) this.sendeSpiel(s.ws, p); return;
      case 'ende': return this.nimmErgebnis(p, n);
      case 'raus':   // eigener Panzer zerstört → zurück in die Lobby (die Map läuft für die anderen weiter)
        if (s.partie === p.id) {
          // Testversion: Ohne echte Person endet die Map gleich – Sieg für den Bot mit der meisten Energie (meldet das Handy)
          if (this.test && Number.isInteger(n.testSieger)) p.testSieger = n.testSieger;
          this.zurLobby(s); this.standBald(); this.planeSchleife();
        }
        return;
    }
  }

  antwort(s, karte, phase) {
    if (!s.ws) return;
    if (s.schloss) return this.sendeZustand(s);
    const e = antwortPruefen(s.zu, String(karte || ''), String(phase || ''));
    if (!e.gueltig) return sende(s.ws, { typ: 'zuordnung', zuordnung: zuStand(s.zu) });
    if (!e.richtig) this.fehler[karte] = (this.fehler[karte] || 0) + 1;
    if (e.fertig) { s.schloss = true; s.zustand = 'lobby'; s.lobbySeit = Date.now(); }
    this.speichernBald();
    sende(s.ws, { typ: 'antwort', karte, richtig: e.richtig, fertig: !!e.fertig, neuStart: !!e.neuStart, zuordnung: zuStand(s.zu) });
    if (e.fertig) { this.sendeZustand(s); this.planeSchleife(); }
    this.standBald();
  }

  vomBeamer(n) {
    switch (n.typ) {
      case 'beenden':
        this.phase = 'beendet';
        this.countdownBis = null;
        for (const p of this.partien.values()) p.laeuft = false;
        this.partien.clear();
        for (const s of this.spieler.values()) { if (s.zustand === 'spiel') this.zurLobby(s, true); }
        for (const s of this.spieler.values()) this.sendeZustand(s);
        this.speichernBald();
        break;
      case 'weiter':
        this.phase = 'offen';
        for (const s of this.spieler.values()) { s.lobbySeit = Date.now(); this.sendeZustand(s); }
        this.speichernBald();
        this.planeSchleife();
        break;
      case 'medaille': {
        const s = this.spieler.get(String(n.id || ''));
        if (s) {
          s.keineMedaille = n.keine === true;
          this.speichernBald();
          if (this.phase === 'beendet') for (const x of this.spieler.values()) this.sendeZustand(x);
        }
        break;
      }
      case 'entfernen': {
        const s = this.spieler.get(String(n.id || ''));
        if (s) {
          if (s.ws) { sende(s.ws, { typ: 'entfernt' }); try { s.ws.close(4005, 'entfernt'); } catch (e) { /* zu */ } }
          this.spieler.delete(s.id);
          this.speichernBald();
        }
        break;
      }
      case 'start':
        this.starteAlle();
        break;
      case 'leeren':
        for (const p of this.partien.values()) p.laeuft = false;
        this.partien.clear();
        for (const s of this.spieler.values()) { if (s.ws) { sende(s.ws, { typ: 'entfernt', geleert: true }); try { s.ws.close(4005, 'geleert'); } catch (e) { /* zu */ } } }
        this.spieler.clear();
        this.fehler = {};
        this.phase = 'offen';
        this.countdownBis = null;
        this.speichernBald();
        break;
    }
    this.sendeStand();
  }

  /* ---------------- Lobby und Maps ---------------- */

  lobby() {
    return [...this.spieler.values()].filter((s) => s.ws && s.schloss && s.tutorial && s.zustand === 'lobby').sort((a, b) => a.lobbySeit - b.lobbySeit);
  }

  zurLobby(s, still) {
    s.zustand = 'lobby'; s.partie = null; s.lobbySeit = Date.now();
    if (!still) this.sendeZustand(s);
  }

  matchmaking(jetzt) {
    if (this.phase !== 'offen') { this.countdownBis = null; return; }
    const lobby = this.lobby();
    // Wartende über die aktuelle Zahl in der Lobby informieren
    if (lobby.length !== this.letzteLobbyZahl) {
      this.letzteLobbyZahl = lobby.length;
      for (const s of lobby) this.sendeZustand(s);
      this.standBald();
    }
    // Jemand wartet, während eine andere Person gegen die CPU spielt → CPU-Runde abbrechen, damit die beiden sich treffen
    if (!this.test && lobby.length >= 1) {
      const cpuRunden = this.cpuPartien();
      if (cpuRunden.length) {
        for (const p of cpuRunden) this.brichCpuAb(p);
        return;   // im nächsten Takt sind alle in der Lobby
      }
    }
    if (lobby.length < (this.test ? 1 : 2)) {
      if (this.countdownBis !== null) { this.countdownBis = null; for (const s of lobby) this.sendeZustand(s); }
      // 30 s allein → Runde gegen den einfachen Computergegner „CPU“
      if (lobby.length === 1 && jetzt - lobby[0].lobbySeit >= ZEITEN.cpuWartenMs) {
        this.startePartie([lobby[0].id, this.freieCpu().id]);
        this.standBald();
      }
      return;
    }
    // Ab 2 Wartenden 15 s sammeln; mit 4 (volle Map, in der Testversion immer) nur noch 5 s
    const voll = this.test || lobby.length >= MAX_JE_MAP;
    const dauer = voll ? ZEITEN.vollMs : ZEITEN.sammelnMs;
    if (this.countdownBis === null || (voll && this.countdownBis - jetzt > dauer + 300)) {
      this.countdownBis = jetzt + dauer;
      for (const s of lobby) this.sendeZustand(s);
      this.standBald();
      return;
    }
    if (jetzt < this.countdownBis) return;
    this.countdownBis = null;
    this.verteile(lobby);
  }

  /** Wartende gut gemischt auf Maps verteilen und starten (allein: Testversion mit Bots, sonst gegen die CPU). */
  verteile(lobby) {
    if (!lobby.length) return;
    // Gut mischen, damit nicht immer dieselben gegeneinander spielen
    const ids = lobby.map((s) => s.id);
    const zufall = crypto.getRandomValues(new Uint32Array(ids.length));
    for (let i = ids.length - 1; i > 0; i--) { const j = zufall[i] % (i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    if (ids.length === 1) this.startePartie(this.test ? this.mitBots(ids) : [ids[0], this.freieCpu().id]);
    else for (const gruppe of teileMaps(ids)) this.startePartie(this.test ? this.mitBots(gruppe) : gruppe);
    this.standBald();
  }

  /** Laufende CPU-Runden, in denen noch eine echte Person spielt (und die noch keinen Sieger haben) */
  cpuPartien() {
    return [...this.partien.values()].filter((p) => p.laeuft && p.cpu && !p.ergebnis && this.menschenAuf(p).length);
  }

  /** CPU-Runde abbrechen: die Person kommt zurück in die Lobby (zählt nicht als Niederlage). */
  brichCpuAb(p) {
    for (const s of this.menschenAuf(p)) sende(s.ws, { typ: 'abbruch', s: p.id });
    this.beendePartie(p);
  }

  /** Beamer „▶ Alle in die Arena“: alle, die fertig sind, sofort auf Maps (laufende echte Runden laufen weiter). */
  starteAlle() {
    if (this.phase !== 'offen') return;
    const jetzt = Date.now();
    for (const s of this.spieler.values()) {
      // noch auf der Überraschungsseite → gleich mitnehmen
      if (s.ws && !s.bot && s.schloss && !s.tutorial) { s.tutorial = true; s.zustand = 'lobby'; s.partie = null; s.lobbySeit = jetzt; }
    }
    if (!this.test) for (const p of this.cpuPartien()) this.brichCpuAb(p);
    this.countdownBis = null;
    this.verteile(this.lobby());
    this.speichernBald();
    this.planeSchleife();
  }

  /** Für den Knopf am Beamer: wie viele kämen mit „Alle in die Arena“ sofort ins Spiel? */
  bereitZahl() {
    let n = 0;
    for (const s of this.spieler.values()) {
      if (!s.ws || s.bot || !s.schloss) continue;
      if (s.zustand === 'lobby') n++;
      else if (s.zustand === 'spiel' && this.istCpuRunde(s.partie)) n++;
    }
    return n;
  }

  istCpuRunde(partieId) {
    const p = partieId && this.partien.get(partieId);
    return !!(p && p.laeuft && p.cpu);
  }

  /* Ein freier Computergegner „CPU“ (wird bei Bedarf angelegt) */
  freieCpu() {
    let c = [...this.spieler.values()].find((x) => x.cpu && x.zustand === 'lobby');
    if (!c) {
      const k = [...this.spieler.values()].filter((x) => x.cpu).length + 1;
      c = { id: 'cpu-' + k, nr: this.naechsteNr++, name: 'CPU', ws: null, bot: true, cpu: true, schloss: true, tutorial: true, siege: 0, runden: 0, zustand: 'lobby', partie: null, lobbySeit: Date.now(), keineMedaille: true, gesperrtBis: 0 };
      this.spieler.set(c.id, c);
    }
    return c;
  }

  /* Testversion: Map mit freien Bots auf 4 auffüllen (Bots werden bei Bedarf angelegt) */
  mitBots(gruppe) {
    const frei = [...this.spieler.values()].filter((s) => s.bot && !s.cpu && s.zustand === 'lobby');
    const voll = [...gruppe];
    while (voll.length < MAX_JE_MAP) {
      let b = frei.shift();
      if (!b) {
        const anzahl = [...this.spieler.values()].filter((x) => x.bot && !x.cpu).length;
        if (anzahl >= BOT_NAMEN.length) break;
        b = { id: 'bot-' + (anzahl + 1), nr: this.naechsteNr++, name: BOT_NAMEN[anzahl], ws: null, bot: true, schloss: true, tutorial: true, siege: 0, runden: 0, zustand: 'lobby', partie: null, lobbySeit: Date.now(), keineMedaille: false, gesperrtBis: 0 };
        this.spieler.set(b.id, b);
      }
      voll.push(b.id);
    }
    return voll;
  }

  /* Testversion: echte Personen, die noch auf dieser Map spielen */
  menschenAuf(p) {
    return p.mitglieder.map((id) => this.spieler.get(id)).filter((s) => s && !s.bot && s.ws && s.partie === p.id);
  }

  /* Testversion: Wer steuert die Bots? Ohne echte Person auf der Map ist die Runde vorbei. */
  pruefeLenker(p) {
    const dabei = p.mitglieder.map((id) => this.spieler.get(id)).filter((s) => s && !s.bot && s.partie === p.id);
    if (!dabei.length) {                                    // alle echten Personen sind raus
      if (!p.ergebnis && p.testSieger !== undefined) {
        const bot = p.mitglieder.map((id) => this.spieler.get(id)).find((x) => x && x.bot && x.nr === p.testSieger);
        if (bot) { bot.siege++; p.ergebnis = { sieger: bot.nr, name: bot.name, grund: 'test' }; this.speichernBald(); }
      }
      this.beendePartie(p);
      return;
    }
    const menschen = this.menschenAuf(p);
    if (!menschen.length) {                                 // nur kurz weg (z. B. Bildschirm aus): 5 s warten
      p.ohneMenschSeit = p.ohneMenschSeit || Date.now();
      if (Date.now() - p.ohneMenschSeit > 5000) this.beendePartie(p);
      return;
    }
    p.ohneMenschSeit = 0;
    if (menschen.some((m) => m.nr === p.lenker)) return;
    p.lenker = menschen[0].nr;
    for (const m of menschen) sende(m.ws, { typ: 'lenker', s: p.id, nr: p.lenker });
  }

  nimmBotEingabe(p, s, n) {
    if (!this.test || p.lenker !== s.nr) return;
    const bot = p.mitglieder.map((id) => this.spieler.get(id)).find((b) => b && b.bot && b.nr === n.bot);
    if (bot) this.nimmEingabe(p, bot, n);
  }

  startePartie(mitglieder) {
    const nr = this.naechstePartie++;
    const p = {
      id: 'p' + nr, name: 'Map ' + nr,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      mitglieder, takt: 0, laeuft: true, startZeit: Date.now() + VORLAUF_MS,
      verlauf: [], puffer: [], eingabenImTakt: new Map(),
      ergebnis: null, endeTakt: null, maxTakte: (OPTIONEN.ende + 10) * 20,
      bots: [], lenker: null,
    };
    for (const id of mitglieder) { const s = this.spieler.get(id); if (s && s.bot) p.bots.push(s.nr); if (s && s.cpu) p.cpu = true; }
    if (p.bots.length) { const m = mitglieder.map((id) => this.spieler.get(id)).find((s) => s && !s.bot && s.ws); p.lenker = m ? m.nr : null; }
    this.partien.set(p.id, p);
    for (const id of mitglieder) {
      const s = this.spieler.get(id);
      if (!s) continue;
      s.zustand = 'spiel'; s.partie = p.id; s.runden++;
      if (s.ws) { this.sendeSpiel(s.ws, p); this.sendeZustand(s); }
    }
    this.speichernBald();
  }

  /* Ein gemeinsamer Takt für alle Maps und den Countdown der Lobby */
  planeSchleife() {
    if (this.schleife) return;
    this.schleife = setInterval(() => this.takt(), TAKT_MS);
  }

  takt() {
    const jetzt = Date.now();
    this.matchmaking(jetzt);
    let laufend = 0;
    for (const p of this.partien.values()) {
      if (!p.laeuft) continue;
      if (p.bots.length) { this.pruefeLenker(p); if (!p.laeuft) continue; }
      laufend++;
      if (jetzt < p.startZeit) continue;
      p.takt++;
      const e = p.puffer;
      p.puffer = [];
      p.eingabenImTakt.clear();
      if (e.length) p.verlauf.push([p.takt, e]);
      const text = JSON.stringify({ typ: 't', s: p.id, n: p.takt, e });
      for (const ws of this.empfaenger(p)) sendeText(ws, text);
      if ((p.endeTakt !== null && p.takt >= p.endeTakt) || p.takt >= p.maxTakte) this.beendePartie(p);
    }
    for (const [id, p] of this.partien) if (!p.laeuft) this.partien.delete(id);
    // Schleife anhalten, wenn nichts mehr zu tun ist
    if (!laufend && this.countdownBis === null && this.lobby().length === 0) { clearInterval(this.schleife); this.schleife = null; }
  }

  beendePartie(p) {
    p.laeuft = false;
    for (const id of p.mitglieder) {
      const s = this.spieler.get(id);
      if (s && s.partie === p.id) this.zurLobby(s);
    }
    this.standBald();
  }

  /* Wer bekommt die Takte? Nur wer noch auf dieser Map spielt. */
  empfaenger(p) {
    const liste = [];
    for (const id of p.mitglieder) {
      const s = this.spieler.get(id);
      if (s && s.ws && s.partie === p.id) liste.push(s.ws);
    }
    return liste;
  }

  nimmEingabe(p, s, n) {
    if (!p.laeuft || p.ergebnis || s.partie !== p.id) return;
    const bisher = p.eingabenImTakt.get(s.nr) || 0;
    if (bisher >= MAX_EINGABEN_PRO_TAKT) return;
    p.eingabenImTakt.set(s.nr, bisher + 1);
    const zahl = (w, min, max) => (Number.isInteger(w) && w >= min && w <= max ? w : null);
    const eingabe = [s.nr, zahl(n.w, 0, 76), zahl(n.k, 1, 50), null];
    if (eingabe[1] === null && eingabe[2] === null) return;
    p.puffer.push(eingabe);
  }

  /* Erstes gemeldetes Ergebnis gilt: Sieg gutschreiben, nach dem Nachlauf alle zurück in die Lobby. */
  nimmErgebnis(p, n) {
    if (p.ergebnis) return;
    const sieger = Number.isInteger(n.sieger) ? n.sieger : null;
    const s = p.mitglieder.map((id) => this.spieler.get(id)).find((x) => x && x.nr === sieger);
    if (!s || (typeof n.h !== 'number' && typeof n.h !== 'string')) return;
    p.ergebnis = { sieger, name: s.name, grund: String(n.grund || '').slice(0, 20) };
    p.endeTakt = p.takt + NACHLAUF_TAKTE;
    if (!s.cpu) s.siege++;
    this.speichernBald();
    const nachricht = { typ: 'ergebnis', s: p.id, sieger, name: s.name, grund: p.ergebnis.grund };
    for (const id of p.mitglieder) { const x = this.spieler.get(id); if (x && x.ws && x.partie === p.id) sende(x.ws, nachricht); }
    this.standBald();
  }

  /* ---------------- Nachrichten an Handys und Beamer ---------------- */

  sendeSpiel(ws, p) {
    sende(ws, {
      typ: 'spiel', s: p.id, name: p.name, seed: p.seed,
      spieler: p.mitglieder.map((id) => { const s = this.spieler.get(id); return { nr: s ? s.nr : 0, name: s ? s.name : '?' }; }),
      optionen: OPTIONEN,
      startInMs: Math.max(0, p.startZeit - Date.now()),
      verlauf: { bis: p.takt, eingaben: p.verlauf },
      ergebnis: p.ergebnis && { sieger: p.ergebnis.sieger, grund: p.ergebnis.grund },
      bots: p.bots, lenker: p.lenker, stufe: p.cpu ? 'leicht' : 'normal',
    });
  }

  /* Was soll das Handy gerade zeigen? */
  sendeZustand(s) {
    if (!s.ws) return;
    const lobby = this.lobby();
    sende(s.ws, {
      typ: 'zustand',
      phase: this.phase,
      schloss: s.schloss,
      zustand: s.zustand,
      partie: s.partie,
      siege: s.siege,
      tutorial: !!s.tutorial,
      lobby: lobby.length,
      startInMs: this.countdownBis === null ? null : Math.max(0, this.countdownBis - Date.now()),
      cpuInMs: !this.test && this.phase === 'offen' && s.zustand === 'lobby' && s.tutorial && lobby.length === 1 && lobby[0] === s ? Math.max(0, s.lobbySeit + ZEITEN.cpuWartenMs - Date.now()) : null,
      platz: this.phase === 'beendet' ? this.platzVon(s.id) : null,
    });
  }

  /* Platz mit Gleichstand: 1 + Zahl derer mit mehr Siegen (nur wer eine Medaille bekommen darf und mindestens 1 Sieg hat) */
  platzVon(id) {
    const s = this.spieler.get(id);
    if (!s || !s.schloss || s.keineMedaille || s.siege < 1) return null;
    let besser = 0;
    for (const x of this.spieler.values()) if (x.schloss && !x.keineMedaille && x.siege > s.siege) besser++;
    return besser + 1;
  }

  standBald() {
    if (this.standGeplant) return;
    this.standGeplant = true;
    setTimeout(() => { this.standGeplant = false; this.sendeStand(); }, 200);
  }

  sendeStand() {
    if (!this.beamer.size) return;
    const text = JSON.stringify({
      typ: 'stand',
      phase: this.phase,
      startInMs: this.countdownBis === null ? null : Math.max(0, this.countdownBis - Date.now()),
      spieler: [...this.spieler.values()].filter((s) => !s.cpu).map((s) => ({
        id: s.id, name: s.name, schloss: s.schloss, tutorial: !!s.tutorial, siege: s.siege, runden: s.runden,
        zu: s.zu ? { pos: s.zu.pos, gesamt: s.zu.reihe.length, herzen: s.zu.herzen, pause: s.zu.pauseBis > Date.now() } : null,
        zustand: s.zustand, verbunden: !!s.ws || !!s.bot, bot: !!s.bot, keineMedaille: !!s.keineMedaille,
        map: s.partie && this.partien.get(s.partie) ? this.partien.get(s.partie).name : null,
        gegenCpu: s.zustand === 'spiel' && this.istCpuRunde(s.partie),
      })),
      maps: [...this.partien.values()].filter((p) => p.laeuft).length,
      bereit: this.bereitZahl(),
      fehler: Object.entries(this.fehler).filter(([id]) => KARTE[id]).sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([id, anzahl]) => ({ text: KARTE[id].text, phase: KARTE[id].phase, anzahl })),
    });
    for (const ws of this.beamer) sendeText(ws, text);
  }
}
