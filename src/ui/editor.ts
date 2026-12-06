// The sheet where activities are listed, created and edited: name, colour, kind, rhythm, the steps of a circuit,
// the date of an event. A new one can start from a template.
// Plain DOM: the sheet is redrawn from a draft whenever its shape changes; typing only updates the draft.

import { itemKind, type ItemKind } from '../model/derive.ts';
import { DAY_NAMES, MONTHS, parseKey, weekday } from '../model/dates.ts';
import { EXERCISES, focusText } from '../model/exercises.ts';
import { TEMPLATES, type Template } from '../model/templates.ts';
import { blocksOf, MAX_LEVEL, MIN_LEVEL, phases, sequenceSeconds } from '../model/sequence.ts';
import type { Block, ColorKey, Counter, DayKey, Id, Plan, Step } from '../model/types.ts';
import type { Db, PlanSpec } from '../store/db.ts';
import { newId } from '../util.ts';

export interface EditorHost {
  db: Db;
  todayKey: DayKey;
  sheet: HTMLElement;
}

const COLORS: ColorKey[] = ['indigo', 'teal', 'green', 'amber', 'rose', 'violet', 'brown', 'slate'];
/** What the editor offers. An event is stored as a check with a date; the item kind `session` is a circuit. */
type Kind = ItemKind | 'event';
const KINDS: [Kind, string, string][] = [
  ['check', 'Session', 'A class, a run, a roda: you did it, or not.'],
  ['session', 'Circuit', 'Timed steps, played with the clock.'],
  ['event', 'Event', 'A date: a workshop, a batizado, a race.'],
  ['count', 'Count', 'Something you do several times, towards a number.'],
  ['avoid', 'Limit', 'Something you log when it happens, and want less of.'],
];
type Rhythm = 'daily' | 'days' | 'week' | 'month' | 'none';
const RHYTHMS: [Rhythm, string][] = [['daily', 'Every day'], ['days', 'On some days'], ['week', 'Per week'], ['month', 'Per month'], ['none', 'No plan, just log']];

interface Draft {
  id: Id | null;
  name: string; color: ColorKey; kind: Kind; unit: string; optional: boolean;
  /** Usual length in minutes; 0 for none. */
  minutes: number;
  /** An event's first day, last day ('' for one day), start time ('' or HH:MM) and place. */
  day: DayKey; until: string; time: string; place: string;
  rhythm: Rhythm; weekdays: number[]; target: number; part: string;
  /** A circuit's phases, and how hard its strength work is played. */
  blocks: Block[]; level: number;
}

export const esc = (s: string): string => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const per = (r: Rhythm): string => (r === 'week' ? 'week' : r === 'month' ? 'month' : 'day');

/** A rhythm in words, for the list of counters. */
export function rhythmText(c: Counter, plan: Plan | undefined): string {
  const kind = itemKind(c);
  if (c.event) {
    const d = parseKey(c.event.day);
    return DAY_NAMES[weekday(d)] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]![0] + ' ' + d.getFullYear() + (c.event.place ? ' · ' + c.event.place : '');
  }
  if (!plan) return 'No plan';
  const unit = plan.level, n = plan.target;
  const days = plan.weekdays ? plan.weekdays.map(d => DAY_NAMES[d]).join(', ') : 'every day';
  if (kind === 'avoid') return 'At most ' + n + ' a ' + unit;
  if (kind === 'count') return n + ' a ' + unit + (plan.level === 'day' && plan.weekdays ? ', ' + days : '');
  return plan.level === 'day' ? days.charAt(0).toUpperCase() + days.slice(1) : n + (n === 1 ? ' time a ' : ' times a ') + unit;
}

