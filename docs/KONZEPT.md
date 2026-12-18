# Konzept: Lern-App für die Prüfungsvorbereitung (Berufsschule)

> Stand: 03.11.2026 · Status: Entwurf / Startpunkt für die Umsetzung in Claude Code
> Name: **Azubox** (vorläufig, festgelegt am 03.11.2026)

## 1. Ziel

Eine schlanke, kostenlose App, mit der Berufsschüler Abfragen und simulierte Prüfungen offline üben können – genau so, wie man es in einem Chat mit Claude kann, aber **ohne KI, ohne Konto und ohne Internet** während des Lernens.

Hintergrund: Viele Schüler können sich keine KI leisten, dürfen sie im Betrieb nicht nutzen oder tun sich mit umfangreichen Unterlagen schwer. Die Inhalte werden zentral erstellt (in einem Claude-Chat aus dem Unterrichtsmaterial) und als Datei verteilt.

## 2. Arbeitsablauf

```
Unterrichtsmaterial ──► Claude-Chat (Projekt „Quiz-Bot“) ──► Lernpaket-Datei (.lern.json)
                                                                    │
                                     verschickt per Messenger / E-Mail / Schul-Cloud
                                                                    ▼
                                         App des Schülers: importieren ► Bibliothek ► üben
```

- **Inhalte erstellen:** in Claude (Cowork/Chat) im Projekt „Quiz-Bot“ anhand von `LERNPAKET-FORMAT.md`.
- **App entwickeln & pflegen:** in Claude Code, im Repo dieses Ordners.
- **Verbindung:** Das Dateiformat (`docs/LERNPAKET-FORMAT.md`). Änderungen am Format immer an beiden Stellen nachziehen und `formatVersion` erhöhen.

## 3. Anforderungen (vom Auftraggeber)

1. Läuft auf Windows, macOS, Linux, Android und iOS.
2. Mobil: nur die Quiz-Abfrage, **keine freie Texteingabe**. Anlagen (z. B. Belege, Tabellen, Bilder, PDFs als „Beispieldatei“) müssen als Vorschau angezeigt werden können.
3. Lernpakete werden importiert und in einer **Bibliothek nach Fächern** abgelegt. Abfragen und simulierte Prüfungen laufen so ab wie im Chat (Frage → Antwort → Auswertung mit Musterlösung und Erklärung).
4. **Lernfortschritt** sichtbar machen (Motivation).
5. **Keine KI-Schnittstelle.** Die App gibt nur fertige Pakete wieder.
6. Oberfläche reduziert, aber modern. Zielgruppe: Berufsschüler.
7. Einfache Weitergabe der App (GitHub).
8. Keine Nutzerverwaltung, keine Passwörter. Der Ersteller verschickt nur die Lerndateien.
9. Trotzdem sicher.

## 4. Architekturentscheidung: Progressive Web App (PWA)

| Anforderung | Lösung |
|---|---|
| Alle Plattformen | Eine Web-Codebasis, installierbar über „Zum Startbildschirm“ bzw. „App installieren“ |
| Installation ohne Adminrechte | PWA-Installation über den Browser, keine .exe, keine SmartScreen-Warnung |
| Weitergabe | Ein Link, z. B. `https://<name>.github.io/<repo>/` (auch als QR-Code) |
| Updates | Automatisch über den Service Worker |
| Kosten | GitHub Pages ist kostenlos, kein Server, keine Store-Gebühren |
| Offline | Service Worker cacht die App vollständig |

**Verworfen:** native Apps bzw. Store-Apps (Apple 99 $/Jahr, Google 25 $, Review-Prozesse, fünf Plattformen pflegen) und Electron/Tauri (Signierung, Installer, kein Mobil).

### Grundprinzip „alles lokal“
- Die App wird einmal von GitHub Pages geladen, danach läuft alles auf dem Gerät.
- Lernpakete und Fortschritt liegen in **IndexedDB** und werden nie hochgeladen.
- Kein Backend, keine Konten, kein Tracking, keine externen Ressourcen (Schriften, CDNs).

