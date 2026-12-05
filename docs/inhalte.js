/* ==========================================================================
   INHALTE – KB I · Sterben und Tod (3BFP3, Themenblock II)
   ==========================================================================

   In dieser Datei stehen ALLE Texte der Übungen.
   Sie können die Texte hier ändern, ohne etwas vom Programm zu verstehen
   (auf GitHub: Datei öffnen → Stift „Edit this file“ → ändern → „Commit changes“;
   nach 1–2 Minuten ist die Änderung online).

   So ändern Sie einen Text sicher:
   - Ändern Sie nur, was ZWISCHEN den einfachen Hochkommas ' … ' steht.
   - Die Hochkommas selbst, die Kommas am Zeilenende und die Klammern
     { } [ ] müssen stehen bleiben.
   - Deutsche Anführungszeichen „ … “ dürfen Sie im Text frei verwenden.
     Ein einfaches Hochkomma (') im Text müssen Sie als \' schreiben.
   - **fett** funktioniert in Karten, Erklärungen, Tipps und Merksätzen.

   Aufbau einer Übung:
     ab          – Arbeitsblatt (erscheint in der Kopfzeile)
     titel       – Überschrift der Übung
     anweisung   – Arbeitsanweisung über den Karten
     knoepfe     – die Antwortknöpfe: kuerzel (intern, nur GROSSBUCHSTABEN, höchstens 6)
                   und text (auf dem Knopf)
     hilfe       – (optional) aufklappbarer Hilfe-Kasten: titel + punkte
     mindestens  – so viele Karten müssen beim ERSTEN Versuch richtig sein,
                   sonst gibt es statt des Merksatzes „Nicht einfach durchklicken!“
     karten      – die Aussagen (siehe unten)
     merksatz    – erscheint erst, wenn alle Karten richtig gelöst sind
                   (kurze Zusammenfassung „Das Wichtigste in Kürze“).
     raum        – zu welchem Arbeitsblatt die Übung gehört (z. B. 'tb2-ab1');
                   danach richtet sich die Fortschrittsanzeige für den Beamer.
     zweiterSchritt – (optional) zweite Frage je Karte, nachdem die erste richtig ist:
                   frage, knoepfe (kuerzel + text) und tipp (allgemeiner Tipp nach einem Fehler)
     herzen      – (optional) so viele Fehler sind erlaubt; sind alle Herzen weg, beginnt die Übung von vorne
     mischen     – (optional) true: Karten bei jedem Start in zufälliger Reihenfolge
     danach      – Hinweis nach dem Lösen: welche Aufgabe auf dem Arbeitsblatt jetzt dran ist
                   (Titel genau wie auf dem Arbeitsblatt).

   Aufbau einer Karte:
     nummer      – die Nummer auf der Karte
     text        – die Aussage
     richtig     – Kürzel der richtigen Antwort, z. B. 'P'
                   (mehrere richtige Antworten: ['P', 'N'])
     erklaerung  – erscheint, wenn richtig geantwortet wurde
     tipp        – erscheint nach einer falschen Antwort
                   (die richtige Lösung wird nie direkt verraten)
     bedarf      – (nur mit zweiterSchritt) Kürzel der richtigen Antwort im zweiten Schritt, z. B. 'E' oder ['A', 'P']
     tipp2       – (optional) eigener Tipp nach einem Fehler im zweiten Schritt
   ========================================================================== */

