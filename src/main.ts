import { ort, setzeLage } from './lage';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/grandstander/latin-700.css';
import '@fontsource/grandstander/latin-800.css';
import './style.css';
import { f as zahl } from './kern/core/format';
import type { Aufgabe, Block } from './kern/core/typen';
import { h, knopf, svg } from './kern/ui/dom';
import { zeichneRaster } from './kern/ui/raster';
import { GRUPPEN, WAREN, angebotAm, heute, kaufAufgabe, preisHeute, rabattVon, type Ware } from './laden';
import { AUFGABEN, BODEN, BONUS, BONUS_AB, GEHEIM, LEVELS, RAEUME, RAUM_BREITE, TASTEN, TASTE_Y, WELT_IDS, aufgabenVon, raumBei, wahlBloecke, ziffernBloecke, type Bloecke, type Taste, type WeltId } from './level';
import { DT, neueFigur, schritt, type Ereignis, type Steuerung } from './physik';
import { Rechnung, WELTEN, aufgabeFuer, type Ergebnis } from './raum';
import { PRAEMIE, gesamtBuch, guthaben, hatBegonnen, kaufe, lade, mitLauf, neuerLauf, praemieVon, speichere, sterneGesamt, sterneVon, zeileVon, type Lauf } from './stand';
import { ton, tonAn } from './ton';
import { Maler, type Funke, type RaumBild, type Szene } from './zeichnen';

const stand = lade();
tonAn(stand.ton);
let welt: WeltId = WELT_IDS.find((w) => hatBegonnen(stand.laeufe[w]) && !stand.laeufe[w]!.fertig) ?? 'tinte';
let L = LEVELS[welt];
let lauf: Lauf = (stand.laeufe[welt] ??= neuerLauf(welt));

const leinwand = h('canvas', { 'aria-label': 'Spielfeld' });
const maler = new Maler(leinwand);
const heft = h('section', { class: 'heft-tafel', hidden: true });
const anzeige = h('div', { class: 'anzeige' });
const blende = h('div', { class: 'blende' });
const pad = h('div', { class: 'pad', 'aria-hidden': 'true' }, h('span', { class: 'pfeil l' }, pfeil()), h('span', { class: 'pfeil r' }, pfeil()));
const sprungKnopf = h('div', { class: 'sprung', 'aria-hidden': 'true' }, pfeil());
document.getElementById('app')!.append(leinwand, pad, sprungKnopf, anzeige, heft, blende);

function pfeil() { return svg('svg', { viewBox: '0 0 24 24' }, svg('path', { d: 'M15 4 7 12l8 8' })); }
const bild_ = (art: 'stern' | 'tropfen') => svg('svg', { viewBox: '0 0 24 24', class: 'bild ' + art }, svg('path', { d: art === 'stern' ? 'M12 2l3 6.6 7.1.8-5.3 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.9 9.4 9 8.6z' : 'M12 2c2 4.5 7 8 7 13a7 7 0 01-14 0c0-5 5-8.500 7-13z' }));

/* ---------- Zustand ---------- */

let figur = neueFigur(lauf.x, lauf.y);
let zeit = 0, kamera = figur.x, quetsch = 0, quetschTempo = 0;
let tropfen = new Set(lauf.tropfen), sterne = new Set(lauf.sterne);
/** Sekunden seit dem Lösen, 99 = schon lange. */
const raumFertig = (k: number) => aufgabenVon(k).every((a) => lauf.ergebnisse[a]);
const alleRaeume = () => Array.from({ length: RAEUME + 2 }, (_, k) => (raumFertig(k) ? 99 : null));
let geloest: (number | null)[] = alleRaeume();
const rechnungen = new Map<number, Rechnung>();
let raum = -1, gezeigt = false, meldung = '', lob = '', richtigBis = 0, spurIn = 0;
/** Nimmt Ziffern entgegen, solange im Laden gerechnet wird. */
let kaufTaste: ((t: Taste) => void) | null = null;
const stoss: number[] = Array(16).fill(0);
let gewackelt: number[] = L.kleckse.map(() => 9);
const funken: Funke[] = [];
let pause = true, jubel = false, ungespeichert = false;
const st: Steuerung = { links: false, rechts: false, sprung: false, sprungNeu: false };

function sichere() {
  lauf.tropfen = [...tropfen]; lauf.sterne = [...sterne];
  lauf.x = figur.sicherX; lauf.y = figur.sicherY;
  stand.laeufe[welt] = lauf; speichere(stand); ungespeichert = false;
}

function streue(x: number, y: number, n: number, art: Funke['art'], farben: string[], kraft = 5) {
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 6.28, k = kraft * (0.4 + Math.random() * 0.6);
    funken.push({ x, y, vx: Math.cos(w) * k, vy: Math.sin(w) * k - (art === 'staub' ? 0 : kraft * 0.5), t: 0, dauer: art === 'schnipsel' ? 2.2 : 0.45 + Math.random() * 0.3, g: art === 'staub' ? 0 : art === 'schnipsel' ? 7 : 16, farbe: farben[i % farben.length], art });
  }
}
const BUNT = ['#ff7352', '#ffac14', '#2fbd73', '#12abc4', '#3f7cf5', '#9258ee', '#f54d98'];

/* ---------- Rechenraum ---------- */

