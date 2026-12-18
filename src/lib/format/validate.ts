import type { core } from 'zod';
import {
  MAX_AUFGABEN,
  MAX_DATEI_BYTES,
  UNTERSTUETZTE_FORMAT_VERSION,
  paketSchema,
  type Anlage,
  type Aufgabe,
  type Lernpaket,
} from './schema';

export type PruefErgebnis =
  | { ok: true; paket: Lernpaket }
  | { ok: false; fehler: string[] };

const MAX_MELDUNGEN = 15;

const FELDNAMEN: Record<string, string> = {
  optionen: 'Optionen',
  loesung: 'Lösung',
  luecken: 'Lücken',
  kriterien: 'Kriterien',
  elemente: 'Elemente',
  links: 'linke Spalte',
  rechts: 'rechte Spalte',
  abschnitte: 'Abschnitte',
  aufgaben: 'Aufgaben',
};

/** Prüft den Dateiinhalt eines Lernpakets vollständig (Abschnitt 9 der Formatbeschreibung). */
export function pruefePaketText(inhalt: string, bytes = new Blob([inhalt]).size): PruefErgebnis {
  if (bytes > MAX_DATEI_BYTES) {
    return fehler(`Die Datei ist zu groß (${mb(bytes)} MB). Erlaubt sind höchstens 15 MB.`);
  }
  let roh: unknown;
  try {
    roh = JSON.parse(inhalt.replace(/^﻿/, ''));
  } catch {
    return fehler('Die Datei ist kein gültiges Lernpaket (kein lesbares JSON).');
  }
  return pruefePaket(roh);
}

export function pruefePaket(roh: unknown): PruefErgebnis {
  if (istObjekt(roh) && roh.format === 'azubox-sicherung') {
    return fehler('Das ist eine Azubox-Sicherung, kein Lernpaket. Spiel sie unter „Fortschritt → Sicherung“ ein.');
  }
  if (!istObjekt(roh) || roh.format !== 'lernpaket') {
    return fehler('Das ist kein Lernpaket (Feld „format“ fehlt oder ist falsch).');
  }
  if (typeof roh.formatVersion === 'number' && roh.formatVersion > UNTERSTUETZTE_FORMAT_VERSION) {
    return fehler(
      `Dieses Paket nutzt eine neuere Formatversion (${roh.formatVersion}). Bitte aktualisiere die App.`,
    );
  }

  const ergebnis = paketSchema.safeParse(roh);
  if (!ergebnis.success) {
    return { ok: false, fehler: begrenzen(ergebnis.error.issues.map((i) => meldung(roh, i))) };
  }

  const paket = ergebnis.data;
  const probleme = pruefeInhalt(paket);
  if (probleme.length > 0) return { ok: false, fehler: begrenzen(probleme) };
  return { ok: true, paket };
}

/** Querverweise, Eindeutigkeit und Typ-Regeln, die das Schema allein nicht abdeckt. */
function pruefeInhalt(paket: Lernpaket): string[] {
  const p: string[] = [];
  const anlagenIds = new Set<string>();

  for (const anlage of paket.anlagen ?? []) {
    if (anlagenIds.has(anlage.id)) p.push(`Anlage ${anlage.id}: ID ist doppelt vergeben.`);
    anlagenIds.add(anlage.id);
    const problem = pruefeAnlagenDaten(anlage);
    if (problem) p.push(`Anlage ${anlage.id}: ${problem}`);
  }

  const abschnittIds = new Set<string>();
  const aufgabenIds = new Set<string>();
  let anzahl = 0;

  for (const abschnitt of paket.abschnitte) {
    const ort = `Abschnitt ${abschnitt.id}`;
    if (abschnittIds.has(abschnitt.id)) p.push(`${ort}: ID ist doppelt vergeben.`);
    abschnittIds.add(abschnitt.id);
    for (const ref of abschnitt.anlagen ?? []) {
      if (!anlagenIds.has(ref)) p.push(`${ort}: Anlage „${ref}“ existiert nicht.`);
    }
    for (const aufgabe of abschnitt.aufgaben) {
      anzahl++;
      const aOrt = `${ort}, Aufgabe ${aufgabe.id}`;
      if (aufgabenIds.has(aufgabe.id)) p.push(`${aOrt}: ID ist im Paket doppelt vergeben.`);
      aufgabenIds.add(aufgabe.id);
      for (const ref of aufgabe.anlagen ?? []) {
        if (!anlagenIds.has(ref)) p.push(`${aOrt}: Anlage „${ref}“ existiert nicht.`);
      }
      for (const problem of pruefeAufgabe(aufgabe)) p.push(`${aOrt}: ${problem}`);
    }
  }

  if (anzahl > MAX_AUFGABEN) {
    p.unshift(`Das Paket hat ${anzahl} Aufgaben. Erlaubt sind höchstens ${MAX_AUFGABEN}.`);
  }
  return p;
}

