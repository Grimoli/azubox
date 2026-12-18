# Lernpaket-Format (formatVersion 3)

> Verbindliche Beschreibung des Dateiformats. Die App validiert danach, Claude erstellt danach.
> Änderungen nur gemeinsam an App **und** dieser Datei, mit Erhöhung von `formatVersion`.
> Beispiel: `beispiele/beispiel-wiso.lern.json`

## 1. Datei

- JSON, UTF-8, Endung **`.lern.json`**
- Dateiname: `<fach>_<thema>_v<version>.lern.json`, klein, ohne Umlaute und Leerzeichen, z. B. `wiso_berufsausbildung_v1.lern.json`
- Maximal 15 MB, maximal 500 Aufgaben

## 2. Aufbau (Oberste Ebene)

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `format` | `"lernpaket"` | ja | Kennung |
| `formatVersion` | Zahl | ja | aktuell `3` (Pakete mit `1` und `2` werden weiter angenommen) |
| `id` | String | ja | eindeutig und dauerhaft, `[a-z0-9-]`, 3–64 Zeichen, z. B. `wiso-berufsausbildung` |
| `version` | Ganzzahl ≥ 1 | ja | bei jeder Änderung des Pakets +1. Eine höhere Version **ersetzt** das Paket in der App (Korrekturen, Ergänzungen). Für parallel nutzbare Alternativen siehe `gruppe`/`variante`. |
| `gruppe` | String | nein | `[a-z0-9-]`, 3–64 Zeichen. Pakete mit gleicher `gruppe` sind **Varianten** voneinander (z. B. Kurzarbeit A, B, C zum selben Stoff). Jede Variante hat eine eigene `id`. Neu in Version 3. |
| `variante` | String | nein | kurzer Anzeigename der Variante, z. B. „A“, „B“ oder „Teil 2: DHCP“ (max. 40 Zeichen). Neu in Version 3. |
| `titel` | String | ja | Anzeigename |
| `fach` | String | ja | Ordner in der Bibliothek, einheitlich schreiben (z. B. „WiSo“) |
| `thema` | String | ja | Unterordner |
| `lernfeld` | String | nein | z. B. „LF 5“ |
| `beschreibung` | String (Markdown) | nein | kurz |
| `modus` | `"abfrage"` \| `"pruefung"` | ja | Standardmodus |
| `dauerMinuten` | Zahl | nein | nur bei `pruefung`: vorgeschlagenes Zeitlimit. In der App ist das Zeitlimit freiwillig und standardmäßig aus. |
| `pruefungsart` | `"kurzarbeit"` \| `"schulaufgabe"` \| `"ihk"` | nein | nur bei `pruefung`: welche Prüfung simuliert wird. Legt die Standarddauer fest, wenn `dauerMinuten` fehlt (30 / 60 / 90 Minuten). Neu in Version 2. |
| `pauseErlaubt` | Boolean | nein | nur bei `pruefung` mit Zeitvorgabe: Pause-Button anzeigen (Standard `true`). Während der Pause steht der Timer; Aufgabe, Situation und Anlagen bleiben lesbar (zum Rechnen und Zeichnen), nur die Antwortfelder sind gesperrt. |
| `erstellt` | Datum `YYYY-MM-DD` | ja | |
| `autor` | String | nein | |
| `kontakt` | String | nein | E-Mail-Adresse für „Fehler melden“ |
| `quelle` | String | nein | z. B. „Lernkarten Betrieb, Kapitel 3“ |
| `anlagen` | Array \<Anlage> | nein | wiederverwendbare Anlagen (s. 5) |
| `abschnitte` | Array \<Abschnitt> | ja | mindestens 1 |
| `signatur` | Objekt | nein | reserviert für Phase 3 (s. 8) |

**Abschnitt**

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | String | ja | eindeutig im Paket |
| `titel` | String | nein | z. B. „Aufgabe 1: Ausbildungsvertrag“ |
| `situation` | String (Markdown) | nein | Ausgangssituation bzw. Fallbeschreibung |
| `anlagen` | Array \<String> | nein | IDs aus `anlagen` |
| `aufgaben` | Array \<Aufgabe> | ja | mindestens 1 |