/** Die Aufgabe, die im Raum gerade dran ist: die erste ungelöste, sonst die letzte. */
function aktuelle(k: number): number {
  const alle = aufgabenVon(k);
  return alle.find((a) => !lauf.ergebnisse[a]) ?? alle[alle.length - 1];
}
function rechnung(k: number): Rechnung {
  const a = aktuelle(k);
  let r = rechnungen.get(a);
  if (!r) { r = new Rechnung(aufgabeFuer(welt, lauf.startwert, k, a - aufgabenVon(k)[0])); rechnungen.set(a, r); }
  return r;
}
/** Wo die Blöcke eines Raums hängen: zwölf Ziffernblöcke oder eine Wolke je Teilstrich. */
function bloecke(k: number): Bloecke {
  const w = rechnung(k).wolken;
  return w ? wahlBloecke(L.raeume[k], w.n) : ziffernBloecke(L.raeume[k]);
}
function bild(k: number): RaumBild {
  const r = rechnung(k), w = r.wolken;
  return { ...bloecke(k), wolken: w && { marken: w.marken, falsch: r.falsch, richtig: geloest[k] !== null || (k === raum && gezeigt) ? w.richtig : null } };
}
function skizze(s: NonNullable<Aufgabe['skizze']>) {
  const quadrat = s.oben === s.seite, b = quadrat ? 96 : 170, x = 60, y = 8, hoehe = 84;
  return svg('svg', { viewBox: '0 0 330 122', class: 'skizze', role: 'img', 'aria-label': `Skizze: ${s.oben} und ${s.seite}` },
    svg('path', { d: `M${x} ${y}V${y + hoehe}H${x + b}V${y}` + (s.offen ? '' : 'Z'), class: 'rand' }),
    s.offen ? svg('path', { d: `M${x} ${y}H${x + b}`, class: 'offen' }) : null,
    s.offen ? svg('text', { x: x + b / 2, y: y + 22 }, 'Mauer') : null,
    svg('text', { x: x + b / 2, y: y + hoehe + 24 }, s.oben), svg('text', { x: x + b + 10, y: y + hoehe / 2 + 7, class: 'links' }, s.seite));
}

function zeigeLoesung(bloecke: Block[]) {
  return h('div', { class: 'loesung' }, bloecke.map((b) => {
    if (b.art === 'text') return h('p', {}, b.text);
    if (b.art === 'rechnung') return h('p', { class: 'rechenzeile' }, b.vor ? b.vor + ' ' : '', `${b.links} = `, h('strong', {}, zahl(b.ergebnis)), b.einheit ? ' ' + b.einheit : '');
    return zeichneRaster(b.raster, { markiert: b.markiert, klein: true });
  }));
}

function maleHeft() {
  const sichtbar = raum >= 0 && (geloest[raum] === null || zeit < richtigBis);
  heft.hidden = !sichtbar;
  if (!sichtbar) return;
  const r = rechnung(raum), a = r.aufgabe, e = a.eingabe;
  // Über den Wolken steht der Zahlenstrahl, er muss frei bleiben
  const platz = (TASTE_Y - (r.wolken ? 1.75 : 0) - maler.oben) * maler.s - 16;
  heft.style.maxHeight = `${platz}px`;
  const reihen = (a.raster?.reihen ?? 0) + 1;
  heft.style.setProperty('--k', `${Math.max(20, Math.min(52, (platz - 96) / reihen))}px`);
  const art = WELTEN[welt].raeume[raum][0], name = WELTEN[welt].arten.find((x) => x[0] === art)![1];
  const ort = `Raum ${raum + 1} von ${RAEUME}, Aufgabe ${aktuelle(raum) - aufgabenVon(raum)[0] + 1} von 2`;
  const kopf = raum === GEHEIM ? `Versteckter Raum: ${name}` : raum === BONUS ? `Bonusraum, Aufgabe ${aktuelle(raum) - aufgabenVon(raum)[0] + 1} von 2: ${name}` : e.art === 'klecks' ? `${ort}: Welche Ziffern hat die Tinte verdeckt?` : `${ort}: ${name}`;
  if (geloest[raum] !== null) {
    heft.replaceChildren(h('p', { class: 'kopf' }, kopf), h('p', { class: 'gross gut' }, 'Richtig!'), h('p', { class: 'hinweis' }, raum === GEHEIM ? 'Ein Extrastern für dich. Durch den Strudel kommst du zurück.' : raum === BONUS ? 'Bonus geschafft! Durch den Strudel rechts kommst du zurück zum Ziel.' : 'Der Weg ist frei. Die Farbe ist zurück.'));
    return;
  }
  if (gezeigt) {
    heft.replaceChildren(h('p', { class: 'kopf' }, r.wolken ? 'Die richtige Wolke ist jetzt grün' : 'So geht der Rechenweg'), zeigeLoesung(a.loesung), knopf('Weiter', weiter, 'knopf'));
    return;
  }
  const teile: (Node | string)[] = [h('p', { class: 'kopf' }, kopf)];
  let hinweis: string;
  if (a.raster && e.art === 'klecks') {
    const k = e.kleckse;
    teile.push(zeichneRaster(a.raster, { kleckse: new Map(k.map((z, i) => [z, r.eingaben[i]])), gewaehlt: k[r.aktiv], tippe: (z) => { r.aktiv = k.indexOf(z); ton('block'); maleHeft(); } }));
    hinweis = 'Tippe auf eine Ziffer oder spring von unten dagegen. Der gelb umrandete Klecks bekommt sie. OK prüft.';
  } else if (r.wolken) {
    teile.push(...a.text.map((t) => h('p', { class: 'angabe' }, t)));
    hinweis = 'Tippe auf eine Wolke oder spring von unten dagegen. Gelb umrandet ist die Wolke über dir.';
  } else {
    const einheit = e.art === 'zahlen' ? e.felder[0].nach : undefined;
    const angabe = h('div', { class: 'angaben' }, a.text.map((t) => h('p', { class: 'angabe' + (a.text.join('').length < 22 ? ' riesig' : '') }, t)));
    teile.push(a.skizze ? h('div', { class: 'mitskizze' }, angabe, skizze(a.skizze)) : angabe,
      h('p', { class: 'eingabe' }, h('span', { class: 'zahlfeld' }, r.eingaben[0] ? zahl(Number(r.eingaben[0])) : '\u00a0'), einheit ? h('span', { class: 'einheit' }, einheit) : null));
    hinweis = 'Tippe auf die Ziffern oder spring von unten dagegen. OK prüft.' + (a.papier ? ' Papier ist erlaubt.' : '');
  }
  if (lob) teile.splice(1, 0, h('p', { class: 'lob', role: 'status' }, lob));
  teile.push(h('p', { class: 'hinweis' + (meldung ? ' wichtig' : ''), role: 'status' }, meldung || hinweis));
  heft.replaceChildren(...teile);
}