function pruefeAufgabe(a: Aufgabe): string[] {
  const p: string[] = [];
  switch (a.typ) {
    case 'einfachauswahl': {
      const ids = eindeutig(a.optionen.map((o) => o.id), 'Options-ID', p);
      if (!ids.has(a.loesung)) p.push(`Lösung „${a.loesung}“ existiert nicht.`);
      break;
    }
    case 'mehrfachauswahl': {
      const ids = eindeutig(a.optionen.map((o) => o.id), 'Options-ID', p);
      eindeutig(a.loesung, 'Lösung', p);
      for (const l of a.loesung) if (!ids.has(l)) p.push(`Lösung „${l}“ existiert nicht.`);
      break;
    }
    case 'zuordnung': {
      const links = eindeutig(a.links.map((o) => o.id), 'ID links', p);
      const rechts = eindeutig(a.rechts.map((o) => o.id), 'ID rechts', p);
      for (const l of links) if (!Object.hasOwn(a.loesung, l)) p.push(`Für „${l}“ fehlt die Lösung.`);
      for (const [l, r] of Object.entries(a.loesung)) {
        if (!links.has(l)) p.push(`Lösung nennt „${l}“, das links nicht existiert.`);
        if (!rechts.has(r)) p.push(`Lösung „${r}“ existiert rechts nicht.`);
      }
      break;
    }
    case 'reihenfolge': {
      const ids = eindeutig(a.elemente.map((o) => o.id), 'Element-ID', p);
      const loesung = new Set(a.loesung);
      if (a.loesung.length !== ids.size || loesung.size !== ids.size || [...ids].some((i) => !loesung.has(i))) {
        p.push('Die Lösung muss jedes Element genau einmal enthalten.');
      }
      break;
    }
    case 'lueckentext': {
      const imText = luecken(a.text);
      if (imText.length === 0) p.push('Der Text enthält keine Lücke ({{id}}).');
      eindeutig(imText, 'Lücke im Text', p);
      for (const l of imText) if (!Object.hasOwn(a.luecken, l)) p.push(`Lücke „${l}“ fehlt in „luecken“.`);
      for (const [l, luecke] of Object.entries(a.luecken)) {
        if (!imText.includes(l)) p.push(`Lücke „${l}“ kommt im Text nicht vor.`);
        eindeutig(luecke.optionen, `Option in Lücke ${l}`, p);
        if (!luecke.optionen.includes(luecke.loesung)) {
          p.push(`Lücke „${l}“: Lösung „${luecke.loesung}“ ist keine der Optionen.`);
        }
      }
      break;
    }
    case 'offen': {
      const summe = a.kriterien.reduce((s, k) => s + k.punkte, 0);
      if (a.punkte !== undefined && Math.abs(a.punkte - summe) > 1e-9) {
        p.push(`„punkte“ (${a.punkte}) passt nicht zur Summe der Kriterien (${summe}).`);
      }
      break;
    }
  }
  return p;
}

/** IDs der Lücken in der Reihenfolge, in der sie im Text stehen. */
export function luecken(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)].map((m) => m[1]);
}

