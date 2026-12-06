// The Programs sheet: the week in view by muscle group, and complete weeks of home workouts to add.

import { DAY_NAMES } from '../model/dates.ts';
import type { DayModel } from '../model/derive.ts';
import { EXERCISES, focusText, groupName, GROUPS, MIN_SETS, weekBalance } from '../model/exercises.ts';
import { figureSvg } from '../model/figure.ts';
import { PROGRAMS, type Program } from '../model/programs.ts';
import { sequenceSeconds } from '../model/templates.ts';
import type { Counter } from '../model/types.ts';
import { newId } from '../util.ts';
import { closeSheet, esc, panel, type EditorHost } from './editor.ts';

const mins = (seconds: number): number => Math.round(seconds / 60);
const has = (host: EditorHost, name: string): boolean => host.db.counters.some(c => c.name === name);

/** Creates a program's circuits as activities, each on its weekdays from today. Ones already there (same name) are left alone. */
export function addProgram(host: EditorHost, p: Program): number {
  const db = host.db;
  let order = db.counters.reduce((a, c) => Math.max(a, c.order), -1) + 1, added = 0;
  p.workouts.forEach(t => {
    if (has(host, t.name)) return;
    const c: Counter = {
      id: newId('c'), name: t.name, ...(t.short ? { short: t.short } : {}), color: t.color, measure: 'check', intent: 'do',
      order: order++, createdAt: Date.now(), ...(t.optional ? { optional: true } : {}), sequence: structuredClone(t.sequence!),
    };
    db.saveCounter(c);
    db.setPlan(c.id, { level: 'day', target: 1, clock: 'calendar', weekdays: t.weekdays ?? [] }, host.todayKey);
    added++;
  });
  return added;
}

export function balanceHtml(days: DayModel[], title: string): string {
  const b = weekBalance(days), max = Math.max(1, ...GROUPS.map(([g]) => Math.max(b.planned[g], b.done[g])));
  if (!GROUPS.some(([g]) => b.planned[g] + b.done[g] > 0)) {
    return `<p class="empty">${esc(title)} has no circuit with known exercises yet. Add a program below, or build a circuit: step names from the library count towards their muscle groups.</p>`;
  }
  return `<div class="field"><span>${esc(title)} by muscle group</span><div class="balance">${GROUPS.map(([g, name]) => `
    <b>${name}</b>
    <div class="bar${b.planned[g] + b.done[g] ? '' : ' none'}"><i style="width:${b.planned[g] / max * 100}%"></i><u style="width:${b.done[g] / max * 100}%"></u></div>
    <small>${mins(b.done[g])} / ${mins(b.planned[g])} min${g === 'cardio' || g === 'mobility' ? '' : ` · <em class="${b.sets[g] < MIN_SETS ? 'low' : ''}">${b.sets[g]} sets</em>`}</small>`).join('')}</div>
    <small>Filled: played. Outline: planned. Sets are the hard sets planned over the week; a muscle group needs at least ${MIN_SETS} to progress, however they are spread over the days.</small></div>`;
}

const programHtml = (host: EditorHost, p: Program): string => {
  const left = p.workouts.filter(t => !has(host, t.name)).length;
  return `<div class="program">
    <h3>${esc(p.name)}</h3><p>${esc(p.about)}</p>
    ${p.workouts.map(t => `<div class="wk"><i style="--c:var(--c-${t.color})"></i><em>${t.weekdays!.length > 1 ? t.weekdays!.map(d => DAY_NAMES[d]![0]).join(' ') : DAY_NAMES[t.weekdays![0]!]}</em>
      <b>${esc(t.name)}</b><small>${esc(focusText(t.sequence!))} · ${mins(sequenceSeconds(t.sequence!))} min</small></div>`).join('')}
    <button class="${left ? 'primary' : ''}" data-do="add" data-key="${p.key}" ${left ? '' : 'disabled'}>${
      left === p.workouts.length ? 'Add to my week' : left ? 'Add the ' + left + ' missing' : 'In your week'}</button>
  </div>`;
};

/** `week` gives the days of the week in view, and `title` names it. */
export function openPrograms(host: EditorHost, week: () => DayModel[], title: string): void {
  const p = panel(host);
  const draw = (): void => {
    p.innerHTML = `
    <header><h2>Programs</h2><button data-do="close" aria-label="Close">×</button></header>
    <div class="fields">${balanceHtml(week(), title)}
      <div class="field"><span>Home workouts, no equipment</span>${PROGRAMS.map(x => programHtml(host, x)).join('')}</div>
    </div>`;
  };
  draw();
  p.onclick = e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b) return;
    if (b.dataset.do === 'close') closeSheet(host);
    else if (b.dataset.do === 'add') { addProgram(host, PROGRAMS.find(x => x.key === b.dataset.key)!); draw(); }
  };
}

/** The exercise library: every exercise with its drawing, the muscle groups it works, and how to do it. */
export function openExercises(host: EditorHost): void {
  const p = panel(host);
  p.innerHTML = `
  <header><h2>Exercises</h2><button data-do="close" aria-label="Close">×</button></header>
  <div class="fields">
    <p class="empty">Bodyweight exercises drawn from capoeira, for training at home. The coloured parts are the ones that work, the brightest most. Use these names for the steps of a circuit and it will know what it trains.</p>
    ${GROUPS.map(([g, name]) => {
      const list = EXERCISES.filter(x => x.groups[0] === g);
      if (g === 'mobility') list.push(...EXERCISES.filter(x => !x.groups.length));
      return !list.length ? '' : `<div class="field"><span>${name}</span><div class="exgrid">${list.map(x => `
        <div class="excard"><div class="pic">${figureSvg(x.name)}</div><b>${esc(x.name)}</b>
          <em>${x.groups.map(groupName).join(' · ') || 'Slow moment'}</em><small>${esc(x.cue)}</small></div>`).join('')}</div></div>`;
    }).join('')}
  </div>`;
  p.onclick = e => { if ((e.target as Element).closest('[data-do="close"]')) closeSheet(host); };
}
