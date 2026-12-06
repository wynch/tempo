// Complete weeks of home workouts built from the exercise library. Adding a program creates its circuits as
// ordinary activities. The sessions follow what the literature supports (checked 2026-12-06, see AGENTS.md):
//  - fast and skilful work first, while fresh; strength next; a short finisher; a short calm end
//  - strength in pairs of exercises for different muscle groups, alternated, so a muscle gets 60 to 90 seconds
//    before it works again while the session never stops
//  - what counts over a week is the hard sets per muscle group (at least four), not how many days it is trained
//  - a little stretching on most days rather than a lot on one
//  - breathing steps for pacing and calm between blocks and at the end

import { phases } from './sequence.ts';
import type { Template } from './templates.ts';
import type { Block, Step } from './types.ts';

export interface Program {
  key: string;
  name: string;
  about: string;
  workouts: Template[];
}

const w = (name: string, seconds = 40): Step => ({ name, seconds });
const change = (seconds = 15): Step => ({ name: 'Change', seconds, rest: true });
const breathe = (seconds: number, name = 'Breathe'): Step => ({ name, seconds, breathe: true });

const arrive: Block = { name: 'Arrive', rounds: 1, steps: [breathe(45)] };
const warmUp: Block = { name: 'Warm-up', rounds: 1, steps: [w('Ginga', 60), w('Hip circles', 30), w('Shoulder circles', 30), w('Cocorinha squat', 30), w('Rolê', 30)] };
/** Two fast moves, 20 seconds sharp each, with easy ginga between: quality, not fatigue. */
const skill = (a: string, b: string): Block => ({ name: 'Skill', rounds: 2, steps: [w(a, 20), w('Ginga', 30), w(b, 20), w('Ginga', 30)] });
/** Two exercises for different muscle groups, alternated: 70 seconds pass before the same muscle works again. */
const pair = (n: number, a: string, b: string): Block => ({ name: 'Strength ' + n, rounds: 3, hard: true, steps: [w(a), change(), w(b), change()] });
const between: Block = { name: 'Breathe', rounds: 1, steps: [breathe(45, 'Deep squat hold')] };
const finisher = (name: string): Block => ({ name: 'Finisher', rounds: 2, steps: [w(name, 30), change()] });
const down = (a: string, b: string): Block => ({ name: 'Down', rounds: 1, steps: [w(a, 45), w(b, 45), breathe(60)] });

const session = (key: string, name: string, short: string, color: Template['color'], weekdays: number[], blocks: Block[]): Template =>
  ({ key, name, short, color, kind: 'circuit', rhythm: 'days', weekdays, sequence: phases(blocks) });
const full = (skillA: string, skillB: string, p1: [string, string], p2: [string, string], finish: string, stretch: [string, string]): Block[] =>
  [arrive, warmUp, skill(skillA, skillB), pair(1, ...p1), between, pair(2, ...p2), finisher(finish), down(...stretch)];
/** A few minutes on the days without a session: range of motion grows with how often, more than with how long. */
const mobility = (key: string, weekdays: number[]): Template => ({
  ...session(key, 'Mobility minutes', 'Mob.', 'slate', weekdays, [
    { name: 'Loosen', rounds: 1, steps: [w('Wrist warm-up', 30), w('Hip circles', 40), w('Shoulder circles', 30)] },
    { name: 'Hold', rounds: 1, steps: [breathe(50, 'Deep squat hold'), w('Forward fold', 50), w('Spinal twist', 50)] },
  ]), optional: true,
});

export const PROGRAMS: Program[] = [
  {
    key: 'three', name: 'Three days at home',
    about: 'Monday, Wednesday, Friday: three full-body sessions of about 23 minutes. Kicks first while you are fresh, then two pairs of strength exercises, a short flow, and a calm end. Nine hard sets a week for legs, arms, back and core. A few optional minutes of mobility on the other days.',
    workouts: [
      session('three-a', 'Full body A', 'Body A', 'indigo', [0], full('Meia lua de frente', 'Queixada', ['Cocorinha squat', 'Push-ups'], ['Superman', 'Plank'], 'Ginga with kicks', ['Forward fold', 'Spinal twist'])),
      session('three-b', 'Full body B', 'Body B', 'amber', [2], full('Armada', 'Aú', ['Esquiva lunges', 'Pike push-ups'], ['Reverse plank', 'Hollow hold'], 'Free flow', ['Hip circles', 'Forward fold'])),
      session('three-c', 'Full body C', 'Body C', 'rose', [4], full('Martelo', 'Bênção', ['Jump squats', 'Queda de rins'], ['Prone arm lifts', 'Negativa to rolê'], 'Free flow', ['Deep squat hold', 'Spinal twist'])),
      mobility('three-mob', [1, 3, 5, 6]),
    ],
  },
  {
    key: 'week', name: 'The full week',
    about: 'Six sessions of about 23 minutes. Legs with arms on Monday and Thursday, core with back on Tuesday and Friday, kicks and flow on Wednesday and Saturday. Twelve or more hard sets a week for each muscle group, a short stretch at the end of every session, and optional mobility on Sunday.',
    workouts: [
      session('week-la1', 'Legs and arms', 'L+A', 'indigo', [0], full('Bênção', 'Queixada', ['Cocorinha squat', 'Push-ups'], ['Esquiva lunges', 'Queda de rins'], 'Ginga with kicks', ['Deep squat hold', 'Forward fold'])),
      session('week-cb1', 'Core and back', 'C+B', 'teal', [1], full('Aú', 'Meia lua de frente', ['Plank', 'Superman'], ['Negativa to rolê', 'Reverse plank'], 'Free flow', ['Spinal twist', 'Forward fold'])),
      session('week-k1', 'Kicks and hips', 'Kicks', 'rose', [2], full('Armada', 'Martelo', ['Low ginga', 'Side plank'], ['Esquiva lateral', 'Reverse plank'], 'Ginga with kicks', ['Hip circles', 'Forward fold'])),
      session('week-la2', 'Legs and arms, second', 'L+A 2', 'violet', [3], full('Aú', 'Bênção', ['Jump squats', 'Pike push-ups'], ['Negativa hold', 'Knee push-ups'], 'Free flow', ['Deep squat hold', 'Spinal twist'])),
      session('week-cb2', 'Core and back, second', 'C+B 2', 'green', [4], full('Queixada', 'Rolê', ['Hollow hold', 'Prone arm lifts'], ['Side plank', 'Ponte'], 'Ginga with kicks', ['Spinal twist', 'Hip circles'])),
      session('week-flow', 'Flow', 'Flow', 'amber', [5], [arrive, warmUp, skill('Meia lua de frente', 'Armada'), skill('Martelo', 'Aú'),
        { name: 'Flow', rounds: 4, steps: [w('Free flow', 60), w('Ginga', 30)] }, pair(1, 'Esquiva lunges', 'Negativa to rolê'), down('Forward fold', 'Spinal twist')]),
      mobility('week-mob', [6]),
    ],
  },
];