Für eine einfache Abfrage genügt ein Abschnitt ohne `situation`.

## 3. Gemeinsame Felder jeder Aufgabe

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | String | ja | **eindeutig und dauerhaft** im Paket (`a1`, `a2` …). Darüber wird der Fortschritt gespeichert, also nie umnummerieren, nur neue IDs anhängen. |
| `typ` | String | ja | siehe 4 |
| `frage` | String (Markdown) | ja | Aufgabentext |
| `punkte` | Zahl > 0 | nein | Standard `1` |
| `erklaerung` | String (Markdown) | ja | Begründung bzw. Musterlösung, wird nach der Antwort angezeigt |
| `tipp` | String (Markdown) | nein | aufdeckbar vor der Antwort |
| `tags` | Array \<String> | nein | für die Auswertung nach Themen |
| `schwierigkeit` | 1 \| 2 \| 3 | nein | leicht, mittel, schwer |
| `anlagen` | Array \<String> | nein | IDs aus `anlagen` |

## 4. Aufgabentypen

### `einfachauswahl`
```json
{ "typ": "einfachauswahl", "optionen": [{"id":"a","text":"…"},{"id":"b","text":"…"}], "loesung": "b" }
```
2–8 Optionen, genau eine richtig.

### `mehrfachauswahl`
```json
{ "typ": "mehrfachauswahl", "optionen": [ … ], "loesung": ["a","c"], "bewertung": "teilpunkte" }
```
`bewertung`: `"alles-oder-nichts"` (Standard) oder `"teilpunkte"`: Jedes richtige Kreuz zählt +1, jedes falsche Kreuz −1, das Ergebnis wird durch die Anzahl der richtigen Optionen geteilt und mit den Punkten der Aufgabe multipliziert, nie unter 0. Beispiel: 5 Optionen, 3 richtig, angekreuzt 3 richtige + 1 falsche → (3 − 1) ÷ 3 = ⅔ der Punkte. Alles ankreuzen lohnt sich also nicht. Der Fragetext sollte die Anzahl nennen, z. B. „Wählen Sie zwei …“.

### `wahrfalsch`
```json
{ "typ": "wahrfalsch", "frage": "Aussage …", "loesung": true }
```

### `zuordnung`
```json
{ "typ": "zuordnung",
  "links":  [{"id":"l1","text":"…"},{"id":"l2","text":"…"}],
  "rechts": [{"id":"r1","text":"…"},{"id":"r2","text":"…"},{"id":"r3","text":"Ablenker"}],
  "loesung": {"l1":"r2","l2":"r1"},
  "bewertung": "teilpunkte" }
```
Jedem linken Element wird genau ein rechtes zugeordnet. Rechts darf es mehr Elemente geben (Ablenker).

### `reihenfolge`
```json
{ "typ": "reihenfolge", "elemente": [{"id":"e1","text":"…"}, …], "loesung": ["e3","e1","e2"] }
```
3–10 Elemente. Die App mischt die Anzeige. `loesung` gibt die richtige Reihenfolge an. Bewertung: alles oder nichts.

### `lueckentext`
```json
{ "typ": "lueckentext",
  "frage": "Ergänzen Sie den Text.",
  "text": "Die Probezeit beträgt mindestens {{l1}} und höchstens {{l2}}.",
  "luecken": {
    "l1": {"optionen": ["einen Monat","zwei Wochen","drei Monate"], "loesung": "einen Monat"},
    "l2": {"optionen": ["drei Monate","vier Monate","sechs Monate"], "loesung": "vier Monate"}
  },
  "bewertung": "teilpunkte" }
```
Jede Lücke `{{id}}` braucht einen Eintrag in `luecken`. Auswahl per Dropdown, keine Texteingabe.

