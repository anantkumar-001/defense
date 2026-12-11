/**
 * Particle hologram engine: point-cloud models built from simple shapes, plus the per-particle
 * motion they need (spinning rotors, exhaust plumes, travelling pulses, drifting groups).
 * Rendering lives in hologram.tsx; the models themselves in models.ts.
 */

export type V3 = readonly [number, number, number];
/** A fixed heat (0 cold … 1 hot) or one that depends on where the particle sits. */
export type Heat = number | ((x: number, y: number, z: number) => number);

export const STATIC = 0;
/** Rotor blade: (a, b) is the offset from the hub at (x, z), turning at c rad/s. */
export const SPIN = 1;
/** Exhaust plume: flows back from z over length a, phase b, speed c, spread (d, e). */
export const PLUME = 2;
/** Signal pulse: fixed point whose heat rises by a when the wave sin(b - t·c) passes. */
export const PULSE = 3;
/** Drifting group member: moves with its group (see drift()). */
export const DRIFT = 4;
export type Mode = 0 | 1 | 2 | 3 | 4;

/** Drift parameters shared by every particle in a moving group. */
export interface Motion {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
}

export interface Particle extends Motion {
  x: number;
  y: number;
  z: number;
  heat: number;
  mode: Mode;
}

/** Centre of a drifting group, for network links and tracking boxes that follow it. */
export interface GroupNode extends Motion {
  x: number;
  y: number;
  z: number;
}

export interface Anchor {
  label: string;
  /** Model-space position, or the offset from the followed group's centre. */
  at: V3;
  /** Half-size of the tracking box, in model units. */
  r: number;
  /** Which side of the box the label sits on. */
  side: 1 | -1;
  follow?: number;
  /** Fixed second line (a reading); otherwise live screen coordinates are shown. */
  meta?: string;
}

export interface Model {
  code: string;
  kind: string;
  particles: Particle[];
  anchors: Anchor[];
  nodes: GroupNode[];
  links: (readonly [number, number])[];
}

export interface Point {
  x: number;
  y: number;
  z: number;
  heat: number;
}

