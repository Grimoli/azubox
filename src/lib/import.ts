import { MAX_DATEI_BYTES, type Lernpaket } from './format/schema';
import { pruefePaketText } from './format/validate';
import { anzahlAufgaben, db, ordnerPfadSicherstellen, speicherDauerhaft } from './db';

export type ImportErgebnis =
  | { art: 'neu'; datei: string; titel: string; id: string }
  | { art: 'aktualisiert'; datei: string; titel: string; id: string; von: number; nach: number }
  | { art: 'unveraendert'; datei: string; titel: string; id: string }
  | { art: 'aelter'; datei: string; titel: string; id: string; vorhanden: number; neu: number }
  | { art: 'fehler'; datei: string; fehler: string[] };

/**
 * @param zielOrdnerId Ordner, in den ein neues Paket kommt. Ohne Angabe wird es
 *   automatisch nach „Fach › Thema“ einsortiert (Ordner werden bei Bedarf angelegt).
 */
export async function importiereDatei(datei: File, zielOrdnerId?: string): Promise<ImportErgebnis> {
  if (datei.size > MAX_DATEI_BYTES) {
    return { art: 'fehler', datei: datei.name, fehler: ['Die Datei ist zu groß. Erlaubt sind höchstens 15 MB.'] };
  }
  let inhalt: string;
  try {
    inhalt = await datei.text();
  } catch {
    return { art: 'fehler', datei: datei.name, fehler: ['Die Datei konnte nicht gelesen werden.'] };
  }
  return importiereText(inhalt, datei.name, datei.size, zielOrdnerId);
}

export async function importiereText(
  inhalt: string,
  datei: string,
  bytes?: number,
  zielOrdnerId?: string,
): Promise<ImportErgebnis> {
  const pruefung = pruefePaketText(inhalt, bytes);
  if (!pruefung.ok) return { art: 'fehler', datei, fehler: pruefung.fehler };
  const ergebnis = await speichere(pruefung.paket, datei, zielOrdnerId);
  void speicherDauerhaft();
  return ergebnis;
}

/**
 * Gleiche ID + höhere Version ersetzt das Paket am bisherigen Platz (Fortschritt bleibt,
 * weil Aufgaben-IDs stabil sind). Gleiche oder niedrigere Version wird nicht übernommen.
 */
async function speichere(paket: Lernpaket, datei: string, zielOrdnerId?: string): Promise<ImportErgebnis> {
  return db.transaction('rw', db.pakete, db.ordner, async (tx) => {
    const vorhanden = await db.pakete.get(paket.id);
    const basis = { datei, titel: paket.titel, id: paket.id };
    if (vorhanden && vorhanden.version === paket.version) return { art: 'unveraendert', ...basis } as const;
    if (vorhanden && vorhanden.version > paket.version) {
      return { art: 'aelter', ...basis, vorhanden: vorhanden.version, neu: paket.version } as const;
    }
    const ordnerId =
      vorhanden?.ordnerId ??
      (zielOrdnerId !== undefined ? zielOrdnerId : await ordnerPfadSicherstellen(tx, [paket.fach, paket.thema]));
    const jetzt = Date.now();
    await db.pakete.put({
      id: paket.id,
      version: paket.version,
      titel: paket.titel,
      fach: paket.fach,
      thema: paket.thema,
      modus: paket.modus,
      anzahlAufgaben: anzahlAufgaben(paket),
      importiertAm: vorhanden?.importiertAm ?? jetzt,
      aktualisiertAm: jetzt,
      ordnerId,
      paket,
    });
    if (vorhanden) return { art: 'aktualisiert', ...basis, von: vorhanden.version, nach: paket.version } as const;
    return { art: 'neu', ...basis } as const;
  });
}