### Technik (am 03.11.2026 bestätigt: Svelte)
- **Vite + TypeScript** mit einem leichten UI-Framework (**Svelte** oder Preact)
- `vite-plugin-pwa` (Manifest + Service Worker)
- **Dexie** als Hülle für IndexedDB
- **Zod** oder JSON Schema (ajv) für die Validierung beim Import
- **markdown-it** mit `html: false` für die Textformatierung (kein Roh-HTML)
- Tests mit **Vitest**, End-to-End-Tests mit **Playwright** (inkl. Mobil-Viewport)
- Deployment über **GitHub Actions → GitHub Pages**

## 5. Funktionen

### 5.1 Bibliothek
- Import über den Button „Paket hinzufügen“ (Dateiauswahl) und auf dem Desktop zusätzlich per Drag & Drop.
- **Frei gestaltbare Ordner** mit Unterordnern (z. B. „FU-IT › AD & DHCP“): anlegen, umbenennen, verschieben, löschen (Inhalt wandert eine Ebene hoch). Pakete lassen sich verschieben.
- Import auf der obersten Ebene sortiert neue Pakete automatisch nach **Fach → Thema** ein (Ordner werden bei Bedarf angelegt). Import in einem geöffneten Ordner legt das Paket genau dort ab.
- Startseite mit **Tagesleiste**: Aufgaben heute / Tagesziel, Lernserie, Anzahl fälliger Wiederholungen, Start einer gemischten Lernrunde über alle Pakete.
- Paketdetails: Titel, Beschreibung, Anzahl Aufgaben, geschätzte Dauer, Version, Fortschritt.
- **Update-Logik:** gleiche `id` mit höherer `version` ersetzt das Paket, der Fortschritt bleibt erhalten (Aufgaben-IDs sind stabil). Eine niedrigere Version wird mit Hinweis abgelehnt.
- Pakete löschen (mit Rückfrage).

### 5.2 Modus „Abfrage“ (schnell, für zwischendurch)
- Aufgaben einzeln, sofortiges Feedback nach jeder Antwort: richtig/falsch, Musterlösung, Erklärung.
- Auswahl: **Empfohlen** (fällige Wiederholungen + Neues, max. 20), **Schnelle Runde** (8 Aufgaben), **Fehler üben**, **Alle**. Reihenfolge und Antwortoptionen mischbar.
- Tipp optional aufdeckbar, „Weiß ich nicht – Lösung zeigen“ (zählt als falsch).
- **Hardcore-Modus** (zuschaltbar): keine Tipps, kein „Weiß ich nicht“; eine falsche oder nur teilweise richtige Antwort zeigt die „WASTED“-Animation, danach die Lösung, dann beginnt die Runde neu gemischt von vorn. Rekord (richtige Antworten in Folge) pro Paket.

### 5.2a Modus „Karteikarten“
- Vorderseite: Frage plus nötiges Material (Optionen, Elemente, Lückentext mit Lücken). Umdrehen zeigt Lösung und Erklärung.
- Selbsteinschätzung „Nicht gewusst / Unsicher / Gewusst“ steuert die Lernkartei wie in der Abfrage.

### 5.3 Modus „Prüfung“ (Simulation)
- **Prüfungsart** wählbar: Kurzarbeit (Standard 30 Min.), Schulaufgabe (60 Min., doppelte Kurzarbeit), IHK-Prüfung (90 Min.). Vorbelegt aus `pruefungsart` bzw. dem Titel; Standard ist **ohne Zeitlimit** (die Uhr zählt nur mit); ein Zeitlimit wird freiwillig eingeschaltet und mit `dauerMinuten` bzw. der Standarddauer der Art vorbelegt.
- Notenschlüssel für alle drei Arten: IHK-100-Punkte-Schlüssel (anpassbar, falls die Schule einen anderen nutzt).
- Ausgangssituation und Anlagen pro Abschnitt, darunter die Aufgaben. Aufgabenübersicht mit Status, Aufgaben markieren.
- Laufende Prüfung wird laufend gesichert und übersteht Neuladen bzw. App-Wechsel.
- Offene Aufgaben: während der Prüfung auf Papier, nach der Abgabe Selbstbewertung mit Musterlösung.
- Punkte pro Aufgabe, optionaler Timer (`dauerMinuten`), freie Navigation zwischen Aufgaben, Abgabe am Ende.
- **Pause-Funktion** (`pauseErlaubt`): Der Timer steht, Aufgabe, Situation und Anlagen bleiben lesbar (zum Rechnen und Zeichnen), nur die Antwortfelder sind gesperrt. Bei Zeitablauf wird automatisch abgegeben.
- **Varianten** (`gruppe`/`variante`, Format 3): mehrere gleichwertige Pakete zum selben Stoff. Paketseite zeigt alle Varianten, „Zufällige Variante“ wählt für die Prüfung die am seltensten geschriebene; Abfrage und Karteikarten können alle Varianten zusammen nutzen (doppelte Fragen werden zusammengefasst).
- **Auswertung:** Punktzahl, Prozent, Note nach IHK-Schlüssel, Aufschlüsselung nach Abschnitten und Tags, danach Durchsicht aller Aufgaben mit Musterlösung.
- Anschließend: „Fehler üben“ startet eine Abfrage nur mit den falsch beantworteten Aufgaben.

