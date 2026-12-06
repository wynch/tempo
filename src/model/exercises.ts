// Bodyweight exercises drawn from capoeira, for training at home with no equipment, each with the muscle
// groups it works and a one-line cue. A circuit step is matched to an exercise by its name, so a circuit
// knows what it trains without storing anything more. Pure data and arithmetic.

import type { DayModel } from './derive.ts';
import type { Sequence } from './types.ts';

export type Group = 'legs' | 'hips' | 'core' | 'arms' | 'back' | 'cardio' | 'mobility';
export const GROUPS: [Group, string][] = [
  ['legs', 'Legs'], ['hips', 'Hips'], ['core', 'Core'], ['arms', 'Arms'], ['back', 'Back'], ['cardio', 'Cardio'], ['mobility', 'Mobility'],
];
export const groupName = (g: Group): string => GROUPS.find(x => x[0] === g)![1];

export interface Exercise { name: string; groups: Group[]; cue: string }

export const EXERCISES: Exercise[] = [
  // base and legs
  { name: 'Ginga', groups: ['legs', 'cardio'], cue: 'Step back and across, low and loose. Arms guard the face.' },
  { name: 'Low ginga', groups: ['legs'], cue: 'The same step with the hips at knee height. Stay down.' },
  { name: 'Cocorinha squat', groups: ['legs', 'mobility'], cue: 'Deep squat, heels down, one arm guarding. Stand up, repeat.' },
  { name: 'Esquiva lunges', groups: ['legs', 'hips'], cue: 'Step back into a low esquiva, come up, change side.' },
  { name: 'Esquiva lateral', groups: ['legs', 'core'], cue: 'Bend the knees and lean to the side, hand near the floor. Alternate.' },
  { name: 'Negativa hold', groups: ['legs', 'core'], cue: 'Sit on one heel, other leg long, hand on the floor. Hold, change side.' },
  { name: 'Jump squats', groups: ['legs', 'cardio'], cue: 'Squat, jump, land soft and go straight down again.' },
  // kicks and hips
  { name: 'Meia lua de frente', groups: ['hips', 'core'], cue: 'Straight leg circles from outside to inside. Hips square.' },
  { name: 'Queixada', groups: ['hips', 'legs'], cue: 'Step across, open the leg from inside to outside.' },
  { name: 'Armada', groups: ['hips', 'core'], cue: 'Turn the shoulders first, the back leg follows in a circle.' },
  { name: 'Bênção', groups: ['hips', 'legs'], cue: 'Knee up, push the heel forward, pull it back before stepping down.' },
  { name: 'Martelo', groups: ['hips', 'core'], cue: 'Knee up and across, snap the lower leg, pivot on the standing foot.' },
  { name: 'Ginga with kicks', groups: ['cardio', 'hips'], cue: 'Ginga, and a kick every second step. Keep the rhythm.' },
  // core and floor
  { name: 'Rolê', groups: ['core', 'mobility'], cue: 'Turn low over hands and feet, eyes on the other side of the room.' },
  { name: 'Negativa to rolê', groups: ['core', 'hips'], cue: 'Drop into negativa, turn out through rolê, come up in ginga.' },
  { name: 'Plank', groups: ['core'], cue: 'Elbows under shoulders, one line from head to heels.' },
  { name: 'Side plank', groups: ['core'], cue: 'One elbow, hips high. Change side halfway.' },
  { name: 'Hollow hold', groups: ['core'], cue: 'On your back, lower back pressed down, arms and legs just off the floor.' },
  { name: 'Free flow', groups: ['cardio', 'core'], cue: 'Play alone: ginga, dodge, kick, go to the floor, come back.' },
  // arms and shoulders
  { name: 'Push-ups', groups: ['arms'], cue: 'Body in one line, chest to the floor. Knees down if needed.' },
  { name: 'Negativa push-ups', groups: ['arms', 'core'], cue: 'From negativa, lower the chest beside the hand and press up.' },
  { name: 'Pike push-ups', groups: ['arms'], cue: 'Hips high, head between the hands, press back up.' },
  { name: 'Queda de rins', groups: ['arms', 'core'], cue: 'Elbow into the side of the waist, lean, lift the feet. Change side.' },
  { name: 'Aú', groups: ['arms', 'core'], cue: 'A small cartwheel, hands on the floor, legs as low as you need.' },
  { name: 'Wall handstand', groups: ['arms'], cue: 'Walk the feet up the wall, push the floor away, hold.' },
  // back
  { name: 'Ponte', groups: ['back', 'mobility'], cue: 'Bridge: push up from the floor, or hold the hips high if not yet.' },
  { name: 'Reverse plank', groups: ['back', 'hips'], cue: 'Hands behind you, feet flat, lift the hips to a table.' },
  { name: 'Superman', groups: ['back'], cue: 'Face down, lift arms and legs together, hold a second, lower.' },
  { name: 'Prone arm lifts', groups: ['back'], cue: 'Face down, arms in a Y, lift them off the floor. Chest stays low.' },
  // mobility
  { name: 'Wrist warm-up', groups: ['mobility', 'arms'], cue: 'On all fours, circle over the hands, fingers forward then back.' },
  { name: 'Shoulder circles', groups: ['mobility', 'arms'], cue: 'Big slow circles, both ways.' },
  { name: 'Hip circles', groups: ['mobility', 'hips'], cue: 'Knee up, open it wide, set it down. Both ways, both sides.' },
  { name: 'Deep squat hold', groups: ['mobility', 'legs'], cue: 'Sit in the squat, heels down, elbows push the knees out.' },
  { name: 'Forward fold', groups: ['mobility', 'hips'], cue: 'Legs long, hang from the hips, let the head drop.' },
  { name: 'Spinal twist', groups: ['mobility', 'back'], cue: 'On your back, knees to one side, shoulders stay down. Change side.' },
];

