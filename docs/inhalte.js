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
     weiter      – (optional) Knopf nach dem Lösen zur nächsten Übung: ziel (Kürzel) und text
     voraussetzung – (optional) Kürzel einer Übung, die vorher gelöst sein muss
                  (voraussetzungText – optional eigener Hinweis, solange sie gesperrt ist)
     freischalten – (optional) vor der Übung die Lösungen einer Aufgabe vom Arbeitsblatt abfragen;
                   bei einem Fehler Sperre von sperreSekunden (verrät nicht, welcher Buchstabe falsch ist)
     herzenWegText – (optional) eigener Text, wenn alle Herzen weg sind
     danach      – Hinweis nach dem Lösen: welche Aufgabe auf dem Arbeitsblatt jetzt dran ist
                   (Titel genau wie auf dem Arbeitsblatt).

   Aufbau einer Karte:
     nummer      – die Nummer auf der Karte
     text        – die Aussage
     richtig     – Kürzel der richtigen Antwort, z. B. 'P'
                   (mehrere richtige Antworten: ['P', 'N'])
     erklaerung  – erscheint, wenn richtig geantwortet wurde
     tipp        – (optional) erscheint nach einer falschen Antwort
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
    nameFehler: 'Bitte geben Sie Ihren Vornamen ein (nur Buchstaben) – gern mit dem ersten Buchstaben Ihres Nachnamens, z. B. „Lena K.“',
    nameWarten: 'Einen Moment …',
    // Rückfrage, wenn es den Namen in dieser Übung schon gibt ({x} = vorhandener Name, {v} = Vorname)
    konfliktTitel: 'Gibt es Sie schon?',
    konfliktGleich: 'Den Namen **„{x}“** gibt es hier schon. Sind Sie das – zum Beispiel auf einem anderen Handy oder in einem anderen Browser?',
    konfliktVorname: 'Den Vornamen **{v}** gibt es hier schon: {x}. Sind Sie das?',
    konfliktJa: 'Ja, das bin ich',
    konfliktJaName: 'Ja, ich bin {x}',
    konfliktNein: 'Nein, ich bin jemand anderes',
    nachnameNoetig: 'Dann ergänzen Sie bitte den **ersten Buchstaben Ihres Nachnamens** – z. B. „{v} K.“',
    zweiterBuchstabe: 'Dann ergänzen Sie bitte einen **zweiten Buchstaben** Ihres Nachnamens – z. B. „{v} Ka.“',
    nameDatenschutz: 'Gespeichert werden nur Ihr Name, Ihr Fortschritt und bei welchen Karten der erste Versuch falsch war (die Lehrkraft sieht das nur zusammengefasst für die Klasse). Alles wird nach spätestens 12 Stunden automatisch gelöscht.',
    nameAnzeige: 'Angemeldet als {x}',
    nameAendern: 'ändern',

    // Herzen (nur Übungen mit „herzen“): bei jedem Fehler ist ein Herz weg; {x} = Anzahl Herzen
    herzenLabel: 'Herzen: {x} von {y}',
    herzenWegTitel: 'Keine Herzen mehr!',
    herzenWegText: 'Sie haben {x} Fehler gemacht. Lesen Sie jede Situation genau, bevor Sie tippen. Die Übung beginnt von vorne – die Reihenfolge der Karten ändert sich.',
    herzenWegKnopf: 'Von vorne beginnen',
    herzenPauseText: 'Pause: In {s} Sekunden können Sie neu beginnen.',
    herzenPauseVorbei: 'Jetzt können Sie neu beginnen.',
    // erscheint, wenn der erste Schritt richtig ist und der zweite noch fehlt
    schritt2Hinweis: 'Jetzt noch Schritt 2.',
    // erscheint, wenn eine Übung eine Voraussetzung hat (z. B. Teil 2 erst nach Teil 1)
    voraussetzungText: 'Bitte lösen Sie zuerst **Teil 1**. Scannen Sie dazu den QR-Code auf Ihrem Arbeitsblatt.'
  },

  /* ========================================================================
     AB 1 – Sterbende Menschen begleiten (Bedürfnisse am Lebensende)
     ======================================================================== */

  tb2ab1x: {
    ab: 'Bedürfnisse am Lebensende',
    raum: 'tb2-ab1',
    titel: 'Teil 1: Passt das zur Begleitung?',
    anweisung: 'Lesen Sie jede Situation. **1.** Passt das Verhalten der Pflegekraft zur Begleitung sterbender Menschen? **2.** Um welches Bedürfnis aus STAPEL geht es? Achtung: Sie haben nur **zwei Herzen** – bei jedem Fehler verlieren Sie eins. Sind beide weg, beginnt die Übung nach 15 Sekunden Pause von vorne.',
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
    weiter: { ziel: 'tb2ab1y', text: 'Weiter zu Teil 2 →' },
    freischalten: {
      titel: 'Bevor es losgeht: Ihre Lösungen aus Aufgabe 1',
      text: 'Geben Sie Ihre Buchstaben aus **Aufgabe 1** vom Arbeitsblatt ein. Erst wenn alle stimmen, startet Teil 1. Lösen Sie also zuerst Aufgabe 1 und 2 auf dem Papier.',
      zeile: 'Aufgabe 1 – Nr. {x}',
      knoepfe: ['S', 'T', 'A', 'P', 'E', 'L'],
      aufgaben: [
        { nr: 1, richtig: 'S' },
        { nr: 2, richtig: 'A' },
        { nr: 3, richtig: 'E' },
        { nr: 4, richtig: 'T' },
        { nr: 5, richtig: ['A', 'T'] }
      ],
      knopf: 'Prüfen',
      sperreSekunden: 20,
      fehlerText: '**Mindestens ein Buchstabe stimmt nicht.** Lösen Sie Aufgabe 1 zuerst sorgfältig auf dem Papier – lesen Sie jede Situation und die STAPEL-Tabelle genau.',
      warteText: 'Neuer Versuch in {x} Sekunden …',
      nochmalText: 'Sie können es jetzt noch einmal versuchen. Prüfen Sie Ihre Buchstaben auf dem Arbeitsblatt.'
    },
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
    danach: 'Teil 1 geschafft! Jetzt kommt **Teil 2**: Können Sie STAPEL schon auswendig?'
  },

  tb2ab1y: {
    ab: 'Bedürfnisse am Lebensende',
    raum: 'tb2-ab1',
    titel: 'Teil 2: Können Sie STAPEL auswendig?',
    voraussetzung: 'tb2ab1x',
    anweisung: '**Hinweis:** Lösen Sie die folgenden 6 Aufgaben, **ohne** auf dem AB nachzusehen. So prüfen Sie, ob Sie die Bedeutung von STAPEL schon auswendig können. Tippen Sie jeweils auf den passenden Buchstaben. Sie haben nur **ein Herz** – nach einem Fehler beginnt Teil 2 nach 15 Sekunden Pause von vorne.',
    knoepfe: [
      { kuerzel: 'S', text: 'S' },
      { kuerzel: 'T', text: 'T' },
      { kuerzel: 'A', text: 'A' },
      { kuerzel: 'P', text: 'P' },
      { kuerzel: 'E', text: 'E' },
      { kuerzel: 'L', text: 'L' }
    ],
    herzen: 1,
    mischen: true,
    herzenWegText: 'Das war leider falsch. Teil 2 beginnt von vorne – die Reihenfolge ändert sich. Teil 1 bleibt gelöst.',
    mindestens: 0,
    karten: [
      { nummer: 1, text: 'Viele Sterbende haben Angst vor Schmerzen oder Atemnot. Sie brauchen eine gute Behandlung ihrer Schmerzen und Beschwerden.', richtig: 'S',
        erklaerung: 'S wie **„Schmerzen und Beschwerden lindern“**' },
      { nummer: 2, text: 'Der Mensch möchte wissen, was auf ihn zukommt, und planen, was nach dem Tod sein soll (z. B. Trauerfeier, Testament).', richtig: 'T',
        erklaerung: 'T wie **„Sich auf den Tod vorbereiten können“**' },
      { nummer: 3, text: 'Auf das Leben zurückblicken, Konflikte lösen, Zeit mit geliebten Menschen verbringen und Abschied nehmen. Glaube und Rituale können wichtig sein.', richtig: 'A',
        erklaerung: 'A wie **„Das Leben abschließen“**' },
      { nummer: 4, text: 'Als ganzer Mensch gesehen werden – nicht nur als „Kranke“ oder als Krankheit.', richtig: 'P',
        erklaerung: 'P wie **„Als einzigartige Persönlichkeit wahrgenommen werden“**' },
      { nummer: 5, text: 'Der Mensch entscheidet mit, z. B. über Behandlung, Pflege und Medikamente. Klare Absprachen nehmen Angst.', richtig: 'E',
        erklaerung: 'E wie **„In Entscheidungen eingebunden sein“**' },
      { nummer: 6, text: 'Noch etwas weitergeben: Wissen, Erinnerungen oder Dinge verschenken.', richtig: 'L',
        erklaerung: 'L wie **„Einen Beitrag für andere leisten“**' }
    ],
    merksatz: '**S**chmerzen und Beschwerden lindern · sich auf den **T**od vorbereiten können · das Leben **a**bschließen · als einzigartige **P**ersönlichkeit wahrgenommen werden · in **E**ntscheidungen eingebunden sein · einen Beitrag für andere **l**eisten.',
    weiter: { ziel: 'tb2ab1z', text: 'Weiter zu Teil 3 →' },
    danach: 'Stark – Sie kennen STAPEL! Jetzt kommt **Teil 3**: ein Wortgitter mit Begriffen aus der Stunde.'
  },

  /* Teil 3: Wortgitter (eigene Programmdatei wortgitter.js).
     woerter – GROSSBUCHSTABEN, Ä Ö Ü erlaubt, höchstens so lang wie das Gitter (groesse).
     Das Handy baut bei jedem Start ein neues Gitter: je die Hälfte der Wörter von links nach rechts (→)
     und von oben nach unten (↓), nichts rückwärts oder schräg; jedes Wort steht genau einmal darin. */
  tb2ab1z: {
    ab: 'Bedürfnisse am Lebensende',
    raum: 'tb2-ab1',
    typ: 'wortgitter',
    titel: 'Teil 3: Wortgitter',
    voraussetzung: 'tb2ab1y',
    voraussetzungText: 'Bitte lösen Sie zuerst **Teil 1 und Teil 2**. Scannen Sie dazu den QR-Code auf Ihrem Arbeitsblatt.',
    anweisung: 'Finden Sie die **16 Begriffe** aus der Stunde im Gitter. Die Wörter stehen nur **von links nach rechts (→)** oder **von oben nach unten (↓)**.',
    markieren: '**So markieren Sie ein Wort:** über das Wort wischen – oder den ersten und den letzten Buchstaben antippen.',
    groesse: 14,
    woerter: ['PALLIATIV', 'KURATIV', 'LEBENSQUALITÄT', 'WÜRDE', 'AUTONOMIE', 'BEGLEITEN', 'HOSPIZ', 'SCHMERZEN',
      'BESCHWERDEN', 'ENTSCHEIDUNG', 'PERSÖNLICHKEIT', 'ABSCHIED', 'RITUALE', 'TESTAMENT', 'ZUHÖREN', 'WÜNSCHE'],
    // {x} = gefunden, {y} = Anzahl Wörter, {w} = Wort
    fortschritt: '{x} von {y} gefunden',
    gefundenText: 'Gefunden: {w}',
    schonText: '{w} haben Sie schon gefunden.',
    danebenText: 'Das ist kein gesuchtes Wort – versuchen Sie es noch einmal.',
    anfangText: 'Anfang gewählt. Tippen Sie jetzt den **letzten Buchstaben** an.',
    weiterTippenText: 'Noch kein gesuchtes Wort. Tippen Sie den letzten Buchstaben an – oder den ersten noch einmal, um neu zu beginnen.',
    listeTitel: 'Diese Wörter sind versteckt:',
    neuesGitter: 'Noch einmal mit neuem Gitter',
    danach: 'Super – Sie haben alle 16 Begriffe gefunden! Zum Schluss: eine **Fabel** über den Tod. Sehen Sie sich das Bild an und lesen Sie die Geschichte.',

    /* Fabel – erscheint erst, wenn alle 16 Wörter gefunden sind: erst das Bild, dann der Text.
       absaetze: jeder Eintrag ist ein Absatz; { ueberschrift: '…' } = Zwischenüberschrift,
       { liste: ['…', '…'] } = Aufzählung. **fett** funktioniert. */
    fabel: {
      bild: 'fabel.jpg',
      bildAlt: 'Zeichnung im alten Stil: Der Tod als Skelett mit Sense beugt sich zu einem alten Mann im Sessel. Der Mann hebt erschrocken die Hand.',
      titel: 'Der Tod und der Sterbende',
      untertitel: 'nach Jean de La Fontaine (1678)',
      absaetze: [
        'Ein Mann ist über 100 Jahre alt. Er liegt im Sterben. Da kommt der Tod zu ihm.',
        'Der alte Mann beschwert sich:',
        '„Warum hast du es so eilig? Du hast mich nicht gewarnt! Ich habe noch kein Testament geschrieben. Warte doch noch ein bisschen! Meine Frau will, dass wir zusammen in den Himmel gehen. Ich möchte auch noch etwas für meinen Neffen tun. Und ich will an mein Haus noch einen Anbau bauen. Warum bist du so schnell? Du bist ein schrecklicher Gott!“',
        'Der Tod antwortet:',
        '„Alter Mann, du bist überrascht? Das ist nicht fair. Du bist 100 Jahre alt! In Paris gibt es nur zwei Menschen, die so alt sind wie du. In ganz Frankreich gibt es nur zehn.',
        'Du sagst: ‚Du hast mich nicht gewarnt.‘ Mit einer Warnung hättest du dich vorbereitet. Du hättest dein Testament geschrieben, deinem Neffen geholfen und dein Haus fertig gebaut.',
        'Aber ich habe dich oft gewarnt:',
        { liste: [
          'Deine Hände und Füße haben gezittert.',
          'Deine Stirn hat Falten bekommen.',
          'Dein Herz und dein Kopf sind schwach geworden.',
          'Du schmeckst, siehst und hörst kaum noch etwas.',
          'Du spürst fast nichts mehr.'
        ] },
        'Die Sonne scheint – aber du hast nichts mehr davon. Dein Glück ist schon lange vorbei. Alle deine Freunde sind schon vor dir gestorben. Du hast es mit Angst gesehen.',
        'Waren das nicht genug Warnungen? Ich glaube schon! Also komm jetzt mit, alter Mann, und jammere nicht! Dem Staat ist es egal, ob du ein Testament gemacht hast.“',
        { ueberschrift: 'Was der Dichter dazu sagt:' },
        'Der Tod hat recht. Wer sehr alt ist, soll das Leben so verlassen wie ein Gast ein Essen verlässt: Er sagt dem Gastgeber Danke, und seine Tasche ist schon gepackt. Wie lange will man die letzte Reise noch aufschieben?',
        'Alter Mann, du beschwerst dich? Schau dir die jungen Menschen an: Sie gehen schnell in den Tod, zum Beispiel im Krieg. Das ist mutig und ehrenvoll. Aber sie sterben fast sicher, und oft schrecklich und blutig.',
        'Doch ich rede umsonst. Denn: **Wer dem Tod am nächsten ist, will am wenigsten sterben.**'
      ]
    }
  }
};
