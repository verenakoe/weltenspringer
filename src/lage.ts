/**
 * Querformat: Eine Webseite kann das Drehen nicht überall erzwingen (iPhone).
 * Hält jemand ein Touch-Gerät hochkant, wird das Spiel deshalb selbst um 90°
 * gedreht gezeichnet. Alle Maße und Zeigerpositionen laufen über dieses Modul.
 */
const hochkant = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait) and (pointer: coarse)') : null;

export const gedreht = () => !!hochkant?.matches;
/** Breite und Höhe des Spiels in CSS-Pixeln, immer quer. */
export const bildB = () => (gedreht() ? innerHeight : innerWidth);
export const bildH = () => (gedreht() ? innerWidth : innerHeight);

/** Zeigerposition im Koordinatensystem des Spiels. */
export const ort = (ev: { clientX: number; clientY: number }) =>
  umgerechnet(ev.clientX, ev.clientY, gedreht(), innerWidth);

export const umgerechnet = (x: number, y: number, dreh: boolean, schirmB: number) =>
  dreh ? { x: y, y: schirmB - x } : { x, y };

/** Überträgt Lage und Größe ins Stylesheet. */
export function setzeLage() {
  const w = bildB(), h = bildH(), k = document.documentElement;
  k.style.setProperty('--bb', `${w}px`);
  k.style.setProperty('--bh', `${h}px`);
  k.style.setProperty('--vw', `${w / 100}px`);
  k.classList.toggle('gedreht', gedreht());
  k.classList.toggle('b760', w <= 760);
  k.classList.toggle('b700', w <= 700);
  k.classList.toggle('h480', h <= 480);
}