function loese(k: number, wie: 'richtig' | 'zeigen') {
  const e = rechnung(k).ergebnis(wie);
  lauf.ergebnisse[aktuelle(k)] = e;
  gezeigt = false; meldung = '';
  const fertig = raumFertig(k);
  if (fertig) geloest[k] = 0;
  lob = fertig ? '' : wie === 'richtig' ? `Richtig! ${PRAEMIE[e]} Tropfen für dich. Jetzt die zweite Aufgabe.` : 'Jetzt die zweite Aufgabe.';
  if (wie === 'richtig') { if (fertig) richtigBis = zeit + 2.2; ton('richtig'); streue(figur.x, figur.y - 3, fertig ? 46 : 18, 'schnipsel', BUNT, 9); } else ton('tor');
  sichere(); maleAnzeige(); maleHeft();
}
function weiter() { if (raum >= 0 && gezeigt) loese(raum, 'zeigen'); }

function taste(n: number) {
  if (raum < 0 || geloest[raum] !== null) return;
  stoss[n] = 0.001;
  const r = rechnung(raum);
  if (gezeigt) { if (!r.wolken && TASTEN[n] === 'ok') weiter(); return; }
  if (r.wolken && n >= r.wolken.n) return;
  const folge = r.wolken ? r.waehle(n) : r.druecke(TASTEN[n]);
  if (folge !== 'nichts') lob = '';
  ton(folge === 'nochmal' || folge === 'unvollstaendig' ? 'falsch' : 'block');
  if (folge === 'richtig') return loese(raum, 'richtig');
  if (folge === 'zeigen') { gezeigt = true; meldung = ''; }
  else if (folge === 'nochmal') meldung = r.wolken ? 'Das war nicht die richtige Wolke. Schau noch einmal genau, du hast einen zweiten Versuch.' : 'Das stimmt noch nicht. Rechne in Ruhe nach, du hast einen zweiten Versuch.';
  else if (folge === 'unvollstaendig') meldung = r.aufgabe.eingabe.art === 'klecks' ? 'Unter einem Klecks fehlt noch eine Ziffer.' : 'Gib zuerst eine Zahl ein.';
  else if (folge === 'eingabe') meldung = '';
  maleHeft();
}

/* ---------- Anzeige und Tafeln ---------- */

