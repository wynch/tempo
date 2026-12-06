import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atMinute } from '../src/model/dates.ts';
import { buildDay } from '../src/model/derive.ts';
import { exercise, focusOf, focusText, GROUPS, MIN_SETS, noFocus, setsOf, weekBalance } from '../src/model/exercises.ts';
import { blocksOf, leveled, sequenceSeconds } from '../src/model/sequence.ts';
import { figureSvg, POSES } from '../src/model/figure.ts';
import { EXERCISES } from '../src/model/exercises.ts';
import { PROGRAMS } from '../src/model/programs.ts';
import type { Counter, Plan, Sequence, Tick } from '../src/model/types.ts';
import { DEFAULT_SETTINGS } from '../src/store/db.ts';

const allSteps = (t: { sequence?: Sequence }) => blocksOf(t.sequence!).flatMap(b => b.steps);

test('every working step of every program is in the exercise library', () => {
  PROGRAMS.forEach(p => p.workouts.forEach(t => {
    allSteps(t).forEach(s => { if (!s.rest) assert.ok(exercise(s.name), t.name + ': ' + s.name); });
    const len = sequenceSeconds(t.sequence!);
    assert.ok(len >= 3 * 60 && len <= 25 * 60, t.name + ' lasts ' + len + ' s');
  }));
});

test('a circuit knows what it trains', () => {
  const f = focusOf({ rounds: 2, steps: [{ name: 'push-ups', seconds: 40 }, { name: 'Rest', seconds: 20, rest: true }, { name: 'Queda de rins', seconds: 30 }, { name: 'My own move', seconds: 50 }] });
  assert.deepEqual(f, { ...noFocus(), arms: 80 + 30, core: 30 });
  assert.equal(focusText(PROGRAMS[1]!.workouts[0]!.sequence!), 'Legs, Arms', 'a session is named by its strength work, not its warm-up');
  assert.equal(focusText({ rounds: 1, steps: [{ name: 'Work', seconds: 20 }] }), '');
});

test('the programs follow the rules they claim', () => {
  PROGRAMS.forEach(p => {
    const sets = noFocus();
    p.workouts.forEach(t => { const f = setsOf(t.sequence!); GROUPS.forEach(([g]) => { sets[g] += f[g] * t.weekdays!.length; }); });
    (['legs', 'hips', 'core', 'arms', 'back'] as const).forEach(g => assert.ok(sets[g] >= 2 * MIN_SETS, p.name + ': ' + g + ' gets ' + sets[g] + ' hard sets a week'));
    const days = p.workouts.flatMap(t => t.weekdays!);
    assert.equal(new Set(days).size, days.length, p.name + ': one session a day');
    // a stretch held on at least five days of the week
    const stretchDays = p.workouts.filter(t => allSteps(t).some(s => ['Forward fold', 'Spinal twist', 'Deep squat hold'].includes(s.name))).flatMap(t => t.weekdays!);
    assert.ok(stretchDays.length >= 5, p.name + ': stretching on ' + stretchDays.length + ' days');
    p.workouts.forEach(t => {
      const blocks = blocksOf(t.sequence!), hard = blocks.findIndex(b => b.hard), skill = blocks.findIndex(b => b.name === 'Skill');
      if (hard < 0) return;
      assert.ok(skill >= 0 && skill < hard, t.name + ': fast work comes before strength');
      assert.ok(blocks[blocks.length - 1]!.steps.some(s => s.breathe), t.name + ': ends on a breathing step');
      blocks.filter(b => b.hard).forEach(b => {
        // a pair works different muscle groups, and a muscle gets 60 to 90 seconds before it works again
        const work = b.steps.filter(s => !s.rest), round = b.steps.reduce((a, s) => a + s.seconds, 0);
        assert.equal(work.length, 2, t.name);
        assert.notEqual(exercise(work[0]!.name)!.groups[0], exercise(work[1]!.name)!.groups[0], t.name + ' ' + b.name + ': the two exercises share their main group');
        work.forEach(s => { const gap = round - s.seconds; assert.ok(gap >= 60 && gap <= 90, t.name + ': ' + gap + ' s before ' + s.name + ' comes back'); });
      });
    });
  });
});

