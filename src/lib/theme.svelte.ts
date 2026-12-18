export type Thema = 'auto' | 'hell' | 'dunkel';

const SCHLUESSEL = 'azubox-thema';

function laden(): Thema {
  try {
    const wert = localStorage.getItem(SCHLUESSEL);
    if (wert === 'hell' || wert === 'dunkel') return wert;
  } catch {
    // privater Modus o. Ä.
  }
  return 'auto';
}

export const darstellung = $state({ thema: laden() });

export function setzeThema(thema: Thema): void {
  darstellung.thema = thema;
  anwenden();
  try {
    if (thema === 'auto') localStorage.removeItem(SCHLUESSEL);
    else localStorage.setItem(SCHLUESSEL, thema);
  } catch {
    // ohne Speicher gilt die Wahl nur bis zum Neuladen
  }
}

export function anwenden(): void {
  const html = document.documentElement;
  if (darstellung.thema === 'auto') delete html.dataset.theme;
  else html.dataset.theme = darstellung.thema;
}
