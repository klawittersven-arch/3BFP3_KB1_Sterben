/* Nachgebildeter Fortschritts-Server für die Browser-Tests – mit der ECHTEN Logik des Workers
 * (server/src/logik.js), damit Handy und Server zusammen geprüft werden. */
const path = require('path');
const { pathToFileURL } = require('url');

module.exports = async function fortschrittsServer(schluessel, logikDatei) {
  const L = await import(pathToFileURL(logikDatei || path.join(__dirname, '..', 'server', 'src', 'logik.js')).href);
  const raeume = {};
  const posts = [];
  let nr = 0;
  const kopf = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  const raum = (r) => (raeume[r] = raeume[r] || L.leer());
  return {
    posts, raeume, L,
    // Person direkt eintragen (für Tests der Lehrerseite)
    setze(r, name, uebungen) {
      const d = raum(r), schl = L.nameTeile(name).schl;
      d.personen[schl] = { id: 'x' + (++nr), name, t: Date.now(), geraete: [], uebungen };
    },
    async route(route) {
      const req = route.request();
      const url = new URL(req.url());
      if (req.method() === 'POST' && url.pathname === '/fortschritt') {
        const d = JSON.parse(req.postData());
        posts.push(d);
        const p = L.pruefeEintrag(d);
        if (p.fehler) return route.fulfill({ status: 400, headers: kopf, body: JSON.stringify({ fehler: p.fehler }) });
        const daten = raum(d.raum);
        L.aufraeumen(daten, Date.now());
        const e = L.eintragen(daten, p.eintrag, Date.now(), () => 'id' + (++nr));
        if (e.konflikt) return route.fulfill({ status: 409, headers: kopf, body: JSON.stringify({ konflikt: e.konflikt }) });
        return route.fulfill({ status: e.ok ? 204 : 429, headers: kopf });
      }
      if (req.method() === 'GET' && url.pathname === '/stand') {
        if (url.searchParams.get('k') !== schluessel) return route.fulfill({ status: 401, headers: kopf, body: '{}' });
        return route.fulfill({ status: 200, headers: kopf, body: JSON.stringify(L.stand(raum(url.searchParams.get('raum')), Date.now())) });
      }
      if (req.method() === 'POST' && (url.pathname === '/leeren' || url.pathname === '/entfernen')) {
        const d = JSON.parse(req.postData());
        if (d.k !== schluessel) return route.fulfill({ status: 401, headers: kopf });
        if (url.pathname === '/leeren') raeume[d.raum] = L.leer(); else L.entfernen(raum(d.raum), d.id);
        return route.fulfill({ status: 204, headers: kopf });
      }
      return route.fulfill({ status: 404, headers: kopf });
    }
  };
};
