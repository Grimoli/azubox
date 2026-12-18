/** Fisher-Yates mit kryptografisch gutem Zufall; gibt eine neue Liste zurück. */
export function mischen<T>(liste: readonly T[]): T[] {
  const kopie = [...liste];
  const zufall = new Uint32Array(kopie.length);
  crypto.getRandomValues(zufall);
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = zufall[i] % (i + 1);
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

/** Mischt so, dass das Ergebnis nicht der Ausgangsreihenfolge entspricht (wo möglich). */
export function mischenAnders<T>(liste: readonly T[]): T[] {
  if (liste.length < 2) return [...liste];
  for (let versuch = 0; versuch < 10; versuch++) {
    const gemischt = mischen(liste);
    if (gemischt.some((x, i) => x !== liste[i])) return gemischt;
  }
  return [...liste.slice(1), liste[0]];
}
