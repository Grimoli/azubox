# Azubox

Offline-Lern-App für Berufsschüler: Lernpakete (`.lern.json`) importieren, abfragen und Prüfungen simulieren.
Keine KI, kein Server, keine Konten. Alles bleibt im Browser auf dem Gerät.

- Konzept: [docs/KONZEPT.md](docs/KONZEPT.md)
- Dateiformat: [docs/LERNPAKET-FORMAT.md](docs/LERNPAKET-FORMAT.md)
- Beispielpaket: [beispiele/beispiel-wiso.lern.json](beispiele/beispiel-wiso.lern.json)

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit-Tests (Format-Prüfung, Bewertung)
npm run check      # Typprüfung
npm run vorschau   # fertigen Build lokal ansehen (mit Offline-Modus und CSP)
```
