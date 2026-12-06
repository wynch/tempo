// The week sheet: one week planned as a whole. Each day with what is planned on it, a way to move or skip one
// session, the plans that still float over the week, what was skipped, and the week by muscle group.

import { DAY_NAMES, parseKey } from '../model/dates.ts';
import type { DayModel, ItemModel } from '../model/derive.ts';
import { focusText } from '../model/exercises.ts';
import { spanText } from '../util.ts';
import { closeSheet, esc, panel, type EditorHost } from './editor.ts';
import { balanceHtml } from './programs.ts';

/** A session with a day of its own: planned for that day, pinned to it, or moved to it. Not a habit count, not a plan still floating. */
export const isSession = (it: ItemModel): boolean =>
  !it.away && (it.kind === 'check' || it.kind === 'session') && (it.span === 'day' || it.placed);
/** One planned session that can still be moved or skipped: not an event (it has its date), and not yet done. */
export const canMove = (it: ItemModel, todayKey: string): boolean =>
  isSession(it) && !it.counter.event && !it.done && it.day >= todayKey;
/** Planned length in minutes; 0 when the activity has none. */
export const plannedMinutes = (it: ItemModel): number => (it.kind === 'session' ? it.seconds / 60 : it.counter.minutes ?? 0);

const dayName = (key: string): string => { const d = parseKey(key); return DAY_NAMES[(d.getDay() + 6) % 7] + ' ' + d.getDate(); };

function rowHtml(it: ItemModel, days: DayModel[], today: string): string {
  const min = plannedMinutes(it), focus = it.counter.sequence ? focusText(it.counter.sequence) : '';
  const about = [it.done ? 'done' : it.missed ? 'not done' : it.moved ? 'moved here' : '', min ? spanText(min) : '', focus].filter(Boolean).join(' · ');
  const pick = it.counter.event || it.done ? '' : `<select data-cid="${it.counter.id}" data-day="${it.day}" aria-label="Move or skip ${esc(it.counter.name)}">
      <option value="">${it.day < today ? 'Change' : 'Move'}</option>
      ${it.day < today ? '' : days.filter(d => d.key >= today && d.key !== it.day).map(d => `<option value="${d.key}">to ${dayName(d.key)}</option>`).join('')}
      <option value="skip">Not this time</option></select>`;
  return `<div class="wrow${it.done ? ' done' : ''}"><i style="--c:var(--c-${it.counter.color})"></i><b>${esc(it.counter.name)}</b>${pick}<small>${esc(about)}</small></div>`;
}

/** `week` gives the days of the week in view, and `title` names it. */
export function openWeek(host: EditorHost, week: () => DayModel[], title: string): void {
  const p = panel(host), db = host.db, today = host.todayKey;
  const draw = (): void => {
    const days = week(), keys = days.map(d => d.key);
    const rows = days.map(d => d.items.filter(isSession));
    const all = rows.flat(), planned = all.reduce((a, it) => a + plannedMinutes(it), 0);
    const floating = [...new Map(days.flatMap(d => d.items.filter(it => it.span === 'week' && !it.counter.event)).map(it => [it.counter.id, it])).values()];
    const skipped = db.placements.filter(m => m.off && keys.includes(m.day)).sort((a, b) => (a.day < b.day ? -1 : 1));
    p.innerHTML = `
    <header><h2>${esc(title)}</h2><button data-do="close" aria-label="Close">×</button></header>
    <div class="fields">
      <p class="empty">${all.length ? all.length + (all.length === 1 ? ' session' : ' sessions') + (planned ? ' · ' + spanText(planned) : '') + ' · ' + all.filter(it => it.done).length + ' done' : 'Nothing is planned this week.'}
        Moving or skipping a session changes this week only; the rhythm stays as it is.</p>
      <div class="field"><span>Day by day</span>${days.map((d, i) => `
        <div class="wday${d.today ? ' today' : d.past ? ' past' : ''}"><em>${dayName(d.key)}</em><div>${rows[i]!.map(it => rowHtml(it, days, today)).join('') || '<small>Free</small>'}</div></div>`).join('')}
      </div>
      ${floating.length ? `<div class="field"><span>Still to place</span>${floating.map(it => `
        <div class="wfloat"><b style="--c:var(--c-${it.counter.color})">${esc(it.counter.name)}</b><small>${it.periodN} / ${it.target} this week</small>
          <div class="wpins">${days.map(d => `<button data-do="pin" data-cid="${it.counter.id}" data-day="${d.key}" class="${db.placements.some(m => !m.off && m.counterId === it.counter.id && m.day === d.key) ? 'on' : ''}" ${d.key < today ? 'disabled' : ''}>${dayName(d.key)[0]}</button>`).join('')}</div></div>`).join('')}
        <small>Tap a day to put one there, tap again to take it back.</small></div>` : ''}
      ${skipped.length ? `<div class="field"><span>Skipped or moved away</span>${skipped.map(m => {
        const c = db.counters.find(x => x.id === m.counterId);
        return !c ? '' : `<div class="wrow"><i style="--c:var(--c-${c.color})"></i><b>${esc(c.name)}</b><button data-do="back" data-cid="${c.id}" data-day="${m.day}">Put back</button><small>${dayName(m.day)}</small></div>`;
      }).join('')}</div>` : ''}
      ${balanceHtml(days, title)}
    </div>`;
  };
  draw();
  p.onclick = e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b) return;
    if (b.dataset.do === 'close') { closeSheet(host); return; }
    if (b.dataset.do === 'pin') db.togglePlacement(b.dataset.cid!, b.dataset.day!);
    else if (b.dataset.do === 'back') db.unskip(b.dataset.cid!, b.dataset.day!);
    draw();
  };
  p.onchange = e => {
    const s = e.target as HTMLSelectElement; if (s.tagName !== 'SELECT' || !s.value) return;
    if (s.value === 'skip') db.skip(s.dataset.cid!, s.dataset.day!); else db.move(s.dataset.cid!, s.dataset.day!, s.value);
    draw();
  };
}
