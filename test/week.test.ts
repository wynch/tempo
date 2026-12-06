import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atMinute } from '../src/model/dates.ts';
import { buildDay } from '../src/model/derive.ts';
import { MIN_SETS, weekLog } from '../src/model/exercises.ts';
import { PROGRAMS } from '../src/model/programs.ts';
import type { Counter, Tick } from '../src/model/types.ts';
import { Db, emptyData, MemoryPersistence, validate } from '../src/store/db.ts';
import { canMove } from '../src/ui/week.ts';

// today is Wednesday 18 November 2026; one circuit planned on Mondays, Wednesdays and Fridays
const TODAY = '2026-11-18', MON = '2026-11-16', THU = '2026-11-19', FRI = '2026-11-20', SAT = '2026-11-21';
const circuit: Counter = { id: 'a', name: 'Full body A', color: 'teal', measure: 'check', intent: 'do', order: 0, createdAt: 0, sequence: PROGRAMS[0]!.workouts[0]!.sequence };
async function open(): Promise<Db> {
  const db = await Db.open(new MemoryPersistence(), emptyData);
  db.saveCounter(circuit);
  db.setPlan('a', { level: 'day', target: 1, clock: 'calendar', weekdays: [0, 2, 4] }, MON);
  return db;
}
const day = (db: Db, key: string, ticks: Tick[] = []) => buildDay({
  counters: db.counters, plans: db.plans, placements: db.placements, settings: db.settings, todayKey: TODAY,
  ticksOn: k => ticks.filter(t => atMinute(k, 0) <= t.at && t.at < atMinute(k, 1440)),
}, key);
const has = (db: Db, key: string, ticks: Tick[] = []) => day(db, key, ticks).items.find(it => it.counter.id === 'a');

test('one session is skipped without touching the plan, and can be put back', async () => {
  const db = await open();
  assert.ok(has(db, FRI));
  db.skip('a', FRI);
  assert.equal(has(db, FRI), undefined);
  assert.ok(has(db, '2026-11-27'), 'the next Friday keeps its session');
  assert.equal(db.plans.length, 1);
  const done = has(db, FRI, [{ id: 't', counterId: 'a', at: atMinute(FRI, 600) }]);
  assert.ok(done?.done, 'done after all: the log wins over the skip');
  db.unskip('a', FRI);
  assert.ok(has(db, FRI));
  assert.equal(db.placements.length, 0);
});

test('one session moves to another day, this once', async () => {
  const db = await open();
  db.move('a', FRI, SAT);
  assert.equal(has(db, FRI), undefined);
  const sat = has(db, SAT)!;
  assert.ok(sat.moved && sat.span === 'day' && !sat.done);
  assert.equal(has(db, '2026-11-28'), undefined, 'not the Saturday after');
  assert.ok(validate(JSON.parse(JSON.stringify(db.export()))).placements!.some(p => p.off), 'the mark travels with an export');
  db.move('a', SAT, FRI);                    // and back: nothing is left behind
  assert.ok(has(db, FRI)); assert.equal(has(db, SAT), undefined);
  assert.equal(db.placements.length, 0);
  db.move('a', TODAY, FRI);                  // onto a day that already holds one: the two are one
  assert.equal(has(db, TODAY), undefined);
  assert.equal(day(db, FRI).items.length, 1);
});

test('only a session still to come can be moved', async () => {
  const db = await open();
  assert.equal(canMove(has(db, MON)!, TODAY), false, 'a past day');
  assert.equal(canMove(has(db, FRI)!, TODAY), true);
  assert.equal(canMove(has(db, TODAY, [{ id: 't', counterId: 'a', at: atMinute(TODAY, 600) }])!, TODAY), false, 'already done');
});

test('a week of the log reads by muscle group', async () => {
  const db = await open();
  const keys = [MON, '2026-11-17', TODAY, THU, FRI, SAT, '2026-11-22'];
  assert.equal(weekLog(keys.map(k => day(db, k))), null, 'nothing played');
  const once = weekLog(keys.map(k => day(db, k, [{ id: 't', counterId: 'a', at: atMinute(MON, 600) }])))!;
  assert.ok(Object.values(once).every(v => v >= 0 && v <= 1));
  assert.ok(Object.values(once).some(v => v > 0));
  const ticks = [MON, TODAY].map((k, i) => ({ id: 't' + i, counterId: 'a', at: atMinute(k, 600) }));
  const twice = weekLog(keys.map(k => day(db, k, ticks)))!;
  assert.ok((Object.keys(once) as (keyof typeof once)[]).every(g => twice[g] >= once[g]));
  assert.ok(MIN_SETS > 0);
});