### `zahl`
```json
{ "typ": "zahl", "loesung": 1045.00, "toleranz": 0.01, "toleranzArt": "absolut",
  "einheit": "€", "nachkommastellen": 2, "rechenweg": "1.000 € × 1,045 = 1.045,00 €" }
```
`toleranzArt`: `"absolut"` (Standard) oder `"prozent"`. Eingabe über den Ziffernblock, Komma und Punkt werden akzeptiert. `rechenweg` (Markdown) wird mit der Erklärung angezeigt.

### `offen`
```json
{ "typ": "offen",
  "musterloesung": "- Ausbildungsmittel kostenlos bereitstellen\n- …",
  "kriterien": [
    {"text": "Erste zutreffende Pflicht genannt", "punkte": 2},
    {"text": "Zweite zutreffende Pflicht genannt", "punkte": 2}
  ] }
```
Keine Eingabe. Die Person überlegt bzw. notiert sich die Antwort, deckt die Musterlösung auf und hakt die erfüllten Kriterien ab (Selbstbewertung). `punkte` der Aufgabe = Summe der Kriterien. Wird `punkte` angegeben und weicht davon ab, lehnt die App das Paket ab.

## 5. Anlagen

```json
"anlagen": [
  {"id":"anl1","titel":"Auszug Ausbildungsvertrag","typ":"tabelle","inhalt":"| Feld | Wert |\n|---|---|\n| Beginn | 01.08.2026 |"},
  {"id":"anl2","titel":"Beleg","typ":"bild","mime":"image/png","daten":"data:image/png;base64,…","alt":"Rechnung Nr. 4711"},
  {"id":"anl3","titel":"Hinweistext","typ":"text","inhalt":"Markdown …"},
  {"id":"anl4","titel":"Formular","typ":"pdf","daten":"data:application/pdf;base64,…"}
]
```
- `tabelle` und `text`: Markdown in `inhalt`
- `bild`: `image/png`, `image/jpeg`, `image/webp` als `data:`-URI, `alt` ist Pflicht. Möglichst unter 500 KB pro Bild.
- `pdf`: `data:`-URI. Sparsam verwenden (Dateigröße).

## 6. Erlaubtes Markdown

Fett, kursiv, Listen, Tabellen, Zeilenumbrüche, Inline-Code und Codeblöcke, Überschriften ab `###`, Links nur `https://`.
**Kein HTML** (wird als Text angezeigt). Formeln in Version 1 als Klartext schreiben (z. B. `Gewinn = Umsatz − Kosten`).

## 7. Bewertung und Note (Prüfungsmodus)

IHK-100-Punkte-Schlüssel auf Basis des Prozentwerts:

| Prozent | Note |
|---|---|
| 100–92 | 1 sehr gut |
| unter 92–81 | 2 gut |
| unter 81–67 | 3 befriedigend |
| unter 67–50 | 4 ausreichend |
| unter 50–30 | 5 mangelhaft |
| unter 30–0 | 6 ungenügend |

## 8. Signatur (reserviert, Phase 3)

```json
"signatur": {"alg": "Ed25519", "schluesselId": "…", "wert": "base64…"}
```
Signiert wird die kanonische JSON-Darstellung (RFC 8785, JCS) des Pakets **ohne** das Feld `signatur`. In Version 1 wird das Feld ignoriert.

## 9. Validierungsregeln (App)

