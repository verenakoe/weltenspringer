import { describe, expect, it } from 'vitest';
import { umgerechnet } from '../src/lage';

describe('Querformat', () => {
  it('lässt Zeigerpositionen im Querformat unverändert', () => {
    expect(umgerechnet(120, 40, false, 844)).toEqual({ x: 120, y: 40 });
  });
  it('rechnet hochkant in das gedrehte Spiel um', () => {
    // Schirm 390 breit: oben rechts am Schirm ist oben links im Spiel
    expect(umgerechnet(390, 0, true, 390)).toEqual({ x: 0, y: 0 });
    // unten links am Schirm ist unten rechts im Spiel (844 breit, 390 hoch)
    expect(umgerechnet(0, 844, true, 390)).toEqual({ x: 844, y: 390 });
    // oben links am Schirm ist unten links im Spiel: dort liegen die Pfeile
    expect(umgerechnet(0, 0, true, 390)).toEqual({ x: 0, y: 390 });
  });
});
