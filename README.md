# Weltenspringer

Ein Lernspiel für den Browser: Mathematik der 4. Klasse Volksschule (Österreich) als Jump-and-Run ohne Gefahren. Gedacht für Tablets im Querformat.

- Läuft ohne Konto und ohne Server. Der Spielstand bleibt auf dem Gerät.
- Läuft nach dem ersten Laden auch offline.
- Jede Aufgabe wird erzeugt und vor dem Anzeigen von einem unabhängigen Löser geprüft.
- Kein Zeitdruck, kein Sterben. Wer hinunterfällt, wird von einer Wolke zurückgetragen.

| Welt | Stoff | Eingabe |
|---|---|---|
| Tintenhöhle | schriftliches Rechnen, Fachbegriffe, Zahlenrätsel | Ziffernblöcke füllen die Kleckse |
| Wolkenwelt | Zahlenstrahl, Runden auf Z, H, T, ZT, Stellenwert, Zahlwort, Nachbarzahlen, Vergleichen, Kopfrechnen | Zahlenstrahl: Wolke über der richtigen Zahl, sonst Ziffernblöcke |
| Bauwelt | Längenmaße, Umfang, Umkehraufgaben, jeweils mit Sachaufgaben | Ziffernblöcke |
| Marktwelt | Schlussrechnung, Sachaufgaben zu allen vier Grundrechnungsarten und zum Runden | Ziffernblöcke |

- Je Rechenraum zwei Aufgaben, im versteckten Raum eine. Die zweite hat möglichst eine andere Fragestellung.
- Bonusstrecke je Welt: Ab 12 Sternen in der laufenden Runde öffnet sich vor dem Ziel ein Strudel. Dahinter liegen eine schwierigere Sprungstrecke und ein Bonusraum mit zwei schwereren Aufgaben.
- Querformat: Hält jemand Handy oder Tablet hochkant, liegt das Spiel um 90° gedreht im Bild. Das iPhone lässt Webseiten das Drehen nicht erzwingen.
- Eingabe: Blöcke und Wolken antippen, von unten dagegen springen oder am Computer die Zifferntasten.
- Laden: Tropfen vom Weg und für gelöste Aufgaben (10 beim 1. Versuch, 5 beim 2.) zahlen Mäntel, Hüte und Spuren. Beim Kauf rechnet das Kind selbst aus, was übrig bleibt, auch für zwei Dinge zusammen. Jeden Tag ist eine Ware um 15 bis 45 Tropfen billiger. Der Schmuck bringt keinen Vorteil.

## Entwickeln

```
npm install
npm run dev          # Entwicklungsserver
npm test             # Tests
npm run build        # fertige Seite in dist/
npm run build:datei  # alles in einer HTML-Datei, dist-datei/index.html
```

## Aufbau

- `src/level.ts`: Aufbau der Welten. `src/physik.ts`: Bewegung, mit den Stellschrauben für das Sprunggefühl in `GEFUEHL`.
- `src/raum.ts`: welche Aufgabe in welchem Raum liegt. `src/zeichnen.ts`: Aussehen der Welten.
- `src/laden.ts`: Waren und die Rechnung beim Kauf. `src/stand.ts`: Spielstand, Statistikbuch, Guthaben.
- `src/aufgaben-welt.ts`: Aufgaben für Wolkenwelt, Bauwelt und Marktwelt. `src/loeser-welt.ts`: ihr unabhängiger Löser, er liest nur den Text.
- `src/kern/`: Aufgabengeneratoren, Löser und Kästchenraster aus dem Schwesterspiel Mathe-Fußball, unverändert übernommen.
- Ein Test in `tests/raum.test.ts` prüft, dass die Pflichträume den ganzen Stoff abdecken, ohne den versteckten Raum.
- Die Tests spielen jede Strecke mit der echten Physik durch und prüfen, dass Rechenraum, Tropfen und Sterne erreichbar sind.

## Veröffentlichen

Jeder Stand auf `main` wird getestet und über GitHub Pages veröffentlicht. Dafür einmal unter Settings > Pages als Quelle „GitHub Actions“ wählen.

Schulmaterial, Fotos und persönliche Angaben gehören nicht in dieses öffentliche Repository.
