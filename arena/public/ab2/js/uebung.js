// Übung vor der ersten Lobby: eine große Zielscheibe treffen. Läuft nur auf dem Handy (kein Server-Takt), ohne Zeitlimit.
// Die Zielscheibe steht wie ein Gegner auf der Karte, schießt aber nicht zurück.

import { Spiel } from './spiel/spiel.js';
import { BILDER_PRO_SEKUNDE, BILDER_PRO_TAKT, BREITE } from './spiel/regeln.js';

const BILD_MS = 1000 / BILDER_PRO_SEKUNDE;
const ZIEL_NR = 0;
const ZIEL_RADIUS = 17;          // so groß wird die Scheibe gezeichnet (Spielfeld-Pixel)
const TREFFER_RADIUS = 22;       // Einschlag so nah an der Mitte zählt als Treffer

export class Uebung {
  /**
   * @param {{nr: number, name: string, steinTextur: any}} o
   */
  constructor({ nr, name, steinTextur }) {
    this.id = 'uebung';
    this.lokal = true;
    this.nr = nr;
    this.spiel = new Spiel({
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      spieler: [{ nr, name }, { nr: ZIEL_NR, name: 'ZIEL' }],
      wind: false, wetter: false, suddenDeath: null, ende: null, alleWaffen: false, steinTextur,
    });
    const ziel = this.ziel;
    ziel.lager.fill(0); // schießt nicht zurück
    this.eingaben = [];
    this.uebrig = 0;
    this.zuletzt = null;
    this.flug = new Map();
    this.schuesse = 0;
    this.einschlaege = 0;
    this.getroffen = false;
    this.text = 'Stellen Sie Winkel und Kraft ein. Alle 3 Sekunden wird automatisch geschossen.';
  }

  get ich() {
    return this.spiel.panzer[0];
  }

  get ziel() {
    return this.spiel.panzer[1];
  }

  eingabe(e) {
    this.eingaben.push(e);
  }

  /** So viele Bilder rechnen, wie Zeit vergangen ist (60 pro Sekunde). */
  laufe(jetzt) {
    if (this.zuletzt === null) this.zuletzt = jetzt;
    this.uebrig += Math.min(250, jetzt - this.zuletzt);
    this.zuletzt = jetzt;
    const s = this.spiel;
    while (this.uebrig >= BILD_MS) {
      this.uebrig -= BILD_MS;
      if (s.bild % BILDER_PRO_TAKT === 0) for (const e of this.eingaben.splice(0)) s.wendeAn({ nr: this.nr, ...e });
      const energieVorher = this.ziel.energie;
      s.schritt();
      this.pruefe(energieVorher);
      if (this.nachBild) this.nachBild(s);
    }
  }

  /** Wo ist der eigene Schuss eingeschlagen? Treffer oder Tipp. */
  pruefe(energieVorher) {
    const s = this.spiel;
    if (this.getroffen) return;
    if (this.ziel.energie < energieVorher || !this.ziel.aktiv) return this.treffer();
    const jetzt = new Set();
    for (let i = 0; i < s.mun.length; i++) {
      const m = s.mun[i];
      if (m.besitzer !== 0) continue;
      jetzt.add(i);
      if (!this.flug.has(i)) this.schuesse++;
      this.flug.set(i, { x: m.x, y: m.y });
    }
    for (const [i, pos] of this.flug) {
      if (jetzt.has(i)) continue;
      this.flug.delete(i);
      const z = this.ziel;
      const dx = pos.x - z.x;
      const dy = pos.y - (z.y - 6);
      if (dx * dx + dy * dy <= TREFFER_RADIUS * TREFFER_RADIUS) return this.treffer();
      this.tipp(pos);
    }
  }

  tipp(pos) {
    this.einschlaege++;
    const ich = this.ich;
    const z = this.ziel;
    const richtung = Math.sign(z.x - ich.x) || 1;
    const weite = (pos.x - z.x) * richtung;
    const nahBeiMir = Math.abs(pos.x - ich.x) < 45 && weite < -40;
    const raus = pos.x < 0 || pos.x >= BREITE - 1;
    const zielLinks = z.x < ich.x;
    const falscheSeite = Math.sign(pos.x - ich.x) !== richtung && Math.abs(pos.x - ich.x) > 20;
    if (falscheSeite) this.text = zielLinks ? '↔️ Falsche Richtung: Die Zielscheibe ist links – Winkel nach links drehen (◀).' : '↔️ Falsche Richtung: Die Zielscheibe ist rechts – Winkel nach rechts drehen (▶).';
    else if (nahBeiMir) this.text = '⛰️ Der Berg ist im Weg: Stellen Sie den Winkel steiler.';
    else if (raus && weite > 0) this.text = '➡️ Viel zu weit – weniger Kraft.';
    else if (weite < -60) this.text = '⬆️ Viel zu kurz – deutlich mehr Kraft.';
    else if (weite < 0) this.text = '↗️ Etwas zu kurz – ein bisschen mehr Kraft.';
    else if (weite > 60) this.text = '⬇️ Viel zu weit – deutlich weniger Kraft.';
    else this.text = '↘️ Etwas zu weit – ein bisschen weniger Kraft.';
  }

  treffer() {
    this.getroffen = true;
    this.text = '🎯 Treffer!';
    this.beiTreffer?.();
  }

  /** Große Zielscheibe über dem Ziel-Panzer zeichnen (nach dem normalen Bild). */
  zeichneZiel(ctx, massstab, zeit) {
    const z = this.ziel;
    if (!z.aktiv && !this.getroffen) return;
    ctx.save();
    ctx.setTransform(massstab, 0, 0, massstab, 0, 0);
    const x = z.x;
    const y = z.y - 6;
    const puls = this.getroffen ? 1 + 0.15 * Math.sin(zeit / 80) : 1;
    const farben = ['#e03131', '#ffffff', '#e03131', '#ffffff', '#e03131'];
    for (let r = 5; r >= 1; r--) {
      ctx.beginPath();
      ctx.arc(x, y, (ZIEL_RADIUS * r * puls) / 5, 0, Math.PI * 2);
      ctx.fillStyle = farben[5 - r];
      ctx.globalAlpha = 0.92;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.arc(x, y, ZIEL_RADIUS * puls, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
