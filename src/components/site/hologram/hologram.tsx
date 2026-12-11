import { useEffect, useRef } from "react";
import { drift, makeSprite, place, type Model, type Point, type V3 } from "./engine";
import { argus, cortex, heroFleet, hive, nyx, vector } from "./models";

/**
 * Animated holographic illustrations: glowing thermal particle models with tracking boxes,
 * a scan line, glitch slices and bloom. One scene per product plus the hero, which re-forms
 * between three airframes. Colours come from the design tokens in styles.css.
 */

const MORPH = 1.8; // seconds a model spends re-forming (or re-acquiring, for single models)
const HOLD = 6.2; // seconds it is held and tracked
const CYCLE = MORPH + HOLD;
const SCAN_PERIOD = 3.4;
const FLOOR_Y = -0.45;
const TAU = Math.PI * 2;
const HEAT_VARS = ["--heat-cold", "--heat-violet", "--heat-pink", "--heat-orange", "--heat-yellow"];

export type SceneId = "hero" | "argus" | "hive" | "nyx" | "vector" | "cortex";

interface Scene {
  build: () => Model[];
  /** Camera: base yaw, how far it swings and how fast, and the downward tilt (radians). */
  yaw: number;
  swing: number;
  rate: number;
  pitch: number;
  /** Model scale = min(width · fit[0], height · fit[1]); centre as fractions of the canvas. */
  fit: readonly [number, number];
  center: readonly [number, number];
  /** Model-space point the camera turns around. */
  pivot: V3;
  hud: "full" | "card";
  fps: number;
  maxDpr: number;
  /** Tilt toward the pointer across the whole window, or only while over the card. */
  pointer: "window" | "local";
  /** Palette index of the ambient bloom behind the model. */
  glow: number;
  /** Particle size multiplier. */
  size: number;
  floor?: boolean;
  reticle?: "ring" | "optic";
  readout?: boolean;
  motes?: boolean;
  links?: boolean;
}

const card = { hud: "card", fps: 30, maxDpr: 1.5, pointer: "local", size: 1 } as const;

const SCENES: Record<SceneId, Scene> = {
  hero: {
    build: () => heroFleet(3000),
    yaw: 1.15,
    swing: 0.42,
    rate: 0.23,
    pitch: 0.42,
    fit: [0.33, 0.36],
    center: [0.54, 0.45],
    pivot: [0, 0, 0],
    hud: "full",
    fps: 60,
    maxDpr: 2,
    pointer: "window",
    glow: 1,
    size: 1,
    floor: true,
    reticle: "ring",
    readout: true,
    motes: true,
  },
  argus: {
    ...card,
    build: () => [argus(2600)],
    yaw: 0.38,
    swing: 0.6,
    rate: 0.24,
    pitch: 0.14,
    fit: [0.6, 0.4],
    center: [0.5, 0.47],
    pivot: [0, -0.08, 0],
    glow: 2,
  },
  hive: {
    ...card,
    build: () => [hive(2700)],
    yaw: 0.32,
    swing: 0.26,
    rate: 0.12,
    pitch: 0.4,
    fit: [0.3, 0.68],
    center: [0.5, 0.52],
    pivot: [0, 0.02, 0],
    glow: 3,
    links: true,
  },
  nyx: {
    ...card,
    build: () => [nyx(3300)],
    yaw: 0,
    swing: 0.16,
    rate: 0.14,
    pitch: 0.44,
    fit: [0.44, 0.62],
    center: [0.5, 0.5],
    pivot: [0, -0.2, -0.25],
    glow: 0,
    reticle: "optic",
  },
  vector: {
    ...card,
    build: () => [vector(2500)],
    yaw: 1.02,
    swing: 0.2,
    rate: 0.2,
    pitch: 0.3,
    fit: [0.23, 0.44],
    center: [0.47, 0.52],
    pivot: [0, 0, 0.25],
    glow: 3,
  },
  cortex: {
    ...card,
    build: () => [cortex(3000)],
    yaw: 0,
    swing: 0.12,
    rate: 0.16,
    pitch: 0.95,
    fit: [0.2, 0.52],
    center: [0.5, 0.47],
    pivot: [0, 0, 0],
    glow: 1,
  },
};