function maleAnzeige() {
  anzeige.replaceChildren(
    h('span', { class: 'wert' }, bild_('stern'), `${sterneVon(lauf)} von ${sterneGesamt(welt)}`),
    h('span', { class: 'wert' }, bild_('tropfen'), `${tropfen.size + praemieVon(lauf)}`),
    knopf('Welten', () => { sichere(); zeigeKarte(); }, 'klein'),
    knopf('Buch', () => zeigeBuch(), 'klein'),
  );
}
const minuten = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} min`;

function tafel(titel: string, ...inhalt: (Node | string | null)[]) {
  pause = true; st.links = st.rechts = st.sprung = false;
  blende.replaceChildren(h('div', { class: 'tafel' }, h('h1', {}, titel), ...inhalt));
  blende.classList.add('offen');
}
function zu() { kaufTaste = null; blende.classList.remove('offen'); blende.replaceChildren(); pause = false; }

/** Lädt eine Welt mit ihrem gespeicherten Durchgang. Ein fertiger Durchgang wandert ins Buch, dann beginnt ein neuer. */
function betrete(w: WeltId) {
  welt = w; L = LEVELS[w];
  let l = stand.laeufe[w];
  if (l?.fertig) { stand.buch = mitLauf(stand.buch, w, l); l = undefined; }
  lauf = l ?? neuerLauf(w);
  figur = neueFigur(lauf.x, lauf.y);
  tropfen = new Set(lauf.tropfen); sterne = new Set(lauf.sterne); geloest = alleRaeume();
  gewackelt = L.kleckse.map(() => 9);
  rechnungen.clear(); raum = -1; gezeigt = false; meldung = ''; lob = ''; richtigBis = 0; jubel = false; funken.length = 0;
  kamera = zielKamera();
  sichere(); maleAnzeige(); maleHeft();
}

function zeigeKarte() {
  const b = gesamtBuch(stand);
  const karten = WELT_IDS.map((w, i) => {
    const l = stand.laeufe[w], laeuft = hatBegonnen(l) && !l!.fertig, rekord = b.welten[w];
    const zustand = laeuft ? `Läuft: ${sterneVon(l!)} von ${sterneGesamt(w)} Sternen` : rekord.runden ? `Beste Runde: ${rekord.sterne} von ${sterneGesamt(w)} Sternen` : 'Noch nicht gespielt';
    return h('button', { type: 'button', class: `weltkarte ${w}`, onclick: () => { ton('tropfen'); if (w !== welt || lauf.fertig) betrete(w); zu(); } },
      h('span', { class: 'nr' }, `Welt ${i + 1}`), h('strong', {}, WELTEN[w].name), h('span', { class: 'stoff' }, WELTEN[w].stoff), h('span', { class: 'zustand' }, zustand));
  });
  tafel('Weltenspringer',
    h('div', { class: 'welten' }, karten),
    h('ul', { class: 'regeln' },
      h('li', {}, 'Links unten läufst du, rechts unten springst du. Lang drücken springt höher.'),
      h('li', {}, 'Fällst du hinunter, trägt dich eine Wolke zurück.'),
      h('li', {}, 'Im Rechenraum tippst du auf die Blöcke oder springst von unten dagegen. Papier ist erlaubt.'),
      h('li', {}, `Mit ${BONUS_AB} Sternen öffnet sich vor dem Ziel der Strudel zur Bonusstrecke mit schwereren Aufgaben.`),
      h('li', {}, 'Jede gelöste Aufgabe bringt Tropfen. Im Laden kaufst du damit Mäntel, Hüte und Spuren.')),
    h('div', { class: 'reihe' }, knopf(`Laden: ${zahl(guthaben(stand))} Tropfen`, zeigeLaden, 'knopf'), knopf('Statistikbuch', () => zeigeBuch(zeigeKarte), 'knopf zweit')));
}

function zeigeBuch(zurueck: () => void = zu) {
  const b = gesamtBuch(stand);
  const zeilen = WELT_IDS.flatMap((w) => [
    h('tr', { class: 'gruppe' }, h('th', { colspan: 6 }, WELTEN[w].name)),
    ...WELTEN[w].arten.map(([art, name]) => {
      const z = zeileVon(b, art), n = z.erster + z.zweiter + z.gezeigt;
      return h('tr', {}, h('th', {}, name), h('td', {}, n), h('td', {}, z.erster), h('td', {}, z.zweiter), h('td', {}, z.gezeigt), h('td', {}, n ? `${Math.round((100 * z.erster) / n)} %` : '–'));
    }),
  ]);
  const kauf = zeileVon(b, 'laden'), kaeufe = kauf.erster + kauf.zweiter + kauf.gezeigt;
  zeilen.push(h('tr', { class: 'gruppe' }, h('th', { colspan: 6 }, 'Laden')),
    h('tr', {}, h('th', {}, 'Rechnung beim Kauf'), h('td', {}, kaeufe), h('td', {}, kauf.erster), h('td', {}, kauf.zweiter), h('td', {}, kauf.gezeigt), h('td', {}, kaeufe ? `${Math.round((100 * kauf.erster) / kaeufe)} %` : '–')));
  const wert = (name: string, w: string | number) => h('div', { class: 'kennzahl' }, h('strong', {}, w), h('span', {}, name));
  let sicher = false;
  const neu = knopf(`Neue Runde: ${WELTEN[welt].name}`, () => {
    if (!sicher && !lauf.fertig) { sicher = true; neu.textContent = 'Wirklich? Diese Runde beginnt von vorn'; return; }
    neueRunde();
  }, 'knopf zweit');
  tafel('Statistikbuch',
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Aufgabenart', 'Aufgaben', '1. Versuch', '2. Versuch', 'Rechenweg gezeigt', 'Quote 1. Versuch'].map((t) => h('th', {}, t)))), h('tbody', {}, zeilen))),
    h('div', { class: 'kennzahlen' },
      WELT_IDS.map((w) => wert(`${WELTEN[w].name}: Sterne in der besten Runde, ${b.welten[w].runden} ${b.welten[w].runden === 1 ? 'fertige Runde' : 'fertige Runden'}`, `${b.welten[w].sterne} von ${sterneGesamt(w)}`)),
      wert('Tropfen verdient', zahl(b.tropfen)), wert('Tropfen im Beutel', zahl(guthaben(stand))), wert('Sprünge', zahl(b.spruenge)), wert('gelaufene Kästchen', zahl(Math.round(b.kaestchen))), wert('Wolkenfahrten', zahl(b.wolken))),
    h('div', { class: 'reihe' }, knopf('Zurück', zurueck, 'knopf'), zurueck === zu ? neu : null,
      knopf(stand.ton ? 'Ton aus' : 'Ton ein', () => { stand.ton = !stand.ton; tonAn(stand.ton); speichere(stand); zeigeBuch(zurueck); }, 'knopf zweit')));
}

function zeigeZiel() {
  const selbst = lauf.ergebnisse.filter((e) => e && e !== 'gezeigt').length, erster = lauf.ergebnisse.filter((e) => e === 'erster').length;
  const geheim = lauf.ergebnisse[GEHEIM];
  tafel(`${WELTEN[welt].name} geschafft!`,
    h('div', { class: 'kennzahlen' },
      h('div', { class: 'kennzahl' }, h('strong', {}, `${sterneVon(lauf)} von ${sterneGesamt(welt)}`), h('span', {}, 'Sterne')),
      h('div', { class: 'kennzahl' }, h('strong', {}, `${tropfen.size + praemieVon(lauf)}`), h('span', {}, `Tropfen: ${tropfen.size} von ${L.tropfen.length} am Weg, ${praemieVon(lauf)} fürs Rechnen`)),
      h('div', { class: 'kennzahl' }, h('strong', {}, `${selbst} von ${AUFGABEN}`), h('span', {}, `Aufgaben selbst gelöst, ${erster} beim 1. Versuch`)),
      h('div', { class: 'kennzahl' }, h('strong', {}, minuten(lauf.sekunden)), h('span', {}, `${lauf.spruenge} Sprünge, ${lauf.wolken} Wolkenfahrten`))),
    h('p', {}, geheim ? 'Du hast auch den versteckten Raum gefunden.' : 'Irgendwo in dieser Welt gibt es noch einen versteckten Raum mit einer Extra-Aufgabe.'),
    h('p', {}, geloest[BONUS] !== null ? 'Und die Bonusstrecke hast du auch geschafft.' : `Mit ${BONUS_AB} Sternen öffnet sich vor dem Ziel der Strudel zur Bonusstrecke.`),
    h('div', { class: 'reihe' }, knopf('Zu den Welten', zeigeKarte, 'knopf'), knopf('Laden', zeigeLaden, 'knopf zweit'), knopf('Neue Runde mit neuen Aufgaben', neueRunde, 'knopf zweit'), knopf('Statistikbuch', () => zeigeBuch(zeigeZiel), 'knopf zweit')));
}

/* ---------- Laden ---------- */

/** Kleines Bild der Figur mit dem, was sie gerade trägt. */
function vorschau(kleidung: { farbe: string; hut: string }, px = 110) {
  const c = h('canvas', { class: 'vorschau', width: px * 2, height: px * 2.4 }) as HTMLCanvasElement;
  const m = new Maler(c), g = px * 2 * 0.62;
  m.c.setTransform(g, 0, 0, g, px, px * 2.4 - 8);
  m.held({ figur: neueFigur(0, 0), t: 1, x: 0, y: 0, quetsch: 0, jubel: false, kleidung });
  return c;
}

function zeigeLaden() {
  kaufTaste = null;
  const beutel = guthaben(stand), ld = stand.laden, ang = angebotAm(heute());
  const gruppen = GRUPPEN.map(([art, titel, ohne]) => {
    const karte = (id: string, name: string, w?: Ware) => {
      const hat = !w || ld.besitz.includes(id), an = ld[art] === id;
      const bild = art === 'spur' ? h('span', { class: 'spurbild ' + (id || 'keine') }) : vorschau({ farbe: art === 'farbe' ? id : ld.farbe, hut: art === 'hut' ? id : ld.hut }, 54);
      const tun = an ? h('span', { class: 'traegt' }, 'Trägst du')
        : hat ? knopf('Anziehen', () => { ld[art] = id; speichere(stand); ton('tropfen'); zeigeLaden(); }, 'klein')
        : beutel >= preisHeute(w, ang) ? knopf('Kaufen', () => zeigeKauf(w), 'klein kauf')
        : h('span', { class: 'fehlt' }, `Es fehlen ${zahl(preisHeute(w, ang) - beutel)}`);
      const billig = w && !hat && rabattVon(w, ang) ? h('span', { class: 'angebot' }, `Heute ${rabattVon(w, ang)} billiger`) : null;
      return h('div', { class: 'ware' + (an ? ' an' : '') }, bild, h('strong', {}, name), h('span', { class: 'preis' }, w && !hat ? [bild_('tropfen'), zahl(w.preis)] : hat && w ? 'Gehört dir' : 'Immer dabei'), billig, tun);
    };
    return h('section', {}, h('h2', {}, titel), h('div', { class: 'waren' }, karte('', ohne), ...WAREN.filter((w) => w.art === art).map((w) => karte(w.id, w.name, w))));
  });
  tafel('Laden',
    h('p', { class: 'beutel' }, bild_('tropfen'), `Im Beutel: ${zahl(beutel)} Tropfen`),
    h('p', {}, `Tropfen liegen am Weg. Jede gelöste Aufgabe bringt ${PRAEMIE.erster} Tropfen, beim 2. Versuch ${PRAEMIE.zweiter}. Wer kauft, rechnet selbst aus, was übrig bleibt. Jeden Tag ist etwas anderes billiger.`),
    ...gruppen,
    h('div', { class: 'reihe' }, knopf('Zurück', zeigeKarte, 'knopf')));
}

function zeigeKauf(w: Ware) {
  const ang = angebotAm(heute()), beutel = guthaben(stand);
  // Was er sich zusätzlich noch leisten kann
  const moeglich = WAREN.filter((o) => o.id !== w.id && !stand.laden.besitz.includes(o.id) && preisHeute(w, ang) + preisHeute(o, ang) <= beutel);
  let dazu: Ware | null = null, eingabe = '', versuche = 0, hinweis = '';
  const male = () => {
    const waren = dazu ? [w, dazu] : [w], a = kaufAufgabe(beutel, waren, ang);
    if (!a) return zeigeLaden();
    const soll = (a.antwort as { werte: { wert: number }[] }).werte[0].wert;
    const an = (art: 'farbe' | 'hut') => waren.find((x) => x.art === art)?.id ?? stand.laden[art];
    tafel(dazu ? 'Zwei Dinge kaufen' : `${w.name} kaufen`,
      h('div', { class: 'kaufkopf' }, vorschau({ farbe: an('farbe'), hut: an('hut') }, 70),
        h('div', { class: 'angaben' }, a.text.map((t) => h('p', { class: 'angabe' }, t)),
          h('p', { class: 'eingabe' }, h('span', { class: 'zahlfeld' }, eingabe ? zahl(Number(eingabe)) : '\u00a0'), h('span', { class: 'einheit' }, 'Tropfen')))),
      moeglich.length ? h('div', { class: 'dazu' }, h('span', {}, 'Gleich noch etwas dazu?'),
        moeglich.map((o) => knopf(o.name, () => { dazu = dazu === o ? null : o; eingabe = ''; versuche = 0; hinweis = ''; ton('block'); male(); }, 'klein' + (dazu === o ? ' gewaehlt' : '')))) : null,
      versuche >= 2 ? zeigeLoesung(a.loesung) : null,
      h('p', { class: 'hinweis' + (hinweis ? ' wichtig' : ''), role: 'status' }, hinweis || 'Rechne aus, was dir bleibt. Papier ist erlaubt.'),
      h('div', { class: 'ziffern' }, TASTEN.map((t) => knopf(t === 'weg' ? '⌫' : t === 'ok' ? 'OK' : t, () => druecke(t), 'ztaste' + (t === 'ok' ? ' ok' : t === 'weg' ? ' weg' : '')))),
      h('div', { class: 'reihe' }, knopf('Doch nicht kaufen', zeigeLaden, 'knopf zweit')));
    kaufTaste = druecke;
    function druecke(t: Taste) {
      if (t === 'weg') { eingabe = eingabe.slice(0, -1); hinweis = ''; }
      else if (t !== 'ok') { if (eingabe.length < 5) eingabe = (eingabe === '0' ? '' : eingabe) + t; hinweis = ''; }
      else if (!eingabe) hinweis = 'Gib zuerst eine Zahl ein.';
      else if (Number(eingabe) === soll) {
        const wie: Ergebnis = versuche === 0 ? 'erster' : versuche === 1 ? 'zweiter' : 'gezeigt';
        kaufe(stand, waren.map((x) => x.id), beutel - soll, wie);
        for (const x of waren) stand.laden[x.art] = x.id;
        speichere(stand); ton('richtig'); return zeigeLaden();
      } else {
        versuche++; eingabe = ''; ton('falsch');
        hinweis = versuche === 1 ? 'Das stimmt noch nicht. Rechne in Ruhe nach.' : 'So geht der Rechenweg. Tippe das Ergebnis ein, dann gehört es dir.';
      }
      if (t !== 'ok') ton('block');
      male();
    }
  };
  male();
}

function neueRunde() {
  stand.buch = mitLauf(stand.buch, welt, lauf);
  delete stand.laeufe[welt];
  betrete(welt); zu();
}

/* ---------- Ablauf ---------- */

function ereignis(e: Ereignis) {
  switch (e.art) {
    case 'sprung': lauf.spruenge++; quetschTempo = -3.2; ton('sprung'); streue(figur.x, figur.y, 4, 'staub', ['#fff'], 1.2); break;
    case 'landung': if (e.wucht > 5) { quetschTempo = Math.min(4.5, e.wucht * 0.26); streue(figur.x, figur.y, 5, 'staub', ['#fff'], 1.6); } break;
    case 'hopp': lauf.hopp++; gewackelt[e.i] = 0; quetschTempo = -4.5; ton('hopp'); streue(figur.x, figur.y, 10, 'punkt', ['#fff', '#ffe07a'], 5); break;
    case 'stoss': taste(e.taste); break;
    case 'wolke': lauf.wolken++; ton('wolke'); streue(figur.x, 12, 14, 'punkt', welt === 'tinte' ? ['#5a49e0', '#a99cff'] : ['#fff', '#dfe9ff'], 6); break;
    case 'abgesetzt': break;
  }
}

const bonusOffen = () => sterneVon(lauf) >= BONUS_AB;

function springeZu(x: number, y: number) {
  streue(figur.x, figur.y - 0.7, 18, 'punkt', ['#f5a30a', '#ffe07a'], 5);
  figur = neueFigur(x, y); ton('tor');
  kamera = zielKamera();
  streue(x, y - 0.7, 18, 'punkt', ['#f5a30a', '#ffe07a'], 5);
}

function zielKamera() {
  const halb = maler.breite / 2, k = raumBei(L, figur.x);
  if (k === GEHEIM || k === BONUS) return L.raeume[k] + RAUM_BREITE / 2;
  if (figur.x >= L.bonus.von) return Math.max(L.bonus.von + halb, Math.min(L.bonus.bis - halb, figur.x + figur.blick * 1.6));
  if (k >= 0 && geloest[k] === null) return L.raeume[k] + RAUM_BREITE / 2;
  return Math.max(halb, Math.min(L.ende - halb, figur.x + figur.blick * 1.6));
}

function tick() {
  zeit += DT; lauf.sekunden += DT;
  const vorher = figur.x;
  schritt(L, figur, st, zeit, geloest.map((g) => g !== null), ereignis, bloecke);
  st.sprungNeu = false;
  if (!figur.wolke) lauf.kaestchen += Math.abs(figur.x - vorher);
  spurIn -= DT;
  if (stand.laden.spur && spurIn <= 0 && !figur.wolke && Math.abs(figur.x - vorher) > 0.03) {
    spurIn = 0.07;
    const sp = stand.laden.spur, hx = figur.x - figur.blick * 0.35, hy = figur.y - 0.35;
    if (sp === 'sterne') streue(hx, hy, 1, 'punkt', ['#ffd21f', '#fff3a8'], 1.6);
    else if (sp === 'blasen') streue(hx, hy, 1, 'staub', ['#9be4f2', '#ffffff'], 1.4);
    else streue(hx, hy, 1, 'schnipsel', BUNT, 2.2);
  }

  const mx = figur.x, my = figur.y - 0.65;
  L.tropfen.forEach((p, i) => { if (!tropfen.has(i) && Math.hypot(p.x - mx, p.y - my) < 0.85) { tropfen.add(i); ton('tropfen'); streue(p.x, p.y, 6, 'punkt', ['#fff', '#12abc4', '#f54d98'], 3.5); ungespeichert = true; maleAnzeige(); } });
  L.sterne.forEach((p, i) => { if (!sterne.has(i) && Math.hypot(p.x - mx, p.y - my) < 0.95) { sterne.add(i); ton('stern'); streue(p.x, p.y, 22, 'punkt', ['#ffd21f', '#fff3a8', '#fff'], 7); lauf.sterne = [...sterne]; ungespeichert = true; maleAnzeige(); } });

  if (figur.boden && geloest[GEHEIM] === null && Math.hypot(L.tor.x - figur.x, L.tor.y - figur.y) < 0.8) springeZu(L.raeume[GEHEIM] + 5.5, BODEN);
  if (figur.boden && Math.abs(L.raeume[GEHEIM] + 1.9 - figur.x) < 0.5 && figur.y === BODEN) springeZu(L.torZurueck.x, L.torZurueck.y);

  // Bonusstrecke: hinein ab genug Sternen, zurück durch den Strudel im Bonusraum
  const bo = L.bonus;
  if (figur.boden && bonusOffen() && geloest[BONUS] === null && Math.hypot(bo.tor.x - figur.x, bo.tor.y - figur.y) < 0.8) springeZu(bo.start.x, bo.start.y);
  if (figur.boden && Math.abs(bo.zurueck.x - figur.x) < 0.5 && figur.y === BODEN) springeZu(bo.tor.x + 3, BODEN);

  const k = raumBei(L, figur.x);
  if (k !== raum) { raum = k; gezeigt = false; meldung = ''; maleHeft(); }
  if (richtigBis && zeit >= richtigBis) { richtigBis = 0; maleHeft(); }
  if (!jubel && figur.boden && figur.x > L.ziel + 0.2 && figur.x < L.ende) {
    jubel = true; lauf.fertig = true; ton('ziel'); sichere();
    for (let i = 0; i < 5; i++) streue(L.ziel + 1.5, BODEN - 4 - i, 26, 'schnipsel', BUNT, 11);
    setTimeout(zeigeZiel, 2600);
  }
  if (jubel) { st.links = st.rechts = false; }
}

function bewege(dt: number) {
  for (let i = 0; i < geloest.length; i++) if (geloest[i] !== null && geloest[i]! < 90) geloest[i]! += dt;
  for (let i = 0; i < stoss.length; i++) if (stoss[i] > 0) { stoss[i] += dt * 5; if (stoss[i] >= 1) stoss[i] = 0; }
  for (let i = 0; i < gewackelt.length; i++) gewackelt[i] += dt;
  quetschTempo += (-quetsch * 260 - quetschTempo * 17) * dt; quetsch += quetschTempo * dt;
  quetsch = Math.max(-0.3, Math.min(0.32, quetsch));
  for (let i = funken.length - 1; i >= 0; i--) {
    const p = funken[i];
    p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.art === 'schnipsel') { p.vx *= 1 - 1.5 * dt; p.vy = Math.min(p.vy, 3.5); }
    if (p.t >= p.dauer) funken.splice(i, 1);
  }
  kamera += (zielKamera() - kamera) * Math.min(1, dt * (raum >= 0 ? 6 : 4.2));
}

let zuletzt = 0, rest = 0, sicherIn = 0;
function bildlauf(jetzt: number) {
  const dt = Math.min(0.1, (jetzt - zuletzt) / 1000 || 0);
  zuletzt = jetzt;
  if (!pause) {
    rest += dt;
    while (rest >= DT) { tick(); rest -= DT; }
    sicherIn -= dt;
    if (ungespeichert && sicherIn <= 0 && figur.boden) { sichere(); sicherIn = 3; }
  }
  bewege(dt);
  const z: Szene = { welt, bild, l: L, t: zeit, figur, x: figur.x, y: figur.y, quetsch, geloest, raum, tropfen, sterne, stoss, gewackelt, funken, jubel, kleidung: stand.laden, bonusOffen: bonusOffen() };
  maler.zeichne(z, kamera);
  requestAnimationFrame(bildlauf);
}

/* ---------- Eingabe ---------- */

const zeiger = new Map<number, 'pad' | 'sprung'>();
function padRichtung(ev: PointerEvent) {
  const rechts = ort(ev).x > pad.offsetLeft + pad.offsetWidth / 2;
  st.links = !rechts; st.rechts = rechts;
  pad.dataset.an = rechts ? 'r' : 'l';
}
function runter(ev: PointerEvent) {
  if (pause) return;
  ev.preventDefault();
  const o = ort(ev);
  // Ein Tipp auf einen Block oder eine Wolke zählt wie ein Sprung dagegen
  if (raum >= 0 && geloest[raum] === null) {
    const wx = kamera - maler.breite / 2 + o.x / maler.s, wy = maler.oben + o.y / maler.s;
    const bl = bloecke(raum), wolken = !!rechnung(raum).wolken;
    // Am Handy sind die Blöcke klein: Die Lücke dazwischen zählt zum näheren Block
    const rand = Math.min(0.5, 14 / maler.s);
    if (wy > TASTE_Y - (wolken ? 1.7 : rand) && wy < TASTE_Y + 1 + rand) {
      const luft = bl.x.length > 1 ? (bl.x[1] - bl.x[0] - bl.b) / 2 : 0.02;
      const n = bl.x.findIndex((x) => wx >= x - luft && wx <= x + bl.b + luft);
      if (n >= 0) return taste(n);
    }
  }
  // Großzügige Zone links unten, alles andere springt
  if (o.x < pad.offsetLeft + pad.offsetWidth + 24 && o.y > pad.offsetTop - 40) { zeiger.set(ev.pointerId, 'pad'); padRichtung(ev); return; }
  zeiger.set(ev.pointerId, 'sprung'); st.sprung = true; st.sprungNeu = true; sprungKnopf.dataset.an = '1';
}
function ziehe(ev: PointerEvent) { if (zeiger.get(ev.pointerId) === 'pad') padRichtung(ev); }
function hoch(ev: PointerEvent) {
  const art = zeiger.get(ev.pointerId);
  zeiger.delete(ev.pointerId);
  const rest = [...zeiger.values()];
  if (art === 'pad' && !rest.includes('pad')) { st.links = st.rechts = false; delete pad.dataset.an; }
  if (art === 'sprung' && !rest.includes('sprung')) { st.sprung = false; delete sprungKnopf.dataset.an; }
}
for (const el of [leinwand, pad, sprungKnopf] as HTMLElement[]) el.addEventListener('pointerdown', runter);
addEventListener('pointermove', ziehe);
addEventListener('pointerup', hoch); addEventListener('pointercancel', hoch);
for (const art of ['contextmenu', 'gesturestart', 'dblclick'] as const) document.addEventListener(art, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!(e.target as Element).closest?.('.tafel')) e.preventDefault(); }, { passive: false });

const TASTATUR: Record<string, 'links' | 'rechts' | 'sprung'> = { ArrowLeft: 'links', a: 'links', ArrowRight: 'rechts', d: 'rechts', ArrowUp: 'sprung', w: 'sprung', ' ': 'sprung' };
addEventListener('keydown', (e) => {
  const k = TASTATUR[e.key];
  if (kaufTaste) {
    if (/^\d$/.test(e.key)) kaufTaste(e.key as Taste); else if (e.key === 'Backspace') kaufTaste('weg'); else if (e.key === 'Enter') { e.preventDefault(); kaufTaste('ok'); }
    return;
  }
  if (pause) return;
  if (k) { e.preventDefault(); if (k === 'sprung' && !e.repeat) st.sprungNeu = true; st[k] = true; }
  else if (/^\d$/.test(e.key)) taste(Number(e.key));
  else if (e.key === 'Backspace') taste(10);
  else if (e.key === 'Enter') taste(11);
});
addEventListener('keyup', (e) => { const k = TASTATUR[e.key]; if (k) st[k] = false; });
addEventListener('blur', () => { st.links = st.rechts = st.sprung = false; zeiger.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { sichere(); st.links = st.rechts = st.sprung = false; } });
addEventListener('pagehide', sichere);
const passeAn = () => { setzeLage(); maler.passeAn(); kamera = zielKamera(); maleHeft(); };
addEventListener('resize', passeAn);
matchMedia('(orientation: portrait)').addEventListener('change', passeAn);

passeAn(); maleAnzeige(); zeigeKarte();
void Promise.all([document.fonts.load('700 40px Andika'), document.fonts.load('800 40px Grandstander')]).catch(() => undefined);
requestAnimationFrame(bildlauf);

if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
// Für Tests im Browser
if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { spiel: { get figur() { return figur; }, get lauf() { return lauf; }, get L() { return L; }, get welt() { return welt; }, rechnung, bloecke, springeZu, taste, betrete, stand, zeigeLaden, guthaben: () => guthaben(stand), zuPixel: (wx: number) => ({ x: (wx - kamera + maler.breite / 2) * maler.s, y: (TASTE_Y + 0.5 - maler.oben) * maler.s }) } });
