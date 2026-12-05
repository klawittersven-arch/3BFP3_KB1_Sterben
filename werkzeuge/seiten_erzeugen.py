"""Erzeugt die Übungsseiten (docs/<id>.html) und die Lehrerseiten aus Vorlagen.
Aufruf: python3 werkzeuge/seiten_erzeugen.py   (nur nötig, wenn eine Übung dazukommt)"""
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
IDS = ["tb2ab1x", "tb2ab1y", "tb2ab1z"]
# Übungen mit eigener Programmdatei (sonst app.js)
SKRIPT = {"tb2ab1z": "wortgitter.js"}
KLASSE = {"tb2ab1z": "seite-gitter"}
RAEUME = {"tb2-ab1": "Themenblock II – Bedürfnisse am Lebensende"}

VORLAGE = """<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#25434B">
<meta name="referrer" content="no-referrer">
<title>KB I – Sterben und Tod</title>
<link rel="stylesheet" href="style.css">
</head>
<body data-uebung="{id}"{klasse}>
<header class="kopf">
  <p class="kopfzeile" id="kopfzeile"></p>
  <h1 id="titel"></h1>
</header>
<div class="fortschritt" role="status">
  <span id="fortschritt-text"></span>
  <span class="fortschritt-spur" aria-hidden="true"><span class="fortschritt-balken" id="fortschritt-balken"></span></span>
</div>
<main class="inhalt">
  <div id="name-bereich" class="name-bereich" hidden></div>
  <div id="uebung-teil">
    <p class="name-zeile" id="name-zeile" hidden></p>
    <p class="anweisung" id="anweisung"></p>
    <div id="hilfe-platz"></div>
    <div id="karten"></div>
    <div id="merksatz-bereich" hidden></div>
    <button type="button" class="knopf knopf-zweit" id="noch-einmal"></button>
  </div>
</main>
<noscript><p class="inhalt">Bitte aktivieren Sie JavaScript, um die Übung zu bearbeiten.</p></noscript>
<script src="einstellungen.js"></script>
<script src="inhalte.js"></script>
<script src="anmeldung.js"></script>
<script src="{skript}"></script>
</body>
</html>
"""

LEHRER = """<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>{titel} · Fortschritt</title>
<link rel="stylesheet" href="lehrer.css">
</head>
<body data-raum="{raum}">
<header class="l-kopf">
  <h1>{titel}</h1>
  <p id="l-status" class="l-status" role="status"></p>
</header>
<main id="l-inhalt" class="l-inhalt"></main>
<footer class="l-fuss" id="l-fuss"></footer>
<script src="einstellungen.js"></script>
<script src="inhalte.js"></script>
<script src="lehrer.js"></script>
</body>
</html>
"""

for i in IDS:
    klasse = f' class="{KLASSE[i]}"' if i in KLASSE else ""
    seite = VORLAGE.replace("{id}", i).replace("{klasse}", klasse).replace("{skript}", SKRIPT.get(i, "app.js"))
    (DOCS / f"{i}.html").write_text(seite, encoding="utf-8")
for raum, titel in RAEUME.items():
    (DOCS / f"lehrer-{raum}.html").write_text(LEHRER.replace("{raum}", raum).replace("{titel}", titel), encoding="utf-8")
print("ok:", ", ".join(IDS), "+ Lehrerseiten", ", ".join(RAEUME))
