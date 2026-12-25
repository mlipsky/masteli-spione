# MaSteLi – Die Weihnachtsspione

Familien-Wortspiel der Maslos, Steffens und Lipskys: zwei Teams (Glühwein & Tanne), 25 Wörter, ein Hinweis pro Zug. Läuft im Browser auf Handy, Tablet und Laptop.

## Spielen
Link öffnen → Name und Raum (z. B. `weihnachten`) eingeben → im Warteraum Team wählen, pro Team wird einer Chef → „Runde starten“. Alle im selben Raum sehen dasselbe Brett. Ist ein Chef gerade nicht da, kann jemand aus seinem Team übernehmen. Wer später kommt, landet direkt in der laufenden Runde.

**Üben:** „Kurz üben“ auf der Startseite, im Warteraum und unter „Regeln“ öffnet eine kleine Übungsrunde zum Mitmachen, als Spion oder als Chef. Sie läuft nur auf dem eigenen Gerät.

**Punkte:** Jeder im Siegerteam bekommt pro gewonnener Runde einen Punkt. Der Stand bleibt im Raum, bis jemand auf „Punkte zurücksetzen“ tippt.
**Timer:** Im Warteraum oder im Spiel einschaltbar (1, 2 oder 3 Minuten oder eine eigene Zeit von 10 Sekunden bis 30 Minuten, je Hinweis und je Raten), sonst aus. Ist die Ratezeit um, ist das andere Team dran, ohne Strafkarte. Beim Hinweis kommt nur „Zeit ist um“, der Zug bleibt beim Team.
**Zu zweit an einem Gerät:** Auf der Startseite „Zwei Spieler“ wählen und beide Namen eingeben oder später im Warteraum oder im Spiel auf „Zweite Person an diesem Gerät“ tippen. Beide spielen in verschiedenen Teams, das Gerät spielt immer für das Team am Zug. Beide sind Spione oder beide Chefs. Gemischt geht nicht, weil der Spion sonst die Lösung sieht. Punkte und Titel zählen einzeln.
**Weiterraten oder aufhören:** Nach jedem Treffer fragt eine Leiste das ratende Team, ob es weiterrät oder den Zug beendet.
**Vormerken:** Hat ein Team mehrere Spione, erscheint nach dem Antippen einer Karte „Vormerken“ und „Aufdecken“. Das Team und sein Chef sehen die Namen auf der Karte. Mit dem nächsten Hinweis sind die Vormerkungen weg.
**Team-Chat:** Im Spiel, sobald ein Team mehrere Spione hat. Der Chef liest nur mit, das andere Team sieht nichts. Zu jeder Runde beginnt er leer. Wer zu zweit an einem Gerät spielt, hat keinen Chat, weil dort das andere Team mitlesen würde. Ohne Anmeldung ist der Chat nicht völlig geheim: Wer sich technisch auskennt, käme an die Daten.
**Einladen:** Im Warteraum per WhatsApp oder QR-Code. Der Link (`?raum=…`) führt direkt in den Raum, nur der Name fehlt noch. Der QR-Code entsteht im Browser (`qr.js`).
**Reaktionen:** Ein Emoji fliegt bei allen über den Schirm, beim Chef nur neben dem Brett vorbei. Pro Gerät eines alle 1,5 Sekunden.
**Titel:** Am Rundenende, z. B. „Meisterspion“ für die meisten Treffer. Sie gelten nur für die Runde und ändern den Punktestand nicht.

## Jahreszeiten
Das Dorf wechselt nach dem Datum. Winter (Dezember bis Februar) ist das Weihnachtsdorf mit Glühwein, Tanne, Schneemann und Kohle, „Frohe Weihnachten“ steht nur im Dezember da. Von März bis November heißen die Teams Fuchs und Eule, die Verliererkarte ist die Gewitterwolke, und die neutrale Karte wechselt: Gartenzwerg (Frühling), Sonnenblume (Sommer), Vogelscheuche (Herbst).
Zum Ansehen `?jahreszeit=fruehling`, `sommer`, `herbst` oder `winter` an die Adresse hängen. Das gilt nur für das eigene Gerät.

## Einrichten (einmalig)
1. **GitHub Pages:** Repo → Settings → Pages → Source: *Deploy from a branch*, Branch `main`, Ordner `/ (root)`.
2. **Firebase (für Online-Spiel):** Auf console.firebase.google.com ein Projekt anlegen → *Realtime Database* erstellen (europe-west1) → Regeln aus `database.rules.json` einfügen → Web-App hinzufügen und die Werte in `firebase-config.js` eintragen.

Ohne Firebase läuft das Spiel im Einzelgerät-Modus (alle an einem Bildschirm, z. B. per Bildschirmfreigabe).

## Räume verwalten (nur Admin)
Die Startseite zeigt allen die Räume der letzten 7 Tage (nur Name und letzte Aktivität). Löschen kann nur das Google-Konto, dessen Benutzer-ID in den Datenbank-Regeln steht:
1. Firebase → *Authentication* → Anmeldemethode *Google* aktivieren, unter *Einstellungen → Autorisierte Domains* `mlipsky.github.io` hinzufügen.
2. Im Spiel auf der Startseite *Admin* → *Mit Google anmelden* → *Regeln kopieren* (die eigene Benutzer-ID ist schon eingesetzt).
3. Firebase → *Realtime Database → Regeln*: alten Text durch den kopierten ersetzen und veröffentlichen. Dann das Spiel neu laden.

Ohne diese Schritte läuft das Spiel normal, nur ohne Raumliste. `database.rules.json` ist die Vorlage mit dem Platzhalter `ADMIN-BENUTZER-ID`.

## Anpassen
- Wörter und Themengebiete: `words.js` (danach in `app.js` beim Import das `?v=` um eins erhöhen)
- Farben & Look: `style.css`, Bilder in `img/` (nach Änderungen in `index.html` das `?v=` bei `style.css` und `app.js` erhöhen)
- Schriftgröße: jeder für sich auf der Startseite oder im Spiel über „AA“
- Spieltöne: `sounds.js` (an/aus über das Lautsprecher-Symbol oben im Spiel)
- Tutorial: `tutorial.js` (Übungsbrett und alle Texte)
- Jahreszeiten: Namen und Monate in `jahreszeit.js`, Aussehen ganz unten in `style.css`
- Finale: `finale.js`, Emojis: `reactions.js`, Vormerken und Team-Chat: `team.js`, Titel: `titlesOf` in `app.js`
- Eigene Familienwörter lassen sich auch direkt im Spiel unter „Neue Runde“ eingeben.
