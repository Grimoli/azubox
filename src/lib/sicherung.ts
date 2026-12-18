import { tagSchluessel } from './datum';
import { db, setzeWert, type AntwortEintrag, type AufgabenFortschritt, type GespeichertesPaket, type Ordner, type PruefungsErgebnis, type Wert } from './db';
import { pruefePaket } from './format/validate';

const FORMAT = 'azubox-sicherung';
const MAX_BYTES = 200 * 1024 * 1024;

interface Sicherung {
  format: typeof FORMAT;
  version: 1;
  erstellt: string;
  daten: {
    pakete: GespeichertesPaket[];
    ordner: Ordner[];
    fortschritt: AufgabenFortschritt[];
    antworten: AntwortEintrag[];
    pruefungen: PruefungsErgebnis[];
    werte: Wert[];
  };
}

/** Erstellt eine Sicherungsdatei mit Bibliothek und Fortschritt und bietet sie zum Speichern an. */
export async function sicherungHerunterladen(): Promise<void> {
  const sicherung: Sicherung = {
    format: FORMAT,
    version: 1,
    erstellt: new Date().toISOString(),
    daten: {
      pakete: await db.pakete.toArray(),
      ordner: await db.ordner.toArray(),
      fortschritt: await db.fortschritt.toArray(),
      antworten: await db.antworten.toArray(),
      pruefungen: await db.pruefungen.toArray(),
      werte: (await db.werte.toArray()).filter((w) => w.schluessel !== 'laufendePruefung'),
    },
  };
  const blob = new Blob([JSON.stringify(sicherung)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `azubox-sicherung-${tagSchluessel()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await setzeWert('letzteSicherung', Date.now());
}

/** Liest eine Sicherungsdatei und prüft sie, ohne etwas zu verändern. */
export async function sicherungLesen(datei: File): Promise<{ ok: true; sicherung: Sicherung } | { ok: false; fehler: string }> {
  if (datei.size > MAX_BYTES) return { ok: false, fehler: 'Die Datei ist zu groß für eine Sicherung.' };
  let roh: unknown;
  try {
    roh = JSON.parse(await datei.text());
  } catch {
    return { ok: false, fehler: 'Die Datei ist keine lesbare Sicherung.' };
  }
  if (!istObjekt(roh) || roh.format !== FORMAT || !istObjekt(roh.daten)) {
    return { ok: false, fehler: 'Das ist keine Azubox-Sicherung.' };
  }
  const d = roh.daten as Record<string, unknown>;
  for (const feld of ['pakete', 'ordner', 'fortschritt', 'antworten', 'pruefungen', 'werte']) {
    if (!Array.isArray(d[feld])) return { ok: false, fehler: `Die Sicherung ist unvollständig („${feld}“ fehlt).` };
  }
  // Pakete laufen durch dieselbe Prüfung wie beim normalen Import
  for (const eintrag of d.pakete as unknown[]) {
    const p = istObjekt(eintrag) ? pruefePaket(eintrag.paket) : null;
    if (!p?.ok) return { ok: false, fehler: 'Ein Paket in der Sicherung ist beschädigt.' };
  }
  return { ok: true, sicherung: roh as unknown as Sicherung };
}

/** Ersetzt alle Daten auf diesem Gerät durch die Sicherung. */
export async function sicherungEinspielen(s: Sicherung): Promise<void> {
  const tabellen = [db.pakete, db.ordner, db.fortschritt, db.antworten, db.pruefungen, db.werte];
  await db.transaction('rw', tabellen, async () => {
    for (const t of tabellen) await t.clear();
    await db.pakete.bulkAdd(s.daten.pakete);
    await db.ordner.bulkAdd(s.daten.ordner);
    await db.fortschritt.bulkAdd(s.daten.fortschritt);
    await db.antworten.bulkAdd(s.daten.antworten.map(({ nr: _nr, ...rest }) => rest));
    await db.pruefungen.bulkAdd(s.daten.pruefungen.map(({ nr: _nr, ...rest }) => rest));
    await db.werte.bulkAdd(s.daten.werte);
  });
}

export function sicherungsInfo(s: Sicherung): string {
  const datum = new Date(s.erstellt).toLocaleDateString('de-DE');
  return `Sicherung vom ${datum}: ${s.daten.pakete.length} Pakete, ${s.daten.antworten.length} beantwortete Aufgaben`;
}

function istObjekt(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export type { Sicherung };