test('a level changes one thing at a time, in strength phases only', () => {
  const seq = PROGRAMS[0]!.workouts[0]!.sequence!;       // pairs: Cocorinha squat + Push-ups, Superman + Plank
  const hard = (level: number) => blocksOf(leveled(seq, level)).filter(b => b.hard).flatMap(b => b.steps.filter(s => !s.rest)).map(s => s.name + ' ' + s.seconds);
  assert.deepEqual(hard(0), ['Cocorinha squat 40', 'Push-ups 40', 'Superman 40', 'Plank 40']);
  assert.deepEqual(hard(1), ['Cocorinha squat 45', 'Push-ups 45', 'Superman 45', 'Plank 45']);
  assert.deepEqual(hard(3), ['Jump squats 40', 'Negativa push-ups 40', 'Superman 55', 'Hollow hold 40'], 'a harder variation at the base time; more time where there is none');
  assert.deepEqual(hard(-1), ['Cocorinha squat 35', 'Knee push-ups 40', 'Prone arm lifts 40', 'Plank 35']);
  const others = (level: number) => JSON.stringify(blocksOf(leveled(seq, level)).filter(b => !b.hard));
  assert.equal(others(3), others(0), 'warm-up, skill and the calm end do not change');
  assert.equal(leveled(seq, 0), seq);
});

test('the week by muscle group: planned from the plans, done from the log', () => {
  const p = { workouts: PROGRAMS[0]!.workouts.slice(0, 3) }, from = '2026-11-16';
  const counters: Counter[] = p.workouts.map((t, i) => ({ id: t.key, name: t.name, color: t.color, measure: 'check', intent: 'do', order: i, createdAt: 0, sequence: t.sequence }));
  const plans: Plan[] = p.workouts.map(t => ({ id: 'p' + t.key, counterId: t.key, level: 'day', target: 1, clock: 'calendar', weekdays: t.weekdays, from }));
  const ticks: Tick[] = [{ id: 'a', counterId: 'three-a', at: atMinute('2026-11-16', 600), seconds: 1000 }];
  const week = ['16', '17', '18', '19', '20', '21', '22'].map(d => buildDay({
    counters, plans, settings: DEFAULT_SETTINGS, todayKey: '2026-11-18',
    ticksOn: key => ticks.filter(t => atMinute(key, 0) <= t.at && t.at < atMinute(key, 1440)),
  }, '2026-11-' + d));
  const b = weekBalance(week), lower = focusOf(p.workouts[0]!.sequence!);
  assert.deepEqual(b.done, lower, 'one session played');
  GROUPS.forEach(([g]) => assert.ok(b.planned[g] >= b.done[g] && b.planned[g] > 0, g));
  assert.equal(week[0]!.items[0]!.steps[1]!.cue, exercise('Ginga')!.cue, 'a known step carries its cue');
  assert.equal(week[0]!.items[0]!.steps[0]!.breathe, true, 'the session opens on a breathing step');
  assert.equal(b.sets.legs, 9);
});

test('every exercise has a drawing that stays in its box and colours what it works', () => {
  EXERCISES.forEach(x => {
    const pose = POSES[x.name];
    assert.ok(pose, x.name + ' has a pose');
    const pts = [pose.head, pose.sh, pose.hip, ...pose.armA, ...pose.armB, ...pose.legA, ...pose.legB];
    pts.forEach(([px, py]) => assert.ok(px >= 3 && px <= 97 && py >= 3 && py <= 91, x.name + ' at ' + px + ',' + py));
    const svg = figureSvg(x.name);
    if (x.groups.length) assert.match(svg, /class="on[ "]/, x.name + ' shows its main group'); else assert.ok(svg);
  });
  assert.equal(Object.keys(POSES).length, EXERCISES.length);
  assert.equal(figureSvg('My own move'), '');
});