1. `format == "lernpaket"`, `formatVersion` wird unterstützt, sonst Meldung „Bitte App aktualisieren“.
2. Pflichtfelder vorhanden, Typen korrekt, alle IDs im jeweiligen Gültigkeitsbereich eindeutig.
3. Alle referenzierten IDs existieren: `loesung` in Optionen bzw. Elementen, Lücken, Anlagen.
4. `einfachauswahl` hat genau eine Lösung, `reihenfolge` ist eine vollständige Permutation, `zuordnung` deckt alle linken Elemente ab, bei `offen` stimmt `punkte` (falls angegeben) mit der Summe der Kriterien überein.
5. Größenlimits eingehalten, Bild- und PDF-Daten mit erlaubtem MIME-Typ. Die wichtigsten Grenzen:
   - IDs von Abschnitten, Aufgaben, Optionen und Anlagen: `[A-Za-z0-9_.-]`, 1–64 Zeichen
   - `einfachauswahl`, `mehrfachauswahl`: 2–8 Optionen · `zuordnung`: links 2–10, rechts 2–15 · `reihenfolge`: 3–10 Elemente · Lücke: 2–8 Optionen · `offen`: 1–20 Kriterien
   - Optionstext max. 2.000 Zeichen, Lückenoption max. 300, Frage/Erklärung/Situation max. 20.000
   - `fach` max. 80, `thema` max. 120, `titel` (Anlage) max. 300, `variante` max. 40 Zeichen
   - max. 100 Abschnitte, 100 Anlagen, 20 Anlagen je Aufgabe/Abschnitt, 20 Tags je Aufgabe
