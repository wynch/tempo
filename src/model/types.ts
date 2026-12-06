// The data model. Everything a user owns is one of these records.
// The log of ticks is the source of truth; streaks, totals and cell colours are derived, never stored.

export type Id = string;
/** A local calendar day, "YYYY-MM-DD". Ticks carry an exact instant; the day is derived from it. */
export type DayKey = string;

/** What a counter measures, and so what its cell shows. */
export type Measure = 'check' | 'count';
/** do: reach a floor. avoid: stay under a ceiling. track: just count, no judgement. */
export type Intent = 'do' | 'avoid' | 'track';
/** Colour names resolved by the stylesheet, so they follow light and dark themes. */
export type ColorKey = 'indigo' | 'teal' | 'green' | 'brown' | 'violet' | 'amber' | 'rose' | 'slate';

export interface Step {
  name: string;
  seconds: number;
  rest?: boolean;
  /** A slow moment: breathe to the pacer. The name says in what position, if any. */
  breathe?: boolean;
}
/** A phase of a circuit: its steps, played `rounds` times. */
export interface Block {
  name: string;
  rounds: number;
  steps: Step[];
  /** Strength work: its steps follow the circuit's level, and count as hard sets. */
  hard?: boolean;
}
/** A played circuit. Either a list of phases (`blocks`), or the older shape: `rounds` times the steps, then the
 *  closing steps once. Read it through `blocksOf` (src/model/sequence.ts), never directly. */
export interface Sequence {
  rounds: number;
  steps: Step[];
  after?: Step[];
  blocks?: Block[];
}

/** A dated occasion: a roda, a workshop, a race. It shows on its days instead of following a plan. */
export interface EventInfo {
  day: DayKey;
  /** Last day, for an occasion that runs over several. */
  until?: DayKey;
  /** Minute of the day at which it starts. */
  minute?: number;
  place?: string;
}

/** An activity: anything done, counted, played with the clock, or attended. */
export interface Counter {
  id: Id;
  name: string;
  /** A shorter name for tight places such as the year filter. */
  short?: string;
  color: ColorKey;
  measure: Measure;
  intent: Intent;
  /** Optional counters never show as missed and do not weigh on a day's score. */
  optional?: boolean;
  /** Present on counters that are played with the clock. */
  sequence?: Sequence;
  /** How hard a circuit's strength work is played; 0 is as written. See `leveled`. */
  level?: number;
  /** Present on events. */
  event?: EventInfo;
  /** Usual length in minutes of a session or an event; ticking it logs that much training time. */
  minutes?: number;
  /** Word for one unit of a count, e.g. "glass". */
  unit?: string;
  order: number;
  createdAt: number;
  archivedAt?: number;
}

/** A counter's rhythm. A plan lives at the coarsest level where it is true. */
export interface Plan {
  id: Id;
  counterId: Id;
  level: 'day' | 'week' | 'month';
  /** Floor (do) or ceiling (avoid) per cell of that level. */
  target: number;
  /** For day plans: the weekdays it applies to, Monday = 0. Absent means every day. */
  weekdays?: number[];
  /** The part of day it sits in. Absent means all day. */
  part?: Id;
  /** calendar: anchored to dates. elastic: due `everyDays` after the last tick. */
  clock: 'calendar' | 'elastic';
  everyDays?: number;
  from: DayKey;
  until?: DayKey;
}

/** One thing that happened, at an exact instant. */
export interface Tick {
  id: Id;
  counterId: Id;
  /** Milliseconds since the epoch. */
  at: number;
  amount?: number;
  /** For played sessions: how long it lasted. */
  seconds?: number;
  /** How a session felt, when asked afterwards: 1 too easy, 0 right, -1 too hard. */
  effort?: number;
}

/** One planned session put on a day, or taken off it. A floating plan pinned to a day ("gym 3× this week" refined
 *  to "on Tuesday"); a session of a day plan moved to a day it does not usually fall on; or, with `off`, a session
 *  that will not be held on its usual day ("not this time"). The plan itself is never touched. */
export interface Placement {
  id: Id;
  counterId: Id;
  day: DayKey;
  /** Not on this day: the plan's session there is skipped, or was moved elsewhere. */
  off?: boolean;
}

export interface Part {
  id: Id;
  name: string;
  /** Minute of the day at which it starts. */
  start: number;
}
export interface Settings {
  parts: Part[];
}

/** The whole database, also the export format. */
export interface DbData {
  format: 'tempo';
  version: 1;
  exportedAt?: string;
  counters: Counter[];
  plans: Plan[];
  ticks: Tick[];
  /** Absent in exports made before placements existed. */
  placements?: Placement[];
  settings: Settings;
}
