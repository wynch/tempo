// A drawing per exercise: a side-view body built from joint positions, with the parts that work coloured.
// Limbs taper, the torso has a chest, a belly and a back, and an arrow shows the movement where there is one.
// Pure: a pose and its muscle groups in, an SVG string out. Colours come from the stylesheet (.fig classes).

import { exercise, type Group } from './exercises.ts';

type Pt = [number, number];
/** Joints in a 100×100 box, y downward, floor at y = 90. Limb A is the near side, B the far side. */
export interface Pose {
  head: Pt; sh: Pt; hip: Pt;
  armA: [Pt, Pt]; armB: [Pt, Pt];       // elbow, hand
  legA: [Pt, Pt]; legB: [Pt, Pt];       // knee, foot
  /** Which way the chest faces, to tell the front of the torso (core) from its back. Default: to the right. */
  front?: Pt;
  /** A wall at this x, for the handstand. */
  wall?: number;
  /** The path the moving part follows, as a curve through three points, drawn as an arrow. `both` puts a head at each end. */
  move?: [Pt, Pt, Pt];
  both?: boolean;
}

const P = (head: Pt, sh: Pt, hip: Pt, armA: [Pt, Pt], armB: [Pt, Pt], legA: [Pt, Pt], legB: [Pt, Pt], extra: Partial<Pose> = {}): Pose =>
  ({ head, sh, hip, armA, armB, legA, legB, ...extra });
const DOWN: Pt = [0, 1], UP: Pt = [0, -1];

