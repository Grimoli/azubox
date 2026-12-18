import type { Lernpaket, Pruefungsart } from '../format/schema';

export interface ArtInfo {
  name: string;
  /** Standarddauer, wenn das Paket keine angibt */
  dauerMinuten: number;
  beschreibung: string;
}

export const PRUEFUNGSARTEN: Record<Pruefungsart, ArtInfo> = {
  kurzarbeit: { name: 'Kurzarbeit', dauerMinuten: 30, beschreibung: 'kurzer Test zu einem Thema' },
  schulaufgabe: { name: 'Schulaufgabe', dauerMinuten: 60, beschreibung: 'doppelte Kurzarbeit, mehrere Themen' },
  ihk: { name: 'IHK-Prüfung', dauerMinuten: 90, beschreibung: 'Abschlussprüfung mit Fallsituationen' },
};

/** IHK-Notenschlüssel (100-Punkte-System), wird auch für Schulaufgaben und Kurzarbeiten genutzt. */
const SCHLUESSEL: [ab: number, note: number, name: string][] = [
  [92, 1, 'sehr gut'],
  [81, 2, 'gut'],
  [67, 3, 'befriedigend'],
  [50, 4, 'ausreichend'],
  [30, 5, 'mangelhaft'],
  [0, 6, 'ungenügend'],
];

export function note(prozent: number): { note: number; name: string } {
  const [, n, name] = SCHLUESSEL.find(([ab]) => prozent + 1e-9 >= ab) ?? SCHLUESSEL[SCHLUESSEL.length - 1];
  return { note: n, name };
}

export function notenSchluessel(): { ab: number; note: number; name: string }[] {
  return SCHLUESSEL.map(([ab, n, name]) => ({ ab, note: n, name }));
}

/** Prüfungsart aus dem Paket; ältere Pakete ohne Angabe werden am Titel erkannt. */
export function standardArt(paket: Lernpaket): Pruefungsart {
  if (paket.pruefungsart) return paket.pruefungsart;
  const text = `${paket.titel} ${paket.id}`.toLowerCase();
  if (text.includes('kurzarbeit')) return 'kurzarbeit';
  if (text.includes('schulaufgabe')) return 'schulaufgabe';
  return 'ihk';
}
