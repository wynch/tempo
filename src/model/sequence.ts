// A circuit as a list of phases, and the level that makes its strength work harder or easier. Pure.
// Older circuits are one repeated block plus closing steps; `blocksOf` reads both shapes.

import type { Block, Sequence } from './types.ts';

export function blocksOf(seq: Sequence): Block[] {
  if (seq.blocks?.length) return seq.blocks;
  const out: Block[] = [{ name: '', rounds: seq.rounds, steps: seq.steps, hard: true }];
  if (seq.after?.length) out.push({ name: '', rounds: 1, steps: seq.after });
  return out;
}
/** A circuit made of phases. */
export const phases = (blocks: Block[]): Sequence => ({ rounds: 1, steps: [], blocks });
/** The length of a circuit, in seconds. */
export const sequenceSeconds = (seq: Sequence): number =>
  blocksOf(seq).reduce((a, b) => a + b.rounds * b.steps.reduce((x, s) => x + s.seconds, 0), 0);

/** Easier to harder variations of the same work. A level change moves along these before it changes the time. */
export const LADDERS: string[][] = [
  ['Knee push-ups', 'Push-ups', 'Negativa push-ups'],
  ['Pike push-ups', 'Wall handstand'],
  ['Cocorinha squat', 'Jump squats'],
  ['Ginga', 'Low ginga'],
  ['Plank', 'Hollow hold'],
  ['Prone arm lifts', 'Superman'],
  ['Reverse plank', 'Ponte'],
];
export const MIN_LEVEL = -3, MAX_LEVEL = 9;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** The circuit as played at a level. Only the work steps of strength phases change, one variable at a time:
 *  each level up adds 5 seconds, and every third level switches to the harder variation and returns to the base time.
 *  Each level down takes the easier variation, or 5 seconds off where there is none. */
export function leveled(seq: Sequence, level: number): Sequence {
  if (!level) return seq;
  const tiers = level > 0 ? Math.floor(level / 3) : level, extra = level > 0 ? level % 3 : 0, per = level > 0 ? 3 : 1;
  return phases(blocksOf(seq).map(b => (!b.hard ? b : {
    ...b, steps: b.steps.map(s => {
      if (s.rest || s.breathe) return s;
      const ladder = LADDERS.find(l => l.includes(s.name));
      let name = s.name, moved = 0;
      if (ladder) { const i = ladder.indexOf(name), j = clamp(i + tiers, 0, ladder.length - 1); moved = j - i; name = ladder[j]!; }
      return { ...s, name, seconds: clamp(s.seconds + 5 * (extra + (tiers - moved) * per), 20, 75) };
    }),
  })));
}
