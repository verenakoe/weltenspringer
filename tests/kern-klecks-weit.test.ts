import { it } from 'vitest';
import { chance, rohChance } from '../src/kern/core/aufgaben';
import { ANZAHL, pruefeViele } from './kern-hilfe';

it(`Klecksaufgabe weit: ${ANZAHL} Aufgaben, jede mit genau einer Lösung`, () =>
  pruefeViele((s) => rohChance('klecks', 'weit', s), (s) => chance('klecks', 'weit', s)), 120000);