export function mulberry32(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where a drifting group (or one of its particles) is at time t. */
export function drift(m: Motion & { x: number; y: number; z: number }, t: number, out: Point) {
  out.x = m.x + m.a * Math.sin(t * m.c + m.d);
  out.y = m.y + m.b * Math.sin(t * m.c * 1.7 + m.e);
  out.z = m.z + m.a * 0.6 * Math.cos(t * m.c * 0.8 + m.d);
}

/** Where a particle is at time t, written into out (no allocation per particle per frame). */
export function place(p: Particle, t: number, out: Point) {
  out.heat = p.heat;
  switch (p.mode) {
    case SPIN: {
      const ang = t * p.c;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      out.x = p.x + p.a * cos - p.b * sin;
      out.y = p.y;
      out.z = p.z + p.a * sin + p.b * cos;
      return;
    }
    case PLUME: {
      const u = (p.b + t * p.c) % 1;
      const spread = 1 + u * 2.2;
      out.x = p.x + p.d * spread;
      out.y = p.y + p.e * spread;
      out.z = p.z - u * p.a;
      out.heat = p.heat * (1 - u * 0.75);
      return;
    }
    case PULSE: {
      out.x = p.x;
      out.y = p.y;
      out.z = p.z;
      const wave = Math.sin(p.b - t * p.c);
      if (wave > 0.6) out.heat = Math.min(1, p.heat + p.a * Math.pow((wave - 0.6) / 0.4, 2));
      return;
    }
    case DRIFT:
      drift(p, t, out);
      return;
    default:
      out.x = p.x;
      out.y = p.y;
      out.z = p.z;
  }
}

const lerp3 = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * Builds a point cloud from shapes. Every count is multiplied by density, so one model can be
 * drawn finer or coarser. Shapes added inside group() drift together as one body.
 */
export function builder(seed: number, density = 1) {
  const r = mulberry32(seed);
  const pts: Particle[] = [];
  const nodes: GroupNode[] = [];
  let motion: Motion | null = null;
  const jit = (s: number) => (r() * 2 - 1) * s;
  const count = (n: number) => Math.max(1, Math.round(n * density));
  const heatAt = (h: Heat, x: number, y: number, z: number) =>
    typeof h === "number" ? h : h(x, y, z);

  const push = (x: number, y: number, z: number, heat: number, mode: Mode, m?: Motion) => {
    if (mode === STATIC && motion) pts.push({ x, y, z, heat, mode: DRIFT, ...motion });
    else pts.push({ x, y, z, heat, mode, ...(m ?? { a: 0, b: 0, c: 0, d: 0, e: 0 }) });
  };
  const dot = (x: number, y: number, z: number, h: Heat) =>
    push(x, y, z, heatAt(h, x, y, z), STATIC);
  /** A point whose heat flares as a wave passes: phase grows along a path, speed in rad/s. */
  const pulseDot = (
    x: number,
    y: number,
    z: number,
    heat: number,
    boost: number,
    phase: number,
    speed: number,
  ) => push(x, y, z, heat, PULSE, { a: boost, b: phase, c: speed, d: 0, e: 0 });

  const curve = (n: number, f: (t: number) => V3, h: Heat, j = 0.004) => {
    for (let i = 0; i < count(n); i++) {
      const [x, y, z] = f(r());
      dot(x + jit(j), y + jit(j), z + jit(j), h);
    }
  };

  return {
    r,
    jit,
    nodes,
    dot,
    pulseDot,
    curve,
    ellipsoid(n: number, [cx, cy, cz]: V3, [rx, ry, rz]: V3, h: Heat) {
      for (let i = 0; i < count(n); i++) {
        const u = r() * 2 - 1;
        const t = r() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        dot(cx + rx * s * Math.cos(t), cy + ry * u, cz + rz * s * Math.sin(t), h);
      }
    },
    line(n: number, a: V3, b: V3, h: Heat, j = 0.006) {
      curve(n, (t) => lerp3(a, b, t), h, j);
    },
    /** Horizontal ring (or ellipse when rz differs). */
    ringY(n: number, [cx, cy, cz]: V3, rx: number, h: Heat, rz = rx, j = 0.005) {
      curve(
        n,
        (t) => [cx + Math.cos(t * Math.PI * 2) * rx, cy, cz + Math.sin(t * Math.PI * 2) * rz],
        h,
        j,
      );
    },
    /** Ring around the forward (z) axis. */
    ringZ(n: number, [cx, cy, cz]: V3, radius: number, h: Heat, j = 0.004) {
      curve(
        n,
        (t) => [
          cx + Math.cos(t * Math.PI * 2) * radius,
          cy + Math.sin(t * Math.PI * 2) * radius,
          cz,
        ],
        h,
        j,
      );
    },
    tri(n: number, a: V3, b: V3, c: V3, h: Heat, thick = 0.008) {
      for (let i = 0; i < count(n); i++) {
        let u = r();
        let v = r();
        if (u + v > 1) {
          u = 1 - u;
          v = 1 - v;
        }
        dot(
          a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
          a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v + jit(thick),
          a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v,
          h,
        );
      }
    },
    /** Surface of revolution around the z axis through (cx, cy). */
    tube(
      n: number,
      z0: number,
      z1: number,
      radius: (t: number) => number,
      h: Heat,
      cx = 0,
      cy = 0,
    ) {
      for (let i = 0; i < count(n); i++) {
        const t = r();
        const a = r() * Math.PI * 2;
        const rr = radius(t);
        dot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z0 + (z1 - z0) * t, h);
      }
    },
    /** Surface of revolution around the vertical (y) axis through (cx, cz). */
    tubeY(
      n: number,
      y0: number,
      y1: number,
      radius: (t: number) => number,
      h: Heat,
      cx = 0,
      cz = 0,
    ) {
      for (let i = 0; i < count(n); i++) {
        const t = r();
        const a = r() * Math.PI * 2;
        const rr = radius(t);
        dot(cx + Math.cos(a) * rr, y0 + (y1 - y0) * t, cz + Math.sin(a) * rr, h);
      }
    },
    blades(n: number, [cx, cy, cz]: V3, length: number, heat: number, speed: number) {
      for (let i = 0; i < count(n); i++) {
        push(cx, cy + jit(0.004), cz, heat, SPIN, {
          a: (r() * 2 - 1) * length,
          b: jit(0.014),
          c: speed,
          d: 0,
          e: 0,
        });
      }
    },
    plume(
      n: number,
      [cx, cy, cz]: V3,
      length: number,
      radius: number,
      heat: number,
      speed: number,
    ) {
      for (let i = 0; i < count(n); i++) {
        const a = r() * Math.PI * 2;
        const rr = Math.sqrt(r()) * radius;
        push(cx, cy, cz, heat, PLUME, {
          a: length,
          b: r(),
          c: speed,
          d: Math.cos(a) * rr,
          e: Math.sin(a) * rr,
        });
      }
    },
    /** Points along a polyline that carry pulses travelling away from its first point. */
    pulsePath(
      n: number,
      path: readonly V3[],
      heat: number,
      boost: number,
      speed: number,
      phasePerUnit: number,
      j = 0.003,
    ) {
      const lengths: number[] = [0];
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        const prev = lengths[i - 1] ?? 0;
        lengths.push(a && b ? prev + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) : prev);
      }
      const total = lengths[lengths.length - 1] ?? 0;
      if (total <= 0) return;
      for (let i = 0; i < count(n); i++) {
        const s = r() * total;
        let k = 1;
        while (k < lengths.length - 1 && (lengths[k] ?? 0) < s) k++;
        const a = path[k - 1];
        const b = path[k];
        if (!a || !b) continue;
        const s0 = lengths[k - 1] ?? 0;
        const seg = (lengths[k] ?? s0) - s0 || 1;
        const [x, y, z] = lerp3(a, b, (s - s0) / seg);
        pulseDot(x + jit(j), y + jit(j), z + jit(j), heat, boost, s * phasePerUnit, speed);
      }
    },
    /** Everything added inside fn drifts together around `at`. Returns the group's index. */
    group(at: V3, m: Motion, fn: () => void) {
      const outer = motion;
      motion = m;
      fn();
      motion = outer;
      nodes.push({ x: at[0], y: at[1], z: at[2], ...m });
      return nodes.length - 1;
    },
    /** Trim or pad to exactly n particles, ordered front to back so morphs flow nose to nose. */
    finish(n: number): Particle[] {
      while (pts.length > n) pts.splice(Math.floor(r() * pts.length), 1);
      const base = pts.length;
      while (pts.length < n && base > 0) {
        const src = pts[Math.floor(r() * base)];
        if (src)
          pts.push({ ...src, x: src.x + jit(0.01), y: src.y + jit(0.01), z: src.z + jit(0.01) });
      }
      return pts.sort((p, q) => p.z - q.z);
    },
  };
}

export type Builder = ReturnType<typeof builder>;

/** Join each group to its nearest neighbours (within maxDist) for the network overlay. */
export function linksFor(nodes: readonly GroupNode[], k: number, maxDist: number) {
  const seen = new Set<string>();
  const links: (readonly [number, number])[] = [];
  nodes.forEach((a, i) => {
    nodes
      .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) }))
      .filter(({ j, d }) => j !== i && d <= maxDist)
      .sort((p, q) => p.d - q.d)
      .slice(0, k)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        links.push(i < j ? [i, j] : [j, i]);
      });
  });
  return links;
}

/** A soft glowing dot in one palette colour, drawn once and stamped for every particle. */
export function makeSprite(color: string, core: string) {
  const s = document.createElement("canvas");
  s.width = s.height = 32;
  const c = s.getContext("2d");
  if (!c) return s;
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.globalAlpha = 0.5;
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  c.globalAlpha = 1;
  c.fillStyle = color;
  c.beginPath();
  c.arc(16, 16, 5, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 0.35;
  c.fillStyle = core;
  c.beginPath();
  c.arc(16, 16, 2, 0, Math.PI * 2);
  c.fill();
  return s;
}
