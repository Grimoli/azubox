import type { Aufgabe } from '../format/schema';

/** Antwort-Werte je Aufgabentyp. */
export interface AntwortWerte {
  einfachauswahl: string | null;
  mehrfachauswahl: string[];
  wahrfalsch: boolean | null;
  zuordnung: Record<string, string>;
  reihenfolge: string[];
  lueckentext: Record<string, string>;
  zahl: string;
  /** Indizes der abgehakten Kriterien (Selbstbewertung) */
  offen: number[];
}

export type Antwort = AntwortWerte[keyof AntwortWerte];

export type Status = 'richtig' | 'teilweise' | 'falsch';

export interface Bewertung {
  punkte: number;
  max: number;
  /** 0 bis 1 */
  anteil: number;
  status: Status;
}

export function maxPunkte(a: Aufgabe): number {
  if (a.typ === 'offen') return a.kriterien.reduce((s, k) => s + k.punkte, 0);
  return a.punkte ?? 1;
}

export function leereAntwort(a: Aufgabe): Antwort {
  switch (a.typ) {
    case 'einfachauswahl':
    case 'wahrfalsch':
      return null;
    case 'mehrfachauswahl':
    case 'reihenfolge':
    case 'offen':
      return [];
    case 'zuordnung':
    case 'lueckentext':
      return {};
    case 'zahl':
      return '';
  }
}

/** Ist genug ausgefüllt, um die Antwort prüfen zu lassen? */
export function istVollstaendig(a: Aufgabe, antwort: Antwort): boolean {
  switch (a.typ) {
    case 'einfachauswahl':
    case 'wahrfalsch':
      return antwort !== null;
    case 'mehrfachauswahl':
      return (antwort as string[]).length > 0;
    case 'zuordnung':
      return a.links.every((l) => Boolean((antwort as Record<string, string>)[l.id]));
    case 'lueckentext':
      return Object.keys(a.luecken).every((l) => Boolean((antwort as Record<string, string>)[l]));
    case 'zahl':
      return parseZahl(antwort as string) !== null;
    case 'reihenfolge':
    case 'offen':
      return true;
  }
}

export function bewerte(a: Aufgabe, antwort: Antwort): Bewertung {
  const max = maxPunkte(a);
  const anteil = Math.min(1, Math.max(0, berechneAnteil(a, antwort)));
  const punkte = Math.round(anteil * max * 100) / 100;
  const status: Status = anteil >= 1 - 1e-9 ? 'richtig' : anteil > 0 ? 'teilweise' : 'falsch';
  return { punkte, max, anteil, status };
}

function berechneAnteil(a: Aufgabe, antwort: Antwort): number {
  switch (a.typ) {
    case 'einfachauswahl':
      return antwort === a.loesung ? 1 : 0;

    case 'wahrfalsch':
      return antwort === a.loesung ? 1 : 0;

    case 'mehrfachauswahl': {
      const gewaehlt = new Set(antwort as string[]);
      const richtig = new Set(a.loesung);
      let treffer = 0;
      let falsch = 0;
      for (const g of gewaehlt) (richtig.has(g) ? treffer++ : falsch++);
      if (a.bewertung === 'teilpunkte') return (treffer - falsch) / richtig.size;
      return treffer === richtig.size && falsch === 0 ? 1 : 0;
    }

    case 'zuordnung': {
      const zuordnung = antwort as Record<string, string>;
      const treffer = a.links.filter((l) => zuordnung[l.id] === a.loesung[l.id]).length;
      return teil(treffer, a.links.length, a.bewertung);
    }

    case 'lueckentext': {
      const werte = antwort as Record<string, string>;
      const ids = Object.keys(a.luecken);
      const treffer = ids.filter((l) => werte[l] === a.luecken[l].loesung).length;
      return teil(treffer, ids.length, a.bewertung);
    }

    case 'reihenfolge': {
      const folge = antwort as string[];
      return folge.length === a.loesung.length && folge.every((id, i) => id === a.loesung[i]) ? 1 : 0;
    }

    case 'zahl': {
      const wert = parseZahl(antwort as string);
      return wert !== null && zahlRichtig(wert, a.loesung, a.toleranz ?? 0, a.toleranzArt ?? 'absolut') ? 1 : 0;
    }

    case 'offen': {
      const gesamt = maxPunkte(a);
      const erreicht = new Set(antwort as number[]);
      const summe = a.kriterien.reduce((s, k, i) => (erreicht.has(i) ? s + k.punkte : s), 0);
      return gesamt > 0 ? summe / gesamt : 0;
    }
  }
}

function teil(treffer: number, gesamt: number, bewertung?: 'alles-oder-nichts' | 'teilpunkte'): number {
  if (bewertung === 'teilpunkte') return treffer / gesamt;
  return treffer === gesamt ? 1 : 0;
}

export function zahlRichtig(wert: number, loesung: number, toleranz: number, art: 'absolut' | 'prozent'): boolean {
  const erlaubt = art === 'prozent' ? (Math.abs(loesung) * toleranz) / 100 : toleranz;
  // kleiner Puffer gegen Rundungsfehler bei Kommazahlen
  return Math.abs(wert - loesung) <= erlaubt + 1e-9;
}

/**
 * Liest eine Zahl wie „1045“, „1045,5“, „1045.50“ oder „1.045,50“.
 * Kommen Komma und Punkt vor, ist das letzte Zeichen das Dezimaltrennzeichen.
 * Kommt ein Zeichen mehrfach vor, ist es ein Tausendertrenner.
 */
export function parseZahl(eingabe: string): number | null {
  let s = eingabe.replace(/[\s  ]/g, '').replace(/^\+/, '');
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(s)) return null;
  const komma = s.lastIndexOf(',');
  const punkt = s.lastIndexOf('.');
  if (komma >= 0 && punkt >= 0) {
    const dezimal = komma > punkt ? ',' : '.';
    const tausender = dezimal === ',' ? '.' : ',';
    s = s.split(tausender).join('');
    if (s.split(dezimal).length > 2) return null;
    s = s.replace(dezimal, '.');
  } else {
    for (const zeichen of [',', '.']) {
      const anzahl = s.split(zeichen).length - 1;
      if (anzahl > 1) s = s.split(zeichen).join('');
      else if (anzahl === 1) s = s.replace(zeichen, '.');
    }
  }
  const zahl = Number(s);
  return Number.isFinite(zahl) ? zahl : null;
}

export function formatZahl(wert: number, nachkommastellen?: number): string {
  return wert.toLocaleString('de-DE', {
    minimumFractionDigits: nachkommastellen ?? 0,
    maximumFractionDigits: nachkommastellen ?? 6,
  });
}

export function formatPunkte(wert: number): string {
  return wert.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}
