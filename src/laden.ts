/** Der Laden: Tropfen sind Geld. Alles ist nur Schmuck, nichts hilft beim Rechnen oder Springen. */
import type { Aufgabe } from './kern/core/typen';
import { ableiten } from './kern/core/zufall';
import { kaufRechnung } from './aufgaben-welt';
import { pruefeWelt } from './loeser-welt';

export type WarenArt = 'farbe' | 'hut' | 'spur';
export interface Ware { id: string; art: WarenArt; name: string; mitArtikel: string; preis: number }

export const WAREN: Ware[] = [
  { id: 'rot', art: 'farbe', name: 'Roter Mantel', mitArtikel: 'Der rote Mantel', preis: 85 },
  { id: 'gruen', art: 'farbe', name: 'Grüner Mantel', mitArtikel: 'Der grüne Mantel', preis: 85 },
  { id: 'blau', art: 'farbe', name: 'Blauer Mantel', mitArtikel: 'Der blaue Mantel', preis: 135 },
  { id: 'lila', art: 'farbe', name: 'Lila Mantel', mitArtikel: 'Der lila Mantel', preis: 135 },
  { id: 'rosa', art: 'farbe', name: 'Rosa Mantel', mitArtikel: 'Der rosa Mantel', preis: 165 },
  { id: 'bommel', art: 'hut', name: 'Bommel', mitArtikel: 'Die Bommel', preis: 115 },
  { id: 'zylinder', art: 'hut', name: 'Zylinder', mitArtikel: 'Der Zylinder', preis: 185 },
  { id: 'propeller', art: 'hut', name: 'Propeller', mitArtikel: 'Der Propeller', preis: 245 },
  { id: 'krone', art: 'hut', name: 'Krone', mitArtikel: 'Die Krone', preis: 365 },
  { id: 'blasen', art: 'spur', name: 'Blasenspur', mitArtikel: 'Die Blasenspur', preis: 155 },
  { id: 'sterne', art: 'spur', name: 'Sternenspur', mitArtikel: 'Die Sternenspur', preis: 215 },
  { id: 'konfetti', art: 'spur', name: 'Konfettispur', mitArtikel: 'Die Konfettispur', preis: 275 },
];
export const GRUPPEN: [WarenArt, string, string][] = [['farbe', 'Mäntel', 'Gelber Mantel'], ['hut', 'Hüte', 'Kein Hut'], ['spur', 'Spuren', 'Keine Spur']];

/** Jeden Tag ist eine Ware um 15 bis 45 Tropfen billiger. Kein Prozent, das gehört nicht zum Stoff. */
export interface Angebot { id: string; rabatt: number }
export const angebotAm = (tag: number): Angebot => ({ id: WAREN[ableiten(tag, 1) % WAREN.length].id, rabatt: 15 + 5 * (ableiten(tag, 2) % 7) });
/** Fortlaufende Nummer des heutigen Tages, nach der Uhr des Geräts. */
export const heute = (jetzt = new Date()) => Math.floor((jetzt.getTime() - jetzt.getTimezoneOffset() * 60000) / 86400000);
export const rabattVon = (w: Ware, a: Angebot) => (a.id === w.id ? a.rabatt : 0);
export const preisHeute = (w: Ware, a: Angebot) => w.preis - rabattVon(w, a);

/** Die Rechnung zum Kauf von einem oder zwei Dingen, vom unabhängigen Löser geprüft. Ohne gültige Rechnung gibt es keinen Kauf. */
export function kaufAufgabe(haben: number, waren: Ware[], a: Angebot): Aufgabe | null {
  const summe = waren.reduce((s, w) => s + preisHeute(w, a), 0);
  if (!waren.length || haben < summe || haben > 10000) return null;
  const roh = kaufRechnung(haben, waren.map((w) => ({ name: w.mitArtikel, preis: w.preis, rabatt: rabattVon(w, a) })));
  const auf = { ...roh, typ: 'sachaufgabe' as const, startwert: 0, titel: '', papier: true };
  return pruefeWelt(auf) ? null : auf;
}