6. Fehlermeldungen verständlich und mit Pfad (z. B. „Abschnitt s2, Aufgabe a7: Lösung ‚e' existiert nicht“).

## 10. Pakete richtig zuschneiden

Ein Paket = ein Zweck. Die App macht aus **jedem** Paket Abfrage und Karteikarten; die Prüfungssimulation geht ebenfalls mit jedem Paket, passt aber am besten zu einem echten Prüfungspaket.

| Paketart | `modus` | Inhalt | Größe |
|---|---|---|---|
| **Lernpaket** zu einem Thema | `abfrage` | viele kurze Aufgaben, gemischte Typen, kaum Situationen | 15–60 Aufgaben |
| **Kurzarbeit** | `pruefung`, `pruefungsart: "kurzarbeit"` | ein Thema, 1–2 Abschnitte | 15–30 Min., ca. 15–30 Punkte |
| **Schulaufgabe** | `pruefung`, `pruefungsart: "schulaufgabe"` | mehrere Themen, 2–4 Abschnitte | 45–60 Min., ca. 45–60 Punkte |
| **IHK-Prüfung** | `pruefung`, `pruefungsart: "ihk"` | Fallsituationen mit Anlagen, Teilaufgaben | 90 Min., genau 100 Punkte |

Also nicht ein riesiges Paket für alles, sondern z. B. pro Thema ein Lernpaket und pro anstehender Prüfung ein eigenes Prüfungspaket. Gleiche Fragen dürfen in beiden vorkommen, brauchen aber in jedem Paket eigene, dauerhafte IDs.

### Punkte und Zeit realistisch wählen

Die Note richtet sich nach dem **Prozentwert**, die Gesamtpunktzahl ändert sie also nicht. Realistische Punkte und Zeiten machen die Simulation aber glaubwürdig und zeigen, welche Aufgaben wichtig sind.

**Gesamtpunkte:** IHK-Prüfungen immer genau 100 Punkte. Kurzarbeiten und Schulaufgaben nach Faustregel **etwa 1 Punkt pro Minute** Bearbeitungszeit (15 Min. ≈ 15 Punkte, 60 Min. ≈ 60 Punkte), auf ganze oder halbe Punkte gerundet.

**Punkte je Aufgabe nach Aufwand** (Richtwerte, bei IHK-Prüfungen hochskalieren, bis 100 erreicht ist):

| Aufgabe | Punkte | Zeitbedarf |
|---|---|---|
| Wahr/Falsch, einfache Wissensfrage (Einfachauswahl) | 1 | ca. 0,5–1 Min. |
| Mehrfachauswahl, Lückentext, Reihenfolge | 2–3 | ca. 1–2 Min. |
| Zuordnung (je nach Anzahl Paare) | 2–4 | ca. 1–3 Min. |
| Rechenaufgabe (`zahl`) mit mehreren Schritten | 3–6 | ca. 2–5 Min. |
| offene Aufgabe (Erklären, Begründen, Nennen) | 2 je Kriterium, gesamt 4–10 | ca. 3–8 Min. |

**Zeit passend zur Aufgabenmenge:** Die Summe der Zeitbedarfe sollte zu `dauerMinuten` passen, mit etwas Puffer. Beispiel Kurzarbeit 15 Min.: etwa 8–10 kleine Aufgaben **oder** 4–5 kleine plus eine Rechnung und eine offene Aufgabe, zusammen ca. 15 Punkte.

### Versionen und Varianten

- **Neue Version** (gleiche `id`, `version` + 1): ersetzt das alte Paket in der App, der Fortschritt bleibt. Für Korrekturen und Ergänzungen.
- **Variante** (neue `id`, gleiche `gruppe`, eigene `variante`): steht in der App **zusätzlich** zur Verfügung. Für den Fall, dass nicht alle Fragen in eine kurze Abfrage oder Prüfung passen: Der Stoff wird auf mehrere Varianten verteilt bzw. es gibt mehrere gleichwertige Prüfungen.
- Die App zeigt alle Varianten einer Gruppe nebeneinander, kann sie **zusammen abfragen** (gleiche Fragen nur einmal) und bei der Prüfung eine **zufällige Variante** wählen.
- Empfehlung für IDs: `<gruppe>-<variante>`, z. B. `gruppe: "fu-it-ad-kurzarbeit"`, `id: "fu-it-ad-kurzarbeit-b"`, `variante: "B"`, Titel „Kurzarbeit AD/DHCP – Variante B“.

## 11. Vorgaben für das Erstellen (Claude)

- Nur Inhalte aus dem bereitgestellten Material verwenden. Bei Unsicherheit lieber weglassen als raten.
- Jede Aufgabe mit fachlich begründeter `erklaerung`. Bei falschen Optionen kurz erklären, warum sie falsch sind.
- Ablenker plausibel, keine offensichtlich falschen „Füller“. Richtige Antworten gleichmäßig auf die Positionen verteilen.
- Zahlenaufgaben mit `rechenweg`. Werte, die sich jährlich ändern (Beitragssätze, Grenzen), nur mit Bezugsjahr verwenden.
- Prüfungen im Stil der IHK: Ausgangssituation, Anlagen, Teilaufgaben mit Punkten. Gesamtpunkte, Punkte je Aufgabe und Dauer nach Abschnitt 10 „Punkte und Zeit realistisch wählen“: IHK genau 100 Punkte, Kurzarbeit und Schulaufgabe etwa 1 Punkt pro Minute.
- `formatVersion: 3` verwenden. Bei Prüfungspaketen `pruefungsart` setzen. Bei mehreren Varianten zum selben Stoff gleiche `gruppe`, eigene `id` und `variante` vergeben.
- Vor der Ausgabe gegen die Regeln in Abschnitt 9 prüfen. Ausgabe als Datei, nicht als Text im Chat.

### Prompt-Vorlage
```
Erstelle ein Lernpaket nach LERNPAKET-FORMAT.md (formatVersion 3).
Fach: … | Thema: … | Lernfeld: …
Modus: abfrage | pruefung (Art: kurzarbeit | schulaufgabe | ihk, Dauer: … Minuten)
Umfang: … Aufgaben, Schwerpunkt: …
Aufgabentypen: gemischt | nur …
Varianten: keine | … Stück (gruppe: …)
Grundlage: die angehängten Unterlagen
```

## 12. Änderungen

| Version | Änderung |
|---|---|
| 3 | Erstellhinweise: realistische Punkte und Zeiten je Prüfungsart (keine Formatänderung). Neue optionale Felder `gruppe` und `variante` für parallel nutzbare Varianten; Pause lässt die Aufgaben lesbar. Pakete mit Version 1 und 2 bleiben gültig. |
| 2 | neues optionales Feld `pruefungsart`; `pauseErlaubt` offiziell beschrieben; Teilpunkte bei Mehrfachauswahl: falsche Kreuze ziehen ab; `punkte` bei offenen Aufgaben muss zur Summe der Kriterien passen. Pakete mit Version 1 bleiben gültig. |
| 1 | erste Fassung |
