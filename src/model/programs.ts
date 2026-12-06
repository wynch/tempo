// Complete weeks of home workouts built from the exercise library. A program is a set of circuits, each on
// its weekdays, that together reach every muscle group. Adding one creates its circuits as ordinary activities.

import type { Template } from './templates.ts';

export interface Program {
  key: string;
  name: string;
  about: string;
  workouts: Template[];
}

const rest = (seconds: number) => ({ name: 'Rest', seconds, rest: true });
const w = (name: string, seconds = 40) => ({ name, seconds });
const circuit = (key: string, name: string, short: string, color: Template['color'], weekdays: number[], sequence: NonNullable<Template['sequence']>): Template =>
  ({ key, name, short, color, kind: 'circuit', rhythm: 'days', weekdays, sequence });

export const PROGRAMS: Program[] = [
  {
    key: 'three', name: 'Three days at home',
    about: 'Monday, Wednesday, Friday, about 20 minutes each. Legs, then upper body and core, then kicks and flow. A good start, or a base beside your classes.',
    workouts: [
      circuit('three-lower', 'Lower body', 'Lower', 'indigo', [0], { rounds: 3,
        steps: [w('Ginga', 60), w('Cocorinha squat'), rest(20), w('Esquiva lunges'), rest(20), w('Queixada'), w('Bênção'), rest(30)],
        after: [w('Deep squat hold', 60), w('Forward fold', 60)] }),
      circuit('three-upper', 'Upper body and core', 'Upper', 'amber', [2], { rounds: 3,
        steps: [w('Push-ups'), rest(20), w('Plank'), rest(20), w('Queda de rins', 30), rest(20), w('Superman'), rest(20), w('Rolê'), rest(30)],
        after: [w('Shoulder circles', 60), w('Spinal twist', 60)] }),
      circuit('three-flow', 'Kicks and flow', 'Flow', 'rose', [4], { rounds: 3,
        steps: [w('Ginga with kicks', 60), w('Meia lua de frente'), w('Armada'), rest(20), w('Free flow', 90), rest(30), w('Reverse plank', 30), rest(20)],
        after: [w('Hip circles', 60), w('Forward fold', 60)] }),
    ],
  },
  {
    key: 'week', name: 'The full week',
    about: 'Six sessions of 15 to 20 minutes, one focus a day: legs, arms and shoulders, core, kicks, back, then a flow that puts it together. Sunday is for mobility.',
    workouts: [
      circuit('week-legs', 'Legs and ginga', 'Legs', 'indigo', [0], { rounds: 3,
        steps: [w('Ginga', 60), w('Cocorinha squat'), rest(20), w('Esquiva lunges'), rest(20), w('Low ginga'), w('Negativa hold', 30), rest(30)],
        after: [w('Deep squat hold', 60), w('Forward fold', 60)] }),
      circuit('week-arms', 'Arms and shoulders', 'Arms', 'amber', [1], { rounds: 3,
        steps: [w('Push-ups'), rest(20), w('Queda de rins', 30), rest(20), w('Pike push-ups'), rest(20), w('Negativa push-ups'), rest(20), w('Aú'), rest(30)],
        after: [w('Wall handstand', 30), w('Shoulder circles', 60)] }),
      circuit('week-core', 'Core and rotation', 'Core', 'teal', [2], { rounds: 3,
        steps: [w('Plank'), rest(15), w('Rolê'), rest(15), w('Hollow hold', 30), rest(15), w('Negativa to rolê'), rest(15), w('Side plank'), rest(30)],
        after: [w('Spinal twist', 60)] }),
      circuit('week-kicks', 'Kicks and hips', 'Kicks', 'rose', [3], { rounds: 3,
        steps: [w('Ginga'), w('Meia lua de frente'), w('Queixada'), rest(20), w('Armada'), w('Bênção'), rest(20), w('Martelo'), rest(30)],
        after: [w('Hip circles', 60), w('Forward fold', 60)] }),
      circuit('week-back', 'Back and bridge', 'Back', 'green', [4], { rounds: 3,
        steps: [w('Superman'), rest(20), w('Reverse plank', 30), rest(20), w('Prone arm lifts'), rest(20), w('Ponte', 30), rest(20), w('Esquiva lateral'), rest(30)],
        after: [w('Spinal twist', 60)] }),
      circuit('week-flow', 'Flow', 'Flow', 'violet', [5], { rounds: 4,
        steps: [w('Ginga with kicks', 90), rest(30), w('Free flow', 90), rest(30), w('Jump squats', 30), rest(30)],
        after: [w('Forward fold', 60)] }),
      circuit('week-mobility', 'Mobility', 'Mob.', 'slate', [6], { rounds: 1,
        steps: [w('Wrist warm-up', 60), w('Shoulder circles', 60), w('Hip circles', 60), w('Deep squat hold', 90), w('Forward fold', 90), w('Ponte', 30), w('Spinal twist', 90)] }),
    ].map((t, i) => (i === 6 ? { ...t, optional: true } : t)),
  },
];
