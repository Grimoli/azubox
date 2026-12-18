import type { AufgabenFortschritt } from '../db';

/**
 * Wiederholungsabstand je Lernkartei-Fach in Tagen (Index = Fach).
 * Fach 1 ist sofort wieder dran, danach wachsen die Abstände.
 */
export const ABSTAND_TAGE = [0, 0, 1, 3, 7, 14];

const TAG_MS = 86_400_000;

export function istFaellig(f: AufgabenFortschritt, jetzt = Date.now()): boolean {
  const tage = ABSTAND_TAGE[Math.min(Math.max(f.box, 1), 5)];
  // Ein paar Stunden Puffer, damit „morgen“ auch morgens schon fällig ist
  return f.zuletzt + tage * TAG_MS - 6 * 3_600_000 <= jetzt;
}

export interface LernStand {
  /** fällig zur Wiederholung, wichtigste zuerst (niedriges Fach, lange her) */
  faellig: string[];
  /** noch nie beantwortet */
  neu: string[];
}

export function lernStand(aufgabenIds: string[], fortschritt: AufgabenFortschritt[], jetzt = Date.now()): LernStand {
  const stand = new Map(fortschritt.map((f) => [f.aufgabeId, f]));
  const faellig: AufgabenFortschritt[] = [];
  const neu: string[] = [];
  for (const id of aufgabenIds) {
    const f = stand.get(id);
    if (!f) neu.push(id);
    else if (istFaellig(f, jetzt)) faellig.push(f);
  }
  faellig.sort((a, b) => a.box - b.box || a.zuletzt - b.zuletzt);
  return { faellig: faellig.map((f) => f.aufgabeId), neu };
}

/** Empfohlene Auswahl: erst Fälliges, dann Neues, zusammen höchstens `max`. */
export function empfohlen(stand: LernStand, max: number): string[] {
  return [...stand.faellig, ...stand.neu].slice(0, max);
}
