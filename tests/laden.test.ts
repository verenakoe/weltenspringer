import { describe, expect, it } from 'vitest';
import { GRUPPEN, WAREN, angebotAm, heute, kaufAufgabe, preisHeute } from '../src/laden';
import { istRichtig } from '../src/kern/core/aufgaben';

const ohne = { id: '', rabatt: 0 };
const stimmt = (haben: number, waren: typeof WAREN, a = ohne) => {
  const auf = kaufAufgabe(haben, waren, a)!, rest = haben - waren.reduce((s, w) => s + preisHeute(w, a), 0);
  expect(auf, `${waren.map((w) => w.id)} ${haben}`).not.toBeNull();
  expect(istRichtig(auf, { art: 'zahlen', werte: [{ wert: rest }] })).toBe(true);
  expect(istRichtig(auf, { art: 'zahlen', werte: [{ wert: rest + 10 }] })).toBe(false);
  return auf;
};

describe('Laden', () => {
  it('jede Ware hat einen eigenen Namen, eine Gruppe und einen Preis im Zahlenraum', () => {
    expect(new Set(WAREN.map((w) => w.id)).size).toBe(WAREN.length);
    for (const w of WAREN) { expect(GRUPPEN.some((g) => g[0] === w.art)).toBe(true); expect(w.preis).toBeGreaterThan(0); expect(w.preis).toBeLessThan(1000); }
  });
  it('die Rechnung beim Kauf stimmt für jedes Guthaben, geprüft vom unabhängigen Löser', () => {
    for (const w of WAREN) for (let haben = w.preis; haben <= 9999; haben += haben < 600 ? 1 : 97) stimmt(haben, [w]);
  });
  it('zwei Dinge zusammen, mit und ohne Angebot', () => {
    for (const w of WAREN) for (const o of WAREN) if (o !== w) for (const a of [ohne, { id: w.id, rabatt: 45 }, { id: o.id, rabatt: 15 }]) {
      const summe = preisHeute(w, a) + preisHeute(o, a);
      for (const haben of [summe, summe + 1, summe + 268, 9999]) stimmt(haben, [w, o], a);
      expect(kaufAufgabe(summe - 1, [w, o], a)).toBeNull();
    }
    const auf = stimmt(935, [WAREN.find((w) => w.id === 'krone')!, WAREN.find((w) => w.id === 'blasen')!], { id: 'krone', rabatt: 45 });
    expect(auf.text.join(' ')).toBe('Die Krone kostet 365 Tropfen. Heute ist das um 45 Tropfen billiger. Die Blasenspur kostet 155 Tropfen. Du hast 935 Tropfen. Wie viele Tropfen bleiben dir?');
    // 935 − (365 − 45) − 155
    expect((auf.antwort as { werte: { wert: number }[] }).werte[0].wert).toBe(460);
  });
  it('das Tagesangebot gilt für eine Ware, ist kleiner als jeder Preis und wechselt', () => {
    const gesehen = new Set<string>();
    for (let tag = 20000; tag < 20400; tag++) {
      const a = angebotAm(tag);
      expect(WAREN.some((w) => w.id === a.id)).toBe(true);
      expect(a.rabatt).toBeGreaterThanOrEqual(15); expect(a.rabatt).toBeLessThanOrEqual(45); expect(a.rabatt % 5).toBe(0);
      expect(angebotAm(tag)).toEqual(a);
      gesehen.add(a.id);
    }
    expect(gesehen.size).toBe(WAREN.length);
    expect(heute(new Date(2027, 0, 2, 0, 5)) - heute(new Date(2027, 0, 1, 23, 55))).toBe(1);
  });
  it('ohne genug Tropfen gibt es keinen Kauf', () => {
    for (const w of WAREN) expect(kaufAufgabe(w.preis - 1, [w], ohne)).toBeNull();
  });
});
