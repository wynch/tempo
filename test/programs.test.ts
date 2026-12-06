import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atMinute } from '../src/model/dates.ts';
import { buildDay } from '../src/model/derive.ts';
import { exercise, focusOf, focusText, GROUPS, noFocus, weekBalance } from '../src/model/exercises.ts';
import { figureSvg, POSES } from '../src/model/figure.ts';
import { EXERCISES } from '../src/model/exercises.ts';
import { PROGRAMS } from '../src/model/programs.ts';
import { sequenceSeconds } from '../src/model/templates.ts';
import type { Counter, Plan, Tick } from '../src/model/types.ts';
import { DEFAULT_SETTINGS } from '../src/store/db.ts';

test('every working step of every program is in the exercise library', () => {
  PROGRAMS.forEach(p => p.workouts.forEach(t => {
    [...t.sequence!.steps, ...(t.sequence!.after ?? [])].forEach(s => { if (!s.rest) assert.ok(exercise(s.name), t.name + ': ' + s.name); });
    const len = sequenceSeconds(t.sequence!);
    assert.ok(len >= 8 * 60 && len <= 22 * 60, t.name + ' lasts ' + len + ' s');
  }));
});

test('a circuit knows what it trains', () => {
  const f = focusOf({ rounds: 2, steps: [{ name: 'push-ups', seconds: 40 }, { name: 'Rest', seconds: 20, rest: true }, { name: 'Queda de rins', seconds: 30 }, { name: 'My own move', seconds: 50 }] });
  assert.deepEqual(f, { ...noFocus(), arms: 80 + 30, core: 30 });
  assert.equal(focusText(PROGRAMS[1]!.workouts[0]!.sequence!), 'Legs');
  assert.equal(focusText({ rounds: 1, steps: [{ name: 'Work', seconds: 20 }] }), '');
});

test('each program reaches every muscle group, none of them thin', () => {
  PROGRAMS.forEach(p => {
    const total = noFocus();
    p.workouts.forEach(t => { const f = focusOf(t.sequence!); GROUPS.forEach(([g]) => { total[g] += f[g] * t.weekdays!.length; }); });
    GROUPS.forEach(([g, name]) => assert.ok(total[g] >= 150, p.name + ': ' + name + ' gets ' + Math.round(total[g]) + ' s a week'));
    const days = new Set(p.workouts.flatMap(t => t.weekdays!));
    assert.equal(days.size, p.workouts.length, p.name + ': one session a day');
  });
});

test('the week by muscle group: planned from the plans, done from the log', () => {
  const p = PROGRAMS[0]!, from = '2026-11-16';
  const counters: Counter[] = p.workouts.map((t, i) => ({ id: t.key, name: t.name, color: t.color, measure: 'check', intent: 'do', order: i, createdAt: 0, sequence: t.sequence }));
  const plans: Plan[] = p.workouts.map(t => ({ id: 'p' + t.key, counterId: t.key, level: 'day', target: 1, clock: 'calendar', weekdays: t.weekdays, from }));
  const ticks: Tick[] = [{ id: 'a', counterId: 'three-lower', at: atMinute('2026-11-16', 600), seconds: 1000 }];
  const week = ['16', '17', '18', '19', '20', '21', '22'].map(d => buildDay({
    counters, plans, settings: DEFAULT_SETTINGS, todayKey: '2026-11-18',
    ticksOn: key => ticks.filter(t => atMinute(key, 0) <= t.at && t.at < atMinute(key, 1440)),
  }, '2026-11-' + d));
  const b = weekBalance(week), lower = focusOf(p.workouts[0]!.sequence!);
  assert.deepEqual(b.done, lower, 'one session played');
  GROUPS.forEach(([g]) => assert.ok(b.planned[g] >= b.done[g] && b.planned[g] > 0, g));
  assert.equal(week[0]!.items[0]!.steps[0]!.cue, exercise('Ginga')!.cue, 'a known step carries its cue');
});

test('every exercise has a drawing that stays in its box and colours what it works', () => {
  EXERCISES.forEach(x => {
    const pose = POSES[x.name];
    assert.ok(pose, x.name + ' has a pose');
    const pts = [pose.head, pose.sh, pose.hip, ...pose.armA, ...pose.armB, ...pose.legA, ...pose.legB];
    pts.forEach(([px, py]) => assert.ok(px >= 3 && px <= 97 && py >= 3 && py <= 91, x.name + ' at ' + px + ',' + py));
    const svg = figureSvg(x.name);
    assert.match(svg, /class="on[ "]/, x.name + ' shows its main group');
  });
  assert.equal(Object.keys(POSES).length, EXERCISES.length);
  assert.equal(figureSvg('My own move'), '');
});
