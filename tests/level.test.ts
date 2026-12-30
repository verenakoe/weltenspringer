import { describe, expect, it } from 'vitest';
import { AUFGABEN, BODEN, BONUS, BONUS_AB, GEHEIM, LEVELS, RAUM_BREITE, WELT_IDS, abschnittBei, aufgabenVon, raumVon } from '../src/level';

const L = LEVELS.tinte;
import { DT, neueFigur, schritt } from '../src/physik';

const ALLE_OFFEN = L.raeume.map(() => true);

describe('Tintenhöhle', () => {
  it('geschlossene Türen halten, offene nicht', () => {
    for (const auf of [false, true]) {
      const r = L.raeume[0], f = neueFigur(r + 8, BODEN);
      for (let i = 0; i < 200; i++) schritt(L, f, { links: false, rechts: true, sprung: false, sprungNeu: false }, i * DT, ALLE_OFFEN.map(() => auf));
      expect(f.x > r + RAUM_BREITE).toBe(auf);
    }
  });
  it('jeder Ziffernblock lässt sich einzeln anstoßen', () => {
    for (let n = 0; n < 12; n++) {
      const getroffen: number[] = [];
      const f = neueFigur(L.raeume[2] + 1.85 + n * 1.3, BODEN);
      for (let i = 0; i < 60; i++) schritt(L, f, { links: false, rechts: false, sprung: true, sprungNeu: i === 0 }, i * DT, [], (e) => { if (e.art === 'stoss') getroffen.push(e.taste); });
      expect(getroffen).toEqual([n]);
    }
  });
  it('Aufgaben und Räume passen zusammen', () => {
    const alle = Array.from({ length: BONUS + 1 }, (_, k) => aufgabenVon(k));
    expect(alle.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: AUFGABEN }, (_, i) => i));
    alle.forEach((as, k) => as.forEach((a) => expect(raumVon(a)).toBe(k)));
    expect(aufgabenVon(GEHEIM)).toHaveLength(1);
  });
  it('die Bonusstrecke liegt hinter dem Hauptweg und hat festen Boden an Start und Rückweg', () => {
    for (const w of WELT_IDS) {
      const l = LEVELS[w], fest = (x: number, y: number) => l.karte[y * l.breite + Math.floor(x)];
      expect(l.raeume).toHaveLength(BONUS + 1);
      expect(l.bonus.von).toBeGreaterThan(l.raeume[GEHEIM]);
      expect(l.raeume[BONUS]).toBeGreaterThan(l.bonus.von);
      expect(l.bonus.tor.x).toBeLessThan(l.ziel);
      expect(abschnittBei(l, l.bonus.von + 3)).toBe(GEHEIM + 1);
      expect(abschnittBei(l, l.raeume[BONUS] + 3)).toBe(GEHEIM + 1);
      for (const p of [l.bonus.start, l.bonus.zurueck, { x: l.bonus.tor.x + 3, y: BODEN }]) expect(fest(p.x, p.y)).toBe(1);
      // Der Bonusstrudel steht auf einem Steg über dem Weg
      expect(fest(l.bonus.tor.x, l.bonus.tor.y)).toBe(2);
      expect(BONUS_AB).toBeLessThanOrEqual(AUFGABEN - 2 + l.sterne.length);
    }
  });
});
