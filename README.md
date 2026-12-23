# Marble Attaq

3D-Sortierspiel im Browser, für Handy und Laptop. Du drehst die Ringe eines Holzturms, bis drei gleichfarbige Murmeln in einer Linie von innen nach außen liegen. Dann rollen sie ab. Jedes Level ist allein durch Drehen lösbar. Wer sich verbaut, kann Murmeln anheben oder hinabrollen lassen, deshalb gibt es keine Sackgassen. Ist der Turm leer, prasseln alle Murmeln durch ein Galtonbrett und bringen Punkte für Joker.

Gezählt wird nur, wie weit ein Ring seit dem letzten Abräumen am Ende verdreht ist. Zurückdrehen kostet also nichts.

In den Einstellungen lassen sich Dreh-Knöpfe unter dem Turm und eine Lupe über dem Finger zuschalten.

Manche Türme verlangen eine Farbe zuerst oder zuletzt. Jedes zehnte Level ist ein Boss: Seine schwarzen Ringe drehen sich nach jedem Zug selbst weiter.

## Starten

Kein Build nötig. Ein einfacher Webserver genügt, weil der Browser Module nicht direkt aus Dateien lädt:

    python3 -m http.server 8000

Danach http://localhost:8000 öffnen.

## Als App installieren

Das Spiel ist eine installierbare Web-App. In GitHub unter Settings → Pages den Branch `main` und den Ordner `/ (root)` wählen, dann die Adresse am Handy öffnen und zum Startbildschirm hinzufügen. Nach dem ersten Start läuft es auch offline.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `core.js` | Spielregeln und Löser, ohne Grafik |
| `levels.js` | 100 Level mit geprüfter Lösung (erzeugt) |
| `game.js` | Ablauf, Eingabe, Joker, Galtonbrett, Oberfläche |
| `scene.js` | 3D-Modelle, Holz, Glas |
| `galton.js` | Physik des Galtonbretts, ohne Grafik |
| `sound.js` | Klänge, live erzeugt |
| `three.module.min.js` | three.js r186 (MIT), auf die genutzten Teile gekürzt |
| `manifest.webmanifest`, `sw.js`, `icons/` | App-Beschreibung, Offline-Speicher, Symbole |
| `fonts/` | Lilita One und Nunito (Open Font License) |
| `tools/gen.mjs` | Levelgenerator: `npm run levels`, dauert rund 6 Minuten; mit Nummern (`node tools/gen.mjs 10 20`) nur einzelne Level |
| `tools/pruefen.mjs` | Spielt planlos an und prüft, dass jedes Level lösbar bleibt |
| `tools/brett.mjs` | Prüft Verteilung und Kollisionen am Galtonbrett |

Ab Level 101 kommen gespiegelte und umgefärbte Fassungen der schweren Level. Der Spielstand liegt im Browser des jeweiligen Geräts.
