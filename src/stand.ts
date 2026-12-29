/** Spielstand, Statistikbuch und Laden. Eigener Schlüssel, das Fußballspiel bleibt unberührt. */
import { AUFGABEN, LEVELS, WELT_IDS, raumVon, type WeltId } from './level';
import { WELTEN, type Ergebnis } from './raum';

const SCHLUESSEL = 'weltenspringer';

export interface Lauf {
  startwert: number;
  /** Je Aufgabe, zwei je Rechenraum und eine im versteckten Raum. */
  ergebnisse: (Ergebnis | null)[];
  tropfen: number[]; sterne: number[];
  x: number; y: number;
  spruenge: number; kaestchen: number; hopp: number; wolken: number; sekunden: number;
  fertig: boolean;
}
type Zeile = Record<Ergebnis, number>;
export interface Rekord { runden: number; sterne: number; tropfen: number }
export interface Buch {
  tropfen: number; spruenge: number; kaestchen: number; hopp: number; wolken: number;
  /** Je Aufgabenart, z. B. add oder runden. */
  aufgaben: Record<string, Zeile>;
  welten: Record<WeltId, Rekord>;
}
/** Was er gekauft hat und gerade trägt. Leerer Text = nichts. */
export interface Laden { ausgegeben: number; besitz: string[]; farbe: string; hut: string; spur: string }
export interface Stand { version: 3; ton: boolean; laeufe: Partial<Record<WeltId, Lauf>>; buch: Buch; laden: Laden }

export const neuerLauf = (welt: WeltId): Lauf => ({
  startwert: Math.floor(Math.random() * 2 ** 31), ergebnisse: Array(AUFGABEN).fill(null), tropfen: [], sterne: [],
  x: LEVELS[welt].start.x, y: LEVELS[welt].start.y, spruenge: 0, kaestchen: 0, hopp: 0, wolken: 0, sekunden: 0, fertig: false,
});
const zeile = (): Zeile => ({ erster: 0, zweiter: 0, gezeigt: 0 });
const neuesBuch = (): Buch => ({
  tropfen: 0, spruenge: 0, kaestchen: 0, hopp: 0, wolken: 0, aufgaben: {},
  welten: Object.fromEntries(WELT_IDS.map((w) => [w, { runden: 0, sterne: 0, tropfen: 0 }])) as Record<WeltId, Rekord>,
});
const neuerLaden = (): Laden => ({ ausgegeben: 0, besitz: [], farbe: '', hut: '', spur: '' });

/** Tropfen für eine gelöste Aufgabe. Rechnen bringt mehr als der Weg. */
export const PRAEMIE: Record<Ergebnis, number> = { erster: 10, zweiter: 5, gezeigt: 0 };
export const praemieVon = (l: Lauf) => l.ergebnisse.reduce((s, e) => s + (e ? PRAEMIE[e] : 0), 0);
/** Tropfen eines Laufs: die gesammelten und die für gelöste Aufgaben. */
export const tropfenVon = (l: Lauf) => l.tropfen.length + praemieVon(l);
/** Sterne eines Laufs: je selbst gelöster Aufgabe einer, dazu die ersprungenen. */
export const sterneVon = (l: Lauf) => l.sterne.length + l.ergebnisse.filter((e) => e && e !== 'gezeigt').length;
export const sterneGesamt = (welt: WeltId) => AUFGABEN + LEVELS[welt].sterne.length;
export const hatBegonnen = (l: Lauf | undefined) => !!l && (l.ergebnisse.some((e) => e) || l.tropfen.length > 0);

/** Buch einschließlich eines Durchgangs. */
export function mitLauf(b: Buch, welt: WeltId, l: Lauf): Buch {
  const n = structuredClone(b), r = n.welten[welt];
  if (l.fertig) r.runden++;
  r.sterne = Math.max(r.sterne, sterneVon(l)); r.tropfen = Math.max(r.tropfen, tropfenVon(l));
  n.tropfen += tropfenVon(l); n.spruenge += l.spruenge; n.kaestchen += l.kaestchen; n.hopp += l.hopp; n.wolken += l.wolken;
  l.ergebnisse.forEach((e, i) => { if (e) (n.aufgaben[WELTEN[welt].raeume[raumVon(i)][0]] ??= zeile())[e]++; });
  return n;
}
/** Buch mit allen laufenden Durchgängen. */
export const gesamtBuch = (s: Stand) => WELT_IDS.reduce((b, w) => (s.laeufe[w] ? mitLauf(b, w, s.laeufe[w]!) : b), s.buch);
export const zeileVon = (b: Buch, art: string): Zeile => b.aufgaben[art] ?? zeile();
/** Tropfen, die er ausgeben kann. In den Beutel passen höchstens 9 999, damit jede Rechnung im Zahlenraum bleibt. */
export const guthaben = (s: Stand) => Math.min(9999, gesamtBuch(s).tropfen - s.laden.ausgegeben);

