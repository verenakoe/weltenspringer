import { describe, expect, it } from 'vitest';
import { GRUPPEN, WAREN, kaufAufgabe } from '../src/laden';
import { istRichtig } from '../src/kern/core/aufgaben';

describe('Laden', () => {
  it('jede Ware hat einen eigenen Namen, eine Gruppe und einen Preis im Zahlenraum', () => {
    expect(new Set(WAREN.map((w) => w.id)).size).toBe(WAREN.length);
    for (const w of WAREN) { expect(GRUPPEN.some((g) => g[0] === w.art)).toBe(true); expect(w.preis).toBeGreaterThan(0); expect(w.preis).toBeLessThan(1000); }
  });
  it('die Rechnung beim Kauf stimmt für jedes Guthaben, geprüft vom unabhängigen Löser', () => {
    for (const w of WAREN) for (let haben = w.preis; haben <= 9999; haben += haben < 800 ? 1 : 37) {
      const a = kaufAufgabe(haben, w)!;
      expect(a, `${w.id} ${haben}`).not.toBeNull();
      expect(istRichtig(a, { art: 'zahlen', werte: [{ wert: haben - w.preis }] })).toBe(true);
      expect(istRichtig(a, { art: 'zahlen', werte: [{ wert: haben - w.preis + 10 }] })).toBe(false);
    }
  });
  it('ohne genug Tropfen gibt es keinen Kauf', () => {
    for (const w of WAREN) expect(kaufAufgabe(w.preis - 1, w)).toBeNull();
  });
});
