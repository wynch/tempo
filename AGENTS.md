Tempo: a training app centred on sport, fitness, events and capoeira (the owner's direction since 2026-12-06; it began as a general counter of recurring tasks). Classes, circuits and events are seen at every scale of time, from a 40-second circuit step to a year. A static single-page app in TypeScript; data stays in the browser (IndexedDB) and is portable through JSON export and import. This file is the whole working agreement for this folder.

## Run, check, build

| What | How |
|---|---|
| Build | `npm run build` → `dist/` (bundle, `web/` copied in). `npm run watch` rebuilds on change. |
| Type-check | `npm run check` |
| Tests | `npm test` (Node's test runner on the TypeScript sources; no DOM) |
| Preview | any static server on `dist/` (locally: preview config `tempo`, port 8811). Build first. |
| Deploy | push to `main`: `.github/workflows/deploy.yml` checks, builds and publishes `dist/` to GitHub Pages (https://wynch.github.io/tempo/) |
| Icons | `node scripts/icons.mjs` redraws the PNG icons in `web/` |
| Motion study | any static server on `study/` (locally: preview config `tempo-study`, port 8812): the original prototype with its tuning sliders. Reference only. |

Node 24 runs the tests straight from `.ts` files, so imports carry the `.ts` extension, type imports are marked `type`, and there are no enums or parameter properties.

## Files

| Path | Holds |
|---|---|
| `src/model/types.ts` | The records: Counter (an activity; `event` makes it a dated one), Plan, Sequence, Tick, Placement, Settings, and DbData (also the export format) |
| `src/model/templates.ts` | Ready-made activities (capoeira class, roda, movement drill, music practice, strength circuit, workshop…) for the editor and the sample data |
| `src/model/exercises.ts` | The exercise library (bodyweight, drawn from capoeira): name, muscle groups, cue; what a circuit trains (`focusOf`, `focusText`) and a week by muscle group (`weekBalance`) |
| `src/model/figure.ts` | A pose per exercise (joint positions) and `figureSvg`: the drawing, with the working parts coloured |
| `src/model/sequence.ts` | A circuit as phases (`blocksOf` reads the old and new shapes), its length, and `leveled`: the circuit as played at a level |
| `src/model/programs.ts` | Complete weeks of home workouts built from the library, on the rules under "Session design" |
| `src/model/dates.ts` | Local-date arithmetic, Monday weeks, ISO week numbers |
| `src/model/derive.ts` | Pure: records → what a day shows (`buildDay`), month totals, colour steps |
| `src/store/db.ts` | `Db`: all records in memory, changes written through a `Persistence`; `validate`, export, import |
| `src/store/idb.ts` | IndexedDB persistence |
| `src/store/seed.ts` | Sample data for a first run: a capoeira and fitness season (five activities, the year so far, four events around today) |
| `src/engine/tree.ts` | The view tree for one year (year → months → weeks → days → parts of day → items) |
| `src/engine/layout.ts` | Pure: depth and focus → numbers per node. The motion rules live here. |
| `src/engine/app.ts` | State, the DOM view, the session clock, input, the menu |
| `src/ui/editor.ts` | The sheet that lists, creates and edits activities |
| `src/ui/programs.ts` | The Programs sheet (the week by muscle group, programs to add) and the Exercises sheet (the drawn library) |
| `src/ui/week.ts` | The week sheet: one week planned as a whole, with moving or skipping one session |
| `src/ui/update.ts` | Sees that a newer build is deployed, and switches to it |
| `src/main.ts` | Opens the database, seeds on first run, registers the service worker, starts the app |
| `web/` | `index.html`, `styles.css`, the manifest, icons and `sw.js`, copied to `dist/` (the build stamps `sw.js` with a hash) |
| `test/` | Tests for dates, derivations, events, the store, the layout and the service worker (run against a stand-in for cache storage). `fixture.ts` is the data most of them run on (the first sample data: everyday counters) |
| `study/` | The motion study (plain JS, sample data). Do not grow it. |

## The model (agreed with the owner, 2026-11-16)

- A loop is a period divided into cells and repeated. A circuit and a week are the same shape; they differ by clock (stopwatch, calendar, or elastic: due some time after the last tick) and by how tightly things sit in a cell.
- Levels are named cells, not divisions of the clock: step, round, session, part of day, day, week, month, season, year.
- A plan lives at the coarsest level where it is true ("gym 3× this week") and may be pushed down to a finer cell. A tick is always an exact instant.
- The log is the source of truth. Streaks, totals, "time since last" and cell colours are derived, never stored.
- A day is derived once (`DayModel`) and may be shown in two places (a week that straddles two months has a view copy under each).
- An item's kind comes from its counter: `session` if it has a sequence, `avoid` if its intent is avoid, else `count` or `check`.
- Words: the code says counter, the page says activity. The page's kinds are Session (code `check`), Circuit (code `session`), Event (a `check` with `event`), Count, and Limit (code `avoid`).
- An event is an activity with a date instead of a plan (`Counter.event`: day, last day, start minute, place). It is a row on each of its days, in the part of day it starts in, ticked as "went". Recurring things (a weekly roda) are ordinary activities with a rhythm.

## The interface rules

- One surface and one number: depth `z` (0 year, 1 month, 2 week, 3 day, 4 part of day, 5 item). In-between depths are usable states.
- Every cell has three states: a mark inside its grandparent, a row inside its parent, and opened (`r` row-ness, `m` open-ness).
- Nothing is replaced: a node is the same element at every depth and shows more as it gains room.
- A cell opening moves its children in two beats: travel (small marks go to the start of their rows), then unfold (they widen into rows). Rows always fit the parent's current height. Text shows only once a row is tall and wide enough.
- Sliding to a neighbour is a page turn: both cells stay fully open. Never blend two layouts.
- Time runs downward. The header is the breadcrumb of the cells you are inside. There is one "now" line; it becomes the playhead of a running session and is hidden in the year view.
- The year is one strip per month, left-aligned, five colour steps, a total per row, and filter chips per counter.
- Weeks are cut at month ends only in the month view; an opened week always has seven days.
- Plain 2D only.
- Two levels (agreed 2026-12-06). Far (year, month; `z` under 1.5) is the log only: what was done, time trained, events; nothing planned shows there. Close (week and deeper) is the plan and the session: coming days show what is planned, past days step back and keep full strength only for what was done. A past day can still be opened, so a forgotten tick can be added. A playing session takes the screen: bigger step and drawing, header dimmed, no "now" line, screen kept awake.

## Session design (literature checked 2026-12-06, from abstracts and summaries, not full papers)

The programs and their tests follow these; change them only with a better source.

- Fast, skilful work first, strength next: what comes early gains most strength (Nunes et al. 2021).
- Density comes from alternating muscle groups, not from resting everything: supersets roughly halve session time at equal volume (Iversen et al. 2021). A muscle needs about 60 to 90 seconds before it works again; more brings no measurable gain in muscle growth (Singer et al. 2024).
- Over a week, hard sets per muscle group are what count (at least four), not how many days it is trained (frequency meta-analyses after 2016 find no effect at equal volume).
- Effort close to the limit, not to failure (Refalo et al. 2023). Progress one variable at a time. No scheduled light week: the one trial found none helped (Coleman et al. 2024).
- Static holds of 60 seconds or more just before fast work cost a few percent of output (Behm et al. 2016), so warm-ups are dynamic and holds stay short or come last. Range of motion follows frequency: at least five days and five minutes a week (Thomas et al. 2018).
- Cool-downs do little for recovery (Van Hooren and Peake 2018): the end is two minutes, kept for calm. Slow breathing rests on small studies only: it is used for pacing and calm, and not presented as faster recovery.

## Decisions

- Sync between devices is out for now (owner's decision, 2026-11-17): the target is portability, through export and import of the whole database. Keep `Persistence` as the seam a sync layer could sit behind.
- TypeScript, bundled with esbuild, no UI framework: the surface is driven by `layout()` and direct style writes each frame.

## State of things

Done: model, store, export/import; the engine on real dates; ticking (check, +1, removing a logged row by tapping it); the session player writing to the log; creating, editing and deleting counters, rhythms and circuits; week and month plans with their tray and the refine drag; part of day as a zoom stop; other years; reduced motion; offline install; deploy.

How some of it works:
- Changing a rhythm ends the old plan yesterday and starts a new one today (`Db.setPlan`), so past days keep the plan they had.
- A week or month plan floats: its item sits in every day of the period under "This week" / "This month", is counted over the whole period (`periodN`), and never shows as missed. A tick therefore refreshes every day of its period.
- Refine: dragging a chip from a week's or month's tray onto a day pins the floating plan there (a `Placement`; `Db.togglePlacement`). A pinned item sits with the day's own items, can be missed, and counts in the day's score. Dropping the chip on a pinned day unpins it. Once as many days are pinned as the plan asks for, the plan no longer floats over the other days of the period. Past days refuse the drop. The drag is the `refine` gesture in `app.ts`.
- Direct editing (`hold`, and the `swipe` gesture in `app.ts`): a long press (480 ms) on a row opens its counter, with a ring building on the row while it is held; a long press on the open day's background or on a part-of-day heading starts a new counter there. A row of the open day swipes sideways: right past the threshold runs its own action (Done, Undo, +1, Play), left opens the editor; the row carries the label of what letting go will do. The "+" in the header starts a new counter. The sheet slides up; Cancel returns to where it was opened from.
- Part of day is a level of its own (`PartNode`, depth 4): All day, the parts from the settings, then "This week" and "This month". The day view is unchanged (headings with their rows). Zooming into a part makes it take the day's body, its heading growing into a title with the hours it covers, while the other parts keep their size and slide off; rows keep their size, the part gains room. An item then opens inside its part the same way (`layDay` holds both stops). Tapping an item from the day goes straight to it, past its part. Moving past the last item of a part goes out to the part, across, and back in (`crossPart`).
- Items are positioned in the day's body, not inside their part's element: a part's element is only its heading. Their focus path is part (`f3`) then item (`f4`).
- An open part shows an hour ruler in the room under its rows (`rulerId` in the layout, `fillRuler` in `app.ts`): a line per hour over the hours the part covers (the whole day for "All day", none for the floating groups), and every tick of that day within those hours as a pill at its time, in up to three lanes. On today's ruler the now line sits at its true time.
- Updates: the build writes one id (a hash of `src/` and `web/`) into the bundle, `version.json` and the service worker's cache name. A running copy compares itself with `version.json` (`src/ui/update.ts`) shortly after start, when it comes back to the front, and every 15 minutes; a newer build shows an Update button in the header, and the menu has "Check for update". The service worker fetches with `no-cache` so GitHub Pages' ten-minute HTTP cache cannot serve an old file.
- The breadcrumb shows at most the three nearest ancestors; older crumbs and the brand give way.
- IndexedDB is at version 2 (the `placements` store). An export without `placements` still loads.
- The tree holds one year. Another year is named in the address (`#2025`) and changing year reloads the page.
- A structural change (counter, plan, import) rebuilds every day from the records (`refreshAll`); a tick rebuilds only its days (`refreshDays`).
- The service worker is network-first, so a deploy shows at once and the cache only answers offline.
- Events on the surface: a day that holds one carries a diamond at every depth (`ev` class, from `DayModel.vals.events`); the year's filter row has one "Events" chip for all of them, and the month total then counts them. Today lists the next three events to come under "Coming up" (`ItemModel.away` = days left; `COMING` in `derive.ts`); such a row is never a mark, and its action goes to the event's day (`gotoDay`).
- Training time: a tick's `seconds`. A circuit logs its length; a session or event with a length (`Counter.minutes`) logs it when ticked. The month view shows each week's total under its name, an open month shows its total in the tray; both follow the filter.
- A new activity can start from a template (`src/model/templates.ts`); the "+" and the long press pass the open day, which becomes a new event's date.
- Home workouts: a circuit step is matched to the exercise library by its name (case-insensitive), nothing is stored. A known step has muscle groups, a cue and a drawing; the editor suggests the library's names. A circuit's row says what it mostly trains; the step being played shows its drawing and cue (the expanded step is `KEXP` tall). Seven groups: legs, hips, core, arms (with shoulders and chest), back, cardio, mobility; a step's seconds are shared between its groups.
- Drawings: a side-view body from eleven joints per pose (`POSES`), drawn with tapering limbs, feet and hands; the torso has three regions (chest, belly, back). An exercise with a clear direction has an arrow (`MOVES`, three points of a curve; `true` for there and back). The first group of an exercise is drawn in the accent colour, the others lighter; core and back are the two sides of the torso (`front` tells which side the chest is), arms light the chest too, hips are the hip joint, cardio and mobility are a badge. To add an exercise: one entry in `EXERCISES`, one in `POSES`; a test checks every exercise has a pose inside its box.
- Programs (menu): adding one creates its circuits as ordinary activities on their weekdays from today, skipping names already there. The sheet shows the week in view by muscle group, planned (outline) against played (filled). A test checks each program reaches every group.
- Phases: a circuit is a list of blocks (`Sequence.blocks`: name, rounds, steps, `hard` for strength work); older circuits (`rounds`, `steps`, `after`) still load and are read through `blocksOf`. A step is work, rest or breathe. A breathe step shows a ring around its figure that grows for 4 seconds and shrinks for 6 (CSS only).
- Level: `Counter.level` (−3 to 9) changes only the work steps of `hard` blocks, through `leveled`: +5 seconds a level, and every third level the harder variation from `LADDERS` at the base time; a level down takes the easier variation, or 5 seconds off. After a circuit with strength work ends, a bar asks "Too easy / Right / Too hard" and moves the level by one. The stored circuit never changes; the day is derived from the leveled one.
- Two levels in code: the stage carries `far` (z < 1.5) and `playing`; a past day carries `past`; an item with anything logged carries `any`. CSS hides items without `any` when far, and fades them in past days. The heat of a day (`vals.all`) is time logged over 75 minutes (`DayModel.minutes`: tick seconds, else 10 for a session and 2 for a count), no longer a score against the plan; the month total in the year view is that time. The open step of a playing circuit grows with the screen (`stepExpand`), and the drawing with it (`--fs`). A Wake Lock is held while a run plays.
- "How was it" is kept on the tick (`Tick.effort`: 1 easy, 0 right, -1 hard; `Db.setEffort`) and shown on a done daily circuit.
- One session moved or skipped: a `Placement` with `off` says "not on this day" (the session of a day plan is skipped or was moved away); a plain one on a day the plan does not cover is a session moved there (`ItemModel.moved`, found by `dayPlanOn`). `Db.skip`, `Db.unskip`, `Db.move`; the plan is never touched, and a tick on a skipped day still shows. In the week view a long press lifts a session still to come (`canMove`); drop it on a day, or on the "Not this time" bar (`#skip`).
- The week sheet (`src/ui/week.ts`, the "Plan" chip of a week not yet over): day by day with a move-or-skip select per session, day buttons to pin the plans that float, what was skipped with "Put back", and the week by muscle group.
- The far log by muscle group: in the month view each week carries seven small bars (`weekLog`, `.bal`), one per group in the order of `GROUPS`: hard sets played against `MIN_SETS`; for mobility and cardio, minutes against `WEEK_MINUTES` (the cardio figure is ours, not from the literature). They have no labels.
- The Programs sheet also shows the hard sets planned per muscle group over the week (`setsOf`, `MIN_SETS`), in the accent colour when under four.

Not done: a program is not a record (no removing it in one go); a moved session is two marks with no link, so "Put back" on the old day leaves the new one; past days are dimmed, not folded shorter; the muscle bars have no labels and none in the year view; repetitions or sets instead of seconds; logging more about a session (distance, effort, a note) or a different length than planned; grades (cordas) and a movement or song library for capoeira; a countdown or preparation plan tied to an event; going to an event in another year lands on that year's overview, not its day; holding a dragged chip over a row to spring it open and drop one level deeper; adding or moving a tick by touching the hour ruler; editing the parts of day (names and boundaries); elastic plans (due some days after the last tick) are in the model but not offered; reordering counters; archiving instead of deleting; reminders (no push server, so nothing can fire while the app is closed). Touch pinch is written but untested on a real phone.

## Rules

- Page copy is English, plain words, short sentences.
- Keep `model/`, `store/db.ts` and `engine/layout.ts` free of the DOM so they stay testable.
- Run `npm run check` and `npm test` before calling a change done.
- The published site shares its origin with the owner's other apps on GitHub Pages, so browser storage is shared too. Everything Tempo stores carries its name (the `tempo` database, caches named `tempo-<build>`), and the service worker reads, writes and deletes only its own caches. A test checks it.
- The repository is public. No personal data in files or commits: the commit identity is a GitHub no-reply address, set in this repository's own git config.
