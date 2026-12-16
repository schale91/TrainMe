import type { UebungVoll } from "../../logik/typen"

// Turnübungen aus dem Ganzjahresplan (Wunsch des Inhabers, 16.12.2026: jede Übung mit Anleitung und Figur). Ringe
// zählen in TrainMe zum Schlingentrainer. Wo der Schlingentrainer die Ringe nicht ersetzt (False Grip, Muscle-up),
// steht es in der Anleitung.
export const TURNEN: UebungVoll[] = [
  // ---------- Handstand ----------
  {
    id: "handstand_winkel_box",
    name: "Handstand im Winkel (Füße auf der Box)",
    auch: ["Pike Handstand Hold", "Box Pike Hold", "Winkelhandstand", "Handstand an der Box"],
    muster: "druecken_vertikal",
    art: "kraft",
    muskeln: ["schulter_vorn", "trizeps"],
    sekundaer: ["schulter_seitlich", "trapez", "bauch", "unterarm"],
    geraete: [["box"], ["bank"]],
    belastung: "zeit",
    hoehe_cm: 140,
    gelenke: { schulter: 1, handgelenk: 2 },
    stufe: 2,
    schwerer: "handstand_winkel_verlagern",
    info: {
      kurz: "Halber Handstand: Die Hände stehen am Boden, die Füße liegen auf einer Box, die Hüfte steht über den Schultern. So tragen Schultern und Arme den größten Teil des Körpergewichts über Kopf, ohne dass du den vollen Handstand und eine hohe Decke brauchst.",
      ausfuehrung: [
        "Stell eine stabile Box oder Bank an eine freie Stelle und knie dich davor, die Hände schulterbreit am Boden, die Finger gespreizt.",
        "Setz die Füße nacheinander auf die Box, so dass du im hohen Liegestütz mit erhöhten Füßen bist.",
        "Lauf mit den Händen Schritt für Schritt näher an die Box, bis die Hüfte über den Schultern steht und Rumpf und Beine einen Winkel bilden.",
        "Drück den Boden aktiv weg und schieb die Schultern zu den Ohren, die Arme bleiben gestreckt.",
        "Spann Bauch und Gesäß an, der Blick geht zwischen die Hände, und halte die vorgegebene Zeit ruhig.",
        "Lauf mit den Händen langsam wieder von der Box weg und stell die Füße kontrolliert zurück auf den Boden."
      ],
      atmung: "Ruhig und gleichmäßig weiteratmen, nicht die Luft anhalten.",
      fehler: [
        "Hände zu weit von der Box: Dann bleibt es ein Liegestütz und die Schultern bekommen kaum Last. Näher heranlaufen.",
        "Schultern sinken ein: Den Boden wegdrücken, als wolltest du größer werden.",
        "Ellbogen beugen sich: Lieber etwas weiter weg von der Box, aber mit gestreckten Armen.",
        "Rundrücken oder Hohlkreuz: Bauch fest, Rippen einziehen, der Rücken bleibt lang."
      ],
      vorteile: [
        "Kräftigt Schultern und Trizeps in der Überkopfposition des Handstands.",
        "Braucht wenig Raumhöhe, etwa 1,40 Meter reichen.",
        "Gewöhnt die Handgelenke an das Körpergewicht.",
        "Vorstufe für Handstand an der Wand und Handstand-Liegestütz."
      ],
      tipps: [
        "Vorher ein bis zwei Minuten Handgelenke kreisen und im Vierfüßlerstand vorsichtig belasten.",
        "Je senkrechter der Rumpf, desto schwerer: erst die Zeit halten, dann näher an die Box.",
        "Eine Matte unter den Händen schont die Handballen."
      ],
      varianten: "Leichter: niedrigere Box oder Hände weiter weg. Schwerer: Rumpf ganz senkrecht, Gewicht von Hand zu Hand verlagern oder Pike-Liegestütz mit erhöhten Füßen.",
      sicherheit: "Nicht bei Bluthochdruck, Glaukom, Schwindel oder akuten Beschwerden an Schulter, Nacken oder Handgelenk. Die Box muss rutschfest stehen."
    }
  },
  {
    id: "handstand_winkel_verlagern",
    name: "Handstand im Winkel mit Gewichtsverlagerung",
    auch: ["Pike Hold Weight Shift", "Box Pike Shoulder Shift", "Winkelhandstand Gewicht verlagern"],
    muster: "druecken_vertikal",
    art: "kraft",
    muskeln: ["schulter_vorn", "trizeps"],
    sekundaer: ["schulter_seitlich", "trapez", "bauch", "schraege_bauch", "unterarm"],
    geraete: [["box"], ["bank"]],
    belastung: "zeit",
    hoehe_cm: 140,
    gelenke: { schulter: 1, handgelenk: 2 },
    stufe: 3,
    schwerer: "handstand_halten_wand",
    info: {
      kurz: "Handstand im Winkel mit den Füßen auf der Box, dabei verlagerst du das Gewicht langsam von einer Hand auf die andere. Jede Seite trägt kurz deutlich mehr Last, und die Schultern lernen, das Gleichgewicht über Kopf zu halten.",
      ausfuehrung: [
        "Geh wie beim Handstand im Winkel in Position: Hände schulterbreit am Boden, Füße auf der Box, Hüfte über den Schultern.",
        "Drück den Boden mit beiden Händen weg, die Arme sind gestreckt, Bauch und Gesäß sind fest.",
        "Schieb die Schultern langsam ein Stück nach links, bis die linke Hand deutlich mehr Gewicht trägt.",
        "Halte dort ein bis zwei Sekunden und komm ruhig zur Mitte zurück.",
        "Verlagere das Gewicht genauso auf die rechte Hand und wieder zur Mitte.",
        "Wechsle so ruhig hin und her, bis die vorgegebene Zeit um ist. Die entlastete Hand bleibt am Boden oder hebt nur kurz ab."
      ],
      atmung: "Ruhig weiteratmen, bei jeder Verlagerung ausatmen.",
      fehler: [
        "Hüfte kippt zur Seite: Die Bewegung kommt aus den Schultern, die Hüfte bleibt über der Mitte.",
        "Zu schnell: Langsam verlagern, sonst fehlt die Kontrolle.",
        "Arm der belasteten Seite knickt ein: Ellbogen gestreckt halten, lieber weniger weit verlagern.",
        "Schultern sinken: Den Boden auch während der Verlagerung aktiv wegdrücken."
      ],
      vorteile: [
        "Kräftigt jede Schulter einzeln mit mehr als dem halben Körpergewicht.",
        "Schult das Gleichgewicht über Kopf, das der freie Handstand braucht.",
        "Geht unter niedriger Decke, wo der gestreckte Handstand nicht passt."
      ],
      tipps: [
        "Erst die normale Winkelhaltung sicher halten können, dann verlagern.",
        "Denk an „Schultern über die Hand schieben“, nicht an „Hand anheben“."
      ],
      varianten: "Leichter: nur kleine Verlagerung oder Hände weiter weg von der Box. Schwerer: entlastete Hand kurz abheben oder an die Schulter tippen.",
      sicherheit: "Nicht bei Bluthochdruck, Glaukom, Schwindel oder akuten Beschwerden an Schulter, Nacken oder Handgelenk. Die Box muss rutschfest stehen."
    }
  },
  {
    id: "handstand_frei",
    name: "Handstand frei (Kick-ups)",
    auch: ["Freestanding Handstand", "Kick-up to Handstand", "Freier Handstand"],
    muster: "druecken_vertikal",
    art: "kraft",
    muskeln: ["schulter_vorn", "trizeps", "trapez"],
    sekundaer: ["schulter_seitlich", "bauch", "unterarm"],
    geraete: [[]],
    belastung: "zeit",
    hoehe_cm: 250,
    gelenke: { schulter: 2, handgelenk: 2 },
    stufe: 3,
    info: {
      kurz: "Aus dem Ausfallschritt in den Handstand schwingen und ohne Wand halten. Gezählt werden die freien Sekunden über alle Versuche: Das schult Gleichgewicht, Körperspannung und Schulterkraft.",
      ausfuehrung: [
        "Such dir eine freie Fläche von etwa zwei Metern, ohne Möbel in der Nähe, und üb vorher den Abgang über den Radschlag.",
        "Stell dich in einen Ausfallschritt, die Arme gestreckt neben den Ohren.",
        "Setz die Hände schulterbreit vor dem vorderen Fuß auf, die Finger gespreizt.",
        "Schwing das hintere Bein hoch und drück dich mit dem vorderen ab, bis beide Beine über den Händen zusammenkommen.",
        "Halte den Körper als Linie: Arme gestreckt, Schultern zu den Ohren, Bauch und Gesäß fest, Blick zu den Händen.",
        "Fang kleine Wackler mit den Fingern ab. Kippst du nach vorn, dreh eine Hand ein und geh über den Radschlag ab."
      ],
      atmung: "Vor dem Hochschwingen einatmen, im Handstand flach weiteratmen.",
      fehler: [
        "Zu viel Schwung: Du kippst über. Lieber zu wenig und mehrmals versuchen.",
        "Hohlkreuz: Rippen einziehen und das Gesäß anspannen.",
        "Ellbogen beugen sich: Arme bleiben gestreckt, sonst fehlt die Stütze.",
        "Abgang nicht geübt: Erst den Radschlag-Abgang sicher können, dann frei üben."
      ],
      vorteile: [
        "Schult Gleichgewicht und Körperspannung wie kaum eine andere Übung.",
        "Kräftigt Schultern und Trizeps in der vollen Überkopfposition.",
        "Mehrere kurze Versuche geben viele Wiederholungen der wichtigen Haltung."
      ],
      tipps: [
        "Ziel sind zusammen 30 bis 90 freie Sekunden, jeder Versuch zählt.",
        "Klappt es an einem Tag nicht, an die Wand gehen (Bauch zur Wand) und die Haltung halten.",
        "Handgelenke vorher gut aufwärmen."
      ],
      varianten: "Leichter: Handstand mit dem Bauch zur Wand. Schwerer: längere freie Zeit, Beine grätschen und schließen.",
      sicherheit: "Nur mit genug Platz und geübtem Abgang. Nicht bei Bluthochdruck, Glaukom, Schwindel oder akuten Beschwerden an Schulter, Nacken oder Handgelenk. Braucht etwa 2,50 Meter Raumhöhe."
    }
  },
  // ---------- Stütz und Front Lever ----------
  {
    id: "ring_stuetz",
    name: "Stütz an Ringen oder am Schlingentrainer",
    auch: ["Ring Support Hold", "Ringstütz", "TRX Stütz", "Support Hold"],
    muster: "druecken_horizontal",
    art: "kraft",
    muskeln: ["trizeps", "brust", "schulter_vorn"],
    sekundaer: ["rotatorenmanschette", "bauch", "unterarm"],
    geraete: [["schlingentrainer"]],
    belastung: "zeit",
    hoehe_cm: 200,
    gelenke: { schulter: 1, ellbogen: 1 },
    stufe: 2,
    schwerer: "dips_schlingentrainer",
    info: {
      kurz: "Im Stütz an Ringen oder an den Griffen eines Schlingentrainers halten: Arme gestreckt, Griffe dicht an der Hüfte. Weil die Griffe frei beweglich sind, arbeiten die Schulterstabilisatoren mit. Das ist die Grundlage für Ring-Dips und Muscle-up.",
      ausfuehrung: [
        "Häng Ringe oder Griffe etwa auf Hüfthöhe auf, beide auf gleicher Höhe und etwas mehr als hüftbreit auseinander.",
        "Stell dich zwischen die Griffe und fass sie von oben, die Handflächen zeigen zum Körper.",
        "Drück dich nach oben, bis die Arme gestreckt sind, und beug die Knie, damit die Füße frei sind.",
        "Halt die Griffe dicht an der Hüfte und zieh die Schultern nach unten, weg von den Ohren.",
        "Dreh die Hände oben leicht nach außen und halte die vorgegebene Zeit ruhig.",
        "Stell die Füße wieder ab, bevor die Arme müde einknicken."
      ],
      atmung: "Ruhig und gleichmäßig weiteratmen, nicht pressen.",
      fehler: [
        "Griffe wandern nach außen: Sie gehören an die Hüfte, aktiv zum Körper drücken.",
        "Schultern zu den Ohren: Schultern tief, als würdest du dich größer machen.",
        "Ellbogen gebeugt: Die Arme bleiben gestreckt, sonst ist es kein Stütz.",
        "Gurte zu lang: Hängen die Griffe zu tief, schleifen die Füße am Boden."
      ],
      vorteile: [
        "Kräftigt Trizeps, Brust und die kleinen Muskeln, die die Schulter sichern.",
        "Wichtige Vorstufe für Ring-Dips und den Muscle-up.",
        "Braucht wenig Raumhöhe, wenn die Griffe tief hängen."
      ],
      tipps: [
        "Erst 30 Sekunden ruhig halten können, dann mit Ring-Dips beginnen.",
        "Am Schlingentrainer laufen die Gurte zu einem Anker zusammen und liegen außen an den Armen an. Das ist normal und macht den Stütz etwas ruhiger als an Ringen.",
        "Unter niedriger Decke die Griffe auf Hüfthöhe hängen und die Knie anwinkeln."
      ],
      varianten: "Leichter: Füße leicht am Boden lassen. Schwerer: Hände oben deutlich nach außen drehen, längere Zeit oder Beine waagerecht im L.",
      sicherheit: "Befestigung und Gurte vorher prüfen. Bei Schulterinstabilität oder frischen Schulterbeschwerden auslassen."
    }
  },
  {
    id: "front_lever_advanced_tuck",
    name: "Advanced Tuck Front Lever",
    auch: ["Advanced Tuck Front Lever Hold", "Front Lever, offene Hocke", "Erweiterte gehockte Waage"],
    muster: "rumpf",
    art: "kraft",
    muskeln: ["latissimus", "bauch"],
    sekundaer: ["oberer_ruecken", "schulter_hinten", "unterarm", "hueftbeuger"],
    geraete: [["klimmzugstange"], ["schlingentrainer"]],
    belastung: "zeit",
    hoehe_cm: 200,
    gelenke: { schulter: 1, ellbogen: 1 },
    stufe: 3,
    schwerer: "front_lever_stufe",
    info: {
      kurz: "Die zweite Stufe zum Front Lever: wie der Tuck Front Lever, aber mit flachem Rücken und offener Hüfte, Oberschenkel und Rücken bilden nur noch etwa einen rechten Winkel. Der längere Hebel fordert Latissimus und Bauch deutlich mehr.",
      ausfuehrung: [
        "Greif die Stange schulterbreit im Obergriff oder die Ringe im neutralen Griff und häng dich mit gestreckten Armen aus.",
        "Zieh die Schulterblätter nach unten und spann den Bauch an, die Arme bleiben während der ganzen Übung gestreckt.",
        "Kipp wie beim Tuck Front Lever nach hinten, bis der Rücken waagerecht unter der Stange liegt.",
        "Öffne jetzt die Hüfte, bis Oberschenkel und Rücken etwa einen rechten Winkel bilden und der Rücken ganz flach ist.",
        "Halte Hüfte und Schultern auf einer Höhe und die vorgegebene Zeit sauber.",
        "Zieh die Knie zur Brust und lass dich kontrolliert zurück in den Hang sinken."
      ],
      atmung: "Vor dem Hochkippen einatmen und den Bauch fest machen, im Halten flach weiteratmen.",
      fehler: [
        "Rücken rund: Dann ist es noch der einfache Tuck. Brust öffnen, Rücken flach.",
        "Hüfte sinkt unter die Schultern: Arme kräftiger zur Hüfte drücken oder kürzer halten.",
        "Ellbogen beugen sich: Gestreckte Arme sind der Sinn der Übung.",
        "Mit Schwung hinein: Langsam hochkippen, das schont die Schultern."
      ],
      vorteile: [
        "Kräftigt Latissimus und Rumpf mit längerem Hebel als der Tuck.",
        "Baut die Kraft für ein Bein gestreckt, gegrätscht und den vollen Front Lever auf.",
        "Schult Körperspannung mit gestreckten Armen."
      ],
      tipps: [
        "Hältst du 3 Sätze zu 10 bis 15 Sekunden sauber, ein Bein strecken.",
        "Mehrere kurze, saubere Halteversuche bringen mehr als ein langer, wackliger."
      ],
      varianten: "Leichter: Tuck Front Lever oder ein Band unter der Hüfte. Schwerer: ein Bein gestreckt, gegrätscht, voller Front Lever.",
      sicherheit: "Bei Schmerzen in Schulter oder Ellbogen abbrechen. Unter niedriger Decke Ringe oder Griffe auf Brusthöhe hängen."
    }
  },
  {
    id: "front_lever_stufe",
    name: "Front Lever, schwerste saubere Stufe",
    auch: ["Front Lever Progression", "One Leg Front Lever", "Straddle Front Lever", "Front Lever (schwerste saubere Stufe)"],
    muster: "rumpf",
    art: "kraft",
    muskeln: ["latissimus", "bauch"],
    sekundaer: ["oberer_ruecken", "schulter_hinten", "unterarm", "hueftbeuger", "gesaess"],
    geraete: [["klimmzugstange"], ["schlingentrainer"]],
    belastung: "zeit",
    hoehe_cm: 200,
    gelenke: { schulter: 2, ellbogen: 1 },
    stufe: 3,
    info: {
      kurz: "Front Lever in der schwersten Stufe, die du 6 bis 10 Sekunden sauber hältst: Advanced Tuck, ein Bein gestreckt, gegrätscht oder ganz gestreckt. Die Figur zeigt die Stufe mit einem gestreckten Bein.",
      ausfuehrung: [
        "Häng dich mit gestreckten Armen an Stange oder Ringe, Schulterblätter nach unten, Bauch fest.",
        "Kipp mit gehockten Beinen nach hinten, bis der Rücken waagerecht liegt.",
        "Streck dann so weit, wie du sauber halten kannst: ein Bein lang in Verlängerung des Rumpfs, das andere gebeugt, oder beide gegrätscht.",
        "Halte Schultern, Hüfte und gestrecktes Bein auf einer Linie und die Arme gestreckt.",
        "Halte die vorgegebene Zeit, hock die Beine wieder an und lass dich kontrolliert in den Hang sinken."
      ],
      atmung: "Vor dem Hochkippen einatmen, im Halten flach weiteratmen.",
      fehler: [
        "Zu schwere Stufe: Hängt die Hüfte durch, eine Stufe leichter wählen.",
        "Ellbogen beugen sich: Dann arbeitet der Bizeps statt des Latissimus.",
        "Hohlkreuz beim gestreckten Bein: Gesäß und Bauch fest, das Becken leicht einrollen.",
        "Seitenwechsel vergessen: Bei einem gestreckten Bein die Seite von Satz zu Satz wechseln."
      ],
      vorteile: [
        "Höchste Anforderung an Latissimus und Rumpf mit gestreckten Armen.",
        "Die Stufe wächst mit: immer die schwerste, die sauber gelingt.",
        "Kurze Sätze, hoher Reiz, wenig Ermüdung für den Rest des Trainings."
      ],
      tipps: [
        "Sauber heißt: Rücken waagerecht, Arme gestreckt, ohne Zittern bis zum Ende.",
        "Beim gegrätschten Front Lever die Beine so weit öffnen, wie es die Hüfte erlaubt."
      ],
      varianten: "Leichter: Advanced Tuck. Schwerer: beide Beine gegrätscht, dann geschlossen.",
      sicherheit: "Bei Schmerzen in Schulter, Ellbogen oder unterem Rücken abbrechen. Gut aufwärmen."
    }
  },
  // ---------- Klimmzüge ----------
  {
    id: "klimmzug_brust_zur_stange",
    name: "Brust-zur-Stange-Klimmzug",
    auch: ["Chest-to-Bar Pull-Up", "C2B", "Klimmzug Brust zur Stange"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "oberer_ruecken"],
    sekundaer: ["bizeps", "unterarm", "trapez", "schulter_hinten", "bauch"],
    geraete: [["klimmzugstange"]],
    belastung: "wiederholungen",
    hoehe_cm: 260,
    gelenke: { schulter: 1, ellbogen: 1 },
    stufe: 3,
    info: {
      kurz: "Ein Klimmzug, bei dem die Brust die Stange berührt statt nur das Kinn darüber zu bringen. Der längere Weg nach oben schult die Kraft, die du für den Muscle-up brauchst.",
      ausfuehrung: [
        "Greif die Stange etwas breiter als schulterbreit im Obergriff und häng dich ruhig mit gestreckten Armen aus.",
        "Zieh die Schulterblätter nach unten und hinten, spann Bauch und Gesäß an.",
        "Zieh explosiv, die Ellbogen fahren nach unten und hinten hinter den Körper.",
        "Lehn den Oberkörper oben leicht zurück und zieh weiter, bis die Brust die Stange berührt.",
        "Lass dich in zwei bis drei Sekunden kontrolliert ab, bis die Arme gestreckt sind."
      ],
      atmung: "Unten einatmen, beim Hochziehen kräftig ausatmen, beim Ablassen wieder einatmen.",
      fehler: [
        "Nur bis zum Kinn: Dann ist es ein normaler Klimmzug. Brust zur Stange führen.",
        "Kopf nach vorn recken: Der Nacken bleibt lang, die Brust kommt zur Stange.",
        "Schwung aus den Beinen: Beine ruhig, sonst fehlt die Kraft im oberen Teil.",
        "Fallenlassen: Die Absenkphase immer bremsen."
      ],
      vorteile: [
        "Kräftigt den oberen Teil des Zugs, der beim normalen Klimmzug fehlt.",
        "Vorstufe für den Muscle-up an Stange und Ringen.",
        "Wenige Wiederholungen mit viel Reiz für Latissimus und oberen Rücken."
      ],
      tipps: [
        "Jede Wiederholung so schnell wie die erste, sonst den Satz beenden.",
        "Lange Pausen, damit jeder Zug frisch ist."
      ],
      varianten: "Leichter: mit leichtem Band oder explosiver Klimmzug bis Kinnhöhe. Schwerer: Klimmzug bis zur Hüfte an der Stange.",
      sicherheit: "Braucht über der Stange Platz für Kopf und Brust, etwa 2,60 Meter Raumhöhe. Bei Ellbogen- oder Schulterschmerzen auslassen."
    }
  },
  {
    id: "klimmzug_explosiv_ringe",
    name: "Explosiver Klimmzug an Ringen oder am Schlingentrainer",
    auch: ["Explosive Ring Pull-Up", "TRX Pull-Up explosiv", "Explosiver Klimmzug an den Ringen"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "oberer_ruecken"],
    sekundaer: ["bizeps", "unterarm", "trapez", "schulter_hinten", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 200,
    gelenke: { schulter: 1, ellbogen: 1 },
    stufe: 3,
    info: {
      kurz: "Explosiver Klimmzug an Ringen oder an den Griffen eines Schlingentrainers, bis die Griffe an der Brust sind. Hängen die Griffe so tief, dass oben über dem Kopf Platz bleibt, geht die Übung auch unter niedriger Decke: Die Knie sind dann angewinkelt.",
      ausfuehrung: [
        "Häng Ringe oder Griffe so hoch, dass du mit gestreckten Armen hängst, die Knie angewinkelt, und oben mit dem Kopf unter der Decke bleibst.",
        "Fass die Griffe mit den Handflächen zueinander und häng dich mit gestreckten Armen aus, Schulterblätter nach unten.",
        "Zieh so schnell und kräftig wie möglich, die Ellbogen fahren an den Rippen vorbei nach hinten.",
        "Zieh weiter, bis die Griffe an der Brust sind, der Oberkörper lehnt sich dabei leicht zurück.",
        "Lass dich in zwei bis drei Sekunden kontrolliert ab und starte jede Wiederholung neu aus dem ruhigen Hang."
      ],
      atmung: "Unten einatmen, beim explosiven Zug ausatmen, beim Ablassen wieder einatmen.",
      fehler: [
        "Füße stoßen am Boden ab: Die Knie stärker anwinkeln, damit die Kraft aus dem Zug kommt.",
        "Griffe wandern auseinander: Eng am Körper vorbei ziehen.",
        "Bis zum Versagen ziehen: Sobald eine Wiederholung langsamer wird, ist der Satz vorbei.",
        "Ungebremst ablassen: Die Absenkphase schützt Schultern und Ellbogen."
      ],
      vorteile: [
        "Schult schnelle Zugkraft für den Muscle-up, auch ohne hohe Decke.",
        "Freie Griffe lassen die Hände drehen, oft angenehm für Ellbogen und Schultern.",
        "Wenige Wiederholungen mit viel Reiz bei wenig Ermüdung."
      ],
      tipps: [
        "Am Schlingentrainer schwingen die Gurte etwas: ruhig anhängen und erst dann ziehen.",
        "Denk an „Griffe zur Brust“, dann ziehst du hoch genug."
      ],
      varianten: "Leichter: Füße auf einer Kiste, die etwas helfen. Schwerer: Griffe höher, Beine gestreckt nach vorn (L-Hang) oder False-Grip-Klimmzug an Ringen.",
      sicherheit: "Befestigung und Gurte vorher prüfen. Vorher messen, wie viel Platz über dem Kopf bleibt. Bei Ellbogen- oder Schulterschmerzen auslassen."
    }
  },
  {
    id: "klimmzug_false_grip",
    name: "False-Grip-Klimmzug",
    auch: ["False Grip Pull-Up", "False-Grip-Klimmzug an den Ringen", "Klimmzug im falschen Griff"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "unterarm"],
    sekundaer: ["oberer_ruecken", "bizeps", "trapez", "schulter_hinten"],
    geraete: [["schlingentrainer"], ["klimmzugstange"]],
    belastung: "wiederholungen",
    hoehe_cm: 250,
    gelenke: { schulter: 1, ellbogen: 1, handgelenk: 2 },
    stufe: 3,
    info: {
      kurz: "Klimmzug im False Grip: Die Handwurzel liegt oben auf Ring oder Stange, das Handgelenk bleibt den ganzen Zug über gebeugt. So kommst du oben in die Position, aus der der Übergang zum Muscle-up beginnt. Am besten an Ringen, an der Stange schwerer, an den Griffen eines Schlingentrainers rutscht der False Grip zu leicht.",
      ausfuehrung: [
        "Leg Ring oder Stange tief in die Hand: Handwurzel oben drauf, Handgelenk darüber gebeugt, die Finger umschließen den Griff.",
        "Häng dich mit gestreckten Armen aus, ohne dass der Griff in die Finger rutscht, Schulterblätter nach unten.",
        "Zieh kontrolliert hoch, die Ellbogen fahren an den Rippen vorbei nach hinten, das Handgelenk bleibt gebeugt.",
        "Zieh weiter, bis die Ringe an der Brust sind oder die Brust an der Stange.",
        "Lass dich langsam ab und prüf unten, ob der Griff noch tief in der Hand liegt."
      ],
      atmung: "Unten einatmen, beim Hochziehen ausatmen, beim Ablassen wieder einatmen.",
      fehler: [
        "Griff rutscht in die Finger: Dann ist es ein normaler Klimmzug. Lieber neu greifen.",
        "Handgelenk streckt sich oben: Der Vorteil für den Muscle-up geht verloren.",
        "Zu viele Wiederholungen: Unterarm und Handgelenk ermüden früher als der Rücken. Wenige saubere Wiederholungen reichen.",
        "Schwung: Langsam und ruhig ziehen."
      ],
      vorteile: [
        "Verbindet Zugkraft und Griff für den Ring-Muscle-up.",
        "Kräftigt Handgelenksbeuger und Unterarme.",
        "Schult die hohe Zugposition mit den Ringen an der Brust."
      ],
      tipps: [
        "Kreide hilft, damit der Griff nicht verrutscht.",
        "Erst den False-Grip-Hang 20 bis 30 Sekunden halten können."
      ],
      varianten: "Leichter: Füße auf einer Kiste oder an tiefen Ringen mit den Füßen am Boden. Schwerer: langsames Ablassen in vier bis fünf Sekunden.",
      sicherheit: "Druck auf der Handwurzel ist normal, stechender Schmerz im Handgelenk nicht: dann aufhören. Bei Handgelenks- oder Ellbogenbeschwerden auslassen."
    }
  },
  // ---------- Muscle-up ----------
  {
    id: "muscle_up_uebergang_tief",
    name: "Muscle-up-Übergang an tiefen Ringen",
    auch: ["Low Ring Muscle-up Transition", "Muscle-up Transition", "Übergang zum Muscle-up"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 200,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    schwerer: "muscle_up_tief_fusshilfe",
    info: {
      kurz: "Den schwierigsten Teil des Muscle-ups langsam üben: An Ringen auf etwa Hüfthöhe ziehst du dich aus dem Sitz unter den Ringen hoch und drehst die Brust über die Ringe in den Stütz. Die Füße bleiben am Boden und helfen, so viel wie nötig.",
      ausfuehrung: [
        "Häng die Ringe etwa auf Hüfthöhe und geh darunter in die tiefe Hocke oder setz dich, die Füße flach am Boden, die Knie gebeugt.",
        "Greif die Ringe im False Grip, die Handwurzel liegt oben auf dem Ring, die Arme sind gestreckt.",
        "Zieh die Ringe zur Brust, die Füße drücken nur so viel mit, wie du brauchst.",
        "Dreh den Oberkörper über die Ringe nach vorn, die Ellbogen zeigen jetzt nach hinten oben, die Ringe bleiben dicht am Körper.",
        "Drück dich aus der tiefen Dip-Position nach oben, bis die Arme im Stütz gestreckt sind.",
        "Geh langsam auf demselben Weg zurück in den Sitz."
      ],
      atmung: "Vor dem Zug einatmen, beim Drehen und Hochdrücken ausatmen.",
      fehler: [
        "False Grip geht auf: Neu greifen, ohne ihn klappt der Übergang nicht.",
        "Ringe weit weg vom Körper: Dicht an den Rippen vorbei drehen.",
        "Nur mit den Beinen: Die Füße helfen, die Arme machen die Arbeit.",
        "Zu schnell: Langsam durch den Übergang, das schont die Schultern."
      ],
      vorteile: [
        "Schult den Übergang vom Zug in den Stütz, die Schlüsselstelle des Muscle-ups.",
        "Geht unter niedriger Decke.",
        "Füße als Hilfe machen die Last fein dosierbar."
      ],
      tipps: [
        "Ohne Gewicht eintragen: Gezählt werden saubere Übergänge.",
        "Am Schlingentrainer rutscht der False Grip zu leicht, die Übung gehört an Ringe."
      ],
      varianten: "Leichter: Füße helfen mehr, Ringe höher. Schwerer: weniger Fußhilfe, Ring-Muscle-up an tiefen Ringen.",
      sicherheit: "Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Befestigung der Ringe vorher prüfen."
    }
  },
  {
    id: "muscle_up_tief_fusshilfe",
    name: "Ring-Muscle-up an tiefen Ringen (mit Fußhilfe)",
    auch: ["Low Ring Muscle-up with Feet", "Assisted Low Ring Muscle-up"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 200,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    schwerer: "muscle_up_tief",
    info: {
      kurz: "Ganzer Muscle-up an tief gehängten Ringen: aus dem Kniestand oder Sitz ziehen, über die Ringe drehen, in den Stütz drücken. Die Füße helfen nur so viel wie nötig. Für Räume, in denen der Muscle-up aus dem freien Hang nicht unter die Decke passt.",
      ausfuehrung: [
        "Häng die Ringe etwa auf Brusthöhe und geh darunter in den Kniestand oder Sitz, die Arme gestreckt nach oben.",
        "Greif im False Grip, die Handwurzel liegt oben auf dem Ring.",
        "Zieh explosiv, bis die Ringe an der Brust sind. Die Füße drücken mit, so wenig wie möglich.",
        "Dreh die Brust über die Ringe, die Ellbogen zeigen nach hinten oben.",
        "Drück dich in den Stütz, bis die Arme gestreckt sind.",
        "Lass dich kontrolliert zurück und setz ab. Höchstens 3 bis 5 Qualitätsversuche je Satz."
      ],
      atmung: "Vor dem Zug einatmen, beim Drehen und Hochdrücken ausatmen.",
      fehler: [
        "False Grip geht auf: Neu greifen statt durchzukämpfen.",
        "Ellbogen spreizen weit: Die Ringe dicht am Körper führen.",
        "Unten fallen lassen: Kontrolliert zurück, sonst leiden die Schultern.",
        "Zu viele Versuche: Müde Versuche schulen eine schlechte Technik."
      ],
      vorteile: [
        "Übt den ganzen Muscle-up unter niedriger Decke.",
        "Die Fußhilfe lässt dich die Technik vor der vollen Kraft lernen.",
        "Verbindet Zug, Übergang und Stütz in einer Bewegung."
      ],
      tipps: [
        "Ohne Gewicht eintragen.",
        "Die Fußhilfe von Woche zu Woche verringern."
      ],
      varianten: "Leichter: Muscle-up-Übergang an tiefen Ringen. Schwerer: Ring-Muscle-up an tiefen Ringen mit möglichst wenig Fußhilfe.",
      sicherheit: "Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Am Schlingentrainer rutscht der False Grip zu leicht, dafür Ringe nutzen."
    }
  },
  {
    id: "muscle_up_tief",
    name: "Ring-Muscle-up an tiefen Ringen",
    auch: ["Low Ring Muscle-up", "Muscle-up an tiefen Ringen"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 200,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    info: {
      kurz: "Muscle-up an tief gehängten Ringen mit so wenig Fußhilfe wie möglich: aus dem Kniestand oder Sitz im False Grip hochziehen, über die Ringe drehen und in den Stütz drücken. Die höchste Stufe, die unter einer niedrigen Decke geht.",
      ausfuehrung: [
        "Häng die Ringe etwa auf Brusthöhe und geh darunter in den Kniestand oder Sitz, die Arme gestreckt.",
        "Greif im False Grip und spann Bauch und Gesäß an.",
        "Zieh explosiv, bis die Ringe an der Brust sind. Die Füße bleiben locker und helfen nur im Notfall.",
        "Dreh die Brust schnell über die Ringe, die Ellbogen zeigen nach hinten oben.",
        "Drück dich in den Stütz, bis die Arme gestreckt sind.",
        "Lass dich kontrolliert zurück. Höchstens 3 bis 5 Qualitätsversuche je Satz."
      ],
      atmung: "Vor dem Zug einatmen, beim Drehen und Hochdrücken ausatmen.",
      fehler: [
        "False Grip geht auf: Neu greifen.",
        "Zug zu niedrig: Erst wenn die Ringe an der Brust sind, klappt das Drehen.",
        "Ringe weit weg vom Körper: Dicht an den Rippen vorbei.",
        "Müde weiter: Wenige frische Versuche bringen mehr."
      ],
      vorteile: [
        "Ganzer Muscle-up ohne hohe Decke.",
        "Kräftigt Zug und Stütz in einer Bewegung.",
        "Schult Technik und Timing für den Muscle-up aus dem freien Hang."
      ],
      tipps: [
        "Ohne Gewicht eintragen.",
        "Wenn es draußen eine hohe Stange gibt, dort den freien Muscle-up probieren."
      ],
      varianten: "Leichter: mit Fußhilfe. Schwerer: Ring-Muscle-up aus dem freien Hang (braucht etwa 2,80 Meter).",
      sicherheit: "Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Am Schlingentrainer rutscht der False Grip zu leicht, dafür Ringe nutzen."
    }
  },
  {
    id: "muscle_up_negativ",
    name: "Negativ-Muscle-up",
    auch: ["Negative Muscle-up", "Eccentric Muscle-up", "Muscle-up ablassen"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 200,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    info: {
      kurz: "Nur der Weg nach unten: Aus dem Stütz an den Ringen lässt du dich in drei bis fünf Sekunden durch den Übergang in den Hang sinken. Langsames Ablassen ist meist stärker als das Hochziehen und schult den Übergang, bevor der ganze Muscle-up gelingt.",
      ausfuehrung: [
        "Häng die Ringe so, dass du im Stütz mit angewinkelten Knien unter der Decke bleibst, und spring oder drück dich in den Stütz.",
        "Greif im False Grip, die Arme sind gestreckt, die Ringe dicht an der Hüfte.",
        "Senk dich langsam in die tiefe Dip-Position, die Ringe bleiben am Körper.",
        "Kipp den Oberkörper zurück, die Ellbogen drehen nach unten, die Ringe kommen an die Brust.",
        "Lass dich weiter langsam ab, bis die Arme gestreckt sind, und setz die Füße ab.",
        "Der ganze Weg nach unten dauert drei bis fünf Sekunden."
      ],
      atmung: "Oben einatmen, beim langsamen Ablassen gleichmäßig ausatmen.",
      fehler: [
        "Zu schnell: Der Nutzen liegt in den drei bis fünf Sekunden.",
        "Im Übergang fallen: Die Ringe dicht am Körper halten und bremsen.",
        "False Grip geht auf: Neu greifen.",
        "Zu viele Wiederholungen: Langsame Sätze ermüden stark, zwei bis drei reichen."
      ],
      vorteile: [
        "Schult den Übergang mit mehr Kraft, als das Hochziehen erlaubt.",
        "Gute Vorstufe zum ganzen Muscle-up.",
        "Geht mit tief gehängten Ringen auch unter niedriger Decke."
      ],
      tipps: [
        "Ohne Gewicht eintragen.",
        "Unter niedriger Decke die Ringe auf Brusthöhe hängen und die Knie anwinkeln."
      ],
      varianten: "Leichter: Füße helfen beim Ablassen. Schwerer: langsamer, mit Pause im Übergang.",
      sicherheit: "Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Am Schlingentrainer rutscht der False Grip zu leicht, dafür Ringe nutzen."
    }
  },
  {
    id: "muscle_up_ringe_hilfe",
    name: "Ring-Muscle-up (mit Hilfe)",
    auch: ["Assisted Ring Muscle-up", "Banded Ring Muscle-up", "Muscle-up mit Hilfe"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 280,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    schwerer: "muscle_up_ringe",
    info: {
      kurz: "Muscle-up an hoch gehängten Ringen mit etwas Hilfe: Die Füße stehen auf einer Kiste, ein leichter Absprung oder ein Band unter den Füßen nimmt einen Teil des Gewichts ab. So übst du die ganze Bewegung, bevor sie strikt gelingt.",
      ausfuehrung: [
        "Häng die Ringe so hoch, dass du im Stütz Platz über dem Kopf hast, und stell eine Kiste darunter oder spann ein Band zwischen die Gurte.",
        "Greif im False Grip, die Arme gestreckt.",
        "Zieh explosiv mit einem leichten Absprung oder dem Band, bis die Ringe an der Brust sind.",
        "Dreh die Brust über die Ringe, die Ellbogen zeigen nach hinten oben.",
        "Drück dich in den Stütz, bis die Arme gestreckt sind.",
        "Lass dich kontrolliert zurück. Höchstens 3 bis 5 Qualitätsversuche je Satz."
      ],
      atmung: "Vor dem Zug einatmen, beim Drehen und Hochdrücken ausatmen.",
      fehler: [
        "Zu viel Hilfe: Die Hilfe soll nur so viel abnehmen, dass der Übergang klappt.",
        "False Grip geht auf: Neu greifen.",
        "Ringe weit weg vom Körper: Dicht an den Rippen vorbei drehen.",
        "Unten fallen lassen: Kontrolliert zurück."
      ],
      vorteile: [
        "Übt den ganzen Ring-Muscle-up mit dosierbarer Hilfe.",
        "Verbindet Zug, Übergang und Stütz.",
        "Nächster Schritt nach den Übungen an tiefen Ringen."
      ],
      tipps: [
        "Ohne Gewicht eintragen.",
        "Die Hilfe von Woche zu Woche verringern."
      ],
      varianten: "Leichter: Muscle-up an tiefen Ringen. Schwerer: strikt aus dem False-Grip-Hang.",
      sicherheit: "Braucht etwa 2,80 Meter Raumhöhe. Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Am Schlingentrainer rutscht der False Grip zu leicht, dafür Ringe nutzen."
    }
  },
  {
    id: "muscle_up_ringe",
    name: "Ring-Muscle-up",
    auch: ["Ring Muscle-up", "Muscle-up an Ringen", "Strict Muscle-up"],
    muster: "ziehen_vertikal",
    art: "kraft",
    muskeln: ["latissimus", "trizeps", "brust"],
    sekundaer: ["oberer_ruecken", "bizeps", "unterarm", "schulter_vorn", "bauch"],
    geraete: [["schlingentrainer"]],
    belastung: "wiederholungen",
    hoehe_cm: 280,
    gelenke: { schulter: 2, ellbogen: 1, handgelenk: 1 },
    stufe: 3,
    info: {
      kurz: "Der ganze Muscle-up an Ringen: aus dem False-Grip-Hang explosiv hochziehen, die Brust über die Ringe drehen und in den Stütz drücken. Verbindet Klimmzug und Dip in einer Bewegung.",
      ausfuehrung: [
        "Häng die Ringe so hoch, dass du frei hängst und im Stütz Platz über dem Kopf hast.",
        "Greif im False Grip, häng dich mit gestreckten Armen aus, Bauch und Gesäß fest.",
        "Zieh explosiv, bis die Ringe an der Brust sind, die Ellbogen fahren dicht am Körper nach hinten.",
        "Dreh die Brust schnell über die Ringe, die Ellbogen zeigen nach hinten oben.",
        "Drück dich aus der tiefen Dip-Position in den Stütz, bis die Arme gestreckt sind.",
        "Lass dich kontrolliert zurück in den Hang. Höchstens 3 bis 5 Qualitätsversuche je Satz."
      ],
      atmung: "Unten einatmen, beim Zug und Hochdrücken ausatmen.",
      fehler: [
        "Ohne False Grip: Dann musst du im Übergang umgreifen, das gelingt selten.",
        "Zug zu niedrig: Die Ringe müssen an die Brust, sonst klappt das Drehen nicht.",
        "Ein Arm zuerst: Beide Arme drehen gleichzeitig, sonst wird die Schulter einseitig belastet.",
        "Fallen lassen: Den Weg nach unten bremsen."
      ],
      vorteile: [
        "Höchste Stufe im Ziehen und Stützen am Körpergewicht.",
        "Kräftigt Latissimus, Brust und Trizeps in einer Bewegung.",
        "Schult Kraft, Timing und Schulterstabilität."
      ],
      tipps: [
        "Ohne Gewicht eintragen.",
        "Klappt er an einem Tag nicht, auf die Version mit Hilfe zurückgehen."
      ],
      varianten: "Leichter: mit Fußhilfe, Band oder Negativ-Muscle-up. Schwerer: langsam und ohne Schwung, mehrere am Stück.",
      sicherheit: "Braucht etwa 2,80 Meter Raumhöhe. Bei Schulter-, Ellbogen- oder Handgelenksbeschwerden auslassen. Am Schlingentrainer rutscht der False Grip zu leicht, dafür Ringe nutzen."
    }
  },
]
