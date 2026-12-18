import { Dexie, type EntityTable, type Table, type Transaction } from 'dexie';
import { tagSchluessel } from './datum';
import type { Lernpaket, Pruefungsart } from './format/schema';
import type { Status } from './quiz/bewertung';

export interface GespeichertesPaket {
  id: string;
  version: number;
  titel: string;
  fach: string;
  thema: string;
  modus: Lernpaket['modus'];
  anzahlAufgaben: number;
  importiertAm: number;
  aktualisiertAm: number;
  /** Ordner in der Bibliothek, '' = oberste Ebene */
  ordnerId: string;
  paket: Lernpaket;
}

export interface Ordner {
  id: string;
  name: string;
  /** '' = oberste Ebene */
  elternId: string;
  erstellt: number;
}

/** Lernstand einer Aufgabe – Schlüssel ist (paketId, aufgabeId), daher bleiben Aufgaben-IDs dauerhaft. */
export interface AufgabenFortschritt {
  paketId: string;
  aufgabeId: string;
  /** Lernkartei-Fach 1–5 (Leitner) */
  box: number;
  richtig: number;
  falsch: number;
  zuletzt: number;
  letzterStatus: Status;
}

export type Lernmodus = 'abfrage' | 'karten' | 'pruefung' | 'hardcore';

/** Eine beantwortete Aufgabe – Grundlage für Tageszähler, Lernserie und Verlauf. */
export interface AntwortEintrag {
  nr?: number;
  zeit: number;
  tag: string;
  paketId: string;
  aufgabeId: string;
  status: Status;
  modus: Lernmodus;
}

export interface PruefungsErgebnis {
  nr?: number;
  zeit: number;
  paketId: string;
  titel: string;
  art: Pruefungsart;
  punkte: number;
  max: number;
  prozent: number;
  note: number;
  dauerSek: number;
}

export interface Wert {
  schluessel: string;
  wert: unknown;
}

class AzuboxDB extends Dexie {
  pakete!: EntityTable<GespeichertesPaket, 'id'>;
  fortschritt!: Table<AufgabenFortschritt, [string, string]>;
  ordner!: EntityTable<Ordner, 'id'>;
  antworten!: EntityTable<AntwortEintrag, 'nr'>;
  pruefungen!: EntityTable<PruefungsErgebnis, 'nr'>;
  werte!: EntityTable<Wert, 'schluessel'>;

  constructor() {
    super('azubox');
    this.version(1).stores({
      pakete: '&id, fach',
      fortschritt: '[paketId+aufgabeId], paketId',
    });
    this.version(2)
      .stores({
        pakete: '&id, fach, ordnerId',
        fortschritt: '[paketId+aufgabeId], paketId',
        ordner: '&id, elternId',
        antworten: '++nr, tag, paketId',
        pruefungen: '++nr, zeit, paketId',
        werte: '&schluessel',
      })
      .upgrade(async (tx) => {
        // Bisherige Pakete in Ordner „Fach › Thema“ einsortieren
        const pakete = tx.table<GespeichertesPaket, string>('pakete');
        for (const p of await pakete.toArray()) {
          const ordnerId = await ordnerPfadSicherstellen(tx, [p.fach, p.thema]);
          await pakete.update(p.id, { ordnerId });
        }
      });
  }
}

export const db = new AzuboxDB();

export function anzahlAufgaben(paket: Lernpaket): number {
  return paket.abschnitte.reduce((s, a) => s + a.aufgaben.length, 0);
}

export function neueId(): string {
  return crypto.randomUUID();
}

/** Findet oder legt die Ordnerkette an (Groß-/Kleinschreibung egal) und gibt die ID des letzten Ordners zurück. */
export async function ordnerPfadSicherstellen(tx: Transaction | null, namen: string[]): Promise<string> {
  const tabelle = tx ? tx.table<Ordner, string>('ordner') : db.ordner;
  const alle = await tabelle.toArray();
  let elternId = '';
  for (const roh of namen) {
    const name = roh.trim();
    if (!name) continue;
    const vorhanden = alle.find((o) => o.elternId === elternId && o.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'));
    if (vorhanden) {
      elternId = vorhanden.id;
    } else {
      const neu: Ordner = { id: neueId(), name, elternId, erstellt: Date.now() };
      await tabelle.add(neu);
      alle.push(neu);
      elternId = neu.id;
    }
  }
  return elternId;
}

/**
 * Speichert das Ergebnis einer beantworteten Aufgabe, schiebt sie in der Lernkartei weiter
 * und schreibt sie ins Antwort-Protokoll. Gibt die Zahl der heute beantworteten Aufgaben zurück.
 */
export async function merkeErgebnis(paketId: string, aufgabeId: string, status: Status, modus: Lernmodus): Promise<number> {
  const jetzt = Date.now();
  const tag = tagSchluessel(jetzt);
  return db.transaction('rw', db.fortschritt, db.antworten, async () => {
    const alt = await db.fortschritt.get([paketId, aufgabeId]);
    const box = alt?.box ?? 1;
    await db.fortschritt.put({
      paketId,
      aufgabeId,
      box: status === 'richtig' ? Math.min(5, alt ? box + 1 : 2) : status === 'falsch' ? 1 : box,
      richtig: (alt?.richtig ?? 0) + (status === 'richtig' ? 1 : 0),
      falsch: (alt?.falsch ?? 0) + (status === 'richtig' ? 0 : 1),
      zuletzt: jetzt,
      letzterStatus: status,
    });
    await db.antworten.add({ zeit: jetzt, tag, paketId, aufgabeId, status, modus });
    return db.antworten.where('tag').equals(tag).count();
  });
}

export async function loeschePaket(id: string): Promise<void> {
  await db.transaction('rw', [db.pakete, db.fortschritt, db.antworten, db.pruefungen], async () => {
    await db.pakete.delete(id);
    await db.fortschritt.where('paketId').equals(id).delete();
    await db.antworten.where('paketId').equals(id).delete();
    await db.pruefungen.where('paketId').equals(id).delete();
  });
}

export async function leseWert<T>(schluessel: string, standard: T): Promise<T> {
  const eintrag = await db.werte.get(schluessel);
  return eintrag === undefined ? standard : (eintrag.wert as T);
}

export async function setzeWert(schluessel: string, wert: unknown): Promise<void> {
  await db.werte.put({ schluessel, wert });
}

export const STANDARD_TAGESZIEL = 20;

/** Bittet den Browser, die Daten nicht automatisch zu löschen (wichtig auf iOS). */
export async function speicherDauerhaft(): Promise<void> {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // nicht unterstützt – kein Problem
  }
}