const byName = new Map(EXERCISES.map(e => [e.name.toLowerCase(), e]));
export const exercise = (name: string): Exercise | undefined => byName.get(name.trim().toLowerCase());

export type Focus = Record<Group, number>;
export const noFocus = (): Focus => ({ legs: 0, hips: 0, core: 0, arms: 0, back: 0, cardio: 0, mobility: 0 });

/** Seconds a circuit gives to each muscle group. A step's time is shared between its groups; rests and unknown steps count for nothing. */
export function focusOf(seq: Sequence): Focus {
  const f = noFocus();
  const add = (name: string, seconds: number, times: number): void => {
    const ex = exercise(name); if (!ex) return;
    ex.groups.forEach(g => { f[g] += seconds * times / ex.groups.length; });
  };
  seq.steps.forEach(s => { if (!s.rest) add(s.name, s.seconds, seq.rounds); });
  (seq.after ?? []).forEach(s => { if (!s.rest) add(s.name, s.seconds, 1); });
  return f;
}
/** The one or two groups a circuit mostly trains, in words; '' when none of its steps is known. */
export function focusText(seq: Sequence): string {
  const top = GROUPS.map(([g, name]) => ({ name, s: focusOf(seq)[g] })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  if (!top.length) return '';
  return top.slice(0, top[1] && top[1].s >= top[0]!.s * 0.5 ? 2 : 1).map(x => x.name).join(', ');
}

export interface Balance { planned: Focus; done: Focus }
/** A week by muscle group: the seconds its circuits plan, and the seconds already played. */
export function weekBalance(days: DayModel[]): Balance {
  const planned = noFocus(), done = noFocus(), floated = new Set<string>();
  const add = (to: Focus, f: Focus, times: number): void => { GROUPS.forEach(([g]) => { to[g] += f[g] * times; }); };
  days.forEach(d => d.items.forEach(it => {
    const seq = it.counter.sequence; if (!seq) return;
    const f = focusOf(seq);
    add(done, f, it.ticks.length);
    if (it.span === 'day') add(planned, f, 1);
    else if (!floated.has(it.counter.id)) { floated.add(it.counter.id); add(planned, f, it.target); }   // "twice this week" counts twice, once
  }));
  return { planned, done };
}
