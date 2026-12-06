// Sample data for a first run: a capoeira and fitness season. Five activities with their history since
// 1 January, and a few events around `now`. Deterministic for a given day, so screenshots are stable.

import { addDays, atMinute, dayKey, dayOfYear, weekday } from '../model/dates.ts';
import { sequenceSeconds, template } from '../model/templates.ts';
import type { Counter, DbData, Plan, Tick } from '../model/types.ts';
import { rng } from '../util.ts';
import { DEFAULT_SETTINGS } from './db.ts';

const KEYS = ['class', 'roda', 'drill', 'strength', 'music'];

export function seed(now: Date): DbData {
  const year = now.getFullYear(), start = new Date(year, 0, 1), from = dayKey(start), created = start.getTime();
  const counters: Counter[] = [], plans: Plan[] = [];
  KEYS.forEach((key, order) => {
    const t = template(key);
    counters.push({
      id: key, name: t.name, ...(t.short ? { short: t.short } : {}), color: t.color, measure: 'check', intent: 'do', order, createdAt: created,
      ...(t.minutes ? { minutes: t.minutes } : {}), ...(t.optional ? { optional: true } : {}),
      ...(t.sequence ? { sequence: structuredClone(t.sequence) } : {}),
    });
    plans.push({
      id: 'p-' + key, counterId: key, level: t.rhythm === 'week' ? 'week' : 'day', target: t.target ?? 1, clock: 'calendar', from,
      ...(t.weekdays ? { weekdays: t.weekdays } : {}), ...(t.part ? { part: t.part } : {}),
    });
  });
  const at = (days: number): string => dayKey(addDays(now, days));
  const event = (id: string, name: string, color: Counter['color'], day: number, minute: number, extra: Partial<Counter> & { last?: number; place?: string } = {}): void => {
    const { last, place, ...rest } = extra;
    counters.push({
      id, name, color, measure: 'check', intent: 'do', order: counters.length, createdAt: created, ...rest,
      event: { day: at(day), minute, ...(last != null ? { until: at(last) } : {}), ...(place ? { place } : {}) },
    });
  };
  event('ev-park', 'Open roda', 'green', -20, 15 * 60, { place: 'City park', minutes: 120 });
  event('ev-workshop', 'Weekend workshop', 'brown', 13, 10 * 60, { last: 14, place: 'Visiting mestre', minutes: 240 });
  event('ev-batizado', 'Batizado', 'rose', 48, 14 * 60, { minutes: 300 });
  event('ev-race', '10 km race', 'slate', 90, 9 * 60);

  const ticks: Tick[] = [];
  const nowMs = now.getTime(), todayKey = dayKey(now);
  let n = 0;
  const add = (counterId: string, key: string, minute: number, seconds: number): void => {
    const when = atMinute(key, minute);
    if (when <= nowMs) ticks.push({ id: 's' + (n++), counterId, at: when, seconds });   // nothing in the future, today included
  };
  const secs = (key: string): number => { const t = template(key); return t.sequence ? sequenceSeconds(t.sequence) : (t.minutes ?? 0) * 60; };
  for (let d = start; dayKey(d) <= todayKey; d = addDays(d, 1)) {
    const key = dayKey(d), r = rng(year * 1000 + dayOfYear(d)), wd = weekday(d);
    if ((wd === 1 || wd === 3) && r() < 0.85) add('class', key, 19 * 60 + Math.floor(r() * 20), secs('class'));
    if (wd === 5 && r() < 0.6) add('roda', key, 15 * 60 + Math.floor(r() * 60), secs('roda'));
    if ((wd === 2 || wd === 6) && r() < 0.7) add('drill', key, 18 * 60 + Math.floor(r() * 90), secs('drill'));
    if ((wd === 0 || wd === 4) && r() < 0.75) add('strength', key, 7 * 60 + Math.floor(r() * 45), secs('strength'));
    if (r() < 0.4) add('music', key, 20 * 60 + 30 + Math.floor(r() * 60), secs('music'));
  }
  add('ev-park', at(-20), 15 * 60, 7200);
  return { format: 'tempo', version: 1, counters, plans, ticks, placements: [], settings: structuredClone(DEFAULT_SETTINGS) };
}
