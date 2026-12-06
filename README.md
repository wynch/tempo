# Tempo

Training seen at every scale of time: from a 40-second step of a circuit to a whole season. Built around capoeira and fitness: classes, rodas, drills, music practice, and the events ahead.

**Open it: https://wynch.github.io/tempo/**

One surface, one gesture. Pinch or scroll to change depth (year, month, week, day, part of day, item); tap to go in; drag to move to a neighbour. An activity is the same thing at every depth: a mark in the year, a row in the day, a list of steps when opened.

- **Two levels.** Close up is for planning and for doing: the week ahead, today, the session that takes the whole screen while it plays. Zoom out and only the log is left: what was done, how long, and the events.
- **Sessions, circuits, events.** Tick a class or a run, play a timed circuit step by step, put a workshop or a batizado on its date. Counts and limits are there too.
- **Start from a template.** Capoeira class, roda, movement drill, music practice, strength circuit, Tabata, and more.
- **Home workouts, no equipment.** Two complete weekly programs of capoeira-inspired sessions, about 23 minutes each, built on what the training literature supports: fast work first, strength in alternating pairs so the session never stops, a calm end, and enough hard sets a week for every muscle group.
- **Sessions in phases.** Warm-up, skill, strength, finisher, down; steps are work, rest, or breathing with a visual pacer.
- **It adapts.** Say a session was too easy or too hard and the next one moves a level: five seconds more, or a harder variation.
- **A drawn exercise library.** 35 exercises, each with a figure showing the muscles that work and a one-line cue, shown again while you play the step.
- **Events stay in sight.** A diamond on their day in the year, and the next ones listed on today with the days left.
- **Training time adds up.** Each week and month shows the hours trained.
- **Any rhythm.** Every day, some weekdays, or so many times a week or a month.
- **Plan the week.** Open a week and tap Plan: every day with its sessions, the muscle groups covered, and what is still to place. Move one session to another day or skip it this once, there or by holding it and carrying it; the rhythm stays as it is.
- **Plan loosely, then refine.** "Gym three times this week" floats over the week; drag it onto a day when you know which.
- **Edit in place.** Long-press a row to edit it, or the day itself to add something there. Swipe a row right to tick it, left to edit.
- **Readable at a glance.** The year is one strip per month; filter it by activity to see streaks and gaps.
- **Yours.** Everything stays in your browser. Export it as one JSON file, import it elsewhere. No account, no server.
- **Works offline** and installs to the home screen.

## Develop

```bash
npm install
npm run build     # → dist/
npm run check     # types
npm test          # model, store and layout
```

Serve `dist/` with any static server. Pushing to `main` checks, builds and deploys to GitHub Pages.

[AGENTS.md](AGENTS.md) describes the model, the interface rules and the layout of the code. `study/` holds the original motion study.
