import { describe, expect, it } from 'vitest';
import type { AntwortEintrag, AufgabenFortschritt } from './db';
import { tagPlus, tageZwischen, wochenStart } from './datum';
import { serie, wochenVerlauf, zeitraum } from './statistik';
import { empfohlen, istFaellig, lernStand } from './quiz/faellig';
import { note, standardArt } from './quiz/noten';
import { baumListe, nachfahren, pfad } from './ordner';

const antwort = (tag: string, paketId: string, status: AntwortEintrag['status']): AntwortEintrag => ({
  zeit: 0,
  tag,
  paketId,
  aufgabeId: 'a',
  status,
  modus: 'abfrage',
});

describe('Datum', () => {
  it('rechnet über Monatsgrenzen', () => {
    expect(tagPlus('2026-10-31', 1)).toBe('2026-11-01');
    expect(tageZwischen('2026-12-30', '2027-01-02')).toBe(3);
  });
  it('findet den Montag', () => {
    expect(wochenStart('2026-11-09')).toBe('2026-11-09'); // Montag
    expect(wochenStart('2026-11-15')).toBe('2026-11-09'); // Sonntag
  });
});

describe('Lernserie', () => {
  it('zählt zusammenhängende Tage bis heute', () => {
    expect(serie(['2026-11-07', '2026-11-08', '2026-11-09'], '2026-11-09')).toEqual({ aktuell: 3, laengste: 3 });
  });
  it('bleibt bis zum Ende des Folgetags erhalten', () => {
    expect(serie(['2026-11-07', '2026-11-08'], '2026-11-09').aktuell).toBe(2);
  });
  it('reißt nach einem verpassten Tag', () => {
    expect(serie(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-07'], '2026-11-09')).toEqual({ aktuell: 0, laengste: 3 });
  });
});

describe('Zeiträume und Verlauf', () => {
  const liste = [
    antwort('2026-11-09', 'p1', 'richtig'),
    antwort('2026-11-09', 'p1', 'falsch'),
    antwort('2026-11-09', 'p2', 'richtig'),
    antwort('2026-11-02', 'p1', 'richtig'),
  ];
  it('zählt je Paket', () => {
    const z = zeitraum(liste, '2026-11-09', '2026-11-09');
    expect(z.anzahl).toBe(3);
    expect(z.proPaket.get('p1')).toEqual({ anzahl: 2, richtig: 1 });
  });
  it('baut Wochen auf', () => {
    const v = wochenVerlauf(liste, 3, '2026-11-10');
    expect(v.map((w) => [w.woche, w.anzahl])).toEqual([
      ['2026-10-26', 0],
      ['2026-11-02', 1],
      ['2026-11-09', 3],
    ]);
  });
});

describe('Fällige Wiederholung', () => {
  const tag = 86_400_000;
  const jetzt = Date.UTC(2026, 10, 9, 12);
  const f = (aufgabeId: string, box: number, vorTagen: number): AufgabenFortschritt => ({
    paketId: 'p',
    aufgabeId,
    box,
    richtig: 0,
    falsch: 0,
    zuletzt: jetzt - vorTagen * tag,
    letzterStatus: 'richtig',
  });
  it('wiederholt nach wachsenden Abständen', () => {
    expect(istFaellig(f('a', 1, 0), jetzt)).toBe(true);
    expect(istFaellig(f('a', 2, 0), jetzt)).toBe(false);
    expect(istFaellig(f('a', 2, 1), jetzt)).toBe(true);
    expect(istFaellig(f('a', 5, 10), jetzt)).toBe(false);
    expect(istFaellig(f('a', 5, 14), jetzt)).toBe(true);
  });
  it('empfiehlt erst Fälliges, dann Neues', () => {
    const s = lernStand(['a', 'b', 'c', 'd'], [f('a', 3, 1), f('b', 1, 0), f('c', 2, 2)], jetzt);
    expect(s).toEqual({ faellig: ['b', 'c'], neu: ['d'] });
    expect(empfohlen(s, 2)).toEqual(['b', 'c']);
  });
});

describe('Noten', () => {
  it.each([
    [100, 1],
    [92, 1],
    [91.9, 2],
    [67, 3],
    [50, 4],
    [49.99, 5],
    [29, 6],
  ])('%d %% ergibt Note %d', (p, n) => {
    expect(note(p).note).toBe(n);
  });
  it('erkennt die Prüfungsart am Titel', () => {
    const basis = { titel: 'Kurzarbeit: AD', id: 'x' } as Parameters<typeof standardArt>[0];
    expect(standardArt(basis)).toBe('kurzarbeit');
    expect(standardArt({ ...basis, pruefungsart: 'ihk' })).toBe('ihk');
  });
});

describe('Ordner', () => {
  const o = (id: string, elternId: string, name = id) => ({ id, name, elternId, erstellt: 0 });
  const alle = [o('fu', '', 'FU-IT'), o('ad', 'fu', 'AD'), o('dhcp', 'fu', 'DHCP'), o('wiso', '', 'WiSo')];
  it('baut Pfade und Bäume', () => {
    expect(pfad(alle, 'ad').map((x) => x.name)).toEqual(['FU-IT', 'AD']);
    expect([...nachfahren(alle, 'fu')].sort()).toEqual(['ad', 'dhcp', 'fu']);
    expect(baumListe(alle, new Set(['fu'])).map((x) => x.ordner.name)).toEqual(['WiSo']);
    expect(baumListe(alle).map((x) => `${x.tiefe}${x.ordner.name}`)).toEqual(['0FU-IT', '1AD', '1DHCP', '0WiSo']);
  });
});
