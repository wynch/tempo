import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atMinute } from '../src/model/dates.ts';
import { buildDay, monthSummary, type DeriveInput } from '../src/model/derive.ts';
import { sequenceSeconds, TEMPLATES } from '../src/model/templates.ts';
import type { Tick } from '../src/model/types.ts';
import { validate } from '../src/store/db.ts';
import { seed } from '../src/store/seed.ts';

const NOW = new Date(2026, 10, 18, 17, 40), data = seed(NOW);      // a Wednesday
const input = (extra: Tick[] = [], todayKey = '2026-11-18'): DeriveInput => ({
  counters: data.counters, plans: data.plans, placements: [], settings: data.settings, todayKey,
  ticksOn: key => [...data.ticks, ...extra].filter(t => atMinute(key, 0) <= t.at && t.at < atMinute(key, 1440)),
});
const item = (key: string, id: string, inp = input()) => buildDay(inp, key).items.find(it => it.counter.id === id);

test('the sample season is a valid database with nothing in the future', () => {
  const d = validate(JSON.parse(JSON.stringify(data)));
  assert.equal(d.counters.filter(c => c.event).length, 4);
  assert.ok(d.ticks.every(t => t.at <= NOW.getTime()));
  assert.ok(d.ticks.every(t => (t.seconds ?? 0) > 0), 'every sample tick carries its training time');
});

test('an event shows on its days only, in the part of day it starts in', () => {
  // the workshop runs 13 and 14 days after the 18th: 1 and 2 December, from 10:00
  const first = item('2026-12-01', 'ev-workshop')!, second = item('2026-12-02', 'ev-workshop')!;
  assert.equal(first.part, 1, 'morning');
  assert.equal(first.away, 0);
  assert.ok(second);
  assert.equal(item('2026-12-03', 'ev-workshop'), undefined);
  assert.equal(item('2026-11-30', 'ev-workshop'), undefined);
  assert.equal(buildDay(input(), '2026-12-01').vals.events, 1, 'a day to come that holds an event is marked');
  assert.equal(buildDay(input(), '2026-11-30').vals.events, undefined);
});

test('today lists the events to come, nearest first, with the days left', () => {
  const today = buildDay(input(), '2026-11-18');
  const coming = today.items.filter(it => it.away > 0);
  assert.deepEqual(coming.map(it => it.counter.id), ['ev-workshop', 'ev-batizado', 'ev-race']);
  assert.deepEqual(coming.map(it => it.away), [13, 48, 90]);
  assert.equal(today.parts[today.parts.length - 1]!.name, 'Coming up');
  assert.equal(today.vals.events, undefined, 'listing an event does not make today an event day');
  assert.equal(buildDay(input(), '2026-11-19').items.some(it => it.away > 0), false, 'only today lists them');
});

test('a past event is attended or missed', () => {
  const went = item('2026-10-29', 'ev-park')!;
  assert.ok(went.done && !went.missed);
  const later = input([], '2026-12-05');
  assert.ok(item('2026-12-01', 'ev-workshop', later)!.missed);
  assert.equal(buildDay(later, '2026-12-01').vals.events, 0.3);
  const tick: Tick = { id: 'x', counterId: 'ev-workshop', at: atMinute('2026-12-01', 600), seconds: 14400 };
  assert.ok(item('2026-12-01', 'ev-workshop', input([tick], '2026-12-05'))!.done);
});

test('the month counts its events once each, however many days they run', () => {
  const days = Array.from({ length: 31 }, (_, i) => buildDay(input(), '2026-12-' + String(i + 1).padStart(2, '0')));
  assert.equal(monthSummary(days, 'events', data.counters), '1');
});

test('templates are well formed', () => {
  assert.equal(new Set(TEMPLATES.map(t => t.key)).size, TEMPLATES.length);
  TEMPLATES.forEach(t => {
    assert.equal(!!t.sequence, t.kind === 'circuit', t.key);
    if (t.sequence) assert.ok(sequenceSeconds(t.sequence) >= 60, t.key);
    if (t.rhythm === 'days') assert.ok(t.weekdays?.length, t.key);
  });
});
