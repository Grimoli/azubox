// Kalendertage in Ortszeit als „JJJJ-MM-TT“. Lernserie und Tageszähler richten sich nach dem Tag auf dem Gerät.

export function tagSchluessel(d: Date | number = new Date()): string {
  const x = typeof d === 'number' ? new Date(d) : d;
  return `${x.getFullYear()}-${zwei(x.getMonth() + 1)}-${zwei(x.getDate())}`;
}

function alsUtc(tag: string): number {
  const [j, m, t] = tag.split('-').map(Number);
  return Date.UTC(j, m - 1, t);
}

export function tageZwischen(von: string, bis: string): number {
  return Math.round((alsUtc(bis) - alsUtc(von)) / 86_400_000);
}

export function tagPlus(tag: string, tage: number): string {
  const d = new Date(alsUtc(tag) + tage * 86_400_000);
  return `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
}

/** Montag der Woche, in der der Tag liegt. */
export function wochenStart(tag: string): string {
  const wochentag = (new Date(alsUtc(tag)).getUTCDay() + 6) % 7; // Mo = 0
  return tagPlus(tag, -wochentag);
}

export function datumKurz(tag: string): string {
  const [, m, t] = tag.split('-');
  return `${t}.${m}.`;
}

export function datumLang(zeit: number): string {
  return new Date(zeit).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}
