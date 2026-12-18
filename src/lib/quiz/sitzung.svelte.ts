import type { AufgabenFortschritt } from '../db';
import type { Abschnitt, Aufgabe, Lernpaket } from '../format/schema';
import type { Bewertung } from './bewertung';
import { empfohlen, lernStand } from './faellig';
import { mischen } from './mischen';

export interface SitzungsAufgabe {
  aufgabe: Aufgabe;
  abschnitt: Abschnitt;
  paket: Lernpaket;
}

export type SitzungsArt = 'abfrage' | 'karten';

export interface Sitzung {
  art: SitzungsArt;
  bezeichnung: string;
  /** Route, zu der „Beenden“ führt */
  rueckweg: string[];
  eintraege: SitzungsAufgabe[];
  index: number;
  ergebnisse: (Bewertung | null)[];
  antwortenMischen: boolean;
  /** Hardcore: keine Tipps, ein Fehler setzt die Runde auf null */
  hardcore: boolean;
  /** richtige Antworten in Folge */
  serie: number;
  /** Zufallswert, damit Komponenten bei jedem Start neu gemischt werden */
  start: number;
}

export type Auswahl = 'empfohlen' | 'runde' | 'fehler' | 'alle';

export const RUNDE_GROESSE = 8;
export const EMPFOHLEN_MAX = 20;

export const sitzung = $state<{ aktuell: Sitzung | null }>({ aktuell: null });

export function alleAufgaben(paket: Lernpaket): SitzungsAufgabe[] {
  return paket.abschnitte.flatMap((abschnitt) => abschnitt.aufgaben.map((aufgabe) => ({ aufgabe, abschnitt, paket })));
}

/** Aufgaben eines Pakets nach Auswahl; `fortschritt` darf auch andere Pakete enthalten. */
export function auswahlEintraege(
  paket: Lernpaket,
  auswahl: Auswahl,
  fortschritt: AufgabenFortschritt[],
): SitzungsAufgabe[] {
  const alle = alleAufgaben(paket);
  const eigene = fortschritt.filter((f) => f.paketId === paket.id);
  switch (auswahl) {
    case 'alle':
      return alle;
    case 'fehler': {
      const falsch = new Set(eigene.filter((f) => f.letzterStatus !== 'richtig').map((f) => f.aufgabeId));
      return alle.filter((e) => falsch.has(e.aufgabe.id));
    }
    case 'empfohlen': {
      const ids = empfohlen(lernStand(alle.map((e) => e.aufgabe.id), eigene), EMPFOHLEN_MAX);
      const nachId = new Map(alle.map((e) => [e.aufgabe.id, e]));
      return ids.map((id) => nachId.get(id)!);
    }
    case 'runde': {
      // Bevorzugt Aufgaben aus niedrigen Lernkartei-Fächern (neu oder oft falsch)
      const box = new Map(eigene.map((f) => [f.aufgabeId, f.box]));
      return mischen(alle)
        .sort((a, b) => (box.get(a.aufgabe.id) ?? 0) - (box.get(b.aufgabe.id) ?? 0))
        .slice(0, RUNDE_GROESSE);
    }
  }
}

export function nurIds(paket: Lernpaket, ids: string[]): SitzungsAufgabe[] {
  const menge = new Set(ids);
  return alleAufgaben(paket).filter((e) => menge.has(e.aufgabe.id));
}

export interface StartOptionen {
  art: SitzungsArt;
  bezeichnung: string;
  rueckweg: string[];
  eintraege: SitzungsAufgabe[];
  aufgabenMischen: boolean;
  antwortenMischen: boolean;
  hardcore?: boolean;
}

export function starteSitzung(o: StartOptionen): boolean {
  if (o.eintraege.length === 0) return false;
  const eintraege = o.aufgabenMischen ? mischen(o.eintraege) : [...o.eintraege];
  sitzung.aktuell = {
    art: o.art,
    bezeichnung: o.bezeichnung,
    rueckweg: o.rueckweg,
    eintraege,
    index: 0,
    ergebnisse: eintraege.map(() => null),
    antwortenMischen: o.antwortenMischen,
    hardcore: o.hardcore ?? false,
    serie: 0,
    start: Date.now(),
  };
  return true;
}

/** Hardcore: alles auf null und neu gemischt von vorn. */
export function vonVorn(s: Sitzung): void {
  s.eintraege = mischen(s.eintraege);
  s.ergebnisse = s.eintraege.map(() => null);
  s.index = 0;
  s.serie = 0;
  s.start = Date.now();
}

export const AUSWAHL_TEXT: Record<Auswahl, string> = {
  empfohlen: 'Empfohlen',
  runde: 'Schnelle Runde',
  fehler: 'Fehler üben',
  alle: 'Alle Aufgaben',
};
