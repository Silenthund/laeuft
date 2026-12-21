# Läuft. auf dem iPhone einrichten

In etwa 15 Minuten läuft die App auf deinem iPhone, ohne App Store und ohne Apple-Entwicklerkonto. Sie bekommt dafür eine kostenlose Internetadresse bei GitHub. Von dort holst du sie einmal aufs iPhone, danach funktioniert sie auch ohne Internet.

Bei GitHub liegt nur der Programmcode, und der ist öffentlich sichtbar. Deine Trainingsdaten bleiben auf dem iPhone.

## Teil 1: App online stellen (am Computer, ca. 10 Minuten)

1. **Paket entpacken.** Mac: Doppelklick auf das Zip. Windows: Rechtsklick, dann „Alle extrahieren“. Du bekommst einen Ordner `laeuft` mit 13 Dateien.
2. **Konto anlegen.** Auf github.com auf **Sign up** klicken und danach die E-Mail-Adresse bestätigen. Der Benutzername wird Teil der Adresse deiner App.
3. **Ablage anlegen.** Oben rechts auf **+**, dann **New repository**. Name: `laeuft`, Sichtbarkeit: **Public**, **Add README** einschalten, dann **Create repository**.
4. **Dateien hochladen.** **Add file**, dann **Upload files**. Den Ordner `laeuft` öffnen, alle 13 Dateien markieren (Mac: Cmd + A, Windows: Strg + A) und ins Browserfenster ziehen. Wichtig: die Dateien selbst, nicht den Ordner und nicht das Zip.
5. **Hochladen bestätigen.** Warten, bis alle 13 Dateien in der Liste stehen, dann unten **Commit changes**.
6. **Veröffentlichen.** Oben **Settings**, links **Pages**. Bei „Source“ bleibt **Deploy from a branch**. Unter „Branch“ **main** und **/ (root)** wählen, dann **Save**.
7. **Adresse holen.** Nach spätestens 10 Minuten die Seite neu laden. Oben erscheint **Visit site** und deine Adresse: `https://DEIN-NAME.github.io/laeuft/`

## Teil 2: Auf dem iPhone installieren (2 Minuten)

1. Die Adresse in **Safari** öffnen (am einfachsten schickst du sie dir selbst per Nachricht oder E-Mail).
2. In der Leiste auf **…** und dann auf **Teilen** tippen. Je nach Safari-Ansicht siehst du das Teilen-Symbol (Quadrat mit Pfeil) auch direkt.
3. Nach unten scrollen und **Zum Home-Bildschirm** wählen. Fehlt der Eintrag: ganz unten **Aktionen bearbeiten**.
4. **Als Web-App öffnen** eingeschaltet lassen, **Hinzufügen**.
5. Safari schließen und „Läuft.“ über das neue Symbol starten. **Erst dort einrichten**, denn die installierte App hat ihren eigenen Speicher.
6. Beim ersten Lauf die Frage nach dem Standort mit **Erlauben** beantworten, sonst misst die App nur die Zeit. Das iPhone kann später erneut fragen.

## Teil 3: Erster Start mit Einstufung

- **Fragen:** Sieben kurze Fragen zu Laufen, Kraft, Beschwerden und Gesundheit.
- **Einstufung:** Du siehst deine Stufe, die Wochen bis zum Ziel, den ersten Lauf und die Startwerte, jeweils mit Begründung. Über „Selbst einstellen“ kannst du abweichen.
- **Testtraining (freiwillig, vor dem Plan):** Kraft-Test zu Hause, knapp 10 Minuten: Liegestütze, Unterarmstütz, Seitstütz, Nacken. Lauf-Test draußen, 15 bis 40 Minuten: locker laufen, bis du gehen musst. Am besten an zwei verschiedenen Tagen, die App merkt sich den Stand.
- **Trainingstage und Start** wählen, fertig ist der Plan.

## So passt sich der Plan an

Nach jeder Einheit fragt die App, ob du alles geschafft hast und wie es sich angefühlt hat.

| Was war | Was passiert |
|---|---|
| Lauf zu schwer oder nicht geschafft | Der nächste Lauf wird kürzer. |
| Mehrere Läufe hintereinander zu schwer | Du wiederholst die Woche, wenn nötig mit einem leichteren Programm. |
| Lauf zu leicht | Der nächste Lauf wird etwas länger. |
| Zwei Läufe hintereinander zu leicht | Du überspringst eine Woche, höchstens eine auf einmal. |
| Übung abgebrochen oder zu schwer | Weniger Zeit oder Wiederholungen, danach die leichte Variante. |
| Übung zu leicht | Mehr Zeit oder Wiederholungen, danach die schwere Variante. |
| Liegestütze | Die Stufe (1 bis 10) steigt oder sinkt nach deinen gezählten Wiederholungen. |
| 10 Tage Pause oder mehr | Die App schlägt einen sanften Wiedereinstieg vor. |