var INHALTE = {

  /* ------------------------------------------------------------------------
     Texte, die auf allen Übungsseiten gleich sind
     ------------------------------------------------------------------------ */
  allgemein: {
    kopfzeile: 'KB I – Sterben und Tod',
    merksatzUeberschrift: 'Das Wichtigste in Kürze',
    // {x} und {y} werden automatisch durch Zahlen ersetzt.
    fortschritt: '{x} von {y} richtig',
    ersterVersuch: 'Beim ersten Versuch richtig: {x} von {y}',
    nochEinmal: 'Noch einmal üben',
    richtigText: 'Richtig!',
    falschText: 'Noch nicht richtig – versuchen Sie es noch einmal.',
    tippVorwort: 'Tipp:',
    // {x} = beim ersten Versuch richtig, {y} = Anzahl Karten, {z} = nötige Mindestzahl
    durchklickenTitel: 'Hey, nicht einfach durchklicken!',
    durchklickenText: 'Beim ersten Versuch richtig: {x} von {y} – nötig sind mindestens {z}. Lesen Sie jede Karte genau und überlegen Sie, bevor Sie antworten.',
    durchklickenKnopf: 'Übung neu starten',
    // Überschrift des Hinweises, der nach dem Lösen erscheint (Text je Übung unter „danach“)
    fertigTitel: 'Übung abgeschlossen!',

    // Namenseingabe (nur wenn die Fortschrittsanzeige eingerichtet ist, siehe einstellungen.js)
    nameTitel: 'Wer sind Sie?',
    nameText: 'Geben Sie Ihren **Vornamen** und den **ersten Buchstaben Ihres Nachnamens** ein. Ihre Lehrkraft sieht auf dem Beamer, wie weit die Klasse ist.',
    nameBeispiel: 'z. B. Lena K.',
    nameKnopf: 'Los geht’s',
    nameFehler: 'Bitte so eingeben: Vorname, Leerzeichen, erster Buchstabe des Nachnamens – z. B. „Lena K.“',
    nameDatenschutz: 'Gespeichert werden nur Ihr Name, Ihr Fortschritt und bei welchen Karten der erste Versuch falsch war (die Lehrkraft sieht das nur zusammengefasst für die Klasse). Alles wird nach spätestens 12 Stunden automatisch gelöscht.',
    nameAnzeige: 'Angemeldet als {x}',
    nameAendern: 'ändern',

    // Herzen (nur Übungen mit „herzen“): bei jedem Fehler ist ein Herz weg; {x} = Anzahl Herzen
    herzenLabel: 'Herzen: {x} von {y}',
    herzenWegTitel: 'Keine Herzen mehr!',
    herzenWegText: 'Sie haben {x} Fehler gemacht. Lesen Sie jede Situation genau, bevor Sie tippen. Die Übung beginnt von vorne – die Reihenfolge der Karten ändert sich.',
    herzenWegKnopf: 'Von vorne beginnen',
    // erscheint, wenn der erste Schritt richtig ist und der zweite noch fehlt
    schritt2Hinweis: 'Jetzt noch Schritt 2.'
  },

  /* ========================================================================
     AB 1 – Sterbende Menschen begleiten (Bedürfnisse am Lebensende)
     ======================================================================== */

  tb2ab1x: {
    ab: 'Bedürfnisse am Lebensende',
    raum: 'tb2-ab1',
    titel: 'Für die Schnellen: Passt das zur Begleitung?',
    anweisung: 'Lesen Sie jede Situation. **1.** Passt das Verhalten der Pflegekraft zur Begleitung sterbender Menschen? **2.** Um welches Bedürfnis aus STAPEL geht es? Achtung: Sie haben nur **zwei Herzen** – bei jedem Fehler verlieren Sie eins.',
    knoepfe: [
      { kuerzel: 'P', text: 'Passt' },
      { kuerzel: 'N', text: 'Passt nicht' }
    ],
    zweiterSchritt: {
      frage: 'Um welches Bedürfnis geht es?',
      knoepfe: [
        { kuerzel: 'S', text: 'Schmerzen' },
        { kuerzel: 'T', text: 'Tod' },
        { kuerzel: 'A', text: 'Abschließen' },
        { kuerzel: 'P', text: 'Persönlichkeit' },
        { kuerzel: 'E', text: 'Entscheidungen' },
        { kuerzel: 'L', text: 'Leisten' }
      ],
      tipp: 'Lesen Sie die Situation noch einmal: Was ist dem Menschen hier wichtig? Die Hilfe oben zeigt alle sechs Bedürfnisse.'
    },
    herzen: 2,
    mischen: true,
    hilfe: {
      titel: 'Hilfe: die sechs Bedürfnisse am Lebensende (STAPEL)',
      punkte: [
        '**S** – Schmerzen und Beschwerden lindern',
        '**T** – Sich auf den Tod vorbereiten können',
        '**A** – Das Leben abschließen',
        '**P** – Als einzigartige Persönlichkeit wahrgenommen werden',
        '**E** – In Entscheidungen eingebunden sein',
        '**L** – Einen Beitrag für andere leisten'
      ]
    },
    mindestens: 7,
    karten: [
      { nummer: 1, text: 'Herr Brandt möchte heute nicht gewaschen werden, weil er sehr müde ist. Die Pflegefachfrau verschiebt die Körperpflege und fragt ihn später noch einmal.', richtig: 'P', bedarf: 'E',
        erklaerung: 'Passt: Herr Brandt **entscheidet mit (E)**. Die Pflege richtet sich nach seinen Wünschen – im Hier und Jetzt.', tipp: 'Wer bestimmt hier, was passiert?',
        tipp2: 'Wer bestimmt, wann gewaschen wird?' },
      { nummer: 2, text: 'Frau Lang hat Angst vor Schmerzen in der Nacht. Die Pflegekraft sagt: „Das wird schon nicht so schlimm.“', richtig: 'N', bedarf: 'S',
        erklaerung: 'Passt nicht: Die Angst vor Schmerzen ernst nehmen **(S)**. Besser: Schmerzen regelmäßig einschätzen und mit der Ärztin besprechen, was in der Nacht hilft.', tipp: 'Fühlt sich Frau Lang mit ihrer Angst ernst genommen?',
        tipp2: 'Wovor hat Frau Lang Angst?' },
      { nummer: 3, text: 'Herr Nowak möchte über seine Beerdigung sprechen. Die Pflegekraft wechselt schnell das Thema.', richtig: 'N', bedarf: 'T',
        erklaerung: 'Passt nicht: Herr Nowak möchte **sich auf den Tod vorbereiten (T)**. Besser: zuhören und das Gespräch zulassen.', tipp: 'Was möchte Herr Nowak – und was bekommt er?',
        tipp2: 'Die Beerdigung ist nach seinem Tod. Was möchte er jetzt schon tun?' },
      { nummer: 4, text: 'Herr Schmid möchte seiner Enkelin seine Briefmarkensammlung schenken. Die Pflegekraft hilft, ein Treffen zu organisieren.', richtig: 'P', bedarf: 'L',
        erklaerung: 'Passt: Herr Schmid kann noch **etwas für andere tun (L)**. Das tut vielen Sterbenden gut.', tipp: 'Hilft die Pflegekraft Herrn Schmid, seinen Wunsch zu erfüllen?',
        tipp2: 'Herr Schmid möchte jemandem etwas geben.' },
      { nummer: 5, text: 'Die Ärztin, die Pflegekraft und Herr Vogel besprechen gemeinsam, ob er noch einmal ins Krankenhaus verlegt werden möchte.', richtig: 'P', bedarf: 'E',
        erklaerung: 'Passt: Herr Vogel ist **in die Entscheidung eingebunden (E)**. Klare Absprachen nehmen Sterbenden oft Angst.', tipp: 'Wird Herr Vogel gefragt?',
        tipp2: 'Was machen die drei hier gemeinsam?' },
      { nummer: 6, text: 'Frau Krüger ist sehr schwach und schläft viel. Ohne sie zu fragen, plant das Team ein tägliches Gehtraining, damit sie in vier Wochen wieder allein laufen kann.', richtig: 'N', bedarf: 'E',
        erklaerung: 'Passt nicht: Frau Krüger wird **nicht gefragt (E)**. Am Lebensende ist nicht mehr Heilung (**kurativ**) das Ziel, sondern **Lebensqualität im Hier und Jetzt** – was ihr heute guttut, bestimmt sie selbst.', tipp: 'Was ist am Lebensende das Ziel der Pflege?',
        tipp2: 'Wurde Frau Krüger gefragt?' },
      { nummer: 7, text: 'Ein Pfleger fragt Herrn Weber, wer im Notfall angerufen werden soll – auch nachts.', richtig: 'P', bedarf: 'T',
        erklaerung: 'Passt: Gute Vorbereitung **(T)**. Herr Weber und seine Angehörigen wissen, was passiert, wenn es ihm schlechter geht.', tipp: 'Bereitet diese Frage auf etwas vor?',
        tipp2: 'Worauf bereitet die Frage Herrn Weber vor?' },
      { nummer: 8, text: 'Frau Berger möchte noch einmal mit ihrer Schwester sprechen, mit der sie seit Jahren zerstritten ist. Die Pflegekraft fragt, ob sie beim Anruf helfen soll.', richtig: 'P', bedarf: 'A',
        erklaerung: 'Passt: Frau Berger möchte **ihr Leben abschließen (A)** – dazu gehört, Konflikte zu lösen und Abschied zu nehmen.', tipp: 'Was ist Frau Berger am Ende ihres Lebens wichtig?',
        tipp2: 'Frau Berger möchte einen alten Streit lösen.' },
      { nummer: 9, text: 'Eine Pflegekraft nennt Frau Peters bei der Übergabe nur „der Tumor in Zimmer 5“.', richtig: 'N', bedarf: 'P',
        erklaerung: 'Passt nicht: Frau Peters will **als Person wahrgenommen werden (P)** – nicht als Krankheit. Das gehört zu ihrer Würde.', tipp: 'Wird Frau Peters hier als Mensch gesehen?',
        tipp2: 'Wie wird Frau Peters hier genannt – als Mensch oder als Krankheit?' },
      { nummer: 10, text: 'Frau Yilmaz erzählt von ihrer Zeit als Schneiderin. Die Auszubildende unterbricht: „Wir müssen jetzt den Blutdruck messen.“', richtig: 'N', bedarf: ['A', 'P'],
        erklaerung: 'Passt nicht: Zuhören ist hier wichtiger. Frau Yilmaz blickt auf ihr Leben zurück **(A)** und möchte **als Person gesehen werden (P)**.', tipp: 'Was ist für Frau Yilmaz in diesem Moment wichtig?',
        tipp2: 'Frau Yilmaz erzählt von ihrem Leben.' }
    ],
    merksatz: 'Am Lebensende ist nicht mehr Heilung das Ziel, sondern **Würde, möglichst wenige Beschwerden und Lebensqualität – im Hier und Jetzt**. Der sterbende Mensch bestimmt den Weg: Pflegende fragen nach Wünschen, hören zu und lassen sich leiten.',
    danach: 'Stark – Sie sind fertig! Vergleichen Sie Ihre Maßnahmen aus **Aufgabe 2** noch einmal mit den Erklärungen.'
  }
};
