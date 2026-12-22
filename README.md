# Marble Attaq

3D-Sortierspiel im Browser, für Handy und Laptop. Du drehst die Ringe eines Holzturms, bis drei gleichfarbige Murmeln in einer Linie von innen nach außen liegen. Dann rollen sie ab. Murmeln im äußeren Ring lassen sich jederzeit wieder anheben, deshalb gibt es keine Sackgassen. Ist der Turm leer, prasseln alle Murmeln durch ein Galtonbrett und bringen Punkte für Joker.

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
| `sound.js` | Klänge, live erzeugt |
| `three.module.min.js` | three.js r186 (MIT), auf die genutzten Teile gekürzt |
| `manifest.webmanifest`, `sw.js`, `icons/` | App-Beschreibung, Offline-Speicher, Symbole |
| `fonts/` | Lilita One und Nunito (Open Font License) |
| `tools/gen.mjs` | Levelgenerator: `npm run levels`, dauert rund 2 Minuten |
| `tools/pruefen.mjs` | Spielt planlos an und prüft, dass jedes Level lösbar bleibt |

Ab Level 101 kommen gespiegelte und umgefärbte Fassungen der schweren Level. Der Spielstand liegt im Browser des jeweiligen Geräts.
