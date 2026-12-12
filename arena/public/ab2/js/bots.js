// Computergegner für die Testversion der Arena (übernommen aus der Krisen-Arena).
// Läuft auf dem Handy der Lehrkraft (dort rechnet die Partie ohnehin mit): Die Bots schauen sich die Lage an,
// stellen ca. 1 Sekunde vor jeder Salve Winkel und Kraft ein und schicken das als normale Eingabe über den Server.
// Zielen: grobe Schätzung der Flugbahn, dann nach jedem Einschlag nachbessern (zu kurz → mehr Kraft) – wie ein Mensch.

import { KANONE, G, T, SCHUSS_TEILER, MAX_SCHUSSENERGIE, BREITE, BILDER_PRO_SEKUNDE } from './spiel/regeln.js';

const VORLAUF_BILDER = Math.round(0.9 * BILDER_PRO_SEKUNDE); // so lange vor der Salve einstellen
const FREI = -1;

/** Wo landet ein Schuss ungefähr (ohne Berge)? Gibt die x-Stelle auf Höhe des Ziels zurück. */
export function flugbahnX(x0, y0, w, kraft, zielY) {
  const [kx, ky] = KANONE[w];
  let x = x0 + kx;
  let y = y0 + ky;
  let vx = Math.trunc((kx * kraft) / SCHUSS_TEILER);
  let vy = Math.trunc((ky * kraft) / SCHUSS_TEILER);
  for (let i = 0; i < 4000; i++) {
    const dvy = vy + 0.5 * G * T;
    x += vx * T;
    y += dvy * T;
    vy += G * T;
    if (vy > 0 && y >= zielY) return x;
    if (x < -200 || x > BREITE + 200) return x;
  }
  return x;
}

/** Beste Kraft (1–50) für Winkel w, damit der Schuss bei (zx, zy) ankommt. */
export function schaetzeKraft(x0, y0, w, zx, zy) {
  let beste = 30;
  let fehler = Infinity;
  for (let k = 4; k <= MAX_SCHUSSENERGIE; k++) {
    const f = Math.abs(flugbahnX(x0, y0, w, k, zy) - zx);
    if (f < fehler) {
      fehler = f;
      beste = k;
    }
  }
  return beste;
}

/** Winkel-Stellung (Index in KANONE) mit etwa diesem Winkel in Grad zur Seite des Ziels. */
export function winkelIndex(grad, nachRechts) {
  let besterI = 0;
  let besterF = Infinity;
  for (let i = 0; i < KANONE.length; i++) {
    const [kx, ky] = KANONE[i];
    if (nachRechts ? kx <= 0 : kx >= 0) continue;
    const g = (Math.atan2(-ky, Math.abs(kx)) * 180) / Math.PI;
    if (Math.abs(g - grad) < besterF) {
      besterF = Math.abs(g - grad);
      besterI = i;
    }
  }
  return besterI;
}

const zufall = (a, b) => a + Math.random() * (b - a);
const normal = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; // ungefähr Glockenkurve, sd ≈ 0,6

export class BotLenker {
  /**
   * @param {number[]} botNrn  Nummern der Computergegner in dieser Partie
   * @param {number[]} menschNrn  Nummern der echten Spielerinnen und Spieler (werden etwas öfter angegriffen)
   * @param {(e: {nr: number, w: number, k: number}) => void} sende
   * @param {'normal'|'leicht'} [stufe]  leicht = „CPU“ für SuS, die allein in der Lobby warten
   */
  constructor(botNrn, menschNrn, sende, stufe = 'normal') {
    this.sende = sende;
    this.leicht = stufe === 'leicht';
    this.menschen = new Set(menschNrn);
    this.bots = botNrn.map((nr) => ({
      nr,
      ziel: null,
      korrektur: 0,        // gelernte Kraft-Korrektur für das aktuelle Ziel
      steiler: 0,          // Berg im Weg: steiler schießen
      schuesse: 0,
      geschick: zufall(0.8, 1.4), // größer = ungenauer
      winkel: zufall(48, 60),
      gesendetFuer: -1,    // für welche Salve schon eingestellt
      flug: new Map(),     // Munitionsplatz → letzte Position des eigenen Geschosses
      zielX: null,
    }));
  }

  /** Nach jedem Bild aufrufen. */
  nachBild(spiel) {
    if (spiel.phase !== 'laeuft') return;
    for (const b of this.bots) {
      const i = spiel.panzerNachNr.get(b.nr);
      if (i === undefined) continue;
      const p = spiel.panzer[i];
      this.verfolgeEinschlaege(spiel, b, i, p);
      if (!p.aktiv) continue;
      const bisSalve = spiel.bilderBisSalve;
      if (bisSalve == null || bisSalve > VORLAUF_BILDER) continue;
      if (b.gesendetFuer === spiel.naechsteSalve) continue;
      b.gesendetFuer = spiel.naechsteSalve;
      this.ziele(spiel, b, p);
    }
  }

  /** Wo ist das eigene Geschoss eingeschlagen? Daraus lernen. */
  verfolgeEinschlaege(spiel, b, i, p) {
    const jetzt = new Set();
    for (let s = 0; s < spiel.mun.length; s++) {
      const m = spiel.mun[s];
      if (m.besitzer !== i) continue;
      jetzt.add(s);
      b.flug.set(s, m.x);
    }
    for (const [s, x] of b.flug) {
      if (jetzt.has(s)) continue;
      b.flug.delete(s);
      if (b.zielX === null) continue;
      const richtung = Math.sign(b.zielX - p.x) || 1;
      const fehler = (x - b.zielX) * richtung; // < 0: zu kurz, > 0: zu weit
      const schritt = Math.max(-5, Math.min(5, -fehler * (this.leicht ? 0.02 : 0.05)));
      b.korrektur += schritt;
      // Weit zu kurz und nah am eigenen Panzer eingeschlagen → wohl ein Berg im Weg: steiler schießen
      if (fehler < -40 && Math.abs(x - p.x) < 60) b.steiler = Math.min(25, b.steiler + 8);
    }
  }

  ziele(spiel, b, p) {
    const lebend = spiel.panzer.filter((q) => q.aktiv && q.nr !== b.nr);
    if (!lebend.length) return;
    let ziel = lebend.find((q) => q.nr === b.ziel);
    if (!ziel) {
      const menschen = lebend.filter((q) => this.menschen.has(q.nr));
      ziel = menschen.length && Math.random() < 0.45
        ? menschen[Math.floor(Math.random() * menschen.length)]
        : lebend.reduce((a, q) => (Math.abs(q.x - p.x) < Math.abs(a.x - p.x) ? q : a));
      b.ziel = ziel.nr;
      b.korrektur *= 0.3;
      b.steiler = 0;
    }
    const nachRechts = ziel.x > p.x;
    const w = winkelIndex(Math.min(80, b.winkel + b.steiler), nachRechts);
    const geschaetzt = schaetzeKraft(p.x, p.y, w, ziel.x, ziel.y);
    const streuung = this.leicht ? Math.max(5, 10 - 0.3 * b.schuesse) * b.geschick : Math.max(1.3, 6 - 0.6 * b.schuesse) * b.geschick;
    const k = Math.round(Math.max(6, Math.min(MAX_SCHUSSENERGIE, geschaetzt + b.korrektur + normal() * streuung)));
    b.zielX = ziel.x;
    b.schuesse++;
    this.sende({ nr: b.nr, w, k });
  }
}
