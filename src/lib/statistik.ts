import type { AntwortEintrag, AufgabenFortschritt, GespeichertesPaket } from './db';
import { tagPlus, tageZwischen, wochenStart } from './datum';

/** Ab diesem Lernkartei-Fach gilt eine Aufgabe als „sicher“ (mind. zweimal in Folge richtig). */
export const SICHER_AB_BOX = 3;

export interface PaketStatistik {
  gesamt: number;
  bearbeitet: number;
  sicher: number;
}

export function paketStatistik(eintrag: GespeichertesPaket, fortschritt: AufgabenFortschritt[]): PaketStatistik {
  // Nur Aufgaben zählen, die es in der aktuellen Paketversion noch gibt
  const ids = new Set(eintrag.paket.abschnitte.flatMap((a) => a.aufgaben.map((x) => x.id)));
  let bearbeitet = 0;
  let sicher = 0;
  for (const f of fortschritt) {
    if (f.paketId !== eintrag.id || !ids.has(f.aufgabeId)) continue;
    bearbeitet++;
    if (f.box >= SICHER_AB_BOX) sicher++;
  }
  return { gesamt: ids.size, bearbeitet, sicher };
}

export function summeStatistik(liste: PaketStatistik[]): PaketStatistik {
  return liste.reduce(
    (s, x) => ({ gesamt: s.gesamt + x.gesamt, bearbeitet: s.bearbeitet + x.bearbeitet, sicher: s.sicher + x.sicher }),
    { gesamt: 0, bearbeitet: 0, sicher: 0 },
  );
}

export function prozent(teil: number, gesamt: number): number {
  return gesamt > 0 ? Math.round((teil / gesamt) * 100) : 0;
}

export interface Zaehlung {
  anzahl: number;
  richtig: number;
}

export interface ZeitraumStatistik extends Zaehlung {
  proPaket: Map<string, Zaehlung>;
}

/** Beantwortete Aufgaben in einem Zeitraum [vonTag, bisTag], gesamt und je Paket. */
export function zeitraum(antworten: AntwortEintrag[], vonTag: string, bisTag: string): ZeitraumStatistik {
  const proPaket = new Map<string, Zaehlung>();
  let anzahl = 0;
  let richtig = 0;
  for (const a of antworten) {
    if (a.tag < vonTag || a.tag > bisTag) continue;
    anzahl++;
    const ok = a.status === 'richtig' ? 1 : 0;
    richtig += ok;
    const p = proPaket.get(a.paketId) ?? { anzahl: 0, richtig: 0 };
    p.anzahl++;
    p.richtig += ok;
    proPaket.set(a.paketId, p);
  }
  return { anzahl, richtig, proPaket };
}

/**
 * Lernserie in Tagen. Die aktuelle Serie zählt bis heute – oder bis gestern,
 * solange heute noch Zeit zum Lernen ist.
 */
export function serie(tage: Iterable<string>, heute: string): { aktuell: number; laengste: number } {
  const sortiert = [...new Set(tage)].sort();
  let laengste = 0;
  let lauf = 0;
  let vorher: string | null = null;
  for (const t of sortiert) {
    lauf = vorher !== null && tageZwischen(vorher, t) === 1 ? lauf + 1 : 1;
    laengste = Math.max(laengste, lauf);
    vorher = t;
  }
  const letzter = sortiert.at(-1);
  const aktuell = letzter && tageZwischen(letzter, heute) <= 1 ? lauf : 0;
  return { aktuell, laengste };
}

export interface WochenWert extends Zaehlung {
  /** Montag der Woche */
  woche: string;
}

/** Die letzten `anzahl` Wochen bis einschließlich der Woche von `heute`. */
export function wochenVerlauf(antworten: AntwortEintrag[], anzahl: number, heute: string): WochenWert[] {
  const letzte = wochenStart(heute);
  const wochen: WochenWert[] = Array.from({ length: anzahl }, (_, i) => ({
    woche: tagPlus(letzte, (i - anzahl + 1) * 7),
    anzahl: 0,
    richtig: 0,
  }));
  const index = new Map(wochen.map((w, i) => [w.woche, i]));
  for (const a of antworten) {
    const i = index.get(wochenStart(a.tag));
    if (i === undefined) continue;
    wochen[i].anzahl++;
    if (a.status === 'richtig') wochen[i].richtig++;
  }
  return wochen;
}
