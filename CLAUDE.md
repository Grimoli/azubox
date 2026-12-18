# Azubox – Lern-App (PWA)

Name „Azubox“ ist vorläufig. Projektordner: `C:\Berufsschule\Azubox` (früher `Bot-Quiz`).

Offline-Lern-App für Berufsschüler: importiert Lernpakete (`.lern.json`) und fragt sie als Quiz oder simulierte Prüfung ab. Keine KI, kein Server, keine Konten.

## Wichtige Dokumente
- `docs/KONZEPT.md` – Ziele, Architektur, Funktionen, Phasen, Sicherheit (zuerst lesen)
- `docs/LERNPAKET-FORMAT.md` – **verbindliches** Dateiformat (formatVersion 3, Versionen 1 und 2 werden weiter angenommen)
- `beispiele/beispiel-wiso.lern.json` – Testpaket mit allen Aufgabentypen

## Grundregeln
- Alles läuft lokal im Browser (IndexedDB). Keine Netzwerkaufrufe außer zum Laden der App, keine externen CDNs, Schriften oder Tracker.
- Inhalte aus Paketen nie als HTML rendern: Markdown mit `html: false`, strenge CSP.
- Jede Änderung am Format: `formatVersion` erhöhen, `docs/LERNPAKET-FORMAT.md` aktualisieren, Migration bzw. Abwärtskompatibilität bedenken. Danach die Kopie `C:\Berufsschule\Lernzentrale\_Format\LERNPAKET-FORMAT.md` durch die neue Fassung ersetzen und den Nutzer erinnern, sie auch im Claude-Projekt „Quiz-Bot“ zu aktualisieren.
- Lernpakete mit echten Prüfungsinhalten gehören **nicht** ins Repo (öffentlich!). Nur `beispiele/`.

## Lernzentrale (`C:\Berufsschule\Lernzentrale`)
- Freigegeben über `.claude/settings.local.json` (`permissions.additionalDirectories`). Diese Datei ist per `.gitignore` ausgeschlossen und wird nicht committet.
- **Einzige Quelle für Unterrichtsmaterial und Lernpakete.** Fertige Pakete liegen in `03_Lernpakete/<Fach>/`, Material in `01_Material/<Fach>/`, Zusammenfassungen in `02_Aufbereitet/<Fach>/`. Aufbau und Regeln: `_UEBERGABE.md` dort.
- **`01_Material/` nie verändern** (nicht umbenennen, verschieben, bearbeiten oder löschen).
- **Nichts aus der Lernzentrale ins Repo kopieren oder committen**, auch nicht zum Testen. Pakete zum Testen direkt aus der Lernzentrale lesen (z. B. Prüfung mit dem Validator in `src/lib/format/validate.ts`) und Ergebnisse nur berichten.
- Schreiben in die Lernzentrale nur für die Formatkopie in `_Format/` (siehe Grundregeln) oder wenn der Nutzer es ausdrücklich verlangt.
- UI-Sprache Deutsch, Anrede „du“. Mobile-first, Hell- und Dunkelmodus, barrierearm.

## Zum Nutzer
Oliver ist kein Entwickler und neu bei Git/GitHub. Schritte (GitHub-Account, Pages, Updates) einfach und konkret erklären, Git-Befehle möglichst selbst ausführen.

## Stand
- `prototyp/player-template.html`: funktionierender Einzeldatei-Prototyp des Prüfungsmodus (alle Aufgabentypen, Timer, Pause, Auswertung, Selbstbewertung). Als Referenz für UI und Bewertungslogik nutzen.
- `werkzeuge/validate.py` (Paketprüfung) und `werkzeuge/build.py` (Paket in den Prototyp einbetten).
- `lernpakete/` im Repo-Ordner ist ein Altbestand (erste FU-IT-Pakete) und per `.gitignore` ausgeschlossen. Maßgeblich ist die Lernzentrale.
- Die App in `src/` (Vite + TypeScript + Svelte 5, Dexie, Zod, markdown-it, pdf.js, vite-plugin-pwa) ist gebaut: Phase 1 und 2 umgesetzt (Ordner-Bibliothek, Abfrage inkl. Hardcore, Karteikarten, Prüfungssimulation mit Pause und Note, Tagesziel/Serie/Verlauf, Sicherung). `npm test`, `npm run check`, `npm run vorschau`.
- Veröffentlicht: Repo `github.com/Grimoli/azubox` (öffentlich), App unter `https://grimoli.github.io/azubox/`. Jeder Push auf `main` baut und veröffentlicht über `.github/workflows/pages.yml`.
- Offen: Playwright-Tests, Phase 3.
- Commits nur als „Grimoli“ mit der GitHub-noreply-Adresse (lokal im Repo eingestellt), **nie** mit der Firmen-Mail aus der globalen Git-Konfiguration. Remote-URL enthält `Grimoli@`, damit Git das richtige GitHub-Konto nimmt.
- Diese Datei und `docs/` werden manchmal aus dem Claude-Projekt „Quiz-Bot“ überschrieben. Dann Stand mit dem Code abgleichen und zusammenführen.
