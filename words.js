// Deutsche Wortlisten für MaSteLi – Die Weihnachtsspione, nach Themengebieten.
// Einfach Wörter ergänzen oder streichen: ein Wort pro Eintrag, ohne Leerzeichen, am besten höchstens
// 12 Buchstaben (sonst wird es auf dem Handy eng). Jedes Gebiet braucht mindestens 25 Wörter, besser 50.
// Ein Wort darf in mehreren Gebieten stehen, auf dem Brett landet es trotzdem nur einmal.
// Die id wird im Raum gespeichert und sollte gleich bleiben, der Name ist frei änderbar.
const list = (text) => text.trim().split(/\s+/);

export const TOPICS = [
  { id: "weihnachten", name: "Weihnachten & Winter", words: list(`
    Tanne Schnee Schneemann Rentier Schlitten Geschenk Plätzchen Glühwein Stollen Krippe
    Lametta Advent Nikolaus Kamin Zimt Marzipan Lebkuchen Frost Winter Kugel
    Kerze Stern Engel Glocke Bescherung Christkind Wunschzettel Adventskranz Kalender Rute
    Sack Schornstein Mistel Stechpalme Tannenzapfen Lichterkette Christbaum Schleife Geschenkband Nussknacker
    Räuchermann Pyramide Punsch Kipferl Bratapfel Mandel Orange Walnuss Dominostein Gans
    Raclette Fondue Festessen Hirte Stall Weihrauch Myrrhe Esel Heiligabend Christmette
    Chor Krippenspiel Eiszapfen Schneeflocke Schneeball Iglu Lawine Eisblume Glatteis Winterschlaf
    Schlittschuh Skilift Handschuh Schal Wärmflasche Silvester Rakete Feuerwerk Neujahr Wichtel
    Nordpol Elfe Keks Pudelmütze Schneeschuh Rodelbahn`) },

  { id: "tiere", name: "Tiere", words: list(`
    Fuchs Bär Wolf Adler Eule Pinguin Elefant Löwe Giraffe Krake
    Hai Biene Spinne Schnecke Frosch Pferd Esel Kuh Schaf Hase
    Igel Maus Katze Hund Papagei Delfin Schwan Dinosaurier Hahn Tiger
    Zebra Nilpferd Nashorn Krokodil Schlange Schildkröte Affe Gorilla Känguru Koala
    Panda Kamel Lama Ziege Schwein Huhn Ente Gans Truthahn Pfau
    Storch Specht Rabe Taube Spatz Möwe Flamingo Strauß Geier Kolibri
    Eichhörnchen Biber Dachs Hirsch Reh Wildschwein Elch Maulwurf Hamster Ratte
    Fledermaus Otter Robbe Wal Qualle Seepferdchen Seestern Krebs Muschel Lachs
    Karpfen Aal Ameise Fliege Mücke Wespe Hummel Marienkäfer Schmetterling Raupe
    Grille Regenwurm Skorpion Chamäleon Faultier Waschbär Dackel Pudel Pony Fohlen
    Nest Käfig Höhle Pfote Feder Rüssel Mähne`) },

  { id: "natur", name: "Natur & Wetter", words: list(`
    Berg Fluss See Meer Insel Wald Wüste Vulkan Gletscher Höhle
    Sonne Wolke Blitz Regen Nebel Sturm Welle Strand Feuer Wasser
    Luft Erde Eis Schatten Licht Blatt Donner Hagel Regenbogen Tornado
    Gewitter Wind Flut Ebbe Quelle Bach Wasserfall Teich Moor Sumpf
    Dschungel Oase Düne Klippe Schlucht Tal Hügel Gipfel Wiese Feld
    Acker Heide Baum Eiche Birke Palme Kiefer Wurzel Ast Rinde
    Moos Farn Pilz Gras Klee Blume Rose Tulpe Sonnenblume Kaktus
    Efeu Löwenzahn Distel Dorn Samen Knospe Ernte Frühling Sommer Herbst
    Hitze Dürre Schlamm Sand Stein Fels Kristall Koralle Erdbeben Lava
    Horizont Dämmerung Tau Pfütze Küste Bucht Ozean`) },

  { id: "essen", name: "Essen & Trinken", words: list(`
    Apfel Birne Zitrone Banane Kirsche Nuss Brot Brezel Käse Wurst
    Honig Schokolade Kuchen Torte Suppe Nudel Pizza Salz Pfeffer Zucker
    Kaffee Tee Milch Bier Wein Senf Ei Kartoffel Karotte Zwiebel
    Erdbeere Traube Melone Ananas Pfirsich Pflaume Himbeere Kokosnuss Avocado Tomate
    Gurke Paprika Spinat Brokkoli Kürbis Spargel Erbse Bohne Linse Mais
    Knoblauch Salat Reis Knödel Spätzle Gulasch Schnitzel Braten Speck Schinken
    Fischstäbchen Burger Pommes Döner Sushi Lasagne Pfannkuchen Waffel Toast Müsli
    Joghurt Quark Butter Sahne Pudding Vanille Karamell Eisbecher Gummibärchen Lakritz
    Kaugummi Popcorn Chips Ketchup Essig Öl Chili Marmelade Croissant Brötchen
    Saft Limonade Sekt Schnaps Kakao Mehl Hefe Teig Sauerkraut Rotkohl
    Frühstück Picknick Rezept Kantine Grill`) },

  { id: "zuhause", name: "Zuhause & Alltag", words: list(`
    Schlüssel Fenster Treppe Keller Dach Kerze Spiegel Teppich Sofa Uhr
    Brille Schirm Koffer Tasche Lampe Bett Kissen Gabel Löffel Topf
    Pfanne Ofen Kühlschrank Tür Zaun Garten Briefkasten Klingel Wecker Decke
    Karte Brief Buch Zeitung Stift Papier Kleber Messer Teller Tasse
    Glas Flasche Kanne Toaster Mixer Sieb Schwamm Seife Handtuch Dusche
    Badewanne Zahnbürste Föhn Kamm Waschmaschine Bügeleisen Staubsauger Besen Eimer Mülltonne
    Schrank Regal Schublade Stuhl Tisch Hocker Schaukel Hängematte Balkon Terrasse
    Garage Dachboden Flur Küche Kinderzimmer Wand Vorhang Tapete Steckdose Heizung
    Rasenmäher Gießkanne Schaufel Blumentopf Vase Bild Foto Pflaster Taschentuch Geldbeutel
    Einkauf Nachbar Haustier Windel Schnuller Teddybär Puppe Nadel Faden Schere`) },

  { id: "reisen", name: "Reisen & Verkehr", words: list(`
    Berlin München Paris London Rom Tokio Amerika Afrika Alpen Hafen
    Bahnhof Flughafen Brücke Tunnel Hotel Markt Auto Zug Schiff Fahrrad
    Bus Taxi Hubschrauber Ballon Anker Rad Kompass Kirche Museum Zoo
    Hamburg Köln Wien Venedig Athen Moskau Istanbul Barcelona Amsterdam Sydney
    Italien Spanien Griechenland Schweiz Norwegen Island Ägypten Indien China Japan
    Brasilien Mexiko Kanada Australien Hawaii Nordsee Ostsee Mallorca Sahara Donau
    Rhein Straßenbahn Lokomotive Flugzeug Motorrad Roller Traktor Lastwagen Wohnmobil Fähre
    Segelboot Kanu Kutsche Seilbahn Autobahn Ampel Kreisverkehr Stau Tankstelle Parkplatz
    Reifen Lenkrad Hupe Blinker Fahrkarte Schaffner Gleis Reisepass Zoll Rucksack
    Zelt Camping Landkarte Souvenir Postkarte Rezeption Reiseführer Urlaub Äquator Leuchtturm`) },

  { id: "maerchen", name: "Märchen & Abenteuer", words: list(`
    König Königin Prinz Ritter Pirat Hexe Zauberer Geist Vampir Riese
    Zwerg Drache Einhorn Schloss Burg Turm Schatz Krone Schwert Schild
    Spion Detektiv Indianer Cowboy Gold Silber Perle Diamant Ring Geheimnis
    Rätsel Spur Code Kette Pfeil Bogen Prinzessin Fee Kobold Troll
    Werwolf Meerjungfrau Phönix Mumie Skelett Gespenst Monster Räuber Dieb Henker
    Zauberstab Zaubertrank Besen Zauberbuch Fluch Wunsch Rapunzel Dornröschen Aschenputtel Schneewittchen
    Rotkäppchen Hänsel Froschkönig Rübezahl Frosch Wolf Pantoffel Spindel Turnier Rüstung
    Helm Lanze Kanone Festung Verlies Zugbrücke Labyrinth Falltür Fackel Truhe
    Schatzkarte Augenklappe Holzbein Totenkopf Wikinger Ninja Samurai Pharao Gladiator Kaiser
    Thron Legende Held Orakel Olymp Amulett Tarnkappe Siegel Lupe Expedition Alibi`) },

  { id: "beruf", name: "Beruf & Schule", words: list(`
    Arzt Pilot Koch Lehrer Polizist Feuerwehr Bäcker Bauer Richter Kapitän
    Matrose Clown Astronaut Schule Bank Krankenhaus Gefängnis Labor Stift Papier
    Buch Zeitung Friseur Metzger Gärtner Tischler Maurer Elektriker Klempner Dachdecker
    Kellner Verkäufer Anwalt Zahnarzt Tierarzt Hebamme Pfleger Apotheke Architekt Ingenieur
    Förster Jäger Fischer Schäfer Winzer Schmied Schneider Schuster Uhrmacher Goldschmied
    Journalist Fotograf Maler Soldat Briefträger Dolmetscher Hausmeister Chef Praktikant Telefon
    Büro Schreibtisch Drucker Stempel Ordner Vertrag Gehalt Rente Streik Konferenz
    Bewerbung Feierabend Fabrik Werkstatt Rathaus Tafel Kreide Zeugnis Hausaufgabe Pause
    Klasse Füller Radiergummi Lineal Schultüte Mathe Biologie Diktat Referat Universität
    Prüfung Diplom Bibliothek Wörterbuch Spickzettel`) },

  { id: "technik", name: "Technik & Baustelle", words: list(`
    Rakete Motor Kabel Batterie Computer Handy Kamera Radio Fernseher Maus
    Laser Magnet Roboter Hammer Nagel Schraube Säge Leiter Seil Kette
    Netz Kleber Bagger Kran Beton Zement Ziegel Mörtel Balken Gerüst
    Fundament Estrich Statik Träger Pfeiler Bohrer Zange Schraubstock Wasserwaage Zollstock
    Pinsel Farbe Schubkarre Betonmischer Meißel Bauhelm Bauplan Richtfest Architekt Dachrinne
    Asphalt Kanal Staudamm Brücke Tunnel Aufzug Rolltreppe Windrad Solarzelle Kraftwerk
    Stecker Schalter Sicherung Glühbirne Antenne Satellit Drohne Tastatur Bildschirm Drucker
    Internet Passwort Virus Akku Lautsprecher Mikrofon Kopfhörer Taschenlampe Getriebe Zahnrad
    Ventil Pumpe Kolben Turbine Propeller Dampf Benzin Diesel Rost Stahl
    Kupfer Aluminium Plastik Gummi Holz Schweißer Werkzeug Dübel Schlauch Feder`) },

  { id: "sport", name: "Sport & Spiel", words: list(`
    Ball Tor Netz Schach Würfel Karte Puzzle Ski Schlitten Fußball
    Läufer Tennis Golf Handball Basketball Volleyball Eishockey Boxen Judo Turnen
    Reiten Schwimmen Tauchen Surfen Rudern Segeln Klettern Wandern Marathon Sprint
    Hürde Staffel Weitsprung Speer Diskus Hantel Trampolin Reck Barren Matte
    Kegeln Billard Dart Minigolf Tischtennis Federball Frisbee Drachen Murmel Kreisel
    Domino Joker Ass Trumpf Dame Bube Bauer Skat Roulette Lotterie
    Pokal Medaille Podest Trikot Torwart Trainer Anpfiff Elfmeter Abseits Foul
    Stadion Tribüne Turnhalle Halbzeit Rekord Olympia Finale Meister Verlierer Mannschaft
    Schläger Helm Sattel Pedal Stoppuhr Formel Startschuss Ziel Rutsche Sandkasten
    Verstecken Fangen Seilspringen Luftballon Bauklotz Konsole Bowling Yoga Sauna`) },

  { id: "musik", name: "Musik, Film & Bühne", words: list(`
    Gitarre Klavier Trommel Geige Flöte Glocke Lied Tanz Bühne Oper
    Theater Kino Zirkus Museum Clown Fernseher Radio Trompete Posaune Tuba
    Saxofon Klarinette Harfe Orgel Akkordeon Cello Xylophon Schlagzeug Triangel Dudelsack
    Panflöte Orchester Dirigent Chor Sänger Band Konzert Note Notenblatt Takt
    Rhythmus Melodie Refrain Schlager Walzer Tango Ballett Disco Karaoke Schallplatte
    Kopfhörer Mikrofon Lautsprecher Mozart Beethoven Schauspieler Regisseur Drehbuch Stuntman Komödie
    Krimi Western Trickfilm Serie Leinwand Popcorn Vorhang Kostüm Maske Perücke
    Applaus Souffleuse Kulisse Marionette Kasper Zauberer Akrobat Jongleur Manege Dompteur
    Gemälde Statue Galerie Pinsel Künstler Gedicht Roman Comic Bestseller Autogramm
    Fan Star Oscar Tournee Zugabe Karneval Konfetti Party Hochzeit Geburtstag`) },

  { id: "koerper", name: "Körper & Kleidung", words: list(`
    Herz Hand Fuß Auge Nase Ohr Zahn Knie Rücken Bart
    Hut Mütze Schal Handschuh Stiefel Socke Krawatte Mantel Kleid Knopf
    Kopf Stirn Wange Kinn Lippe Zunge Hals Schulter Ellenbogen Daumen
    Finger Fingernagel Faust Bauch Bauchnabel Hüfte Wade Ferse Zeh Haut
    Haar Locke Glatze Zopf Augenbraue Wimper Grübchen Narbe Gehirn Lunge
    Magen Leber Niere Knochen Rippe Muskel Blut Träne Schweiß Schnupfen
    Husten Fieber Gips Verband Spritze Tablette Hose Jeans Hemd Bluse
    Pullover Jacke Weste Rock Anzug Frack Schürze Pyjama Bademantel Badehose
    Bikini Unterhose Strumpfhose Sandale Turnschuh Absatz Gummistiefel Hosenträger Gürtel Schnürsenkel
    Ärmel Kapuze Kragen Tattoo Ohrring Armband Parfüm Lippenstift Schminke Uniform Fliege`) },

  { id: "weltall", name: "Weltall & Wissen", words: list(`
    Mond Sonne Stern Rakete Astronaut Kompass Magnet Labor Zeit Punkt
    Linie Kreis Kreuz Erde Mars Venus Saturn Jupiter Planet Galaxie
    Komet Meteorit Milchstraße Umlaufbahn Raumstation Raumanzug Ufo Alien Teleskop Sternbild
    Finsternis Urknall Schwerkraft Lichtjahr Satellit Krater Mikroskop Atom Molekül Bakterie
    Virus Zelle Skelett Fossil Mammut Steinzeit Mittelalter Pyramide Dynastie Evolution
    Experiment Reagenzglas Säure Sauerstoff Wasserstoff Quecksilber Kohle Strom Energie Schall
    Thermometer Waage Formel Zahl Null Million Dreieck Quadrat Würfel Winkel
    Lexikon Globus Atlas Kontinent Hauptstadt Sprache Alphabet Buchstabe Erfinder Genie
    Philosoph Einstein Kolumbus Kleopatra Cäsar Napoleon Revolution Demokratie Parlament Landkarte
    Rechner Statistik Theorie Beweis Entdeckung Jahrhundert Sanduhr Zeitreise Zukunft`) },

  { id: "doppelt", name: "Doppeldeutig", words: list(`
    Schloss Bank Birne Leiter Strauß Bremse Hahn Kiefer Mutter Schimmel
    Ton Bund Fall Gericht Läufer Steuer Stock Zug Blatt Flügel
    Zeit Glück Traum Plan Punkt Münze Schirm Decke Schale Tau
    Ball Tor Netz Karte Welle Linse Note Feder Fliege Hering
    Kater Krebs Lager Mine Pass Pflaster Pony Rolle Scheibe Schuppen
    Spitze Star Stamm Stift Strom Tafel Umzug Veilchen Wanze Wirbel
    Zylinder Absatz Anhänger Auflauf Ausschlag Becken Boxer Brause Diele Drossel
    Erde Eselsbrücke Fassung Futter Gang Golf Grund Kapelle Kapsel Knete
    Kohle Kranich Krone Laster Magazin Maus Melone Muschel Nagel Niete
    Ohrwurm Orden Otter Pickel Pinzette Quartett Raupe Rost Rezept Satz
    Schalter Schlange Schnecke Schuss Sirene Spule Stollen Taste Toast Trommel
    Verband Verkehr Würfel Zelle Zopf`) }
];

// Alle verschiedenen Wörter der gewählten Gebiete (ohne Angabe: aus allen).
export const wordsOf = (ids) => [...new Set(TOPICS.filter((t) => !ids || ids.includes(t.id)).flatMap((t) => t.words))];
export const WORDS = wordsOf();