export const POSES: Record<string, Pose> = {
  'Ginga': P([52, 23], [48, 34], [46, 56], [[60, 40], [62, 28]], [[38, 44], [30, 52]], [[60, 70], [62, 90]], [[36, 74], [22, 90]]),
  'Low ginga': P([56, 37], [50, 46], [44, 64], [[62, 52], [65, 40]], [[38, 56], [30, 64]], [[62, 72], [64, 90]], [[32, 80], [15, 90]]),
  'Cocorinha squat': P([53, 41], [48, 52], [41, 75], [[60, 58], [63, 45]], [[57, 63], [66, 56]], [[62, 66], [56, 90]], [[59, 69], [51, 90]]),
  'Esquiva lunges': P([65, 43], [57, 50], [44, 65], [[68, 56], [71, 44]], [[57, 67], [60, 84]], [[62, 74], [60, 90]], [[30, 79], [14, 90]]),
  'Esquiva lateral': P([71, 36], [62, 45], [50, 64], [[74, 58], [79, 74]], [[55, 37], [66, 28]], [[66, 74], [74, 90]], [[34, 74], [26, 90]]),
  'Negativa hold': P([26, 46], [30, 58], [40, 78], [[24, 73], [20, 89]], [[41, 56], [45, 44]], [[60, 80], [81, 85]], [[53, 66], [45, 90]]),
  'Jump squats': P([50, 11], [50, 23], [50, 47], [[58, 15], [61, 3]], [[42, 15], [39, 3]], [[57, 60], [53, 77]], [[45, 61], [40, 77]]),
  'Meia lua de frente': P([40, 16], [42, 28], [46, 54], [[52, 36], [56, 26]], [[32, 38], [26, 47]], [[64, 48], [83, 41]], [[45, 72], [44, 90]]),
  'Queixada': P([33, 19], [38, 30], [46, 54], [[48, 38], [55, 30]], [[28, 37], [20, 30]], [[66, 46], [86, 37]], [[46, 72], [46, 90]]),
  'Armada': P([27, 26], [34, 36], [48, 54], [[41, 48], [49, 42]], [[24, 44], [16, 38]], [[68, 50], [89, 47]], [[48, 72], [50, 90]]),
  'Bênção': P([38, 18], [40, 30], [44, 54], [[35, 44], [46, 48]], [[30, 40], [38, 47]], [[62, 50], [83, 54]], [[44, 72], [42, 90]]),
  'Martelo': P([25, 30], [32, 40], [48, 56], [[42, 47], [50, 41]], [[22, 49], [14, 55]], [[66, 48], [84, 34]], [[48, 74], [50, 90]]),
  'Ginga with kicks': P([40, 18], [42, 30], [46, 54], [[52, 38], [54, 26]], [[32, 40], [26, 50]], [[62, 58], [79, 50]], [[44, 72], [40, 90]]),
  'Rolê': P([69, 55], [60, 62], [42, 56], [[64, 76], [67, 90]], [[56, 76], [55, 90]], [[36, 74], [27, 90]], [[50, 73], [49, 90]], { front: DOWN }),
  'Negativa to rolê': P([31, 52], [34, 64], [42, 80], [[28, 78], [22, 90]], [[45, 62], [51, 52]], [[61, 78], [81, 87]], [[53, 68], [46, 90]]),
  'Plank': P([81, 65], [70, 70], [44, 74], [[70, 88], [83, 88]], [[68, 88], [80, 88]], [[28, 80], [12, 88]], [[30, 81], [15, 89]], { front: DOWN }),
  'Side plank': P([79, 53], [68, 62], [46, 72], [[68, 88], [81, 88]], [[66, 46], [64, 30]], [[30, 80], [14, 88]], [[32, 81], [17, 89]]),
  'Hollow hold': P([20, 71], [30, 78], [50, 84], [[20, 68], [9, 61]], [[22, 70], [12, 64]], [[67, 76], [85, 68]], [[66, 78], [83, 71]], { front: UP }),
  'Free flow': P([27, 67], [36, 62], [50, 48], [[32, 76], [30, 90]], [[40, 76], [43, 90]], [[66, 36], [83, 24]], [[54, 70], [52, 90]], { front: DOWN }),
  'Push-ups': P([83, 57], [72, 62], [44, 70], [[72, 76], [72, 90]], [[70, 76], [69, 90]], [[28, 78], [12, 88]], [[30, 79], [15, 89]], { front: DOWN }),
  'Knee push-ups': P([83, 57], [72, 62], [47, 73], [[72, 76], [72, 90]], [[70, 76], [69, 90]], [[30, 88], [17, 75]], [[32, 89], [20, 77]], { front: DOWN }),
  'Breathe': P([50, 30], [50, 42], [50, 70], [[57, 56], [66, 66]], [[43, 56], [34, 66]], [[68, 76], [50, 86]], [[32, 76], [50, 88]]),
  'Negativa push-ups': P([75, 73], [64, 76], [42, 78], [[57, 84], [66, 90]], [[70, 83], [75, 90]], [[26, 82], [9, 86]], [[49, 66], [41, 90]], { front: DOWN }),
  'Pike push-ups': P([71, 73], [64, 62], [44, 34], [[68, 76], [71, 90]], [[66, 76], [68, 90]], [[34, 62], [26, 90]], [[36, 62], [29, 90]], { front: [-1, 1] }),
  'Queda de rins': P([73, 75], [62, 70], [44, 67], [[49, 77], [51, 90]], [[67, 82], [63, 90]], [[28, 60], [15, 66]], [[30, 52], [18, 54]], { front: DOWN }),
  'Aú': P([50, 74], [50, 62], [50, 38], [[59, 76], [61, 90]], [[41, 76], [39, 90]], [[66, 26], [81, 14]], [[34, 26], [19, 14]]),
  'Wall handstand': P([57, 74], [60, 62], [62, 36], [[60, 76], [60, 90]], [[58, 76], [57, 90]], [[64, 22], [67, 8]], [[63, 23], [66, 10]], { front: [-1, 0], wall: 73 }),
  'Ponte': P([27, 78], [31, 65], [52, 46], [[24, 78], [22, 90]], [[27, 79], [26, 90]], [[72, 62], [78, 90]], [[70, 63], [75, 90]], { front: UP }),
  'Reverse plank': P([19, 55], [28, 62], [54, 62], [[28, 76], [28, 90]], [[30, 76], [31, 90]], [[72, 62], [72, 90]], [[70, 63], [69, 90]], { front: UP }),
  'Superman': P([79, 69], [68, 76], [50, 84], [[80, 73], [92, 66]], [[79, 76], [90, 70]], [[32, 80], [14, 72]], [[33, 82], [16, 76]], { front: DOWN }),
  'Prone arm lifts': P([79, 77], [68, 82], [48, 86], [[78, 74], [90, 67]], [[77, 77], [88, 72]], [[30, 87], [12, 88]], [[31, 88], [14, 89]], { front: DOWN }),
  'Wrist warm-up': P([79, 59], [68, 64], [40, 64], [[68, 78], [68, 90]], [[66, 78], [65, 90]], [[40, 90], [22, 90]], [[42, 90], [25, 90]], { front: DOWN }),
  'Shoulder circles': P([50, 16], [50, 28], [50, 54], [[58, 16], [62, 4]], [[40, 36], [34, 47]], [[51, 72], [53, 90]], [[49, 72], [47, 90]]),
  'Hip circles': P([46, 16], [46, 28], [48, 54], [[58, 42], [50, 52]], [[36, 42], [46, 52]], [[67, 50], [64, 68]], [[47, 72], [46, 90]]),
  'Deep squat hold': P([54, 43], [50, 54], [42, 76], [[58, 64], [65, 58]], [[56, 66], [63, 61]], [[62, 66], [56, 90]], [[59, 69], [51, 90]]),
  'Forward fold': P([58, 79], [56, 68], [44, 46], [[59, 78], [58, 88]], [[57, 78], [55, 88]], [[45, 68], [46, 90]], [[43, 68], [43, 90]], { front: [-1, 0] }),
  'Spinal twist': P([18, 81], [30, 84], [54, 84], [[30, 73], [31, 61]], [[26, 76], [20, 68]], [[66, 68], [80, 80]], [[64, 71], [77, 83]], { front: UP }),
};