const cache = new Map<SceneId, Model[]>();
function modelsFor(id: SceneId) {
  let models = cache.get(id);
  if (!models) {
    models = SCENES[id].build();
    cache.set(id, models);
  }
  return models;
}

interface Strip {
  y: number;
  h: number;
  dx: number;
  color: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function Hologram({
  scene,
  className,
  label,
}: {
  scene: SceneId;
  className?: string;
  /** Describes the illustration for screen readers; omit when it is purely decorative. */
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const cfg = SCENES[scene];
    const fleet = modelsFor(scene);
    const N = fleet[0]?.particles.length ?? 0;
    const multi = fleet.length > 1;
    const styles = getComputedStyle(document.documentElement);
    const token = (name: string) => styles.getPropertyValue(name).trim();
    const heat = HEAT_VARS.map(token);
    const fg = token("--foreground");
    const bg = token("--background");
    const muted = token("--muted-foreground");
    const hot = heat[3] ?? fg;
    const sprites = heat.map((c) => makeSprite(c, fg));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animated = !reduceMotion;
    const font = (px: number) => `500 ${px}px "Geist Mono", ui-monospace, monospace`;
    const full = cfg.hud === "full";
    const hudPx = full ? 10 : 9;

    const scratch = document.createElement("canvas");
    const sctx = scratch.getContext("2d");
    // Quarter- and eighth-size copies of the frame, scaled back up as a soft bloom.
    const bloomA = document.createElement("canvas");
    const bloomB = document.createElement("canvas");
    const actx = bloomA.getContext("2d");
    const bctx = bloomB.getContext("2d");
    // Hologram scanlines: every third row is thinned out.
    const lines = document.createElement("canvas");
    lines.width = 1;
    lines.height = 3;
    const lctx = lines.getContext("2d");
    if (lctx) {
      lctx.fillStyle = bg;
      lctx.fillRect(0, 0, 1, 1);
    }
    const scanlines = ctx.createPattern(lines, "repeat");

    // Each particle's own direction to burst along while the hero airframe re-forms.
    const swirl = Array.from({ length: multi ? N : 0 }, () => {
      const u = Math.random() * 2 - 1;
      const t = Math.random() * TAU;
      const s = Math.sqrt(1 - u * u);
      return [s * Math.cos(t), u, s * Math.sin(t)] as const;
    });
    const floor: (readonly [number, number])[] = [];
    if (cfg.floor) {
      for (let x = -1.3; x <= 1.31; x += 0.1)
        for (let z = -1.3; z <= 1.31; z += 0.1) floor.push([x, z]);
    }
    const motes = Array.from({ length: cfg.motes ? 70 : 0 }, () => ({
      x: (Math.random() * 2 - 1) * 1.3,
      z: (Math.random() * 2 - 1) * 1.3,
      y: Math.random() * 1.3,
      s: 0.6 + Math.random() * 1.2,
    }));

    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let running = false;
    let start = -1;
    let lastDraw = 0;
    let lastT = MORPH + 3;
    let phase = 0;
    let bounds = { x0: 0, x1: 0, y0: 0, y1: 0 };
    let lastCycle = -1;
    let wasTransition = false;
    let ids: number[] = [];
    let glitchUntil = -1;
    let nextGlitch = MORPH + 2.5;
    let strips: Strip[] = [];
    let yawOff = 0;
    let pitchOff = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let hover = false;
    let boost = 0;
    const P: Point = { x: 0, y: 0, z: 0, heat: 0 };
    const Q: Point = { x: 0, y: 0, z: 0, heat: 0 };

    const triggerGlitch = (T: number) => {
      glitchUntil = T + 0.14 + Math.random() * 0.08;
      const span = Math.max(1, bounds.y1 - bounds.y0);
      strips = Array.from({ length: 3 + Math.floor(Math.random() * 4) }, () => ({
        y: bounds.y0 + Math.random() * span,
        h: 3 + Math.random() * 22,
        dx: (Math.random() * 2 - 1) * (full ? 28 : 18),
        color: heat[2 + Math.floor(Math.random() * 3)] ?? fg,
      }));
      nextGlitch = T + 2.2 + Math.random() * 3;
    };

    // Thermal glitch: cut horizontal slices out of the picture and slide them sideways.
    const applyGlitch = () => {
      if (!sctx) return;
      const W = canvas.width;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const s of strips) {
        const y = Math.round(s.y * dpr);
        const h = Math.min(scratch.height, Math.max(1, Math.round(s.h * dpr)));
        const dx = Math.round(s.dx * dpr);
        sctx.clearRect(0, 0, W, h);
        sctx.drawImage(canvas, 0, y, W, h, 0, 0, W, h);
        ctx.clearRect(0, y, W, h);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.drawImage(scratch, 0, 0, W, h, dx, y, W, h);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.4;
        ctx.drawImage(scratch, 0, 0, W, h, -dx * 0.6, y, W, h);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = s.color;
        ctx.fillRect(bounds.x0 * dpr, y, (bounds.x1 - bounds.x0) * dpr, h);
      }
      ctx.restore();
    };

    const brackets = (x: number, y: number, half: number) => {
      const l = Math.min(8, half * 0.5);
      ctx.beginPath();
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const cx = x + sx * half;
        const cy = y + sy * half;
        ctx.moveTo(cx - sx * l, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy - sy * l);
      }
      ctx.stroke();
    };

