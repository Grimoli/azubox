import { db, leseWert, setzeWert } from '../db';
import type { Lernpaket, Pruefungsart } from '../format/schema';
import { bewerte, leereAntwort, maxPunkte, type Antwort, type Bewertung } from './bewertung';
import { note } from './noten';
import { alleAufgaben, type SitzungsAufgabe } from './sitzung.svelte';

export type Phase = 'laeuft' | 'selbst' | 'ergebnis';

export interface Pruefung {
  paketId: string;
  art: Pruefungsart;
  /** null = ohne Zeitlimit */
  dauerMs: number | null;
  pauseErlaubt: boolean;
  /** bereits verbrauchte Zeit aus abgeschlossenen Laufabschnitten */
  verbrauchtMs: number;
  /** Zeitpunkt, seit dem die Uhr läuft; null = Pause */
  laeuftSeit: number | null;
  index: number;
  antworten: Record<string, Antwort>;
  markiert: string[];
  /** schon angesehene Aufgaben (für Reihenfolge und offene Aufgaben = bearbeitet) */
  gesehen: string[];
  /** Ergebnis bereits in Statistik und Lernkartei übernommen */
  gespeichert?: boolean;
  phase: Phase;
  /** Selbstbewertung offener Aufgaben: abgehakte Kriterien */
  selbst: Record<string, number[]>;
  begonnen: number;
  dauerSek?: number;
  zeitAbgelaufen?: boolean;
}

const SPEICHER = 'laufendePruefung';

export const pruefung = $state<{ aktuell: Pruefung | null }>({ aktuell: null });

export function startePruefung(paket: Lernpaket, art: Pruefungsart, minuten: number | null): void {
  const antworten: Record<string, Antwort> = {};
  for (const e of alleAufgaben(paket)) antworten[e.aufgabe.id] = leereAntwort(e.aufgabe);
  const jetzt = Date.now();
  pruefung.aktuell = {
    paketId: paket.id,
    art,
    dauerMs: minuten ? minuten * 60_000 : null,
    pauseErlaubt: paket.pauseErlaubt !== false,
    verbrauchtMs: 0,
    laeuftSeit: jetzt,
    index: 0,
    antworten,
    markiert: [],
    gesehen: [],
    phase: 'laeuft',
    selbst: {},
    begonnen: jetzt,
  };
  void sichern();
}

export function verbraucht(p: Pruefung, jetzt = Date.now()): number {
  return p.verbrauchtMs + (p.laeuftSeit !== null ? jetzt - p.laeuftSeit : 0);
}

export function restMs(p: Pruefung, jetzt = Date.now()): number | null {
  return p.dauerMs === null ? null : Math.max(0, p.dauerMs - verbraucht(p, jetzt));
}

export function pausieren(p: Pruefung): void {
  if (p.laeuftSeit === null) return;
  p.verbrauchtMs += Date.now() - p.laeuftSeit;
  p.laeuftSeit = null;
  void sichern();
}

export function fortsetzen(p: Pruefung): void {
  if (p.laeuftSeit !== null) return;
  p.laeuftSeit = Date.now();
  void sichern();
}

/** Uhr anhalten und zur Selbstbewertung bzw. Auswertung wechseln. */
export function abgeben(p: Pruefung, eintraege: SitzungsAufgabe[], zeitAbgelaufen = false): void {
  p.dauerSek = Math.round(verbraucht(p) / 1000);
  p.verbrauchtMs = verbraucht(p);
  p.laeuftSeit = null;
  p.zeitAbgelaufen = zeitAbgelaufen;
  const offene = eintraege.filter((e) => e.aufgabe.typ === 'offen');
  for (const e of offene) p.selbst[e.aufgabe.id] ??= [];
  p.phase = offene.length > 0 ? 'selbst' : 'ergebnis';
  void sichern();
}

export interface Auswertung {
  bewertungen: Map<string, Bewertung>;
  punkte: number;
  max: number;
  prozent: number;
  note: { note: number; name: string };
  abschnitte: { titel: string; punkte: number; max: number }[];
  tags: { tag: string; punkte: number; max: number }[];
}

export function auswerten(p: Pruefung, eintraege: SitzungsAufgabe[]): Auswertung {
  const bewertungen = new Map<string, Bewertung>();
  const abschnitte = new Map<string, { titel: string; punkte: number; max: number }>();
  const tags = new Map<string, { tag: string; punkte: number; max: number }>();
  let punkte = 0;
  let max = 0;
  for (const { aufgabe, abschnitt } of eintraege) {
    const antwort = aufgabe.typ === 'offen' ? (p.selbst[aufgabe.id] ?? []) : p.antworten[aufgabe.id];
    const b = antwort === undefined ? { punkte: 0, max: maxPunkte(aufgabe), anteil: 0, status: 'falsch' as const } : bewerte(aufgabe, antwort);
    bewertungen.set(aufgabe.id, b);
    punkte += b.punkte;
    max += b.max;
    const a = abschnitte.get(abschnitt.id) ?? { titel: abschnitt.titel ?? `Abschnitt ${abschnitt.id}`, punkte: 0, max: 0 };
    a.punkte += b.punkte;
    a.max += b.max;
    abschnitte.set(abschnitt.id, a);
    for (const tag of aufgabe.tags ?? []) {
      const t = tags.get(tag) ?? { tag, punkte: 0, max: 0 };
      t.punkte += b.punkte;
      t.max += b.max;
      tags.set(tag, t);
    }
  }
  const prozent = max > 0 ? (punkte / max) * 100 : 0;
  return {
    bewertungen,
    punkte: Math.round(punkte * 100) / 100,
    max,
    prozent,
    note: note(prozent),
    abschnitte: [...abschnitte.values()],
    tags: [...tags.values()].sort((a, b) => a.punkte / a.max - b.punkte / b.max),
  };
}

export async function sichern(): Promise<void> {
  // $state.snapshot liefert ein einfaches Objekt, das IndexedDB speichern kann
  await setzeWert(SPEICHER, pruefung.aktuell ? $state.snapshot(pruefung.aktuell) : null);
}

export async function laden(): Promise<Pruefung | null> {
  return leseWert<Pruefung | null>(SPEICHER, null);
}

export async function beenden(): Promise<void> {
  pruefung.aktuell = null;
  await db.werte.delete(SPEICHER);
}