// where the body moves: one arrow per exercise that has a clear direction (`true` = there and back)
const MOVES: Record<string, [Pt, Pt, Pt, boolean?]> = {
  'Cocorinha squat': [[27, 40], [27, 58], [27, 76], true],
  'Jump squats': [[28, 72], [28, 52], [28, 32]],
  'Meia lua de frente': [[90, 58], [97, 42], [86, 28]],
  'Queixada': [[84, 22], [97, 34], [90, 54]],
  'Armada': [[92, 62], [99, 46], [90, 32]],
  'Bênção': [[66, 63], [78, 64], [93, 63]],
  'Martelo': [[72, 18], [88, 16], [94, 32]],
  'Ginga with kicks': [[84, 64], [92, 52], [84, 38]],
  'Rolê': [[38, 44], [52, 33], [68, 43]],
  'Knee push-ups': [[93, 48], [93, 64], [93, 82], true],
  'Push-ups': [[93, 48], [93, 64], [93, 82], true],
  'Negativa push-ups': [[89, 56], [89, 68], [89, 84], true],
  'Pike push-ups': [[84, 56], [84, 70], [84, 84], true],
  'Aú': [[28, 8], [50, -3], [72, 8]],
  'Superman': [[95, 60], [95, 52], [95, 44]],
  'Prone arm lifts': [[94, 62], [94, 54], [94, 46]],
  'Shoulder circles': [[70, 8], [82, 22], [68, 36]],
  'Hip circles': [[75, 40], [85, 50], [75, 63]],
};
Object.entries(MOVES).forEach(([name, [a, c, b, both]]) => { const p = POSES[name]!; p.move = [a, c, b]; p.both = !!both; });

const n = (v: number): string => String(Math.round(v * 10) / 10);
const pt = (p: Pt): string => n(p[0]) + ' ' + n(p[1]);

/** A limb segment: a rounded shape that is `r1` wide at `a` and `r2` wide at `b`. */
function capsule(a: Pt, b: Pt, r1: number, r2: number, cls: string): string {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
  const A1: Pt = [a[0] + px * r1, a[1] + py * r1], A2: Pt = [a[0] - px * r1, a[1] - py * r1];
  const B1: Pt = [b[0] + px * r2, b[1] + py * r2], B2: Pt = [b[0] - px * r2, b[1] - py * r2];
  return `<path d="M${pt(A1)}L${pt(B1)}A${r2} ${r2} 0 0 0 ${pt(B2)}L${pt(A2)}A${r1} ${r1} 0 0 0 ${pt(A1)}Z" class="${cls}"/>`;
}
const dot = (c: Pt, r: number, cls: string): string => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${r}" class="${cls}"/>`;

