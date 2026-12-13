// KB I · AB „Sterbephasen nach Kübler-Ross“ – Handy-Übung „Sterbephasen zuordnen“ (für die Schnellen).
// Sieben Sätze von sterbenden Menschen je einer Sterbephase zuordnen. Diese Datei nutzen Handy UND Server
// (arena/worker/arena.js prüft die Antworten). Fachbegriffe nach Pflegias Band 1, S. 768–769.

// Namen wie auf dem AB: Pflegias-Begriff, dahinter „= …“ (Wort aus dem BW-Examen bzw. zweiter Begriff aus Pflegias)
export const PHASEN = [
  { k: 'N', nr: 1, name: 'Nicht-Wahrhaben-Wollen und Isolierung', zusatz: '= Verleugnung' },
  { k: 'W', nr: 2, name: 'Wut', zusatz: '= Zorn' },
  { k: 'V', nr: 3, name: 'Verhandeln', zusatz: '= Verhandlung' },
  { k: 'D', nr: 4, name: 'Depression', zusatz: '= Trauer' },
  { k: 'Z', nr: 5, name: 'Zustimmung', zusatz: '= Akzeptanz' },
];

export const HERZEN = 2;            // jeder Fehler kostet ein Herz
export const PAUSE_MS = 15000;      // ohne Herzen: 15 s Pause, dann von vorn in neuer Reihenfolge

// erklaerung: nach der richtigen Antwort · tipp: nach einer falschen Antwort (verrät die Lösung nicht)
export const KARTEN = [
  { id: 'k1', phase: 'N', text: '„Das muss eine Verwechslung sein. Ich gehe zu einem anderen Arzt.“',
    erklaerung: 'Nicht-Wahrhaben-Wollen: Der Mensch glaubt die Diagnose nicht und sucht einen anderen Arzt.',
    tipp: 'Glaubt der Mensch die Diagnose schon?' },
  { id: 'k2', phase: 'W', text: '„Lassen Sie mich in Ruhe! Nie machen Sie etwas richtig!“',
    erklaerung: 'Wut: Die Wut trifft oft Pflegende. Nicht persönlich nehmen – sie kommt aus der Hilflosigkeit.',
    tipp: 'Wie spricht der Mensch mit der Pflegekraft?' },
  { id: 'k3', phase: 'W', text: '„Warum ich? Mein Nachbar raucht seit 40 Jahren und ist gesund!“',
    erklaerung: 'Wut: Der Mensch findet sein Schicksal ungerecht.',
    tipp: 'Welches Gefühl steckt hinter „Warum ich?“?' },
  { id: 'k4', phase: 'V', text: '„Wenn ich jetzt ganz gesund esse, erlebe ich vielleicht noch Weihnachten.“',
    erklaerung: 'Verhandeln: Der Mensch möchte mehr Lebenszeit, um ein wichtiges Ereignis zu erleben.',
    tipp: 'Was möchte der Mensch noch erleben – und was tut er dafür?' },
  { id: 'k5', phase: 'V', text: '„Ich mache jede Therapie mit – wenn ich nur noch bis zum Sommer lebe.“',
    erklaerung: 'Verhandeln: Der Mensch bietet etwas an, um mehr Zeit zu bekommen.',
    tipp: 'Der Mensch weiß, dass er sterben wird. Was versucht er?' },
  { id: 'k6', phase: 'D', text: 'Eine Patientin weint: „Ich habe keine Kraft mehr. Ich muss alles verlassen, was ich liebe.“',
    erklaerung: 'Depression: Die Patientin ist tief traurig über alles, was sie verliert. Trauer zulassen – nicht aufheitern.',
    tipp: 'Ist die Patientin ruhig und bereit – oder tief traurig?' },
  { id: 'k7', phase: 'Z', text: '„Ich habe keine Angst mehr. Ich bin bereit zu gehen.“',
    erklaerung: 'Zustimmung: Der Mensch sieht seinem Tod ruhig entgegen.',
    tipp: 'Wie fühlt sich der Mensch jetzt – unruhig oder ruhig?' },
];

export const KARTE = Object.fromEntries(KARTEN.map((k) => [k.id, k]));

/** Zufällige Reihenfolge (Fisher-Yates) – kein festes Muster. */
export function mische(liste, zufall = Math.random) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
