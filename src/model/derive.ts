// From records to what a day shows. Pure: same inputs, same output, no clock and no DOM.

import { clamp, hhmm, spanText } from '../util.ts';
import { addDays, dayKey, daysInMonth, minutesOfDay, mondayOf, parseKey, weekday } from './dates.ts';
import { exercise } from './exercises.ts';
import { blocksOf, leveled } from './sequence.ts';
import type { Counter, DayKey, Id, Placement, Plan, Sequence, Settings, Tick } from './types.ts';

/** How an item behaves on screen. */
export type ItemKind = 'check' | 'count' | 'avoid' | 'session';

export const itemKind = (c: Counter): ItemKind =>
  c.sequence ? 'session' : c.intent === 'avoid' ? 'avoid' : c.measure === 'count' ? 'count' : 'check';

/** One row inside an opened item: a step of a circuit, a slot of a count, or a logged tick. */
export interface StepModel {
  label: string;
  sub?: string;
  right: string;
  /** How to do it, for a circuit step known to the exercise library. */
  cue?: string;
  /** Share of the mini strip it takes (seconds for a circuit step, 1 otherwise). */
  weight: number;
  /** Minute of the day, for logged ticks. */
  minute?: number;
  seconds?: number;
  rest?: boolean;
  /** 0..1 filled. For a session this is the resting value; a live run overrides it. */
  p: number;
  /** For a circuit step: its phase, which round of it this is, and of how many. */
  block?: string; round?: number; rounds?: number;
  breathe?: boolean;
  /** The tick this row stands for, if any. Tapping the row removes it. */
  tickId?: Id;
}

export interface ItemModel {
  /** counter id + day: stable across recomputations. */
  id: string;
  counter: Counter;
  kind: ItemKind;
  day: DayKey;
  /** 0 = all day, 1.. = index into settings.parts + 1. */
  part: number;
  optional: boolean;
  done: boolean;
  missed: boolean;
  /** Units logged that day. */
  n: number;
  /** Floor or ceiling for the day; 0 when there is none. */
  target: number;
  ticks: Tick[];
  steps: StepModel[];
  /** Planned length of a session, in seconds. */
  seconds: number;
  /** The cell the plan counts over. A week or month plan floats: it can be met on any day of its period. */
  span: Span;
  /** Units logged over that whole period (equal to `n` for a day plan). */
  periodN: number;
  /** A floating plan that has been pinned to this day: it then behaves like a plan for the day. */
  placed: boolean;
  /** A session of a day plan moved here from the day it usually falls on. */
  moved: boolean;
  /** For an event listed under "Coming up" on today: how many days until it starts. 0 everywhere else. */
  away: number;
}
export type Span = 'day' | 'week' | 'month';

/** The days of the week or month a day belongs to. */
export function periodKeys(key: DayKey, span: Span): DayKey[] {
  const d = parseKey(key);
  if (span === 'week') { const m = mondayOf(d); return Array.from({ length: 7 }, (_, i) => dayKey(addDays(m, i))); }
  if (span === 'month') return Array.from({ length: daysInMonth(d.getFullYear(), d.getMonth()) }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), i + 1)));
  return [key];
}

export interface DayModel {
  key: DayKey;
  past: boolean;
  today: boolean;
  items: ItemModel[];
  /** The groups that have at least one item, in order. */
  parts: { pi: number; name: string }[];
  /** Minutes of activity logged that day: a tick's own length, else a nominal 10 minutes for a session and 2 for a count. */
  minutes: number;
  /** Per counter id: 0..1, or null when the counter does not apply that day. `all` is how much was logged
   *  (an hour or more is 1): the log says what was done, it does not judge it against the plan;
   *  `events` is set on a day that holds an event, past or to come. */
  vals: Record<string, number | null>;
  /** Per counter id: the plain number (units, or 1/0 for done). */
  raw: Record<string, number>;
}

export interface DeriveInput {
  counters: Counter[];
  plans: Plan[];
  placements?: Placement[];
  settings: Settings;
  ticksOn: (key: DayKey) => Tick[];
  todayKey: DayKey;
}

/** The plan of a counter that is in force on a given day, if any. A day plan may skip some weekdays. */
export function planOn(plans: Plan[], counterId: Id, key: DayKey, wd: number): Plan | undefined {
  return plans.find(p =>
    p.counterId === counterId && p.from <= key && (!p.until || key <= p.until) &&
    (p.level !== 'day' || !p.weekdays || p.weekdays.includes(wd)));
}

/** The day plan of a counter in force on a date, whatever its weekdays: what a session moved to that date follows. */
export const dayPlanOn = (plans: Plan[], counterId: Id, key: DayKey): Plan | undefined =>
  plans.find(p => p.counterId === counterId && p.level === 'day' && p.from <= key && (!p.until || key <= p.until));

export const daysBetween = (a: DayKey, b: DayKey): number => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
/** How many events still to come are listed on today. */
export const COMING = 3;