    const draw = (T: number) => {
      const dt = Math.min(0.1, Math.max(0, T - lastT));
      lastT = T;
      const n = Math.floor(T / CYCLE);
      const local = T - n * CYCLE;
      const cur = n % fleet.length;
      const prev = (n + fleet.length - 1) % fleet.length;
      // For the hero this is the morph; for single models a short "re-acquire" pause.
      const transition = local < MORPH;
      const morphing = multi && transition;
      const p = morphing ? easeInOut(local / MORPH) : 1;
      const A = fleet[prev];
      const B = fleet[cur];
      if (!A || !B) return;

      if (n !== lastCycle) {
        lastCycle = n;
        ids = B.anchors.map(() => 12000 + Math.floor(Math.random() * 300));
        if (animated && n > 0) triggerGlitch(T);
      }
      if (animated && wasTransition && !transition) triggerGlitch(T);
      if (animated && T >= nextGlitch && !transition) triggerGlitch(T);
      wasTransition = transition;

      boost += ((hover ? 1 : 0) - boost) * 0.08;
      yawOff += (targetYaw - yawOff) * 0.06;
      pitchOff += (targetPitch - pitchOff) * 0.06;
      phase += dt * cfg.rate * (1 + boost * 2.5);

      ctx.clearRect(0, 0, width, height);
      const cx = width * cfg.center[0];
      const cy = height * cfg.center[1];
      const scale = Math.min(width * cfg.fit[0], height * cfg.fit[1]);
      const yaw = cfg.yaw + cfg.swing * Math.sin(phase) + yawOff;
      const pitch = cfg.pitch + 0.05 * Math.sin(phase * 1.3) + pitchOff;
      const cyw = Math.cos(yaw);
      const syw = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const [px, py, pz] = cfg.pivot;
      let sx = 0;
      let sy = 0;
      let z2 = 0;
      let persp = 1;
      const project = (x: number, y: number, z: number) => {
        const lx = x - px;
        const ly = y - py;
        const lz = z - pz;
        const x1 = lx * cyw + lz * syw;
        const z1 = -lx * syw + lz * cyw;
        const y2 = ly * cp - z1 * sp;
        z2 = ly * sp + z1 * cp;
        persp = 2.6 / (2.6 - z2);
        sx = cx + x1 * scale * persp;
        sy = cy - y2 * scale * persp;
      };

      // Ambient heat bloom behind the model.
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.4);
      glow.addColorStop(0, heat[cfg.glow] ?? fg);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.13 + boost * 0.05;
      ctx.fillStyle = glow;
      ctx.fillRect(cx - scale * 1.5, cy - scale * 1.5, scale * 3, scale * 3);

