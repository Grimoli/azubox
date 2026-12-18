import { describe, expect, it } from 'vitest';
import type { Aufgabe } from '../format/schema';
import { bewerte, istVollstaendig, parseZahl } from './bewertung';

const basis = { id: 'x', frage: 'F', erklaerung: 'E' };

describe('Mehrfachauswahl mit Teilpunkten', () => {
  const a: Aufgabe = {
    ...basis,
    typ: 'mehrfachauswahl',
    punkte: 3,
    bewertung: 'teilpunkte',
    optionen: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, text: id })),
    loesung: ['a', 'b', 'c'],
  };

  it('3 richtig + 1 falsch ergibt 2 von 3 Punkten', () => {
    expect(bewerte(a, ['a', 'b', 'c', 'd']).punkte).toBe(2);
  });

  it('alles ankreuzen ergibt nur 1 von 3 Punkten', () => {
    expect(bewerte(a, ['a', 'b', 'c', 'd', 'e']).punkte).toBe(1);
  });

  it('geht nie unter 0', () => {
    const b = bewerte(a, ['a', 'd', 'e']);
    expect(b.punkte).toBe(0);
    expect(b.status).toBe('falsch');
  });

  it('alles richtig ergibt volle Punkte', () => {
    expect(bewerte(a, ['c', 'a', 'b'])).toMatchObject({ punkte: 3, status: 'richtig' });
  });

  it('ohne Teilpunkte gilt alles oder nichts', () => {
    const streng = { ...a, bewertung: undefined };
    expect(bewerte(streng, ['a', 'b']).punkte).toBe(0);
    expect(bewerte(streng, ['a', 'b', 'c']).punkte).toBe(3);
  });
});

describe('Zuordnung und Lückentext', () => {
  it('vergibt anteilige Punkte', () => {
    const a: Aufgabe = {
      ...basis,
      typ: 'zuordnung',
      punkte: 15,
      bewertung: 'teilpunkte',
      links: [{ id: 'l1', text: '1' }, { id: 'l2', text: '2' }, { id: 'l3', text: '3' }],
      rechts: [{ id: 'r1', text: '1' }, { id: 'r2', text: '2' }, { id: 'r3', text: '3' }],
      loesung: { l1: 'r2', l2: 'r3', l3: 'r1' },
    };
    expect(bewerte(a, { l1: 'r2', l2: 'r3', l3: 'r3' })).toMatchObject({ punkte: 10, status: 'teilweise' });
    expect(istVollstaendig(a, { l1: 'r2' })).toBe(false);
  });

  it('Lückentext ohne Teilpunkte', () => {
    const a: Aufgabe = {
      ...basis,
      typ: 'lueckentext',
      text: '{{l1}} {{l2}}',
      luecken: { l1: { optionen: ['x', 'y'], loesung: 'x' }, l2: { optionen: ['x', 'y'], loesung: 'y' } },
    };
    expect(bewerte(a, { l1: 'x', l2: 'x' }).punkte).toBe(0);
    expect(bewerte(a, { l1: 'x', l2: 'y' }).punkte).toBe(1);
  });
});

describe('Offene Aufgabe (Selbstbewertung)', () => {
  it('zählt die abgehakten Kriterien', () => {
    const a: Aufgabe = {
      ...basis,
      typ: 'offen',
      musterloesung: 'M',
      kriterien: [{ text: 'A', punkte: 7.5 }, { text: 'B', punkte: 7.5 }],
    };
    expect(bewerte(a, [1])).toMatchObject({ punkte: 7.5, max: 15, status: 'teilweise' });
  });
});

describe('Zahlen', () => {
  const a: Aufgabe = { ...basis, typ: 'zahl', loesung: 1045, toleranz: 0.01, punkte: 10 };

  it.each([
    ['1045', 1045],
    ['1045,00', 1045],
    ['1045.5', 1045.5],
    ['1.045,50', 1045.5],
    ['1,045.50', 1045.5],
    [' -3,2 ', -3.2],
    ['1.000.000', 1000000],
  ])('liest „%s“ als %d', (eingabe, erwartet) => {
    expect(parseZahl(eingabe)).toBe(erwartet);
  });

  it.each(['', 'abc', '1,2,3.4.5', '--1', ','])('lehnt „%s“ ab', (eingabe) => {
    expect(parseZahl(eingabe)).toBeNull();
  });

  it('beachtet die Toleranz', () => {
    expect(bewerte(a, '1045,01').status).toBe('richtig');
    expect(bewerte(a, '1045,02').status).toBe('falsch');
  });

  it('beachtet prozentuale Toleranz', () => {
    const p = { ...a, toleranz: 1, toleranzArt: 'prozent' as const };
    expect(bewerte(p, '1055').status).toBe('richtig');
    expect(bewerte(p, '1056').status).toBe('falsch');
  });
});
