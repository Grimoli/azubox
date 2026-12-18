import { tagSchluessel } from './datum';
import { STANDARD_TAGESZIEL, leseWert, setzeWert } from './db';

export const hinweis = $state<{ text: string; nr: number }>({ text: '', nr: 0 });

let zeitgeber: ReturnType<typeof setTimeout> | undefined;

/** Kurze Erfolgsmeldung unten am Bildschirm. */
export function zeigeHinweis(text: string, dauerMs = 3500): void {
  hinweis.text = text;
  hinweis.nr++;
  clearTimeout(zeitgeber);
  zeitgeber = setTimeout(() => (hinweis.text = ''), dauerMs);
}

/** Nach jeder Antwort: einmal am Tag das erreichte Tagesziel feiern. */
export async function nachAntwort(heuteAnzahl: number): Promise<void> {
  const ziel = await leseWert('tagesziel', STANDARD_TAGESZIEL);
  if (heuteAnzahl < ziel) return;
  const heute = tagSchluessel();
  if ((await leseWert('ziel-gefeiert', '')) === heute) return;
  await setzeWert('ziel-gefeiert', heute);
  zeigeHinweis(`🎯 Tagesziel geschafft: ${heuteAnzahl} Aufgaben heute!`, 5000);
}
