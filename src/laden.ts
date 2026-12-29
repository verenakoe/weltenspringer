/** Der Laden: Tropfen sind Geld. Alles ist nur Schmuck, nichts hilft beim Rechnen oder Springen. */
import type { Aufgabe } from './kern/core/typen';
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

/** Die Rechnung zum Kauf, vom unabhängigen Löser geprüft. Ohne gültige Rechnung gibt es keinen Kauf. */
export function kaufAufgabe(haben: number, w: Ware): Aufgabe | null {
  if (haben < w.preis || haben > 10000) return null;
  const a = { ...kaufRechnung(haben, w.preis, w.mitArtikel), typ: 'sachaufgabe' as const, startwert: 0, titel: '', papier: true };
  return pruefeWelt(a) ? null : a;
}