/** Kauf nach richtiger Rechnung. Die Rechnung zählt im Statistikbuch mit. */
export function kaufe(s: Stand, ids: string[], preis: number, wie: Ergebnis) {
  s.laden.ausgegeben += preis; s.laden.besitz.push(...ids);
  (s.buch.aufgaben.laden ??= zeile())[wie]++;
}

/** Ältere Stände: ein Lauf hatte eine Aufgabe je Raum. */
interface AltLauf extends Omit<Lauf, 'ergebnisse'> { ergebnisse: (Ergebnis | null)[] }
interface V2 { version: 2; ton: boolean; laeufe: Partial<Record<WeltId, AltLauf>>; buch: Buch }
interface V1 { version: 1; ton: boolean; lauf: AltLauf; buch: { laeufe: number; tropfen: number; spruenge: number; kaestchen: number; hopp: number; wolken: number; meisteSterne: number; meisteTropfen: number; aufgaben: Record<string, Zeile> } }

/** Ein begonnener Lauf im alten Format wandert ins Buch, die Welt beginnt neu. Tropfen, Sterne und Statistik bleiben. */
function altInsBuch(b: Buch, welt: WeltId, l: AltLauf): Buch {
  const n = structuredClone(b), r = n.welten[welt];
  const sterne = l.sterne.length + l.ergebnisse.filter((e) => e && e !== 'gezeigt').length;
  r.sterne = Math.max(r.sterne, sterne); r.tropfen = Math.max(r.tropfen, l.tropfen.length);
  if (l.fertig) r.runden++;
  n.tropfen += l.tropfen.length; n.spruenge += l.spruenge; n.kaestchen += l.kaestchen; n.hopp += l.hopp; n.wolken += l.wolken;
  l.ergebnisse.forEach((e, i) => { const art = WELTEN[welt].raeume[i]?.[0]; if (e && art) (n.aufgaben[art] ??= zeile())[e]++; });
  return n;
}

export function lade(): Stand {
  try {
    let s = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Stand | V2 | V1 | null;
    if (s?.version === 3 && s.buch?.welten && s.laeufe && s.laden?.besitz) {
      // Läufe aus der Zeit vor der Bonusstrecke bekommen die zwei Bonusaufgaben dazu
      for (const w of WELT_IDS) { const l = s.laeufe[w]; if (l) while (l.ergebnisse.length < AUFGABEN) l.ergebnisse.push(null); }
      return s;
    }
    if (s?.version === 1 && Array.isArray(s.lauf?.ergebnisse) && s.buch?.aufgaben) {
      const b = neuesBuch(), a = s.buch;
      Object.assign(b, { tropfen: a.tropfen, spruenge: a.spruenge, kaestchen: a.kaestchen, hopp: a.hopp, wolken: a.wolken, aufgaben: a.aufgaben });
      b.welten.tinte = { runden: a.laeufe, sterne: a.meisteSterne, tropfen: a.meisteTropfen };
      s = { version: 2, ton: s.ton, laeufe: { tinte: s.lauf }, buch: b };
    }
    if (s?.version === 2 && s.buch?.welten && s.laeufe) {
      let b = s.buch;
      for (const w of WELT_IDS) { const l = s.laeufe[w]; if (l && Array.isArray(l.ergebnisse)) b = altInsBuch(b, w, l); }
      return { version: 3, ton: s.ton, laeufe: {}, buch: b, laden: neuerLaden() };
    }
  } catch { /* nichts Brauchbares gespeichert */ }
  return { version: 3, ton: true, laeufe: {}, buch: neuesBuch(), laden: neuerLaden() };
}
export function speichere(s: Stand) {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(s)); } catch { /* privater Modus: Spiel läuft ohne Speichern */ }
}