/** A circuit written out step by step. */
export function flatten(seq: Sequence): StepModel[] {
  const out: StepModel[] = [];
  blocksOf(seq).forEach(b => {
    for (let r = 1; r <= b.rounds; r++) {
      b.steps.forEach((s, j) => out.push({
        label: s.name, right: s.seconds + ' s', weight: s.seconds, seconds: s.seconds, rest: s.rest, breathe: s.breathe, p: 0,
        // the first step of each round says where we are: the phase, and the round when there are several
        sub: j !== 0 ? undefined : [b.name || (b.rounds > 1 ? 'round' : ''), b.rounds > 1 ? (b.name ? r + '/' + b.rounds : String(r)) : ''].filter(Boolean).join(' ') || undefined,
        block: b.name || undefined, round: r, rounds: b.rounds,
        cue: s.rest ? undefined : exercise(s.name)?.cue ?? (s.breathe ? exercise('Breathe')!.cue : undefined),
      }));
    }
  });
  return out;
}

function steps(c: Counter, kind: ItemKind, ticks: Tick[], target: number, done: boolean): StepModel[] {
  if (kind === 'session') return flatten(leveled(c.sequence!, c.level ?? 0)).map(s => ({ ...s, p: done ? 1 : 0 }));
  if (kind === 'avoid') {
    return ticks.map((t, j) => ({
      label: hhmm(minutesOfDay(t.at)), minute: minutesOfDay(t.at), weight: 1, p: 1, tickId: t.id,
      right: j ? spanText((t.at - ticks[j - 1]!.at) / 60000) + ' after' : 'first',
    }));
  }
  if (kind === 'count') {
    const unit = c.unit ?? 'no.';
    const rows: StepModel[] = ticks.map((t, j) => ({ label: hhmm(minutesOfDay(t.at)), right: unit + ' ' + (j + 1), weight: 1, p: 1, tickId: t.id }));
    for (let j = rows.length; j < target; j++) rows.push({ label: '—', right: unit + ' ' + (j + 1), weight: 1, p: 0 });
    return rows;
  }
  return [];
}