### 5.4 Aufgabentypen (ohne freie Texteingabe)
Einfachauswahl, Mehrfachauswahl, Wahr/Falsch, Zuordnung, Reihenfolge, Lückentext mit Auswahl, Zahleneingabe mit Toleranz (Ziffernblock), offene Aufgabe mit **Selbstbewertung** anhand von Bewertungskriterien. Details: `LERNPAKET-FORMAT.md`.

### 5.5 Anlagen-Vorschau
Tabellen, Texte (Markdown), Bilder (PNG/JPEG/WebP, kein SVG) und PDFs als Vorschau mit Vollbild bzw. Zoom. Auf dem Handy als ausklappbares Panel oder eigener Tab.

### 5.6 Lernfortschritt
- Pro Paket, Thema und Fach: bearbeitet bzw. sicher beherrscht in Prozent.
- **Lernkartei-Prinzip (Leitner, 5 Fächer):** Richtig beantwortete Aufgaben wandern ein Fach weiter, falsch beantwortete zurück in Fach 1. „Wiederholen“ zieht bevorzugt aus den niedrigen Fächern.
- **Wiederholung nach Abständen:** Fach 1 sofort, Fach 2 nach 1 Tag, Fach 3 nach 3, Fach 4 nach 7, Fach 5 nach 14 Tagen. „Sicher“ = ab Fach 3.
- Jede Antwort wird protokolliert (Tag, Paket, Aufgabe, Ergebnis, Modus). Daraus: **Tageszähler** (global, aufgeschlüsselt nach Paketen), **Tagesziel** (einstellbar 10/20/30/50, einmalige Erfolgsmeldung), **Lernserie** mit Rekord, Auswertung **Heute / Woche / Gesamt**, **Verlauf der letzten 8 Wochen** (Anzahl und Anteil richtig) und Liste der Prüfungsergebnisse.
- Motivation ohne Überforderung: kleine Erfolgsmeldungen, Ring fürs Tagesziel, klare nächste Schritte („Jetzt 20 Aufgaben lernen“).

### 5.7 Sicherung
- Export bzw. Import des gesamten Fortschritts und der Bibliothek als Datei (`azubox-sicherung-JJJJ-MM-TT.json`), auch zum Übertragen auf ein anderes Gerät. Einspielen ersetzt alle Daten nach Rückfrage; enthaltene Pakete werden wie beim Import geprüft.
- Dezenter Hinweis, wenn länger nicht gesichert wurde (wichtig auf iOS).

### 5.8 „Fehler melden“
Button pro Aufgabe öffnet `mailto:` (bzw. das Teilen-Menü) mit vorausgefüllter Paket-ID, Version, Aufgaben-ID und einem Freitextfeld. Die Kontaktadresse steht in den Paket-Metadaten (`kontakt`), nicht fest in der App.

## 6. Design
- Mobile-first, große Touch-Ziele (≥ 44 px), eine Aufgabe pro Bildschirm auf dem Handy.
- Hell- und Dunkelmodus (Systemeinstellung plus manueller Schalter).
- Ruhige, moderne Optik: viel Weißraum, eine Akzentfarbe, klare Typografie (Systemschriften).
- Barrierearm: gute Kontraste (WCAG AA), Tastaturbedienung, skalierbare Schrift, Feedback nicht nur über Farbe (zusätzlich Symbole ✓/✗).
- Sprache: Deutsch, Anrede „du“.

