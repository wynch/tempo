// Bodyweight exercises drawn from capoeira, for training at home with no equipment, each with the muscle
// groups it works and a one-line cue. A circuit step is matched to an exercise by its name, so a circuit
// knows what it trains without storing anything more. Pure data and arithmetic.

import type { DayModel } from './derive.ts';
import { blocksOf, leveled } from './sequence.ts';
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
  { name: 'Knee push-ups', groups: ['arms'], cue: 'Knees on the floor, body straight from knees to head, chest to the floor.' },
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
  // breathing: a slow moment between hard blocks and at the end
  { name: 'Breathe', groups: [], cue: 'In through the nose as the ring grows, out slowly as it shrinks.' },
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
  blocksOf(seq).forEach(b => b.steps.forEach(s => {
    const ex = s.rest ? undefined : exercise(s.name); if (!ex) return;
    ex.groups.forEach(g => { f[g] += s.seconds * b.rounds / ex.groups.length; });
  }));
  return f;
}
/** Hard sets a circuit gives each muscle group: one per work step of a strength phase, per round, for every group the step works. */
export function setsOf(seq: Sequence): Focus {
  const f = noFocus();
  blocksOf(seq).forEach(b => { if (b.hard) b.steps.forEach(s => { if (!s.rest && !s.breathe) exercise(s.name)?.groups.forEach(g => { f[g] += b.rounds; }); }); });
  return f;
}
/** The one or two groups a circuit mostly trains, in words; '' when none of its steps is known. */
export function focusText(seq: Sequence): string {
  // strength phases say what a session is for; a circuit without any is read by time
  const sets = setsOf(seq), by = GROUPS.some(([g]) => sets[g] > 0) ? sets : focusOf(seq);
  const top = GROUPS.map(([g, name]) => ({ name, s: by[g] })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  if (!top.length) return '';
  return top.slice(0, top[1] && top[1].s >= top[0]!.s * 0.5 ? 2 : 1).map(x => x.name).join(', ');
}

/** Minutes a week that fill the bar of the two groups that have no sets. Mobility: five minutes a week is where
 *  stretching starts to pay (Thomas 2018). Cardio: ten is a round number of ours, not a finding. */
export const WEEK_MINUTES: Partial<Record<Group, number>> = { mobility: 5, cardio: 10 };
/** A week of the log by muscle group, each 0..1: the hard sets played against `MIN_SETS`, and for cardio and
 *  mobility the minutes played against `WEEK_MINUTES`. null when no circuit with known exercises was played. */
export function weekLog(days: DayModel[]): Focus | null {
  const sets = noFocus(), secs = noFocus();
  days.forEach(d => d.items.forEach(it => {
    if (!it.counter.sequence || !it.ticks.length) return;
    const seq = leveled(it.counter.sequence, it.counter.level ?? 0), s = setsOf(seq), f = focusOf(seq);
    GROUPS.forEach(([g]) => { sets[g] += s[g] * it.ticks.length; secs[g] += f[g] * it.ticks.length; });
  }));
  if (!GROUPS.some(([g]) => secs[g] > 0)) return null;
  const out = noFocus();
  GROUPS.forEach(([g]) => { const m = WEEK_MINUTES[g]; out[g] = Math.min(1, m ? secs[g] / 60 / m : sets[g] / MIN_SETS); });
  return out;
}

export interface Balance { planned: Focus; done: Focus; sets: Focus }
/** The fewest hard sets a week that a muscle group needs to progress (Iversen et al. 2021). */
export const MIN_SETS = 4;
/** A week by muscle group: the seconds its circuits plan, the seconds already played, and the hard sets planned. */
export function weekBalance(days: DayModel[]): Balance {
  const planned = noFocus(), done = noFocus(), sets = noFocus(), floated = new Set<string>();
  const add = (to: Focus, f: Focus, times: number): void => { GROUPS.forEach(([g]) => { to[g] += f[g] * times; }); };
  days.forEach(d => d.items.forEach(it => {
    if (!it.counter.sequence) return;
    const seq = leveled(it.counter.sequence, it.counter.level ?? 0), f = focusOf(seq);
    add(done, f, it.ticks.length);
    let times = 1;
    if (it.span !== 'day') { if (floated.has(it.counter.id)) return; floated.add(it.counter.id); times = it.target; }   // "twice this week" counts twice, once
    add(planned, f, times); add(sets, setsOf(seq), times);
  }));
  return { planned, done, sets };
}
