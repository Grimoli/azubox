import { db, neueId, type GespeichertesPaket, type Ordner } from './db';

export const WURZEL = '';

export function kinder(alle: Ordner[], elternId: string): Ordner[] {
  return alle.filter((o) => o.elternId === elternId).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
}

/** Pfad von der obersten Ebene bis zum Ordner (ohne Wurzel). */
export function pfad(alle: Ordner[], id: string): Ordner[] {
  const kette: Ordner[] = [];
  const nachId = new Map(alle.map((o) => [o.id, o]));
  let aktuell = nachId.get(id);
  // Schutz vor Endlosschleifen bei kaputten Daten
  while (aktuell && kette.length < 50) {
    kette.unshift(aktuell);
    aktuell = nachId.get(aktuell.elternId);
  }
  return kette;
}

/** Der Ordner selbst und alle Unterordner. */
export function nachfahren(alle: Ordner[], id: string): Set<string> {
  const menge = new Set<string>([id]);
  let gewachsen = true;
  while (gewachsen) {
    gewachsen = false;
    for (const o of alle) {
      if (menge.has(o.elternId) && !menge.has(o.id)) {
        menge.add(o.id);
        gewachsen = true;
      }
    }
  }
  return menge;
}

/** Pakete in diesem Ordner und allen Unterordnern. */
export function paketeUnter(alle: Ordner[], pakete: GespeichertesPaket[], id: string): GespeichertesPaket[] {
  const ids = id === WURZEL ? null : nachfahren(alle, id);
  return pakete.filter((p) => ids === null || ids.has(p.ordnerId));
}

/** Ordnerbaum als flache, eingerückte Liste (für Auswahllisten). */
export function baumListe(alle: Ordner[], ausschliessen = new Set<string>()): { ordner: Ordner; tiefe: number }[] {
  const liste: { ordner: Ordner; tiefe: number }[] = [];
  const besuche = (elternId: string, tiefe: number) => {
    for (const o of kinder(alle, elternId)) {
      if (ausschliessen.has(o.id)) continue;
      liste.push({ ordner: o, tiefe });
      besuche(o.id, tiefe + 1);
    }
  };
  besuche(WURZEL, 0);
  return liste;
}

export async function ordnerAnlegen(name: string, elternId: string): Promise<string> {
  const id = neueId();
  await db.ordner.add({ id, name: name.trim(), elternId, erstellt: Date.now() });
  return id;
}

export async function ordnerUmbenennen(id: string, name: string): Promise<void> {
  await db.ordner.update(id, { name: name.trim() });
}

export async function ordnerVerschieben(id: string, zielId: string): Promise<void> {
  const alle = await db.ordner.toArray();
  if (nachfahren(alle, id).has(zielId)) return; // nicht in sich selbst
  await db.ordner.update(id, { elternId: zielId });
}

/** Löscht den Ordner; Inhalt (Unterordner und Pakete) wandert eine Ebene nach oben. */
export async function ordnerLoeschen(id: string): Promise<void> {
  await db.transaction('rw', db.ordner, db.pakete, async () => {
    const ordner = await db.ordner.get(id);
    if (!ordner) return;
    await db.ordner.where('elternId').equals(id).modify({ elternId: ordner.elternId });
    await db.pakete.where('ordnerId').equals(id).modify({ ordnerId: ordner.elternId });
    await db.ordner.delete(id);
  });
}

export async function paketVerschieben(paketId: string, zielId: string): Promise<void> {
  await db.pakete.update(paketId, { ordnerId: zielId });
}
