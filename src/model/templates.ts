// Ready-made activities to start from: capoeira and general training. Pure data; the editor turns one into a draft.

import type { ColorKey, Sequence } from './types.ts';

export interface Template {
  key: string;
  name: string;
  short?: string;
  color: ColorKey;
  /** session: done or not. circuit: timed steps. event: a date. */
  kind: 'session' | 'circuit' | 'event';
  minutes?: number;
  sequence?: Sequence;
  rhythm: 'daily' | 'days' | 'week' | 'none';
  weekdays?: number[];
  target?: number;
  part?: string;
  optional?: boolean;
}

const rest = (seconds: number) => ({ name: 'Rest', seconds, rest: true });

export const TEMPLATES: Template[] = [
  { key: 'class', name: 'Capoeira class', short: 'Class', color: 'amber', kind: 'session', minutes: 90, rhythm: 'days', weekdays: [1, 3], part: 'evening' },
  { key: 'roda', name: 'Roda', color: 'rose', kind: 'session', minutes: 120, rhythm: 'days', weekdays: [5], part: 'afternoon', optional: true },
  { key: 'drill', name: 'Movement drill', short: 'Drill', color: 'teal', kind: 'circuit', rhythm: 'week', target: 2,
    sequence: { rounds: 3,
      steps: [{ name: 'Ginga', seconds: 60 }, { name: 'Meia lua de frente', seconds: 40 }, { name: 'Queixada', seconds: 40 },
              { name: 'Armada', seconds: 40 }, { name: 'Esquiva and rolê', seconds: 40 }, rest(30)],
      after: [{ name: 'Negativa and stretch', seconds: 120 }] } },
  { key: 'floreio', name: 'Floreio', color: 'green', kind: 'circuit', rhythm: 'week', target: 1,
    sequence: { rounds: 3,
      steps: [{ name: 'Aú', seconds: 40 }, rest(20), { name: 'Queda de rins', seconds: 30 }, rest(20), { name: 'Ponte', seconds: 30 }, rest(30)] } },
  { key: 'music', name: 'Music practice', short: 'Music', color: 'violet', kind: 'circuit', rhythm: 'week', target: 3,
    sequence: { rounds: 1,
      steps: [{ name: 'Berimbau: Angola', seconds: 180 }, { name: 'Berimbau: São Bento Grande', seconds: 180 },
              { name: 'Pandeiro', seconds: 120 }, { name: 'Songs', seconds: 180 }] } },
  { key: 'strength', name: 'Strength circuit', short: 'Gym', color: 'indigo', kind: 'circuit', rhythm: 'days', weekdays: [0, 4], part: 'morning',
    sequence: { rounds: 3,
      steps: [{ name: 'Push-ups', seconds: 40 }, rest(20), { name: 'Squats', seconds: 40 }, rest(20), { name: 'Plank', seconds: 40 }, rest(20)],
      after: [{ name: 'Stretch', seconds: 120 }] } },
  { key: 'tabata', name: 'Tabata', color: 'brown', kind: 'circuit', rhythm: 'none',
    sequence: { rounds: 8, steps: [{ name: 'Work', seconds: 20 }, rest(10)] } },
  { key: 'run', name: 'Run', color: 'slate', kind: 'session', minutes: 40, rhythm: 'week', target: 2 },
  { key: 'mobility', name: 'Mobility', color: 'green', kind: 'session', minutes: 10, rhythm: 'daily', part: 'evening', optional: true },
  { key: 'workshop', name: 'Workshop', color: 'brown', kind: 'event', minutes: 240, rhythm: 'none' },
  { key: 'batizado', name: 'Batizado', color: 'rose', kind: 'event', minutes: 300, rhythm: 'none' },
  { key: 'race', name: 'Race', color: 'slate', kind: 'event', rhythm: 'none' },
];

export const template = (key: string): Template => TEMPLATES.find(t => t.key === key)!;
/** The length of a circuit, in seconds. */
export const sequenceSeconds = (s: Sequence): number =>
  s.rounds * s.steps.reduce((a, x) => a + x.seconds, 0) + (s.after ?? []).reduce((a, x) => a + x.seconds, 0);