export function buildDay(input: DeriveInput, key: DayKey): DayModel {
  const wd = weekday(parseKey(key));
  const past = key < input.todayKey, today = key === input.todayKey, future = !past && !today;
  const dayTicks = input.ticksOn(key);
  const items: ItemModel[] = [];
  const nParts = input.settings.parts.length;
  // today lists the next few events, so a date far off stays in sight
  const coming = !today ? [] : input.counters.filter(c => c.event && c.archivedAt == null && c.event.day > key)
    .sort((a, b) => (a.event!.day < b.event!.day ? -1 : 1)).slice(0, COMING).map(c => c.id);

  [...input.counters].sort((a, b) => a.order - b.order).forEach(c => {
    if (c.archivedAt != null) return;
    const kind = itemKind(c);
    if (c.event) {                         // an event has its own days and no plan
      const ev = c.event, on = ev.day <= key && key <= (ev.until ?? ev.day);
      const away = coming.includes(c.id) ? daysBetween(key, ev.day) : 0;
      if (!on && !away) return;
      const ticks = on ? dayTicks.filter(t => t.counterId === c.id).sort((a, b) => a.at - b.at) : [];
      const done = ticks.length > 0;
      items.push({
        id: c.id + '@' + key, counter: c, kind, day: key, optional: !!c.optional, done, missed: on && past && !done,
        part: away ? nParts + 3 : ev.minute != null ? partAt(input.settings, ev.minute) : 0,
        n: ticks.length, target: 1, ticks, steps: [], seconds: 0, span: 'day', periodN: ticks.length, placed: false, moved: false, away,
      });
      return;
    }
    const marks = (input.placements ?? []).filter(p => p.counterId === c.id && p.day === key);
    let plan = planOn(input.plans, c.id, key, wd), moved = false;
    // one session moved here from its usual day follows the same plan
    if (!plan && marks.some(p => !p.off)) { plan = dayPlanOn(input.plans, c.id, key); moved = !!plan; }
    const span: Span = plan?.level ?? 'day';
    const ticks = dayTicks.filter(t => t.counterId === c.id).sort((a, b) => a.at - b.at);
    // "not this time": the session was skipped or moved away, and leaves the day unless it was done after all
    if (span === 'day' && plan && !ticks.length && marks.some(p => p.off)) return;
    // An avoid counter is something you log when it happens: it has no place on a future day.
    const shown = ticks.length > 0 || (!!plan && !(kind === 'avoid' && future)) || (kind === 'avoid' && today);
    if (!shown) return;
    const n = kind === 'count' || kind === 'avoid' ? ticks.reduce((a, t) => a + (t.amount ?? 1), 0) : ticks.length;
    const target = plan?.target ?? (kind === 'count' ? 1 : 0);
    // A week or month plan floats over its period, unless it has been pinned to this day ("refined").
    const period = span === 'day' ? [key] : periodKeys(key, span);
    const pins = span === 'day' ? [] : (input.placements ?? []).filter(p => p.counterId === c.id && !p.off && period.includes(p.day));
    const placed = pins.some(p => p.day === key), floating = span !== 'day' && !placed;
    // Once as many days are pinned as the plan asks for, it no longer floats over the other days.
    if (floating && pins.length >= target && !ticks.length) return;
    // A floating plan is met on whichever days you choose: on a given day, "done" means you did it that day.
    const done = kind === 'avoid' ? false : kind === 'count' && span === 'day' ? n >= target : n > 0;
    const units = (list: Tick[]): number => list.filter(t => t.counterId === c.id).reduce((a, t) => a + (kind === 'count' || kind === 'avoid' ? t.amount ?? 1 : 1), 0);
    const periodN = span === 'day' ? n : period.reduce((a, k) => a + units(input.ticksOn(k)), 0);
    const partIndex = floating ? nParts + (span === 'week' ? 1 : 2) : placed ? 0 : plan?.part ? input.settings.parts.findIndex(p => p.id === plan.part) + 1 : 0;
    const st = steps(c, kind, ticks, span === 'day' ? target : 0, done);
    items.push({
      id: c.id + '@' + key, counter: c, kind, day: key, part: Math.max(0, partIndex), optional: !!c.optional,
      done, missed: !floating && past && !done && (kind === 'check' || kind === 'session'), n, target, ticks, steps: st,
      seconds: kind === 'session' ? st.reduce((a, s) => a + (s.seconds ?? 0), 0) : 0, span, periodN, placed, moved, away: 0,
    });
  });
  items.sort((a, b) => a.part - b.part);

  const names = ['All day', ...input.settings.parts.map(p => p.name), 'This week', 'This month', 'Coming up'];
  const parts = names.map((name, pi) => ({ pi, name })).filter(p => items.some(it => it.part === p.pi));

  const vals: Record<string, number | null> = { all: 0 }, raw: Record<string, number> = {};
  // what the log holds for the day, whatever was planned
  const kinds = new Map(input.counters.map(c => [c.id, itemKind(c)]));
  const minutes = dayTicks.reduce((a, t) => {
    const k = kinds.get(t.counterId);
    return a + (!k || k === 'avoid' ? 0 : t.seconds != null ? t.seconds / 60 : k === 'count' ? 2 : 10);
  }, 0);
  if (!future) {
    items.forEach(it => {
      if (it.away) return;                 // listed here, but it belongs to another day
      const ceiling = Math.max(1, it.target);
      const val = it.span !== 'day' ? (it.n > 0 ? 1 : 0) : it.kind === 'count' ? clamp(it.n / Math.max(1, it.target), 0, 1)
        : it.kind === 'avoid' ? clamp(it.n / (2 * ceiling), 0, 1) : it.done ? 1 : 0;
      vals[it.counter.id] = val;
      raw[it.counter.id] = it.kind === 'count' || it.kind === 'avoid' ? it.n : it.done ? 1 : 0;
    });
    vals.all = clamp(minutes / 75, 0, 1);       // 15, 30, 45 and 60 minutes fall in the four colour steps
  }
  const events = items.filter(it => it.counter.event && !it.away);
  if (events.length) { vals.events = events.some(it => it.done) || !past ? 1 : 0.3; raw.events = events.length; }
  return { key, past, today, items, parts, vals, raw, minutes };
}

/** The total shown at the end of a month row, for the current filter. */
export function monthSummary(days: DayModel[], filter: string, counters: Counter[]): string {
  if (filter === 'events') {             // how many events the month holds, past or to come
    const ids = new Set(days.flatMap(d => d.items.filter(it => it.counter.event && !it.away).map(it => it.counter.id)));
    return ids.size ? String(ids.size) : '';
  }
  const lived = days.filter(d => (d.past || d.today) && d.items.length);   // days with nothing to count say nothing
  if (!lived.length) return '';
  if (filter === 'all') { const m = lived.reduce((a, d) => a + d.minutes, 0); return m >= 1 ? spanText(m) : ''; }   // time logged over the month
  const c = counters.find(x => x.id === filter);
  const on = lived.filter(d => d.vals[filter] != null);
  if (!c || !on.length) return '';
  const total = on.reduce((a, d) => a + (d.raw[filter] ?? 0), 0);
  const kind = itemKind(c);
  if (on.some(d => d.items.some(it => it.counter.id === filter && it.span !== 'day'))) return String(total);
  return kind === 'avoid' ? String(total) : kind === 'count' ? (total / on.length).toFixed(1) : total + '/' + on.length;
}

/** Five clear steps read better than a smooth ramp. */
export const step5 = (v: number | null | undefined): number =>
  v == null || v <= 0 ? 0 : v < 0.25 ? 0.22 : v < 0.5 ? 0.45 : v < 0.8 ? 0.7 : 1;

/** Which part of the day a minute falls in: 0 before the first part, else index + 1. */
export const partAt = (settings: Settings, minute: number): number => {
  let pi = 0;
  settings.parts.forEach((p, i) => { if (minute >= p.start) pi = i + 1; });
  return pi;
};
