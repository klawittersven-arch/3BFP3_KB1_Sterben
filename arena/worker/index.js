/* KB I (3BFP3) · Sterben und Tod – Cloudflare-Worker für die Handy-Übung mit Arena (AB „Sterbephasen nach Kübler-Ross“).
 * Die Seiten (Ordner arena/public/) liefert Cloudflare über „assets“ selbst aus; dieser Worker beantwortet nur /api/.
 * Kein Raumcode: eine Arena je Klasse und Tag (Durable Object „ArenaRaum“, Name arena-<klasse>-<Datum in Berlin>),
 * nach 16 Stunden wird alles gelöscht.
 *   GET /api/arena?klasse=1|2|test   WebSocket (Handy und Beamer)
 *   /api/einstieg/…?klasse=1|2|test  Einstieg „Reihenfolge der Fabel-Bilder“ (Durable Object „EinstiegRaum“, siehe einstieg.js)
 * Lehrkraft-Funktionen ohne Kennwort (Svens Vorgabe: die SuS bekommen den Beamer-Link nicht). */
import { ArenaRaum } from './arena.js';
import { EinstiegRaum } from './einstieg.js';

export { ArenaRaum, EinstiegRaum };

export function datumBerlin(ms) {
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(ms)); } catch (e) { return new Date(ms).toISOString().slice(0, 10); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const weg = url.pathname.replace(/\/+$/, '') || '/';
    if (weg === '/api/arena') {
      const klasse = url.searchParams.get('klasse') || '';
      if (!/^([12]|test)$/.test(klasse)) return new Response('ungültig', { status: 400 });  // test = Testversion mit Computergegnern
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('Hier geht es nur per WebSocket weiter.', { status: 426 });
      return env.ARENA.get(env.ARENA.idFromName('arena-' + klasse + '-' + datumBerlin(Date.now()))).fetch(request);
    }
    if (weg.startsWith('/api/einstieg/')) {
      const klasse = url.searchParams.get('klasse') || '';
      if (!/^([12]|test)$/.test(klasse)) return new Response('ungültig', { status: 400 });
      return env.EINSTIEG.get(env.EINSTIEG.idFromName('einstieg-' + klasse + '-' + datumBerlin(Date.now()))).fetch(request);
    }
    if (weg.startsWith('/api/')) return new Response('nicht gefunden', { status: 404 });
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('nicht gefunden', { status: 404 });
  },
};