const copyBlocks = (bs: Block[]): Block[] => bs.map(b => ({ ...b, steps: b.steps.map(s => ({ ...s })) }));
const pad = (n: number): string => String(n).padStart(2, '0');
function draftOf(db: Db, id: Id | null, today: DayKey): Draft {
  const c = id ? db.counters.find(x => x.id === id) : undefined, plan = c ? db.openPlan(c.id) : undefined;
  const fresh: Draft = { id: null, name: '', color: COLORS[db.counters.length % COLORS.length]!, kind: 'check', unit: '', optional: false,
                         minutes: 0, day: today, until: '', time: '', place: '',
                         rhythm: 'daily', weekdays: [0, 1, 2, 3, 4], target: 1, part: '', level: 0,
                         blocks: [{ name: '', rounds: 3, hard: true, steps: [{ name: 'Work', seconds: 40 }, { name: 'Rest', seconds: 20, rest: true }] }] };
  if (!c) return fresh;
  return {
    ...fresh, id: c.id, name: c.name, color: c.color, kind: c.event ? 'event' : itemKind(c), unit: c.unit ?? '', optional: !!c.optional,
    minutes: c.minutes ?? 0,
    ...(c.event ? { day: c.event.day, until: c.event.until ?? '', place: c.event.place ?? '',
                    time: c.event.minute != null ? pad(Math.floor(c.event.minute / 60)) + ':' + pad(c.event.minute % 60) : '' } : {}),
    rhythm: !plan ? 'none' : plan.level === 'day' ? (plan.weekdays ? 'days' : 'daily') : plan.level,
    weekdays: plan?.weekdays ?? fresh.weekdays, target: plan?.target ?? 1, part: plan?.part ?? '',
    level: c.level ?? 0, blocks: c.sequence ? copyBlocks(blocksOf(c.sequence)) : fresh.blocks,
  };
}

const stepKind = (s: Step): string => (s.rest ? 'rest' : s.breathe ? 'breathe' : 'work');
const stepRows = (b: number, steps: Step[]): string => steps.map((s, i) => `
  <div class="steprow">
    <input data-b="${b}" data-i="${i}" data-f="name" value="${esc(s.name)}" placeholder="Step" aria-label="Step name" list="exlist">
    <input data-b="${b}" data-i="${i}" data-f="seconds" type="number" min="1" inputmode="numeric" value="${s.seconds}" aria-label="Seconds">
    <span>s</span>
    <select data-b="${b}" data-i="${i}" data-f="kind" aria-label="Kind of step">${['work', 'rest', 'breathe'].map(k =>
      `<option ${k === stepKind(s) ? 'selected' : ''}>${k}</option>`).join('')}</select>
    <button data-do="up" data-b="${b}" data-i="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
    <button data-do="del" data-b="${b}" data-i="${i}" aria-label="Remove">×</button>
  </div>`).join('') + `<button class="add" data-do="add" data-b="${b}">+ Add a step</button>`;
const blockHtml = (b: Block, i: number, n: number): string => `
  <div class="block">
    <div class="bhead">
      <input data-b="${i}" data-f="bname" value="${esc(b.name)}" placeholder="Phase: warm-up, strength…" aria-label="Phase name">
      <label class="inline">× <input data-b="${i}" data-f="rounds" type="number" min="1" inputmode="numeric" value="${b.rounds}" aria-label="Rounds"></label>
      ${n > 1 ? `<button data-do="delblock" data-b="${i}" aria-label="Remove phase">×</button>` : ''}
    </div>
    ${stepRows(i, b.steps)}
    <label class="check"><input data-b="${i}" data-f="hard" type="checkbox" ${b.hard ? 'checked' : ''}>Strength work: follows the level</label>
  </div>`;

/** Fills a draft from a template, keeping its identity and, for an event, its date. */
function applyTemplate(d: Draft, t: Template): void {
  d.name = t.name; d.color = t.color; d.kind = t.kind === 'circuit' ? 'session' : t.kind === 'event' ? 'event' : 'check';
  d.minutes = t.minutes ?? 0; d.optional = !!t.optional;
  d.rhythm = t.rhythm; d.weekdays = t.weekdays ?? d.weekdays; d.target = t.target ?? 1; d.part = t.part ?? '';
  if (t.sequence) d.blocks = copyBlocks(blocksOf(t.sequence));
}

