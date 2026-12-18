import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pruefePaket, pruefePaketText } from './validate';

const beispielText = readFileSync(new URL('../../../beispiele/beispiel-wiso.lern.json', import.meta.url), 'utf8');
const beispiel = () => JSON.parse(beispielText);

function fehlerVon(paket: unknown): string[] {
  const e = pruefePaket(paket);
  return e.ok ? [] : e.fehler;
}

describe('Beispielpaket', () => {
  it('ist gültig', () => {
    const e = pruefePaketText(beispielText);
    expect(e.ok ? [] : e.fehler).toEqual([]);
  });
});

describe('Formatversion 2', () => {
  it('nimmt Prüfungsart und Pause an', () => {
    const p = beispiel();
    p.formatVersion = 2;
    p.pruefungsart = 'kurzarbeit';
    p.pauseErlaubt = false;
    const e = pruefePaket(p);
    expect(e.ok).toBe(true);
    if (e.ok) expect([e.paket.pruefungsart, e.paket.pauseErlaubt]).toEqual(['kurzarbeit', false]);
  });

  it('lehnt unbekannte Prüfungsarten ab', () => {
    const p = beispiel();
    p.pruefungsart = 'klausur';
    expect(fehlerVon(p).length).toBeGreaterThan(0);
  });

  it('erkennt Sicherungsdateien', () => {
    expect(fehlerVon({ format: 'azubox-sicherung' })[0]).toMatch(/Sicherung/);
  });
});

describe('Formatversion 3', () => {
  it('nimmt Varianten an', () => {
    const p = beispiel();
    p.formatVersion = 3;
    p.gruppe = 'wiso-ausbildung-kurzarbeit';
    p.variante = 'B';
    const e = pruefePaket(p);
    expect(e.ok).toBe(true);
    if (e.ok) expect([e.paket.gruppe, e.paket.variante]).toEqual(['wiso-ausbildung-kurzarbeit', 'B']);
  });

  it('prüft die Schreibweise der Gruppe', () => {
    const p = beispiel();
    p.gruppe = 'Kurzarbeit WiSo';
    expect(fehlerVon(p)[0]).toMatch(/„gruppe“ darf nur/);
  });
});

describe('Grundprüfungen', () => {
  it('lehnt kaputtes JSON ab', () => {
    expect(pruefePaketText('{ kein json').ok).toBe(false);
  });

  it('lehnt fremde Dateien ab', () => {
    expect(fehlerVon({ hallo: 1 })[0]).toMatch(/kein Lernpaket/);
  });

  it('verlangt bei neuerer Formatversion ein App-Update', () => {
    const p = beispiel();
    p.formatVersion = 4;
    expect(fehlerVon(p)[0]).toMatch(/aktualisiere die App/);
  });

  it('lehnt zu große Dateien ab', () => {
    expect(pruefePaketText('{}', 16 * 1024 * 1024).ok).toBe(false);
  });

  it('nennt fehlende Pflichtfelder mit Ort', () => {
    const p = beispiel();
    delete p.abschnitte[1].aufgaben[1].erklaerung;
    expect(fehlerVon(p)).toContain('Abschnitt s2, Aufgabe a7: Feld „erklaerung“ fehlt.');
  });

  it('meldet unbekannte Aufgabentypen', () => {
    const p = beispiel();
    p.abschnitte[0].aufgaben[0].typ = 'freitext';
    expect(fehlerVon(p)[0]).toMatch(/Aufgabe a1: Unbekannter Typ „freitext“/);
  });

  it('ignoriert unbekannte Felder', () => {
    const p = beispiel();
    p.zusatz = 'egal';
    const e = pruefePaket(p);
    expect(e.ok).toBe(true);
    if (e.ok) expect('zusatz' in e.paket).toBe(false);
  });

  it('lehnt reservierte IDs ab', () => {
    const p = beispiel();
    p.abschnitte[0].aufgaben[3].loesung = { __proto__: 'r1', l1: 'r2', l2: 'r3', l3: 'r1' };
    p.abschnitte[0].aufgaben[3].links[0].id = '__proto__';
    expect(fehlerVon(p).length).toBeGreaterThan(0);
  });
});

describe('Querverweise und Typregeln', () => {
  it('erkennt doppelte Aufgaben-IDs', () => {
    const p = beispiel();
    p.abschnitte[1].aufgaben[0].id = 'a1';
    expect(fehlerVon(p)).toContain('Abschnitt s2, Aufgabe a1: ID ist im Paket doppelt vergeben.');
  });

  it('erkennt nicht existierende Lösung', () => {
    const p = beispiel();
    p.abschnitte[0].aufgaben[0].loesung = 'x';
    expect(fehlerVon(p)).toContain('Abschnitt s1, Aufgabe a1: Lösung „x“ existiert nicht.');
  });

  it('erkennt fehlende Anlagen', () => {
    const p = beispiel();
    p.abschnitte[1].anlagen = ['anl9'];
    expect(fehlerVon(p)).toContain('Abschnitt s2: Anlage „anl9“ existiert nicht.');
  });

  it('verlangt eine vollständige Reihenfolge', () => {
    const p = beispiel();
    p.abschnitte[0].aufgaben[4].loesung = ['e3', 'e1', 'e2', 'e2'];
    expect(fehlerVon(p).some((f) => f.includes('genau einmal'))).toBe(true);
  });

  it('verlangt eine Lösung für jedes linke Element der Zuordnung', () => {
    const p = beispiel();
    delete p.abschnitte[0].aufgaben[3].loesung.l3;
    expect(fehlerVon(p)).toContain('Abschnitt s1, Aufgabe a4: Für „l3“ fehlt die Lösung.');
  });

  it('prüft Lücken in beide Richtungen', () => {
    const p = beispiel();
    p.abschnitte[1].aufgaben[0].text = 'Nur {{l1}} und {{l9}}.';
    const f = fehlerVon(p);
    expect(f).toContain('Abschnitt s2, Aufgabe a6: Lücke „l9“ fehlt in „luecken“.');
    expect(f).toContain('Abschnitt s2, Aufgabe a6: Lücke „l2“ kommt im Text nicht vor.');
  });

  it('prüft Punkte offener Aufgaben gegen die Kriterien', () => {
    const p = beispiel();
    p.abschnitte[1].aufgaben[3].punkte = 20;
    expect(fehlerVon(p)[0]).toMatch(/passt nicht zur Summe der Kriterien \(15\)/);
  });

  it('prüft Bilddaten auf den echten Dateityp', () => {
    const p = beispiel();
    const pdfAlsPng = 'data:image/png;base64,' + btoa('%PDF-1.7 gefälscht');
    p.anlagen.push({ id: 'anl2', titel: 'Bild', typ: 'bild', mime: 'image/png', daten: pdfAlsPng, alt: 'x' });
    expect(fehlerVon(p)).toContain('Anlage anl2: Der Inhalt ist kein image/png.');
  });

  it('akzeptiert echte PNG-Daten', () => {
    const p = beispiel();
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    p.anlagen.push({ id: 'anl2', titel: 'Bild', typ: 'bild', mime: 'image/png', daten: png, alt: 'Punkt' });
    expect(fehlerVon(p)).toEqual([]);
  });
});
