import { z } from 'zod';

// Schema für formatVersion 1 bis 3 – siehe docs/LERNPAKET-FORMAT.md.
// Version 2 und 3 ergänzen nur optionale Felder (pruefungsart; gruppe/variante), ältere Pakete bleiben gültig.
// Unbekannte Felder werden von z.object() verworfen.

/** Höchste unterstützte Formatversion; ältere (ab 1) werden weiter angenommen. */
export const UNTERSTUETZTE_FORMAT_VERSION = 3;
export const MAX_DATEI_BYTES = 15 * 1024 * 1024;
export const MAX_AUFGABEN = 500;

const kurz = z.string().trim().min(1).max(300);
const text = z.string().max(20_000);
const pflichtText = text.trim().min(1);
// Keine reservierten Objekt-Schlüssel als ID (Schutz vor Prototype-Pollution bei Lösungs-Objekten)
const id = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_.-]{1,64}$/)
  .refine((s) => !["__proto__", "constructor", "prototype"].includes(s));

const option = z.object({ id, text: z.string().trim().min(1).max(2_000) });

const basis = {
  id,
  frage: pflichtText,
  punkte: z.number().positive().max(1_000).optional(),
  erklaerung: pflichtText,
  tipp: text.optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  schwierigkeit: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  anlagen: z.array(id).max(20).optional(),
};

const bewertung = z.enum(['alles-oder-nichts', 'teilpunkte']).optional();

const einfachauswahl = z.object({
  ...basis,
  typ: z.literal('einfachauswahl'),
  optionen: z.array(option).min(2).max(8),
  loesung: id,
});

const mehrfachauswahl = z.object({
  ...basis,
  typ: z.literal('mehrfachauswahl'),
  optionen: z.array(option).min(2).max(8),
  loesung: z.array(id).min(1).max(8),
  bewertung,
});

const wahrfalsch = z.object({
  ...basis,
  typ: z.literal('wahrfalsch'),
  loesung: z.boolean(),
});

const zuordnung = z.object({
  ...basis,
  typ: z.literal('zuordnung'),
  links: z.array(option).min(2).max(10),
  rechts: z.array(option).min(2).max(15),
  loesung: z.record(id, id),
  bewertung,
});

const reihenfolge = z.object({
  ...basis,
  typ: z.literal('reihenfolge'),
  elemente: z.array(option).min(3).max(10),
  loesung: z.array(id).min(3).max(10),
});

const lueckentext = z.object({
  ...basis,
  typ: z.literal('lueckentext'),
  text: pflichtText,
  luecken: z.record(
    id,
    z.object({
      optionen: z.array(z.string().trim().min(1).max(300)).min(2).max(8),
      loesung: z.string().trim().min(1).max(300),
    }),
  ),
  bewertung,
});

const zahl = z.object({
  ...basis,
  typ: z.literal('zahl'),
  loesung: z.number().finite(),
  toleranz: z.number().nonnegative().optional(),
  toleranzArt: z.enum(['absolut', 'prozent']).optional(),
  einheit: z.string().trim().max(20).optional(),
  nachkommastellen: z.number().int().min(0).max(6).optional(),
  rechenweg: text.optional(),
});

const offen = z.object({
  ...basis,
  typ: z.literal('offen'),
  musterloesung: pflichtText,
  kriterien: z
    .array(z.object({ text: z.string().trim().min(1).max(500), punkte: z.number().positive().max(1_000) }))
    .min(1)
    .max(20),
});

export const aufgabeSchema = z.discriminatedUnion('typ', [
  einfachauswahl,
  mehrfachauswahl,
  wahrfalsch,
  zuordnung,
  reihenfolge,
  lueckentext,
  zahl,
  offen,
]);

const datenUri = z.string().max(MAX_DATEI_BYTES);

export const anlageSchema = z.discriminatedUnion('typ', [
  z.object({ id, titel: kurz, typ: z.literal('tabelle'), inhalt: pflichtText }),
  z.object({ id, titel: kurz, typ: z.literal('text'), inhalt: pflichtText }),
  z.object({
    id,
    titel: kurz,
    typ: z.literal('bild'),
    mime: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    daten: datenUri,
    alt: z.string().trim().min(1).max(500),
  }),
  z.object({ id, titel: kurz, typ: z.literal('pdf'), daten: datenUri }),
]);

export const abschnittSchema = z.object({
  id,
  titel: z.string().trim().max(300).optional(),
  situation: text.optional(),
  anlagen: z.array(id).max(20).optional(),
  aufgaben: z.array(aufgabeSchema).min(1),
});

export const paketSchema = z.object({
  format: z.literal('lernpaket'),
  formatVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  id: z.string().regex(/^[a-z0-9-]{3,64}$/),
  version: z.number().int().min(1),
  titel: kurz,
  fach: z.string().trim().min(1).max(80),
  thema: z.string().trim().min(1).max(120),
  lernfeld: z.string().trim().max(40).optional(),
  beschreibung: text.optional(),
  modus: z.enum(['abfrage', 'pruefung']),
  dauerMinuten: z.number().positive().max(600).optional(),
  pauseErlaubt: z.boolean().optional(),
  /** Pakete mit gleicher gruppe sind Varianten voneinander (z. B. Kurzarbeit A, B, C) */
  gruppe: z.string().regex(/^[a-z0-9-]{3,64}$/).optional(),
  variante: z.string().trim().min(1).max(40).optional(),
  pruefungsart: z.enum(["kurzarbeit", "schulaufgabe", "ihk"]).optional(),
  erstellt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  autor: z.string().trim().max(120).optional(),
  kontakt: z.string().trim().max(200).optional(),
  quelle: z.string().trim().max(300).optional(),
  anlagen: z.array(anlageSchema).max(100).optional(),
  abschnitte: z.array(abschnittSchema).min(1).max(100),
});

export type Lernpaket = z.infer<typeof paketSchema>;
export type Abschnitt = z.infer<typeof abschnittSchema>;
export type Aufgabe = z.infer<typeof aufgabeSchema>;
export type Anlage = z.infer<typeof anlageSchema>;
export type AufgabenTyp = Aufgabe['typ'];
export type Option = z.infer<typeof option>;
export type Pruefungsart = NonNullable<Lernpaket["pruefungsart"]>;