/** The drawing of an exercise, or '' when the library has no pose for that name. `groups` defaults to the exercise's own. */
export function figureSvg(name: string, groups?: Group[]): string {
  const ex = exercise(name), pose = ex && POSES[ex.name];
  if (!ex || !pose) return '';
  const gs = groups ?? ex.groups;
  // the first group is the main one; the others are worked too, and drawn a little lighter
  const cls = (g: Group): string => (gs[0] === g ? 'on' : gs.includes(g) ? 'on2' : '');
  const { sh, hip, head } = pose, [sx, sy] = sh, [hx, hy] = hip;
  const upright = Math.abs(hy - sy) > Math.abs(hx - sx);

  // the chest side of the torso: its axis has two normals, `front` says which one
  const len = Math.hypot(hx - sx, hy - sy) || 1;
  let nx = (hy - sy) / len, ny = -(hx - sx) / len;
  const f = pose.front ?? [1, 0];
  if (nx * f[0] + ny * f[1] < 0) { nx = -nx; ny = -ny; }
  const RS = 6.4, RH = 5.2;                               // half-width at the shoulders and at the hips
  const at = (t: number, side: number): Pt => { const r = (RS + (RH - RS) * t) * side; return [sx + (hx - sx) * t + nx * r, sy + (hy - sy) * t + ny * r]; };
  /** A band of the torso between two heights, on the front (1) or the back (-1). */
  const band = (t0: number, t1: number, side: number, c: string): string =>
    (c ? `<path d="M${pt(at(t0, 0))}L${pt(at(t0, side * 0.86))}L${pt(at(t1, side * 0.86))}L${pt(at(t1, 0))}Z" class="${c} band"/>` : '');

  const arm = ([elbow, hand]: [Pt, Pt], far: boolean): string => {
    const c = cls('arms');
    return `<g class="${far ? 'far' : 'near'}">${capsule(sh, elbow, 3.3, 2.6, c)}${capsule(elbow, hand, 2.5, 1.9, c)}${dot(hand, 2.5, c)}</g>`;
  };
  const leg = ([knee, foot]: [Pt, Pt], far: boolean): string => {
    const c = cls('legs'), dir = head[0] >= hx ? 1 : -1;
    // a foot flat on the floor under an upright body points the way the body faces
    const toe: Pt = upright && foot[1] >= 85 ? [foot[0] + 5.5 * dir, foot[1] + 0.6] : foot;
    return `<g class="${far ? 'far' : 'near'}">${capsule(hip, knee, 5, 3.7, c)}${capsule(knee, foot, 3.5, 2.5, c)}${capsule(foot, toe, 2.6, 2, c)}</g>`;
  };

  let arrow = '';
  if (pose.move) {
    const [a, c, b] = pose.move;
    const head1 = (tip: Pt, from: Pt): string => {
      const dx = tip[0] - from[0], dy = tip[1] - from[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      const w = (k: number): Pt => [tip[0] - ux * 5 + -uy * 2.6 * k, tip[1] - uy * 5 + ux * 2.6 * k];
      return `<path d="M${pt(w(1))}L${pt(tip)}L${pt(w(-1))}" class="move"/>`;
    };
    arrow = `<path d="M${pt(a)}Q${pt(c)} ${pt(b)}" class="move dash"/>` + head1(b, c) + (pose.both ? head1(a, c) : '');
  }
  const badge = (g: Group, glyph: string, x: number): string => (gs.includes(g) ? `<text x="${x}" y="13" class="${cls(g)}">${glyph}</text>` : '');

  return `<svg class="fig" viewBox="0 0 100 100" role="img" aria-label="${ex.name}">` +
    `<line x1="4" y1="94" x2="96" y2="94" class="floor"/>` +
    (pose.wall ? `<line x1="${pose.wall}" y1="2" x2="${pose.wall}" y2="94" class="floor"/>` : '') +
    arm(pose.armB, true) + leg(pose.legB, true) +
    `<g class="near">${capsule(sh, head, 2.6, 2.6, '')}${capsule(sh, hip, RS, RH, '')}</g>` +
    band(0.06, 0.44, 1, cls('arms')) + band(0.48, 0.94, 1, cls('core')) + band(0.06, 0.94, -1, cls('back')) +
    `<g class="near">${dot(head, 6.2, '')}</g>` +
    leg(pose.legA, false) +
    (cls('hips') ? `<ellipse cx="${n(hx)}" cy="${n(hy)}" rx="5.4" ry="5.4" class="${cls('hips')}"/>` : '') +
    arm(pose.armA, false) + dot(sh, 3.9, cls('arms')) +
    arrow +
    badge('cardio', '♥', 84) + badge('mobility', '↻', gs.includes('cardio') ? 70 : 84) +
    '</svg>';
}