function formHtml(d: Draft, parts: { id: string; name: string }[]): string {
  const isEvent = d.kind === 'event';
  const dayLevel = !isEvent && (d.rhythm === 'daily' || d.rhythm === 'days');
  const needsTarget = !isEvent && d.rhythm !== 'none' && (d.kind === 'count' || d.kind === 'avoid' || !dayLevel);
  const targetLabel = d.kind === 'avoid' ? 'At most, a ' + per(d.rhythm) : d.kind === 'count' ? 'How many a ' + per(d.rhythm) : 'Times a ' + per(d.rhythm);
  const focus = d.kind === 'session' ? focusText(phases(d.blocks)) : '';
  const total = sequenceSeconds(phases(d.blocks));
  return `
  <header><h2>${d.id ? 'Edit activity' : 'New activity'}</h2><button data-do="close" aria-label="Close">×</button></header>
  <div class="fields">
    ${d.id ? '' : `<div class="field"><span>Start from</span><div class="templates">${TEMPLATES.map(t =>
      `<button data-do="template" data-v="${t.key}" style="--c:var(--c-${t.color})">${esc(t.name)}</button>`).join('')}</div></div>`}
    <label class="field"><span>Name</span><input data-f="name" value="${esc(d.name)}" placeholder="Capoeira class, Run, Batizado…" autocomplete="off"></label>
    <div class="field"><span>Colour</span><div class="swatches">${COLORS.map(c =>
      `<button data-do="color" data-v="${c}" class="${c === d.color ? 'on' : ''}" style="--c:var(--c-${c})" aria-label="${c}"></button>`).join('')}</div></div>
    <div class="field"><span>Kind</span><div class="seg">${KINDS.map(([k, name]) =>
      `<button data-do="kind" data-v="${k}" class="${k === d.kind ? 'on' : ''}">${name}</button>`).join('')}</div>
      <small>${KINDS.find(k => k[0] === d.kind)![2]}</small></div>
    ${d.kind === 'count' ? `<label class="field"><span>Unit</span><input data-f="unit" value="${esc(d.unit)}" placeholder="glass, page, km…" autocomplete="off"></label>` : ''}
    ${d.kind === 'session' ? `
    <div class="field"><span>Phases</span>
      ${d.blocks.map((b, i) => blockHtml(b, i, d.blocks.length)).join('')}
      <button class="add" data-do="addblock">+ Add a phase</button>
      <datalist id="exlist">${EXERCISES.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
      <small>Total: ${Math.floor(total / 60)} min ${total % 60} s${focus ? ' · ' + esc(focus) : ''}. Steps named from the library count towards their muscle groups.</small></div>
    <label class="field"><span>Level</span><input data-f="level" type="number" min="${MIN_LEVEL}" max="${MAX_LEVEL}" inputmode="numeric" value="${d.level}">
      <small>0 plays it as written. Each level up adds 5 seconds to the strength work; every third switches to a harder variation. It also moves when you say a session was too easy or too hard.</small></label>` : ''}
    ${isEvent ? `
    <div class="row2">
      <label class="field"><span>Date</span><input data-f="day" type="date" value="${d.day}"></label>
      <label class="field"><span>Starts at</span><input data-f="time" type="time" value="${d.time}"></label>
    </div>
    <div class="row2">
      <label class="field"><span>Last day, if several</span><input data-f="until" type="date" value="${d.until}" min="${d.day}"></label>
      <label class="field"><span>Place</span><input data-f="place" value="${esc(d.place)}" autocomplete="off"></label>
    </div>` : ''}
    ${isEvent || d.kind === 'check' ? `<label class="field"><span>Length, in minutes</span><input data-f="minutes" type="number" min="0" inputmode="numeric" value="${d.minutes || ''}" placeholder="optional">
      <small>Ticking it adds this much to your training time.</small></label>` : ''}
    ${isEvent ? '' : `<label class="field"><span>Rhythm</span><select data-f="rhythm">${RHYTHMS.map(([r, name]) =>
      `<option value="${r}" ${r === d.rhythm ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`}
    ${!isEvent && d.rhythm === 'days' ? `<div class="field"><span>Days</span><div class="seg days">${DAY_NAMES.map((n, i) =>
      `<button data-do="wd" data-v="${i}" class="${d.weekdays.includes(i) ? 'on' : ''}">${n[0]}</button>`).join('')}</div></div>` : ''}
    ${needsTarget ? `<label class="field"><span>${targetLabel}</span><input data-f="target" type="number" min="1" inputmode="numeric" value="${d.target}"></label>` : ''}
    ${dayLevel ? `<label class="field"><span>Part of day</span><select data-f="part"><option value="">All day</option>${parts.map(p =>
      `<option value="${p.id}" ${p.id === d.part ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
    ${d.kind !== 'avoid' ? `<label class="check"><input data-f="optional" type="checkbox" ${d.optional ? 'checked' : ''}>Optional: never shows as skipped</label>` : ''}
    <p class="err" role="alert"></p>
  </div>
  <footer>${d.id ? '<button class="danger" data-do="delete">Delete</button>' : ''}<span></span>
    <button data-do="close">Cancel</button><button class="primary" data-do="save">Save</button></footer>`;
}

/** Slides the sheet away; its content is cleared once it is out of sight. */
export function closeSheet(host: EditorHost): void {
  host.sheet.classList.remove('open');
  setTimeout(() => { if (!sheetOpen(host)) host.sheet.replaceChildren(); }, 320);
}
export const sheetOpen = (host: EditorHost): boolean => host.sheet.classList.contains('open');

export function panel(host: EditorHost): HTMLElement {
  host.sheet.replaceChildren();
  const p = document.createElement('div');
  p.className = 'panel';
  host.sheet.appendChild(p);
  void host.sheet.offsetHeight;          // let the browser see the panel off screen first, so it slides up
  host.sheet.classList.add('open');
  host.sheet.onclick = e => { if (e.target === host.sheet) closeSheet(host); };
  return p;
}

/** The list of activities, with a way to add one. */
export function openCounters(host: EditorHost): void {
  const p = panel(host), db = host.db;
  p.innerHTML = `
  <header><h2>Activities</h2><button data-do="close" aria-label="Close">×</button></header>
  <div class="list">${db.counters.map(c => `
    <button class="crow" data-do="edit" data-id="${esc(c.id)}"><i style="--c:var(--c-${c.color})"></i>
      <b>${esc(c.name)}</b><small>${esc(rhythmText(c, db.openPlan(c.id)))}</small></button>`).join('')
    || '<p class="empty">Nothing yet. Add a class, a circuit or an event.</p>'}</div>
  <footer><span></span><button class="primary" data-do="new">+ New activity</button></footer>`;
  p.onclick = e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b) return;
    if (b.dataset.do === 'close') closeSheet(host);
    else if (b.dataset.do === 'new') openEditor(host, null, {}, true);
    else if (b.dataset.do === 'edit') openEditor(host, b.dataset.id!, {}, true);
  };
}

/** The form for one activity; `id` null makes a new one, in the part of day and on the day given (the day only matters to an event). */
export function openEditor(host: EditorHost, id: Id | null, preset: { part?: string; day?: DayKey } = {}, fromList = false): void {
  const p = panel(host), db = host.db, d = { ...draftOf(db, id, host.todayKey), ...(id ? {} : preset) };
  const draw = (): void => { p.innerHTML = formHtml(d, db.settings.parts); };
  const blockOf = (e: HTMLElement): Block => d.blocks[Number(e.dataset.b)]!;
  const listOf = (e: HTMLElement): Step[] => blockOf(e).steps;
  draw();
  if (!id) p.querySelector<HTMLInputElement>('[data-f="name"]')?.focus();

  // typing updates the draft without redrawing, so the caret stays put
  p.oninput = e => {
    const t = e.target as HTMLInputElement | HTMLSelectElement, f = t.dataset.f; if (!f) return;
    const num = (): number => Math.max(1, Math.round(Number(t.value)) || 1);
    if (t.dataset.b != null && t.dataset.i != null) {
      const s = listOf(t)[Number(t.dataset.i)]!;
      if (f === 'name') s.name = t.value; else if (f === 'seconds') s.seconds = num();
      else { s.rest = t.value === 'rest' || undefined; s.breathe = t.value === 'breathe' || undefined; }
    } else if (t.dataset.b != null) {
      const b = blockOf(t);
      if (f === 'bname') b.name = t.value; else if (f === 'rounds') b.rounds = num(); else b.hard = (t as HTMLInputElement).checked || undefined;
    } else if (f === 'name') d.name = t.value;
    else if (f === 'unit') d.unit = t.value;
    else if (f === 'minutes') d.minutes = Math.max(0, Math.round(Number(t.value)) || 0);
    else if (f === 'day') { if (t.value) d.day = t.value; }
    else if (f === 'until') d.until = t.value;
    else if (f === 'time') d.time = t.value;
    else if (f === 'place') d.place = t.value;
    else if (f === 'level') d.level = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(Number(t.value)) || 0));
    else if (f === 'target') d.target = num();
    else if (f === 'part') d.part = t.value;
    else if (f === 'optional') d.optional = (t as HTMLInputElement).checked;
    else if (f === 'rhythm') { d.rhythm = t.value as Rhythm; draw(); }
  };
  p.onclick = e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b) return;
    const act = b.dataset.do!, i = Number(b.dataset.i);
    if (act === 'close') { if (fromList) openCounters(host); else closeSheet(host); return; }      // back to where it was opened from
    if (act === 'color') d.color = b.dataset.v as ColorKey;
    else if (act === 'template') applyTemplate(d, TEMPLATES.find(t => t.key === b.dataset.v)!);
    else if (act === 'kind') { d.kind = b.dataset.v as Kind; if (d.kind === 'avoid' && d.rhythm === 'days') d.rhythm = 'daily'; }
    else if (act === 'wd') { const v = Number(b.dataset.v); d.weekdays = d.weekdays.includes(v) ? d.weekdays.filter(x => x !== v) : [...d.weekdays, v].sort(); }
    else if (act === 'add') listOf(b).push({ name: '', seconds: 30 });
    else if (act === 'addblock') d.blocks.push({ name: '', rounds: 1, steps: [{ name: '', seconds: 30 }] });
    else if (act === 'delblock') d.blocks.splice(Number(b.dataset.b), 1);
    else if (act === 'del') listOf(b).splice(i, 1);
    else if (act === 'up') { const l = listOf(b); [l[i - 1], l[i]] = [l[i]!, l[i - 1]!]; }
    else if (act === 'delete') {
      if (confirm('Delete "' + d.name + '" and everything logged for it? This cannot be undone.')) { db.deleteCounter(id!); closeSheet(host); }
      return;
    } else if (act === 'save') { const err = save(host, d); if (err) p.querySelector('.err')!.textContent = err; else closeSheet(host); return; }
    draw();
  };
}

/** Writes the draft to the database. Returns a message if it cannot be saved. */
function save(host: EditorHost, d: Draft): string | null {
  const db = host.db, name = d.name.trim();
  if (!name) return 'Give it a name.';
  if (d.kind === 'session') {
    if (d.blocks.some(b => !b.steps.length)) return 'Every phase needs at least one step.';
    if (d.blocks.some(b => b.steps.some(s => !s.name.trim()))) return 'Every step needs a name.';
  }
  const isEvent = d.kind === 'event';
  if (!isEvent && d.rhythm === 'days' && !d.weekdays.length) return 'Pick at least one day.';
  if (isEvent && d.until && d.until < d.day) return 'The last day is before the first.';
  const [hh, mm] = d.time.split(':').map(Number);
  const old = d.id ? db.counters.find(c => c.id === d.id) : undefined;
  const clean = (l: Step[]): Step[] => l.map(s => ({ name: s.name.trim(), seconds: s.seconds, ...(s.rest ? { rest: true } : {}), ...(s.breathe ? { breathe: true } : {}) }));
  const c: Counter = {
    id: old?.id ?? newId('c'), order: old?.order ?? db.counters.reduce((a, x) => Math.max(a, x.order), -1) + 1, createdAt: old?.createdAt ?? Date.now(),
    name, color: d.color, measure: d.kind === 'count' || d.kind === 'avoid' ? 'count' : 'check', intent: d.kind === 'avoid' ? 'avoid' : 'do',
    ...(old?.short && old.name === name ? { short: old.short } : {}),
    ...(d.optional && d.kind !== 'avoid' ? { optional: true } : {}),
    ...(d.minutes > 0 && (isEvent || d.kind === 'check') ? { minutes: d.minutes } : {}),
    ...(isEvent ? { event: { day: d.day, ...(d.until && d.until > d.day ? { until: d.until } : {}),
                             ...(d.time ? { minute: hh! * 60 + (mm ?? 0) } : {}), ...(d.place.trim() ? { place: d.place.trim() } : {}) } } : {}),
    ...(d.kind === 'count' && d.unit.trim() ? { unit: d.unit.trim() } : {}),
    ...(d.kind === 'session' ? { sequence: phases(d.blocks.map(b => ({ name: b.name.trim(), rounds: b.rounds, steps: clean(b.steps), ...(b.hard ? { hard: true } : {}) }))) } : {}),
    ...(d.kind === 'session' && d.level ? { level: d.level } : {}),
  };
  const dayLevel = d.rhythm === 'daily' || d.rhythm === 'days';
  const spec: PlanSpec | null = isEvent || d.rhythm === 'none' ? null : {
    level: dayLevel ? 'day' : d.rhythm as 'week' | 'month', clock: 'calendar',
    target: dayLevel && (d.kind === 'check' || d.kind === 'session') ? 1 : Math.max(1, d.target),
    ...(d.rhythm === 'days' ? { weekdays: [...d.weekdays].sort() } : {}),
    ...(dayLevel && d.part ? { part: d.part } : {}),
  };
  db.saveCounter(c);
  db.setPlan(c.id, spec, host.todayKey);
  return null;
}