„Locker“ ist beim Laufen richtig, nur „Zu leicht“ macht den Plan schwerer. Jede Änderung siehst du sofort mit Grund. Unter **Plan** stehen alle Anpassungen, die letzte kannst du zurücknehmen. Abschalten: **Mehr → Plan anpassen**.

## Beim Laufen

- **App geöffnet lassen.** iOS erlaubt Web-Apps kein GPS im Hintergrund. Das Display bleibt deshalb an (ab iOS 18.4).
- **Taschenmodus:** Schloss-Symbol oben rechts, dann ist der Bildschirm schwarz und gegen Berührungen gesperrt. Zum Entsperren den Kreis gedrückt halten.
- **Ansagen** starten, sobald du im Training auf „Start“ tippst. Lautstärke hochdrehen.
- Lädt iOS die App doch einmal neu, bietet sie beim nächsten Öffnen **„Weiterlaufen“** an.

## Kraft-Einheiten

Jede Einheit (ca. 20 bis 30 Minuten) hat vier Teile: Aufwärmen, Oberkörper (3 Sätze Liegestütze im Wechsel mit Rudern), Rumpf (Bauch, Rücken, Nacken) und Ausklang.

- Fürs Rudern brauchst du einen Rucksack mit Büchern oder Wasserflaschen (ca. 4 bis 8 kg).
- Möbel nur nutzen, wenn sie sicher stehen: den Stuhl mit der Lehne an die Wand, keine rollenden Stühle.

## Andere Sportarten (Badminton, Rad & Co.)

Über **„Anderer Sport“** trägst du ein, was du statt oder zusätzlich zum Plan machst. Als **Ersatz** zählt die Einheit wie erledigt, fürs Wochenziel und deine Serie. Als **Bonus** zählt sie in Statistik und Abzeichen. Mindestens ein echter Lauf pro Woche hält den Laufaufbau in Gang.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Die Adresse zeigt „404“ | Noch ein paar Minuten warten. Prüfen, ob unter Settings → Pages „main“ gespeichert ist. `index.html` muss direkt im Repository liegen, nicht in einem Unterordner. |
| Pages verlangt ein Upgrade | Das Repository ist privat. Unter Settings → General ganz unten auf „Public“ umstellen. |
| Die Seite ist leer oder ohne Design | Es fehlen Dateien. Alle 13 noch einmal hochladen, vorhandene werden ersetzt. |
| Kein GPS | Einstellungen → Datenschutz & Sicherheit → Ortungsdienste einschalten. Dort bei „Safari-Websites“ „Beim Verwenden der App“ und „Genauer Standort“ wählen. |
| Der Bildschirm geht beim Laufen aus | iOS auf 18.4 oder neuer aktualisieren und den Stromsparmodus ausschalten. |
| Die App ist nach der Installation leer | Du hast sie vorher im Browser eingerichtet. Dort unter „Mehr“ eine Sicherung exportieren und in der App auf der Startseite „Sicherung einspielen“ wählen. |

## Später: Updates und Sicherung

- **Neue Version:** Im Repository **Add file → Upload files**, die neuen Dateien hineinziehen, **Commit changes**. Danach die App auf dem iPhone ein- bis zweimal schließen und neu öffnen. Deine Daten bleiben erhalten.
- **Sicherung:** **Mehr → Sicherung exportieren**, am besten einmal im Monat und immer vor einem iPhone-Wechsel. Löschst du die App vom Home-Bildschirm, sind auch die Daten weg.
- **Erinnerungen:** **Mehr → Erinnerungen → Termine in den Kalender exportieren**. Das iPhone erinnert dich dann 30 Minuten vor jeder Einheit.

## Was steckt drin?

| Datei | Zweck |
|---|---|
| `index.html` | Startseite der App |
| `app.js` | Einstufung, Trainingsplan, Lauf-Tracker, Kraft-Player, Statistik |
| `style.css` | Aussehen („Startnummer bei Nacht“) |
| `bigshoulders-….woff2` | Schrift für Überschriften und Zahlen (SIL Open Font License, siehe `OFL-Schrift-Big-Shoulders.txt`) |
| `sw.js` | Offline-Modus |
| `manifest.webmanifest` und Icons | Name und Symbol auf dem Home-Bildschirm |

**Gesundheitshinweis:** Die Übungen sollen fordern, aber nicht schmerzen. Bei ausstrahlenden Schmerzen, Taubheit, Schwindel, Brustschmerz oder Atemnot sofort aufhören und ärztlich abklären lassen.
