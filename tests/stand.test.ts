import { beforeEach, describe, expect, it } from 'vitest';
import { AUFGABEN } from '../src/level';
import { gesamtBuch, guthaben, kaufe, lade, mitLauf, neuerLauf, speichere, sterneGesamt, sterneVon, tropfenVon, zeileVon } from '../src/stand';

const lager = new Map<string, string>();
beforeEach(() => {
  lager.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => lager.get(k) ?? null, setItem: (k: string, v: string) => { lager.set(k, v); } };
});
const alt = (welt: 'tinte' | 'markt', ergebnisse: unknown[], rest: object = {}) => ({ ...neuerLauf(welt), ergebnisse, ...rest });

describe('Spielstand', () => {
  it('übernimmt den Stand des Prototyps mit einer Welt', () => {
    const lauf = alt('tinte', ['erster', 'gezeigt', null, null, null, null, null], { tropfen: [1, 2, 3], sterne: [0] });
    lager.set('weltenspringer', JSON.stringify({ version: 1, ton: false, lauf, buch: { laeufe: 2, tropfen: 80, spruenge: 300, kaestchen: 900, hopp: 12, wolken: 4, meisteSterne: 7, meisteTropfen: 50, aufgaben: { add: { erster: 2, zweiter: 0, gezeigt: 0 }, sub: { erster: 1, zweiter: 1, gezeigt: 0 }, mul: { erster: 0, zweiter: 0, gezeigt: 0 }, div: { erster: 0, zweiter: 0, gezeigt: 0 }, raetsel: { erster: 0, zweiter: 0, gezeigt: 0 } } } }));
    const s = lade();
    expect(s.version).toBe(3);
    expect(s.ton).toBe(false);
    // Der begonnene Lauf im alten Format steht im Buch, die Welt beginnt neu
    expect(s.laeufe).toEqual({});
    expect(s.buch.welten.tinte).toEqual({ runden: 2, sterne: 7, tropfen: 50 });
    const b = gesamtBuch(s);
    expect(zeileVon(b, 'add')).toEqual({ erster: 3, zweiter: 0, gezeigt: 0 });
    expect(zeileVon(b, 'sub')).toEqual({ erster: 1, zweiter: 1, gezeigt: 1 });
    expect(b.tropfen).toBe(83);
    expect(guthaben(s)).toBe(83);
    speichere(s);
    expect(lade()).toEqual(s);
  });
  it('übernimmt den Stand mit einer Aufgabe je Raum', () => {
    const buch = lade().buch;
    buch.tropfen = 40;
    lager.set('weltenspringer', JSON.stringify({ version: 2, ton: true, buch, laeufe: { markt: alt('markt', ['erster', 'zweiter', 'gezeigt', 'erster', null, 'erster', null], { tropfen: [4, 5], sterne: [1], fertig: false }) } }));
    const s = lade();
    expect(s.laeufe).toEqual({});
    expect(s.buch.tropfen).toBe(42);
    expect(s.buch.welten.markt).toEqual({ runden: 0, sterne: 5, tropfen: 2 });
    expect(zeileVon(s.buch, 'schluss')).toEqual({ erster: 1, zweiter: 1, gezeigt: 1 });
    expect(zeileVon(s.buch, 'sach')).toEqual({ erster: 2, zweiter: 0, gezeigt: 0 });
    expect(s.laden).toEqual({ ausgegeben: 0, besitz: [], farbe: '', hut: '', spur: '' });
  });
  it('zählt je Welt und je Aufgabenart, zwei Aufgaben je Raum', () => {
    const s = lade(), l = neuerLauf('markt');
    expect(l.ergebnisse).toHaveLength(AUFGABEN);
    // Raum 1: beide, Raum 2: eine gezeigt, Raum 4 (Sachaufgabe): eine, versteckter Raum: eine
    l.ergebnisse[0] = 'erster'; l.ergebnisse[1] = 'zweiter'; l.ergebnisse[2] = 'gezeigt'; l.ergebnisse[6] = 'erster'; l.ergebnisse[AUFGABEN - 1] = 'erster';
    l.fertig = true; l.sterne = [0, 1]; l.tropfen = [1, 2, 3];
    expect(sterneVon(l)).toBe(6);
    expect(sterneGesamt('markt')).toBe(AUFGABEN + 3);
    // 3 am Weg, 10 + 5 + 0 + 10 + 10 fürs Rechnen
    expect(tropfenVon(l)).toBe(38);
    const b = mitLauf(s.buch, 'markt', l);
    expect(b.welten.markt).toEqual({ runden: 1, sterne: 6, tropfen: 38 });
    expect(b.welten.tinte.runden).toBe(0);
    expect(zeileVon(b, 'schluss')).toEqual({ erster: 1, zweiter: 1, gezeigt: 1 });
    expect(zeileVon(b, 'sach')).toEqual({ erster: 2, zweiter: 0, gezeigt: 0 });
  });
  it('Kauf zieht Tropfen ab und zählt im Buch', () => {
    const s = lade(), l = neuerLauf('tinte');
    l.ergebnisse.fill('erster'); s.laeufe.tinte = l;
    expect(guthaben(s)).toBe(10 * AUFGABEN);
    kaufe(s, ['rot'], 85, 'zweiter');
    expect(guthaben(s)).toBe(10 * AUFGABEN - 85);
    expect(s.laden.besitz).toEqual(['rot']);
    expect(zeileVon(gesamtBuch(s), 'laden')).toEqual({ erster: 0, zweiter: 1, gezeigt: 0 });
  });
  it('kaputte Daten führen zu einem leeren Stand', () => {
    lager.set('weltenspringer', '{"version":7}');
    expect(lade().laeufe).toEqual({});
  });
});
