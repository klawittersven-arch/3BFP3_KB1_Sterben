# KB I – Sterben und Tod · digitale Übungen (3BFP3, Themenblock II)

Kleine Web-App zu den Arbeitsblättern im Fach KB I, Themenblock II „Sterben, Tod, Trauer“ (generalistische
Pflegeausbildung, 3. Ausbildungsjahr). Die Schülerinnen und Schüler scannen den QR-Code auf dem Arbeitsblatt,
bearbeiten am Smartphone eine kurze Übung und erhalten sofort Rückmeldung. Auf einer **Lehrerseite für den Beamer**
sehen Sie live, wie weit die Klasse ist.

Die SuS gelangen **nur über die QR-Codes** zu den Übungen. Die Startseite
(https://klawittersven-arch.github.io/3BFP3_KB1_Sterben/) sagt nur: „Bitte scannen Sie den QR-Code auf Ihrem Arbeitsblatt.“

| Arbeitsblatt | Übung | Adresse (QR-Code in `qr/`) |
|---|---|---|
| AB „Sterbende Menschen begleiten – Was brauchen Menschen am Lebensende?“ | Für die Schnellen, **Teil 1**: Passt das zur Begleitung? – je Karte 1. Passt / Passt nicht, 2. welches Bedürfnis aus STAPEL; zwei Herzen – nach Aufgabe 2 | `…/tb2ab1x.html` (QR-Code) |
| | **Teil 2**: Können Sie STAPEL auswendig? – sechs Erläuterungen dem richtigen Buchstaben zuordnen, ohne Hilfe; ein Herz. Erst nach Teil 1 erreichbar (Knopf „Weiter zu Teil 2“), kein eigener QR-Code | `…/tb2ab1y.html` |
| | **Teil 3**: Wortgitter – 16 Begriffe aus der Stunde in einem 14 × 14-Gitter finden (Wörter sichtbar, nur → und ↓). Erst nach Teil 2 erreichbar (Knopf „Weiter zu Teil 3“), kein eigener QR-Code | `…/tb2ab1z.html` |

**Lehrerseite (Beamer):** `https://klawittersven-arch.github.io/3BFP3_KB1_Sterben/lehrer-tb2-ab1.html#k=IHR-SCHLÜSSEL`
(gleicher Schlüssel wie bei der Parkinson-App; ist er in diesem Browser schon gespeichert, reicht die Adresse ohne `#k=…`).

Die Bedürfnisse am Lebensende heißen auf dem Arbeitsblatt und in der Übung **S, T, A, P, E, L** (Merkwort STAPEL:
**S**chmerzen, **T**od, **A**bschließen, **P**ersönlichkeit, **E**ntscheidungen, **L**eisten).

## Zusammenhang mit der Parkinson-App

Diese App ist eine Kopie der Parkinson-App (Repository `3BFP3_KB1_Parkinson`, Themenblock I) – nur mit den Übungen
dieses Themenblocks.

- **Fortschrittsanzeige:** Sie nutzt **denselben Cloudflare Worker** (`parkinson-fortschritt`, Code im Parkinson-Repository,
  Ordner `server/`). Der Worker nimmt Daten jeder Übung an; jede Lehrerseite hat ihren eigenen Raum (`tb2-ab1`).
  In Cloudflare ist für diese App nichts einzurichten.
- **Gleiche Domain:** Beide Apps liegen auf `klawittersven-arch.github.io`. Name, Geräte-Kennung und Lehrer-Schlüssel
  werden deshalb bewusst gemeinsam gespeichert (wer seinen Namen schon eingegeben hat, wird nicht noch einmal gefragt).
  Übungsstände und Offline-Speicher haben eigene Namen (`kb1-sterben-…`), damit sich die Apps nicht stören.

## So funktioniert eine Übung

- **Name (seit Dezember 2026, `docs/anmeldung.js`):** Die Anweisung bittet um Vorname + ersten Buchstaben des Nachnamens,
  angenommen wird aber auch **nur der Vorname** („Lena“). Gibt es den (Vor-)Namen in diesem Arbeitsblatt schon, fragt das Handy:
  „Sind Sie das – z. B. auf einem anderen Handy oder Browser?“ → **Ja** = derselbe Eintrag; **Nein** = erst den Buchstaben des
  Nachnamens ergänzen („Lena K.“), bei gleichem Buchstaben einen zweiten („Lena Ka.“).
- **Ein Eintrag je Name, Stand nie rückwärts:** Der Server führt alles unter dem Namen zusammen – auch wenn jemand einen zweiten
  Browser nutzt (z. B. Mini-Browser einer Scanner-App) oder der Browser nichts speichern kann. Wer fertig war, bleibt am Beamer
  fertig, auch wenn er den QR-Code noch einmal scannt (neuer Tab beginnt bei 0). Früher entstanden in diesen Fällen doppelte
  Namen bzw. „Fertige“ rutschten wieder nach hinten.
- `docs/anmeldung.js` ist in allen Apps mit diesem Server **dieselbe Datei** – bei Änderungen überall gleich halten.
- Karten mit Aussagen, darunter die Antwortknöpfe. **Richtig:** grün mit ✓ und Erklärung.
  **Falsch:** orange mit ✗ und Tipp – die Lösung wird nie verraten, ein neuer Versuch ist möglich.
- **Freischalten** (Wert `freischalten`): Vor Teil 1 geben die SuS ihre fünf Buchstaben aus Aufgabe 1 vom Arbeitsblatt ein.
  Erst wenn alle stimmen, startet Teil 1. Bei einem Fehler: 20 Sekunden Sperre, ohne Hinweis, welcher Buchstabe falsch ist
  (Sperre und Freischaltung bleiben auch nach dem Neuladen bestehen).
- **Zwei Schritte je Karte** (Wert `zweiterSchritt` in `docs/inhalte.js`): erst „Passt / Passt nicht“, dann das Bedürfnis aus
  STAPEL. Die Erklärung erscheint erst nach Schritt 2.
- **Herzen gegen Durchklicken** (Wert `herzen`, Teil 1: 2, Teil 2: 1): Jeder Fehler kostet ein Herz. Sind alle Herzen weg, beginnt die
  Übung von vorne – in neuer, zufälliger Reihenfolge (Wert `mischen`); in Teil 2 nur Teil 2, Teil 1 bleibt gelöst. Neuladen füllt die Herzen nicht auf.
  „Von vorne beginnen“ geht erst nach **15 Sekunden Pause** (`herzenPauseSekunden` in `einstellungen.js`); Neuladen oder ein neuer Tab kürzen sie nicht ab.
- **Wortgitter** (Teil 3, Wert `typ: 'wortgitter'`, Programm `docs/wortgitter.js`): Wörter und Größe stehen in `docs/inhalte.js`
  (`woerter`, `groesse`; Großbuchstaben, Ä Ö Ü erlaubt). Jedes Handy baut beim Start ein **eigenes, zufälliges Gitter**
  (Abschreiben beim Nachbarn hilft nicht): je die Hälfte der Wörter → und ↓, nichts rückwärts oder schräg, jedes Wort genau
  einmal. Markieren: über das Wort wischen, ersten und letzten Buchstaben antippen oder alle Buchstaben nacheinander antippen.
  Neuladen behält Gitter und Stand; nach dem Lösen gibt es „Noch einmal mit neuem Gitter“. Ohne Herzen.
- **Fabel zum Schluss** (Wert `fabel` bei `tb2ab1z` in `docs/inhalte.js`): Sind alle 16 Wörter gefunden, erscheint unter
  „Übung abgeschlossen!“ die Fabel „Der Tod und der Sterbende“ (nach La Fontaine, in einfacher Sprache) – erst das Bild
  (`docs/fabel.jpg`, 900 × 600, ca. 120 KB), dann der Text. Die Anweisung dazu steht in `danach`.
- Erst wenn alle Karten gelöst sind, erscheinen „Übung abgeschlossen!“ und „Das Wichtigste in Kürze“. Wer einfach
  durchklickt (zu wenige Karten beim ersten Versuch richtig, Wert `mindestens`), bekommt „Hey, nicht einfach durchklicken!“.

## Lehrerseite für den Beamer

- **Jeder Name steht nur einmal** – in der Spalte der Übung, an der die Person gerade arbeitet (mit Stand, z. B. „6/10“;
  gestrichelt = noch nicht begonnen). Oben in jeder Spalte: „5 gerade hier · 12 fertig“.
- **Spalte „Ziel“:** Wer alle Übungen gelöst hat, steht hier in der Reihenfolge des Fertigwerdens mit Uhrzeit –
  Platz 1 🏆, Platz 2–4 🥇🥈🥉, Top 10 mit Platz, danach „Auch fertig: …“ ohne Platz. ⚠ = beim ersten Versuch zu oft falsch.
- **🏆 Siegerehrung** (Knopf unten): Treppchen, Plätze 4 → 3 → 2 → 1 nacheinander aufdecken (Knopf, Leertaste oder →),
  bei Platz 1 Konfetti; Esc schließt.
- **„Oft falsch beim ersten Versuch“** steht unter den Spalten → Karte antippen → **Besprechen** groß auf dem Beamer,
  **Auflösen** zeigt die Lösung.
- Namen entfernen (× beim Namen), **Liste leeren** für eine neue Stunde; sonst automatisches Löschen nach 12 Stunden.

## Datenschutz

Übertragen werden nur der eingegebene Name („Lena K.“), eine zufällige Geräte-Kennung, die Übung, die Zahl der
gelösten Karten und die Nummern der Karten, die beim ersten Versuch falsch waren. Keine Anmeldung, keine Cookies,
keine fremden Schriften oder Skripte. Gelöscht wird nach 12 Stunden ohne Aktivität oder mit „Liste leeren“.

## Texte ändern

Alle Texte stehen in **`docs/inhalte.js`** – mit Anleitung oben in der Datei. Auf GitHub: Datei öffnen → Stift →
ändern → „Commit changes“. Nach 1–2 Minuten ist die Änderung online.

## Neue Übung für ein weiteres Arbeitsblatt

1. In `docs/inhalte.js` einen neuen Block anlegen (Kürzel nur Kleinbuchstaben/Ziffern, höchstens 12 Zeichen, z. B. `tb2ab2x`;
   `raum` z. B. `tb2-ab2`).
2. In `werkzeuge/seiten_erzeugen.py` und `werkzeuge/qr_erzeugen.py` das Kürzel bei `IDS` ergänzen (bei neuem Raum auch `RAEUME`),
   dann beide Skripte ausführen.
3. In `docs/sw.js` die Seite bei `DATEIEN` ergänzen und `VERSION` erhöhen; in `tests/uebungen.test.js` bei `IDS` ergänzen.

## Tests

`node tests/uebungen.test.js` prüft mit Playwright die Übungen in Handygröße (360 px), die Namenseingabe, das Senden
des Fortschritts und die Lehrerseite (mit nachgebildetem Server).

Die Arbeitsblätter und Musterlösungen liegen bewusst **nicht** in diesem Repository, denn es ist öffentlich.

## Dateien

```
docs/                    ← alles, was GitHub Pages veröffentlicht
  inhalte.js             ← ALLE Texte der Übungen
  einstellungen.js       ← Adresse des Workers, Aktualisierungstakt, Sperrwörter für Namen
  app.js, style.css      ← Übungen (Handy)
  lehrer.js, lehrer.css  ← Lehrerseite (Beamer)
  index.html             ← Startseite (nur Hinweis auf den QR-Code)
  tb2ab1x.html, tb2ab1y.html ← Teil 1 und Teil 2 (erzeugt mit werkzeuge/seiten_erzeugen.py)
  lehrer-tb2-ab1.html    ← Lehrerseite (ebenfalls erzeugt)
  fabel.jpg              ← Bild zur Fabel nach dem Wortgitter
  sw.js                  ← Offline-Speicher (nach größeren Änderungen VERSION erhöhen)
qr/                      ← QR-Codes
werkzeuge/               ← QR-Codes und Seiten erzeugen
tests/                   ← automatische Tests
```

## Handy-Übung mit Arena zum AB „Sterbephasen nach Kübler-Ross“ (Cloudflare, Ordner `arena/`)

Für die Schnellen (freiwillig). Läuft **nicht** bei GitHub Pages, sondern als eigenes Cloudflare-Projekt **kb1-sterben**
(Durable Object für die Live-Verbindung). Der Spielteil ist aus der Krisen-Arena (Repository `3BFP2_ETH_Krise`) übernommen.

| Wofür | Adresse |
|---|---|
| Handy (QR-Code auf dem AB, `qr/qr_ab2.png`) | https://kb1-sterben.klawittersven.workers.dev/ab2/ |
| Beamer 3BFP3/1 | https://kb1-sterben.klawittersven.workers.dev/ab2/beamer?klasse=1 |
| Beamer 3BFP3/2 | https://kb1-sterben.klawittersven.workers.dev/ab2/beamer?klasse=2 |
| Testversion mit Computergegnern | Handy …/ab2/?klasse=test · Beamer …/ab2/beamer?klasse=test |

**Ablauf am Handy**
1. Vorname (bei gleichem Vornamen + Anfangsbuchstabe des Nachnamens) und Klasse – kein Raumcode, eine Arena je Klasse und Tag.
2. **Sterbephasen zuordnen:** 7 Sätze von sterbenden Menschen (zufällige Reihenfolge) je einer der fünf Phasen zuordnen
   (Begriffe wie auf dem AB, z. B. „Wut (= Zorn)“). Richtig → grün mit Erklärung, „Weiter“. Falsch → Tipp ohne Lösung, ein Herz weg.
   2 Herzen; sind beide weg: 15 Sekunden Pause, dann von vorn in neuer Reihenfolge. Der Server prüft jede Antwort.
   Sätze, Erklärungen und Tipps: `arena/public/ab2/js/karten.js`.
3. **Überraschung:** Bis hierher sehen AB, Folie, Handy („Handy-Übung“) und Beamer („Sterbephasen zuordnen“) aus wie eine
   normale Übung. Danach: „Überraschung! Die Übung ist noch nicht zu Ende … Halten Sie Ihr Handy quer“ → **„Los geht's 🎯“** →
   Runden im Artillerie-Spiel (60 s, nur Raketen, kein Wind). Das Spiel heißt jetzt „Arena“.
4. **Warteraum mit Zielscheibe (seit 15.12.2026):** Nach „Los geht's“ ist man **sofort in der Lobby** und schießt auf
   Zielscheiben, bis eine Runde startet (dann geht es direkt ins Spiel) – auch nach jeder Runde. Oben im Steuerpult steht,
   was passiert („⏳ Warten auf eine zweite Person …“, grün „▶ Start in 12 s · 3 Personen“), unten der Tipp zum letzten Schuss
   („Etwas zu kurz – ein bisschen mehr Kraft“). Nach einem Treffer kommt eine neue Zielscheibe; zerstört man den eigenen Panzer,
   ebenfalls. (Vorher musste man erst treffen, um in die Lobby zu kommen: In der 3BFP3/1 blieben so am 15.12.2026 8 von 11
   in der Übung hängen – nur eine echte Runde kam zustande. Der Tipp stand außerdem über dem Spielfeld und verdeckte im
   Hochformat Panzer und Flugbahn.)
5. **Ab 2 Wartenden** 15 s auf weitere warten (bei 4: 5 s), dann Maps mit höchstens 4 Panzern. Wer 30 s allein wartet,
   spielt gegen „CPU“ – **kommt währenddessen jemand dazu, wird die CPU-Runde abgebrochen** und die beiden spielen gegeneinander.
6. **Hochformat:** Die Spielansicht wird um 90° gedreht angezeigt (steht dann quer – Handy nach links kippen). Das klappt
   auch auf dem iPhone und mit Drehsperre. Dreht der Browser mit, gilt das normale Querformat. Android (Chrome) dreht im
   Vollbild selbst ins Querformat; das iPhone erlaubt Webseiten weder Vollbild noch festes Querformat.

**Beamer:** zuerst Stand der Zuordnung je Name (z. B. 📝 5/7 ❤️, ⏸ Pause) und „Häufige Fehler“, sobald die oder der Erste
fertig ist die Bestenliste nach Siegen (🏆 Platz 1, 🥇🥈🥉 Platz 2–4, 👍 Platz 5). Status je Name: 🎉 liest Überraschung ·
⏳ wartet 🎯 (an der Zielscheibe) · 🎮 Map 2 · 🤖 gegen CPU · offline. Namen antippen: ⛔ keine Medaille oder entfernen.
**„▶ Alle in die Arena (n)“**: alle, die warten, gegen die CPU spielen oder noch die Überraschung lesen, kommen sofort
gemeinsam auf Maps (je höchstens 4; allein → gegen die CPU) – z. B. ein paar Minuten vor Stundenende. Laufende Runden laufen
weiter, die Automatik bleibt. „🏁 Spiel beenden“ → Siegerehrung. Menü: Vollbild, QR groß, Liste leeren, andere Klasse. Kein Kennwort.

**Datenschutz:** gespeichert werden nur Vorname, Stand der Zuordnung, Siege und die Zahl falscher Antworten je Satz –
nach 16 Stunden wird alles gelöscht. Keine Protokolle bei Cloudflare.

**Einmalig einrichten (Cloudflare):** Workers & Pages → Create → **Import a repository** → dieses Repository →
Projektname **kb1-sterben** (dann stimmt die Adresse im QR-Code) → Deploy. Die Datei `wrangler.jsonc` im Hauptordner
sagt Cloudflare, dass nur `arena/` gebraucht wird. Danach geht jede Änderung an `main` nach ca. einer Minute online.
Die übrigen Übungen in `docs/` bleiben unverändert bei GitHub Pages.

**Prüfungen:** `node arena/tests/arena.test.mjs` (Zuordnung + Simulation mit echtem Spielkern),
`node arena/tests/arena-testmodus.test.mjs`, Browser-Test: `python3 -m http.server 8788 -d arena/public &` und
`NODE_PATH=<playwright> node arena/tests/arena-e2e.mjs`.

## Einstieg „In welcher Reihenfolge?“ zum AB „Sterbephasen nach Kübler-Ross“ (Cloudflare, Ordner `arena/public/einstieg/`)

Think-Pair-Share mit den fünf Fabel-Bildern („Der Tod und der Sterbende“, gleiche Szene, der alte Mann reagiert jedes Mal anders).
Läuft im selben Cloudflare-Projekt **kb1-sterben** wie die Arena (eigenes Durable Object `EinstiegRaum`, Code `arena/worker/einstieg.js`).

| Wofür | Adresse |
|---|---|
| Handy (QR-Code auf der Folie) | https://kb1-sterben.klawittersven.workers.dev/einstieg/ |
| Beamer 3BFP3/1 | https://kb1-sterben.klawittersven.workers.dev/einstieg/beamer?klasse=1 |
| Beamer 3BFP3/2 | https://kb1-sterben.klawittersven.workers.dev/einstieg/beamer?klasse=2 |
| Testversion | Handy …/einstieg/?klasse=test · Beamer …/einstieg/beamer?klasse=test |

**Bilder** (`arena/public/einstieg/img/bild1.jpg` … `bild5.jpg`; am Handy und in den kleinen Vorschaubildern am Beamer nur der
Ausschnitt mit dem alten Mann: `ausschnitt1.jpg` … `ausschnitt5.jpg`; angezeigt mit Buchstaben wie auf den Folien): V (bild1) bittet um Zeit ·
Z (bild2) ruhig, Hände gefaltet · W (bild3) droht mit der Faust · D (bild4) zusammengesunken, Hand vor dem Gesicht · N (bild5) wendet sich ab.
Reihenfolge nach Kübler-Ross: **N – W – V – D – Z** (intern 5 – 3 – 1 – 4 – 2). Die Buchstaben sind die Anfangsbuchstaben der Phasen
(nicht DABDA, weil dort Buchstaben doppelt vorkommen).

**Handy:** Vorname (Anfangsbuchstabe des Nachnamens nur, wenn der Vorname in der Klasse schon vergeben ist) und Klasse →
Bilder in der eigenen Reihenfolge antippen → nach dem 5. Bild **automatisch abgeschickt** (kein Knopf, den man vergessen kann;
„Noch einmal senden“ erscheint nur bei einem Verbindungsfehler) → „Warum? Erklären Sie es Ihrem Nachbarn“ (dazu die eigenen Bilder groß untereinander, mit „Zuerst“ … „Am Ende“ – zum Durchscrollen beim Erklären) → ändern möglich, solange gesammelt wird.
Kein Richtig/Falsch. Nach der Auflösung zeigt das Handy die Reihenfolge nach Kübler-Ross neben der eigenen und fragt „Muss es immer so ablaufen?“.

**Beamer:** 1. Sammeln: QR-Code, wer abgegeben hat (Reihenfolgen verdeckt). 2. **📊 Ergebnis zeigen** (Abgabe gesperrt): je Platz
(Zuerst … Am Ende) die Bilder mit Anzahl, häufigste Reihenfolgen, auf Wunsch Namen mit Reihenfolge. 3. **🎓 Kübler-Ross zeigen**:
Reihenfolge mit Phasennamen und „x von n haben genau diese Reihenfolge gewählt – sind die anderen falsch?“. Namen antippen: entfernen.
Menü: Vollbild, QR groß, Liste leeren, andere Klasse. Kein Kennwort, keine Medaillen (es geht ums Nachdenken, nicht ums Tempo).

**Datenschutz:** gespeichert werden nur Vorname, eine zufällige Geräte-Kennung und die Reihenfolge – nach 16 Stunden wird alles gelöscht.

**Prüfung:** `node arena/tests/einstieg.test.mjs`

**Danksagung (Arena):** Dirk Plate – Cannonhill (Programmierung), Heiko Plate – Sound und Musik; Spiellogik und Grafiken
(`arena/public/ab2/img/`) aus dem Original, mit Erlaubnis verwendet (übernommen aus KBS-Cannonhill). univrsal – SDL2-Portierung
cannonhill-sdl. Kazuhiko Arase – qrcode-generator (MIT, `arena/public/ab2/js/vendor/`).
