/* ==========================================================================
   EINSTELLUNGEN – Fortschrittsanzeige für den Beamer
   ==========================================================================

   serverAdresse: die Adresse Ihres Cloudflare-Workers. Diese App nutzt denselben Worker
   wie die Parkinson-App (Code im Repository 3BFP3_KB1_Parkinson, Ordner server/).
   Der Name „parkinson-fortschritt“ ist nur ein Name – der Worker nimmt Daten jeder Übung an.

   Solange hier '' steht, funktionieren die Übungen ganz normal – nur ohne
   Namenseingabe und ohne Fortschrittsanzeige.
   ========================================================================== */

var EINSTELLUNGEN = {
  serverAdresse: 'https://parkinson-fortschritt.klawittersven.workers.dev',

  // So oft (in Sekunden) holt die Lehrerseite den neuen Stand.
  aktualisierenSekunden: 5,

  // Übungen mit Herzen: Sind alle Herzen weg, kann man erst nach so vielen Sekunden neu beginnen
  // (gegen Durchklicken; auch Neuladen oder ein neuer Tab kürzen die Pause nicht ab). 0 = sofort.
  herzenPauseSekunden: 15,

  // Namen mit diesen Wortteilen werden abgelehnt (nur Kleinbuchstaben).
  sperrwoerter: [
    'arsch', 'fick', 'fotze', 'hure', 'nutte', 'wichs', 'schlampe', 'bitch',
    'fuck', 'shit', 'scheis', 'kacke', 'pisse', 'penis', 'pimmel', 'schwanz',
    'muschi', 'vagina', 'titte', 'porn', 'sex', 'nazi', 'hitler',
    'neger', 'nigg', 'kanake', 'zigeuner', 'schwuchtel', 'spast', 'mongo',
    'behindert', 'missgeburt', 'bastard', 'wixer', 'wixxer', 'opfer',
    'dick', 'cock', 'pussy', 'slut', 'whore', 'cunt', 'kill'
  ]
};