      // Holographic floor grid with a projector pad under the model.
      if (cfg.floor) {
        ctx.fillStyle = heat[0] ?? fg;
        for (const [x, z] of floor) {
          const d = Math.hypot(x, z) / 1.32;
          if (d >= 1) continue;
          project(x, FLOOR_Y, z);
          ctx.globalAlpha = Math.pow(1 - d, 1.6) * 0.55 * clamp01((z2 + 1.6) / 2.4);
          const s = 1.6 * persp;
          ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
        }
        ctx.lineWidth = 1;
        for (const [radius, alpha, dashed] of [
          [0.42, 0.22, false],
          [0.62, 0.35, true],
          [0.9, 0.12, false],
        ] as const) {
          ctx.beginPath();
          for (let i = 0; i <= 72; i++) {
            const a = (i / 72) * TAU;
            project(Math.cos(a) * radius, FLOOR_Y, Math.sin(a) * radius);
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.strokeStyle = dashed ? hot : fg;
          ctx.globalAlpha = alpha;
          ctx.setLineDash(dashed ? [3, 7] : []);
          ctx.lineDashOffset = -T * 12;
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Dust drifting up through the projection.
      if (motes.length) {
        ctx.fillStyle = fg;
        for (const m of motes) {
          const y = FLOOR_Y + ((m.y + T * 0.05) % 1.3);
          project(m.x, y, m.z);
          ctx.globalAlpha = 0.25 * Math.sin(((y - FLOOR_Y) / 1.3) * Math.PI);
          ctx.fillRect(sx, sy, m.s, m.s);
        }
      }

      // Targeting reticle.
      const ring = scale * 1.02;
      if (cfg.reticle === "ring") {
        const rot = T * 0.12;
        ctx.lineWidth = 1;
        ctx.strokeStyle = fg;
        ctx.globalAlpha = 0.08;
        ctx.beginPath();
        ctx.arc(cx, cy, ring, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = rot + (k * Math.PI) / 2;
          ctx.moveTo(cx + Math.cos(a) * (ring - 6), cy + Math.sin(a) * (ring - 6));
          ctx.lineTo(cx + Math.cos(a) * (ring + 6), cy + Math.sin(a) * (ring + 6));
        }
        ctx.stroke();
        ctx.strokeStyle = hot;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(cx, cy, ring, -rot * 2, -rot * 2 + 0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, ring, -rot * 2 + Math.PI, -rot * 2 + Math.PI + 0.25);
        ctx.stroke();
      }

      // Particles.
      // Sweep the model's height, but stay clear of the canvas edges.
      const scanTop = Math.max(bounds.y0, height * 0.1);
      const scanBottom = Math.min(bounds.y1, height * 0.9);
      const scanY = scanTop + (scanBottom - scanTop) * ((T % SCAN_PERIOD) / SCAN_PERIOD);
      const scanning = animated && !transition;
      const k = Math.min(1.1, Math.max(0.5, scale / 300)) * cfg.size;
      const burst = morphing ? Math.sin(Math.PI * p) * 0.38 : 0;
      const brightness = 1 + boost * 0.3;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < N; i++) {
        const b = B.particles[i];
        if (!b) continue;
        place(b, T, P);
        if (morphing) {
          const a = A.particles[i];
          const w = swirl[i];
          if (a && w) {
            place(a, T, Q);
            P.x = Q.x + (P.x - Q.x) * p + w[0] * burst;
            P.y = Q.y + (P.y - Q.y) * p + w[1] * burst;
            P.z = Q.z + (P.z - Q.z) * p + w[2] * burst;
            P.heat = Q.heat + (P.heat - Q.heat) * p;
          }
        }
        project(P.x, P.y, P.z);
        if (sx < x0) x0 = sx;
        if (sx > x1) x1 = sx;
        if (sy < y0) y0 = sy;
        if (sy > y1) y1 = sy;

        const depth = clamp01((z2 + 1.2) / 2.4);
        let alpha = (0.14 + 0.46 * depth) * (0.8 + 0.2 * Math.sin(T * 2.3 + i * 1.7)) * brightness;
        let level = Math.round(P.heat * 4);
        let size = (7 + P.heat * 4.5) * persp * k;
        if (scanning && Math.abs(sy - scanY) < 9) {
          level = Math.max(level, 3);
          alpha *= 1.9;
          size *= 1.25;
        }
        const sprite = sprites[Math.min(4, Math.max(0, level))];
        if (!sprite) continue;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(sprite, sx - size / 2, sy - size / 2, size, size);
      }
      if (x0 < x1) bounds = { x0: x0 - 30, x1: x1 + 30, y0: y0 - 10, y1: y1 + 10 };

      // Network links between drifting groups, with data packets running along them.
      if (cfg.links && B.links.length) {
        const pos = B.nodes.map((node) => {
          drift(node, T, P);
          project(P.x, P.y, P.z);
          return [sx, sy] as const;
        });
        ctx.lineWidth = 1;
        ctx.strokeStyle = heat[0] ?? fg;
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        for (const [i, j] of B.links) {
          const a = pos[i];
          const c = pos[j];
          if (!a || !c) continue;
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(c[0], c[1]);
        }
        ctx.stroke();
        const packet = sprites[4];
        if (packet) {
          B.links.forEach(([i, j], li) => {
            if (li % 3) return;
            const a = pos[i];
            const c = pos[j];
            if (!a || !c) return;
            const u = (T * 0.45 + li * 0.37) % 1;
            ctx.globalAlpha = 0.9;
            ctx.drawImage(packet, a[0] + (c[0] - a[0]) * u - 4, a[1] + (c[1] - a[1]) * u - 4, 8, 8);
          });
        }
      }

      // Bloom: shrink what is drawn so far, then lay it back over itself enlarged and soft.
      if (actx && bctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        actx.clearRect(0, 0, bloomA.width, bloomA.height);
        actx.drawImage(canvas, 0, 0, bloomA.width, bloomA.height);
        bctx.clearRect(0, 0, bloomB.width, bloomB.height);
        bctx.drawImage(bloomA, 0, 0, bloomB.width, bloomB.height);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 0.7;
        ctx.drawImage(bloomA, 0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 0.6;
        ctx.drawImage(bloomB, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }

      // Scanline texture through the whole hologram.
      if (scanlines) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = scanlines;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.globalCompositeOperation = "source-over";

      // Night-vision scope: darken outside the glass, then the crosshair and readings.
      if (cfg.reticle === "optic") {
        const ox = width / 2;
        const oy = height * 0.5;
        const R = Math.min(width, height) * 0.45;
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        ctx.arc(ox, oy, R, 0, TAU);
        ctx.fill("evenodd");
        ctx.lineWidth = 1;
        ctx.strokeStyle = fg;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(ox, oy, R, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          ctx.moveTo(ox + dx * R * 0.12, oy + dy * R * 0.12);
          ctx.lineTo(ox + dx * R, oy + dy * R);
        }
        for (let m = -6; m <= 6; m++) {
          if (!m) continue;
          const t = (m / 7) * R;
          ctx.moveTo(ox + t, oy - 3);
          ctx.lineTo(ox + t, oy + 3);
          ctx.moveTo(ox - 3, oy + t);
          ctx.lineTo(ox + 3, oy + t);
        }
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
        ] as const) {
          ctx.moveTo(ox + dx * R * 0.72, oy + dy * R * 0.72);
          ctx.lineTo(ox + dx * R, oy + dy * R);
        }
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.font = font(9);
        ctx.textAlign = "right";
        ctx.fillStyle = muted;
        ctx.globalAlpha = 0.9;
        ctx.fillText("IR + NV FUSED", width - 20, height - 34);
        ctx.fillStyle = hot;
        ctx.fillText(
          `0.00 LUX · ×${(4 + Math.sin(T * 0.3) * 0.4).toFixed(1)}`,
          width - 20,
          height - 20,
        );
      }

      // Thermal scan line.
      const compact = full && width < 640;
      if (scanning) {
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = hot;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bounds.x0, scanY);
        ctx.lineTo(bounds.x1, scanY);
        ctx.stroke();
        if (full && !compact) {
          ctx.font = font(9);
          ctx.fillStyle = hot;
          ctx.textAlign = "left";
          ctx.fillText(
            `SCAN ${(((T % SCAN_PERIOD) / SCAN_PERIOD) * 100).toFixed(0).padStart(2, "0")}`,
            bounds.x1 + 6,
            scanY + 3,
          );
        }
      }

      if (animated && T < glitchUntil) applyGlitch();

      // On small screens the hero text sits on top of the canvas: keep it to the model alone.
      if (compact) {
        ctx.globalAlpha = 1;
        return;
      }

      // Tracking boxes lock on one after another once the model has formed.
      if (!transition) {
        const fade = clamp01((CYCLE - local) / 0.35);
        B.anchors.forEach((an, i) => {
          const lockAt = MORPH + 0.3 + i * 0.22;
          const lock = animated ? clamp01((local - lockAt) / 0.35) : 1;
          if (lock <= 0) return;
          const e = 1 - Math.pow(1 - lock, 3);
          const alpha = e * fade;
          const node = an.follow === undefined ? undefined : B.nodes[an.follow];
          if (node) {
            drift(node, T, P);
            project(P.x + an.at[0], P.y + an.at[1], P.z + an.at[2]);
          } else {
            project(an.at[0], an.at[1], an.at[2]);
          }
          const ax = sx;
          const ay = sy;
          const half =
            Math.min(full ? 52 : 34, Math.max(full ? 12 : 9, an.r * scale * persp)) *
            (1 + (1 - e) * 1.6);

          ctx.lineWidth = 1;
          ctx.strokeStyle = fg;
          ctx.globalAlpha = alpha * 0.9;
          brackets(ax, ay, half);
          ctx.globalAlpha = alpha * 0.3;
          ctx.strokeRect(ax - half * 0.45, ay - half * 0.45, half * 0.9, half * 0.9);
          ctx.globalAlpha = alpha * 0.8;
          ctx.beginPath();
          ctx.moveTo(ax - 3, ay);
          ctx.lineTo(ax + 3, ay);
          ctx.moveTo(ax, ay - 3);
          ctx.lineTo(ax, ay + 3);
          ctx.stroke();

          const typed = animated ? clamp01((local - lockAt - 0.15) / 0.45) : 1;
          const name = `${an.label}-${ids[i] ?? 12000}`;
          const shown = name.slice(0, Math.ceil(name.length * typed));
          if (!shown) return;
          const ex = ax + an.side * half;
          const ey = ay - half;
          const lx = ex + an.side * 10;
          const ly = ey - 10;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(lx, ly);
          ctx.stroke();

          ctx.font = font(hudPx);
          ctx.textAlign = "left";
          const chipW = ctx.measureText(name).width + 10;
          const chipH = hudPx + 5;
          const chipX = Math.min(width - chipW - 6, Math.max(6, an.side === 1 ? lx : lx - chipW));
          const chipY = Math.max(6, ly - hudPx - 4 - chipH);
          ctx.globalAlpha = alpha * 0.65;
          ctx.fillStyle = bg;
          ctx.fillRect(chipX, chipY, chipW, chipH);
          ctx.globalAlpha = alpha * 0.5;
          ctx.strokeRect(chipX + 0.5, chipY + 0.5, chipW - 1, chipH - 1);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = fg;
          ctx.fillText(shown, chipX + 5, chipY + hudPx + 1);

          ctx.font = font(hudPx - 1);
          ctx.fillStyle = an.meta ? hot : muted;
          const second = an.meta ?? `X0 ${Math.round(ax)}  Y0 ${Math.round(ay)}`;
          const w2 = ctx.measureText(second).width;
          ctx.fillText(second, Math.min(width - w2 - 6, Math.max(6, chipX)), chipY + chipH + hudPx);
        });
      }

      // Track readout under the reticle.
      if (cfg.readout) {
        const ry = Math.min(height - 28, cy + ring + 24);
        ctx.textAlign = "center";
        ctx.font = font(10);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = muted;
        ctx.fillText(`${B.code} / ${B.kind}`.toUpperCase(), cx, ry);
        ctx.font = font(9);
        if (morphing) {
          ctx.globalAlpha = Math.sin(T * 14) > 0 ? 0.9 : 0.35;
          ctx.fillStyle = heat[2] ?? fg;
          ctx.fillText("TRACK LOST · REACQUIRING", cx, ry + 15);
        } else {
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = hot;
          ctx.fillText(`TRACK 0${cur + 1} · LOCKED`, cx, ry + 15);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - lastDraw < 1000 / cfg.fps - 2) return;
      lastDraw = now;
      if (start < 0) start = now;
      draw((now - start) / 1000 + MORPH + 0.05);
    };
    const play = () => {
      if (running || reduceMotion) return;
      running = true;
      frame = requestAnimationFrame(loop);
    };
    const pause = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      scratch.width = canvas.width;
      scratch.height = Math.ceil(48 * dpr);
      bloomA.width = Math.max(1, Math.round(canvas.width / 4));
      bloomA.height = Math.max(1, Math.round(canvas.height / 4));
      bloomB.width = Math.max(1, Math.round(canvas.width / 8));
      bloomB.height = Math.max(1, Math.round(canvas.height / 8));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(lastT);
    };