## 7. Sicherheit
- **Kein Server, keine Konten, keine Passwörter.** Es gibt nichts zentral anzugreifen. Passwörter wären clientseitig ohnehin umgehbar.
- **Strikte Import-Validierung:** Schema, Formatversion, Größenlimits (Datei max. 15 MB, max. 500 Aufgaben), erlaubte Bildtypen. Unbekannte Felder werden ignoriert, fehlerhafte Pakete mit verständlicher Meldung abgelehnt.
- **Kein Roh-HTML:** Markdown mit `html: false`, Links nur `https:` (öffnen in neuem Tab mit `rel="noopener noreferrer"`), Bilder nur als `data:`-URI aus den Anlagen.
- **Content Security Policy:** `default-src 'self'`, keine Inline-Skripte, `img-src 'self' data: blob:`, `object-src 'none'`.
- PDFs nur über einen sicheren Viewer bzw. als `blob:` anzeigen, nie als ausführbaren Inhalt.
- **Signierte Pakete (Phase 3):** Der Ersteller signiert Pakete mit einem privaten Ed25519-Schlüssel (kleines lokales Signier-Tool). Die App enthält die öffentlichen Schlüssel und zeigt „✓ Geprüftes Paket“ an. Unsignierte Pakete sind erlaubt, aber als „nicht geprüft“ markiert.
- **Nur die App ist öffentlich.** Lernpakete mit Prüfungsinhalten gehören **nicht** ins öffentliche Repo. Ausnahme: das neutrale Beispielpaket.

## 8. Plattform-Hinweise
- **iOS/iPadOS:** Installation nur über Safari („Teilen → Zum Home-Bildschirm“). PWAs können sich nicht als „Öffnen mit …“ registrieren, deshalb Datei in der Dateien-App speichern und dann in der App über „Paket hinzufügen“ importieren. Safari kann Daten nicht installierter Web-Apps nach längerer Nichtnutzung löschen, daher Installation empfehlen und Sicherung anbieten.
- **Android/Chrome:** Installation über den Banner bzw. das Menü. Optional später `file_handlers` bzw. `share_target`, damit Dateien direkt geöffnet werden können.
- **Desktop (Chrome/Edge):** Installation über das Symbol in der Adressleiste. Firefox und Safari (macOS) nutzen die Web-App im Browser bzw. „Zum Dock hinzufügen“.
- Eine kleine **Installationsanleitung** pro Plattform direkt in der App (Seite „Hilfe“).

## 9. Umsetzungsphasen

**Phase 1 – MVP**
- Projektgerüst, PWA (offline, installierbar), Deployment auf GitHub Pages
- Import mit Validierung, Bibliothek nach Fächern
- Modus „Abfrage“ mit allen Aufgabentypen, Anlagen-Vorschau
- Lokale Speicherung, Hell- und Dunkelmodus, Hilfeseite

**Phase 2 – Prüfung & Fortschritt** (umgesetzt am 09.11.2026, zusammen mit Ordnern, Karteikarten, Hardcore)
- Modus „Prüfung“ (Timer, Punkte, IHK-Note, Auswertung, „Fehler üben“)
- Fortschrittsanzeige, Lernkartei (Leitner), Lernserie, Verlauf
- Sicherung exportieren und importieren

**Phase 3 – Komfort & Vertrauen**
- Signierte Pakete und Signier-Tool
- „Fehler melden“
- Formeln (KaTeX, offline gebündelt), Teilen kleiner Pakete per QR-Code

## 10. Offene Punkte
- [ ] Ausbildungsberuf(e) und Prüfung(en) (z. B. AP1/AP2), um die Fächer bzw. Lernfelder vorzustrukturieren
- [x] Name der App: **Azubox** (vorläufig)
- [ ] Kontaktweg für „Fehler melden“
- [ ] Lizenzumfang der IHK/ZPA-Materialien bei Weitergabe an Schüler aus anderen Betrieben kurz klären
- [ ] Lizenz für den App-Code (z. B. MIT)