const SIGNATUREN: Record<string, (b: Uint8Array) => boolean> = {
  'image/png': (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP',
  'application/pdf': (b) => ascii(b, 0, 5) === '%PDF-',
};

/** Prüft, ob die eingebetteten Daten wirklich den angegebenen Dateityp haben. */
function pruefeAnlagenDaten(anlage: Anlage): string | null {
  if (anlage.typ !== 'bild' && anlage.typ !== 'pdf') return null;
  const mime = anlage.typ === 'bild' ? anlage.mime : 'application/pdf';
  const praefix = `data:${mime};base64,`;
  if (!anlage.daten.startsWith(praefix)) return `Daten müssen mit „${praefix}“ beginnen.`;
  const base64 = anlage.daten.slice(praefix.length);
  if (base64.length < 16 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return 'Daten sind kein gültiges Base64.';
  let kopf: Uint8Array;
  try {
    kopf = Uint8Array.from(atob(base64.slice(0, 24)), (c) => c.charCodeAt(0));
  } catch {
    return 'Daten sind kein gültiges Base64.';
  }
  if (!SIGNATUREN[mime](kopf)) return `Der Inhalt ist kein ${mime === 'application/pdf' ? 'PDF' : mime}.`;
  return null;
}

function eindeutig(werte: string[], was: string, p: string[]): Set<string> {
  const menge = new Set<string>();
  for (const w of werte) {
    if (menge.has(w)) p.push(`${was} „${w}“ ist doppelt.`);
    menge.add(w);
  }
  return menge;
}

/** Übersetzt ein Zod-Problem in eine verständliche deutsche Meldung mit Fundstelle. */
function meldung(roh: unknown, issue: core.$ZodIssue): string {
  const pfad = issue.path;
  const ort = ortsangabe(roh, pfad);
  const feld = [...pfad].reverse().find((s) => typeof s === 'string');
  const feldText = feld ? `„${String(feld)}“` : 'Wert';
  const wert = wertBei(roh, pfad);
  let text: string;
  switch (issue.code) {
    case 'invalid_type':
      text =
        wert === undefined
          ? `Feld ${feldText} fehlt.`
          : `Feld ${feldText} hat den falschen Typ (erwartet: ${typName(issue.expected)}).`;
      break;
    case 'invalid_union':
      text =
        feld === 'typ'
          ? `Unbekannter Typ „${String(wert)}“.`
          : istObjekt(wert) && 'typ' in wert
            ? `Unbekannter Typ „${String(wert.typ)}“.`
            : `Feld ${feldText} ist ungültig.`;
      break;
    case 'invalid_value':
      text = `Feld ${feldText} hat einen ungültigen Wert (erlaubt: ${issue.values.map((v) => JSON.stringify(v)).join(', ')}).`;
      break;
    case 'invalid_format':
      text =
        pfad.length === 1 && (feld === 'id' || feld === 'gruppe')
          ? `Feld ${feldText} darf nur a–z, 0–9 und „-“ enthalten (3–64 Zeichen).`
          : pfad.length === 1 && feld === 'erstellt'
            ? 'Feld „erstellt“ muss ein Datum im Format JJJJ-MM-TT sein.'
            : `Feld ${feldText} hat ein ungültiges Format (erlaubt sind Buchstaben, Ziffern, „-“, „_“ und „.“).`;
      break;
    case 'custom':
      text = `Feld ${feldText}: „${String(wert)}“ ist als ID nicht erlaubt.`;
      break;
    case 'too_small':
      text =
        issue.origin === 'array'
          ? `${FELDNAMEN[String(feld)] ?? feldText}: mindestens ${issue.minimum} Einträge nötig.`
          : issue.origin === 'string'
            ? `Feld ${feldText} darf nicht leer sein.`
            : `Feld ${feldText} ist zu klein.`;
      break;
    case 'too_big':
      text =
        issue.origin === 'array'
          ? `${FELDNAMEN[String(feld)] ?? feldText}: höchstens ${issue.maximum} Einträge erlaubt.`
          : issue.origin === 'string'
            ? `Feld ${feldText} ist zu lang.`
            : `Feld ${feldText} ist zu groß.`;
      break;
    default:
      text = `Feld ${feldText} ist ungültig.`;
  }
  return ort ? `${ort}: ${text}` : text;
}

function ortsangabe(roh: unknown, pfad: PropertyKey[]): string {
  const teile: string[] = [];
  let knoten: unknown = roh;
  for (let i = 0; i < pfad.length; i++) {
    const s = pfad[i];
    const weiter = istObjekt(knoten) || Array.isArray(knoten) ? (knoten as Record<PropertyKey, unknown>)[s] : undefined;
    const vorher = pfad[i - 1];
    // Nur Objekte mit ID benennen; Anlagen-Verweise in Abschnitten/Aufgaben sind Strings
    if (typeof s === 'number' && (vorher === 'abschnitte' || vorher === 'aufgaben' || (vorher === 'anlagen' && i === 1))) {
      const name = vorher === 'abschnitte' ? 'Abschnitt' : vorher === 'aufgaben' ? 'Aufgabe' : 'Anlage';
      const id = istObjekt(weiter) && typeof weiter.id === 'string' ? weiter.id : `Nr. ${s + 1}`;
      teile.push(`${name} ${id}`);
    }
    knoten = weiter;
  }
  return teile.join(', ');
}

function wertBei(roh: unknown, pfad: PropertyKey[]): unknown {
  let knoten: unknown = roh;
  for (const s of pfad) {
    if (!istObjekt(knoten) && !Array.isArray(knoten)) return undefined;
    knoten = (knoten as Record<PropertyKey, unknown>)[s];
  }
  return knoten;
}

function typName(t: string): string {
  const namen: Record<string, string> = {
    string: 'Text',
    number: 'Zahl',
    boolean: 'wahr/falsch',
    array: 'Liste',
    object: 'Objekt',
  };
  return namen[t] ?? t;
}

function istObjekt(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function ascii(b: Uint8Array, von: number, bis: number): string {
  return String.fromCharCode(...b.slice(von, bis));
}

function fehler(text: string): PruefErgebnis {
  return { ok: false, fehler: [text] };
}

function begrenzen(liste: string[]): string[] {
  const einzigartig = [...new Set(liste)];
  if (einzigartig.length <= MAX_MELDUNGEN) return einzigartig;
  return [...einzigartig.slice(0, MAX_MELDUNGEN), `… und ${einzigartig.length - MAX_MELDUNGEN} weitere Fehler.`];
}

function mb(bytes: number): string {
  return (bytes / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 });
}