    const host =
      cfg.pointer === "local"
        ? (canvas.closest<HTMLElement>("[data-holo-host]") ?? canvas.parentElement)
        : null;
    const onWindowPointer = (e: PointerEvent) => {
      targetYaw = (e.clientX / window.innerWidth - 0.5) * 0.5;
      targetPitch = (e.clientY / window.innerHeight - 0.5) * 0.16;
    };
    const onEnter = () => {
      hover = true;
      if (running) triggerGlitch(lastT);
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetYaw = ((e.clientX - rect.left) / rect.width - 0.5) * 0.7;
      targetPitch = ((e.clientY - rect.top) / rect.height - 0.5) * 0.25;
    };
    const onLeave = () => {
      hover = false;
      targetYaw = 0;
      targetPitch = 0;
    };

    const resizer = new ResizeObserver(resize);
    resizer.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) =>
      entry?.isIntersecting ? play() : pause(),
    );
    visibility.observe(canvas);
    resize();
    if (animated) {
      if (cfg.pointer === "window")
        window.addEventListener("pointermove", onWindowPointer, { passive: true });
      host?.addEventListener("pointerenter", onEnter);
      host?.addEventListener("pointermove", onMove, { passive: true });
      host?.addEventListener("pointerleave", onLeave);
    }

    return () => {
      pause();
      resizer.disconnect();
      visibility.disconnect();
      window.removeEventListener("pointermove", onWindowPointer);
      host?.removeEventListener("pointerenter", onEnter);
      host?.removeEventListener("pointermove", onMove);
      host?.removeEventListener("pointerleave", onLeave);
    };
  }, [scene]);

  return label ? (
    <canvas ref={ref} role="img" aria-label={label} className={className} />
  ) : (
    <canvas ref={ref} aria-hidden="true" className={className} />
  );
}
