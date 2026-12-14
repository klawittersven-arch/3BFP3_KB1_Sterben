/* Gemeinsame Daten für Handy und Beamer (Einstieg „In welcher Reihenfolge?“). */
export const BILDER = [1, 2, 3, 4, 5];
/* Intern bleiben die Nummern 1–5, angezeigt werden Buchstaben (wie auf den Folien) – so gibt es keine Verwechslung mit den Plätzen. */
export const BUCHSTABE = { 1: 'V', 2: 'Z', 3: 'W', 4: 'D', 5: 'N' };
export const alsBuchstaben = (reihe) => reihe.map((n) => BUCHSTABE[n]).join(' – ');
export const PLATZ_NAMEN = ['Zuerst', '2.', '3.', '4.', 'Am Ende'];
export const BILD_TEXT = {   // Alternativtexte (keine Phasennamen – sonst wäre die Lösung verraten)
  1: 'Bild V: Der alte Mann streckt dem Tod bittend die Hand entgegen.',
  2: 'Bild Z: Der alte Mann sitzt ruhig, die Hände gefaltet, und lächelt still.',
  3: 'Bild W: Der alte Mann droht dem Tod mit der Faust.',
  4: 'Bild D: Der alte Mann sitzt zusammengesunken und hält die Hand vor das Gesicht.',
  5: 'Bild N: Der alte Mann wendet sich ab und hebt abwehrend die Hand.',
};
export const bildUrl = (n) => `/einstieg/img/bild${n}.jpg`;            // ganzes Bild (Beamer, Auflösung)
export const ausschnittUrl = (n) => `/einstieg/img/ausschnitt${n}.jpg`; // nur der alte Mann (Handy, kleine Vorschaubilder)

export function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}

/** Kachel mit Buchstaben; ganz = ganzes Bild statt Ausschnitt (nur die großen Bilder am Beamer). */
export function bildKachel(n, klein, ganz) {
  const k = el('div', 'e-kachel' + (klein ? ' klein' : '') + (ganz ? ' ganz' : ''));
  const img = el('img');
  img.src = ganz ? bildUrl(n) : ausschnittUrl(n);
  img.alt = BILD_TEXT[n];
  img.draggable = false;
  k.append(img, el('span', 'e-nummer', BUCHSTABE[n]));
  return k;
}

/** GET (ohne daten) oder POST (mit daten); zusatz = weitere Suchparameter, z. B. { name }. */
export async function api(pfad, klasse, daten, zusatz) {
  const such = new URLSearchParams({ klasse, ...(zusatz || {}) });
  const url = `/api/einstieg/${pfad}?${such}`;
  const optionen = daten ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten) } : {};
  const r = await fetch(url, { cache: 'no-store', ...optionen });
  let j = null;
  try { j = await r.json(); } catch (e) { /* keine JSON-Antwort */ }
  return { ok: r.ok, status: r.status, daten: j || {} };
}
