import { builder, linksFor, type Builder, type Heat, type Model, type V3 } from "./engine";

/*
 * Model space: +z is forward (nose), +y is up, +x is right. Units are roughly ±1.
 * Heat runs from 0 (cold, blue) to 1 (hot, yellow), like a thermal camera.
 */

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- hero airframes

function quadrotor(n: number, density: number): Model {
  const b = builder(11, density);
  b.ellipsoid(260, [0, 0, 0], [0.26, 0.08, 0.2], 0.3);
  b.ellipsoid(80, [0, 0.06, 0.03], [0.14, 0.05, 0.12], 0.2);
  const rotors: V3[] = [
    [0.6, 0.05, 0.6],
    [-0.6, 0.05, 0.6],
    [0.6, 0.05, -0.6],
    [-0.6, 0.05, -0.6],
  ];
  rotors.forEach(([x, y, z], i) => {
    b.line(45, [Math.sign(x) * 0.16, 0, Math.sign(z) * 0.12], [x, 0.02, z], 0.15);
    b.ellipsoid(30, [x, 0.02, z], [0.05, 0.035, 0.05], 1);
    b.ringY(70, [x, y, z], 0.27, 0.1);
    b.blades(40, [x, y + 0.01, z], 0.24, 0.45, i % 2 ? -17 : 17);
  });
  b.ellipsoid(50, [0, -0.12, 0.14], [0.055, 0.055, 0.055], 0.8);
  b.ellipsoid(15, [0, -0.12, 0.2], [0.02, 0.02, 0.012], 1);
  for (const s of [-1, 1]) {
    b.line(15, [s * 0.12, -0.06, 0.08], [s * 0.2, -0.22, 0.12], 0.12);
    b.line(15, [s * 0.12, -0.06, -0.08], [s * 0.2, -0.22, -0.12], 0.12);
    b.line(30, [s * 0.2, -0.22, -0.22], [s * 0.2, -0.22, 0.22], 0.12);
  }
  b.line(12, [-0.05, 0.07, -0.14], [-0.09, 0.22, -0.2], 0.55);
  return {
    code: "Hive Q-4",
    kind: "Quadrotor",
    particles: b.finish(n),
    anchors: [
      { label: "ROTOR", at: [0.6, 0.05, 0.6], r: 0.3, side: 1 },
      { label: "GIMBAL", at: [0, -0.12, 0.16], r: 0.09, side: 1 },
      { label: "MOTOR", at: [-0.6, 0.03, -0.6], r: 0.12, side: -1 },
      { label: "UPLINK", at: [-0.09, 0.22, -0.2], r: 0.06, side: 1 },
    ],
    nodes: [],
    links: [],
  };
}

function flyingWing(n: number, density: number): Model {
  const b = builder(23, density);
  const nose: V3 = [0, 0.02, 0.7];
  const rear: V3 = [0, 0.01, -0.2];
  for (const s of [-1, 1]) {
    const tip: V3 = [s * 0.95, -0.02, -0.3];
    const inner: V3 = [s * 0.3, 0, -0.38];
    b.tri(190, nose, tip, inner, 0.15, 0.012);
    b.tri(90, nose, inner, rear, 0.18, 0.02);
    b.line(70, nose, tip, 0.3, 0.004);
    b.line(30, tip, inner, 0.22, 0.004);
    b.line(25, inner, rear, 0.22, 0.004);
    b.tri(
      35,
      [s * 0.8, -0.02, -0.24],
      [s * 0.88, -0.02, -0.34],
      [s * 0.86, 0.17, -0.36],
      0.22,
      0.004,
    );
    b.ellipsoid(10, tip, [0.015, 0.015, 0.015], 0.9);
  }
  b.ellipsoid(180, [0, 0.04, 0.12], [0.14, 0.07, 0.48], 0.35);
  b.ellipsoid(40, [0, 0.09, 0], [0.07, 0.035, 0.12], 0.45);
  b.ringZ(40, [0, 0.04, -0.22], 0.05, 0.95);
  b.plume(90, [0, 0.04, -0.24], 0.5, 0.045, 1, 0.9);
  b.ellipsoid(30, [0, 0.01, 0.62], [0.03, 0.03, 0.03], 0.7);
  return {
    code: "Hive W-9",
    kind: "Flying wing",
    particles: b.finish(n),
    anchors: [
      { label: "SEEKER", at: [0, 0.01, 0.64], r: 0.07, side: 1 },
      { label: "ELEVON", at: [0.88, -0.02, -0.3], r: 0.09, side: 1 },
      { label: "AIRFOIL", at: [-0.7, 0, -0.15], r: 0.14, side: -1 },
      { label: "EXHAUST", at: [0, 0.04, -0.3], r: 0.08, side: -1 },
    ],
    nodes: [],
    links: [],
  };
}

/** Interceptor missile along z: body -0.75…0.42, nose to 0.78, plume back to about -1.5. */
function addInterceptor(b: Builder) {
  const R = 0.085;
  b.tube(420, -0.75, 0.42, () => R, 0.22);
  b.tube(140, 0.42, 0.76, (t) => R * Math.pow(1 - t, 0.55), 0.5);
  b.ellipsoid(40, [0, 0, 0.75], [0.035, 0.035, 0.03], 1);
  b.ringZ(70, [0, 0, 0.2], R + 0.004, 0.85);
  b.ringZ(70, [0, 0, 0.245], R + 0.004, 0.85);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    b.tri(
      55,
      [dx * R, dy * R, -0.5],
      [dx * R, dy * R, -0.75],
      [dx * 0.3, dy * 0.3, -0.74],
      0.2,
      0.004,
    );
    b.tri(
      22,
      [dx * R, dy * R, 0.36],
      [dx * R, dy * R, 0.28],
      [dx * 0.17, dy * 0.17, 0.27],
      0.3,
      0.003,
    );
  }
  b.ringZ(40, [0, 0, -0.76], 0.065, 0.95);
  b.plume(150, [0, 0, -0.78], 0.7, 0.055, 1, 1.4);
  b.line(40, [0, R, -0.72], [0, R, 0.4], 0.3, 0.002);
  b.line(40, [0, -R, -0.72], [0, -R, 0.4], 0.3, 0.002);
}

function interceptor(n: number, density: number): Model {
  const b = builder(37, density);
  addInterceptor(b);
  return {
    code: "Vector I-2",
    kind: "Interceptor",
    particles: b.finish(n),
    anchors: [
      { label: "SEEKER", at: [0, 0, 0.77], r: 0.06, side: 1 },
      { label: "CANARD", at: [0.12, 0.12, 0.3], r: 0.07, side: 1 },
      { label: "IMU", at: [0, -0.09, 0.22], r: 0.09, side: -1 },
      { label: "MOTOR", at: [0, 0, -0.8], r: 0.1, side: -1 },
    ],
    nodes: [],
    links: [],
  };
}

export const heroFleet = (n: number) => [
  quadrotor(n, 2.3),
  flyingWing(n, 2.3),
  interceptor(n, 2.3),
];

/** A small quadcopter, for swarms and targets. */
function miniDrone(b: Builder, [x, y, z]: V3, size: number, heat: number) {
  b.ellipsoid(8, [x, y, z], [size * 0.5, size * 0.22, size * 0.36], heat);
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    const hub: V3 = [x + sx * size, y + size * 0.1, z + sz * size];
    b.line(3, [x, y, z], hub, heat * 0.6, 0.002);
    b.ringY(7, hub, size * 0.58, heat * 0.5, size * 0.58, 0.002);
    b.ellipsoid(2, hub, [size * 0.12, size * 0.12, size * 0.12], 1);
  }
}

// ---------------------------------------------------------------- 01 Argus: thermal headset

export function argus(n: number): Model {
  const b = builder(41, 1.15);
  // A ghost head, cold except for the warm face behind the visor.
  const face: Heat = (_x, y, z) => (z > 0.2 && y > -0.34 && y < 0.1 ? 0.62 : 0.03);
  b.ellipsoid(300, [0, 0.08, 0], [0.33, 0.36, 0.37], face);
  b.ellipsoid(170, [0, -0.2, 0.05], [0.25, 0.2, 0.28], face);
  b.tubeY(110, -0.66, -0.34, () => 0.13, 0.03, 0, -0.03);
  // Headband and straps.
  for (const y of [0.1, 0.14, 0.18]) b.ringY(80, [0, y, 0], 0.37, 0.28, 0.4, 0.003);
  b.curve(
    100,
    (t) => [0, 0.17 + 0.3 * Math.sin(t * Math.PI), 0.4 * Math.cos(t * Math.PI)],
    0.24,
    0.006,
  );
  b.curve(
    90,
    (t) => [0.37 * Math.cos(t * Math.PI), 0.17 + 0.28 * Math.sin(t * Math.PI), -0.02],
    0.22,
    0.006,
  );
  // Wraparound visor with a thermal sweep running across it.
  for (let i = 0; i < 700; i++) {
    const phi = (b.r() * 2 - 1) * 1.05;
    const y = -0.21 + b.r() * 0.31;
    const rr = 0.44 + 0.03 * (1 - Math.abs(y + 0.05) * 4);
    b.pulseDot(Math.sin(phi) * rr, y, Math.cos(phi) * rr * 0.98 + 0.02, 0.2, 0.75, phi * 5, 2.2);
  }
  for (const y of [0.1, -0.21]) {
    b.curve(
      120,
      (t) => {
        const phi = (t * 2 - 1) * 1.05;
        return [Math.sin(phi) * 0.445, y, Math.cos(phi) * 0.44 + 0.02];
      },
      0.55,
      0.002,
    );
  }
  // Sensor pod on the brow, lens forward.
  b.tube(90, 0.34, 0.6, () => 0.055, 0.35, 0, 0.21);
  b.ringZ(44, [0, 0.21, 0.6], 0.055, 0.9);
  b.ellipsoid(26, [0, 0.21, 0.61], [0.03, 0.03, 0.012], 1);
  // Ear modules and a comms antenna.
  for (const s of [-1, 1]) b.ellipsoid(70, [s * 0.4, 0.02, 0.02], [0.05, 0.1, 0.1], 0.42);
  b.line(24, [-0.42, 0.1, -0.05], [-0.47, 0.38, -0.13], 0.6, 0.003);
  return {
    code: "Argus",
    kind: "Thermal headset",
    particles: b.finish(n),
    anchors: [
      { label: "SENSOR", at: [0, 0.21, 0.62], r: 0.06, side: 1 },
      { label: "VISOR", at: [0.2, -0.06, 0.4], r: 0.09, side: 1, meta: "LWIR 8–14 µm" },
      { label: "COMMS", at: [-0.47, 0.38, -0.13], r: 0.05, side: -1 },
    ],
    nodes: [],
    links: [],
  };
}

// ---------------------------------------------------------------- 02 Hive: drone swarm

export function hive(n: number): Model {
  const b = builder(53, 1);
  // Mountain ridge far below, drawn as contour lines.
  const ridge = (x: number, z: number) =>
    -0.66 +
    0.3 * Math.exp(-((z + 0.45) ** 2) * 3) * (0.6 + 0.4 * Math.sin(x * 1.7)) +
    0.06 * Math.sin(x * 5.3 + z * 2) +
    0.035 * Math.sin(x * 11);
  for (let row = 0; row < 16; row++) {
    const z = -1.15 + row * 0.13;
    b.curve(
      95,
      (t) => {
        const x = -2.2 + t * 4.4;
        return [x, ridge(x, z), z];
      },
      (_x, y) => 0.06 + Math.max(0, y + 0.5) * 0.45,
      0.003,
    );
  }
  // The swarm: drones spaced apart, each drifting on its own.
  const spots: V3[] = [];
  for (let tries = 0; spots.length < 26 && tries < 5000; tries++) {
    const p: V3 = [-1.25 + b.r() * 2.5, -0.05 + b.r() * 0.45, -0.45 + b.r() * 0.9];
    if (spots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.24)) spots.push(p);
  }
  spots.sort((p, q) => q[0] - p[0]);
  for (const p of spots) {
    b.group(
      p,
      {
        a: 0.03 + b.r() * 0.03,
        b: 0.02 + b.r() * 0.02,
        c: 0.5 + b.r() * 0.5,
        d: b.r() * TAU,
        e: b.r() * TAU,
      },
      () => miniDrone(b, p, 0.08, 0.45),
    );
  }
  const nodes = b.nodes;
  // Track drones near the middle of the frame, clear of the card's corner labels.
  const nearest = (x: number, y: number, z: number) =>
    nodes.reduce(
      (best, node, i) =>
        Math.hypot(node.x - x, node.y - y, node.z - z) <
        Math.hypot((nodes[best]?.x ?? 0) - x, (nodes[best]?.y ?? 0) - y, (nodes[best]?.z ?? 0) - z)
          ? i
          : best,
      0,
    );
  return {
    code: "Hive",
    kind: "Swarm",
    particles: b.finish(n),
    anchors: [
      { label: "LEAD", at: [0, 0, 0], r: 0.07, side: 1, follow: nearest(0.6, 0.1, 0.1) },
      { label: "NODE", at: [0, 0, 0], r: 0.07, side: -1, follow: nearest(-0.55, 0.05, 0.2) },
      { label: "RELAY", at: [0, 0, 0], r: 0.07, side: 1, follow: nearest(0, 0.2, -0.3) },
    ],
    nodes,
    links: linksFor(nodes, 3, 0.5),
  };
}

// ---------------------------------------------------------------- 03 Nyx: night valley

export function nyx(n: number): Model {
  const b = builder(67, 1);
  const ground = (x: number, z: number) =>
    -0.34 +
    0.44 * Math.pow(Math.min(1, Math.abs(x) / 1.4), 1.5) +
    0.06 * Math.sin(x * 3.1 + z * 2.3) +
    0.04 * Math.sin(z * 5.7 - x);
  for (let row = 0; row < 27; row++) {
    const z = -1.2 + row * 0.076;
    b.curve(
      74,
      (t) => {
        const x = -1.7 + t * 3.4;
        return [x, ground(x, z), z];
      },
      (x, _y, z) => 0.12 + 0.14 * Math.max(0, Math.sin(x * 9 + z * 13)),
      0.003,
    );
  }
  // Conifers on the slopes.
  for (let i = 0; i < 80; i++) {
    const side = b.r() < 0.5 ? -1 : 1;
    const x = side * (0.42 + b.r() * 1.1);
    const z = -1.15 + b.r() * 1.9;
    const y = ground(x, z);
    const h = 0.06 + b.r() * 0.08;
    b.line(5, [x, y, z], [x, y + h, z], 0.1, 0.002);
    b.ellipsoid(5, [x, y + h * 0.55, z], [0.022, h * 0.4, 0.022], 0.13);
  }
  // Track along the valley floor.
  const road = (z: number) => 0.12 * Math.sin(z * 2.2);
  b.curve(
    170,
    (t) => {
      const z = -1.2 + t * 2;
      const x = road(z);
      return [x, ground(x, z) + 0.006, z];
    },
    0.17,
    0.012,
  );
  // Warm bodies: people walking and a vehicle on the track.
  const people: V3[] = [
    [0.26, 0, 0.12],
    [-0.22, 0, -0.32],
    [0.33, 0, -0.62],
  ];
  const walkers = people.map(([x, , z]) => {
    const y = ground(x, z);
    return b.group(
      [x, y + 0.04, z],
      { a: 0.05, b: 0, c: 0.16 + b.r() * 0.1, d: b.r() * TAU, e: 0 },
      () => {
        b.ellipsoid(28, [x, y + 0.036, z], [0.012, 0.036, 0.012], 0.8);
        b.ellipsoid(10, [x, y + 0.083, z], [0.011, 0.012, 0.011], 1);
      },
    );
  });
  const vz = -0.05;
  const vx = road(vz);
  const vy = ground(vx, vz);
  const vehicle = b.group([vx, vy + 0.03, vz], { a: 0.12, b: 0, c: 0.11, d: 0, e: 0 }, () => {
    b.ellipsoid(80, [vx, vy + 0.03, vz], [0.045, 0.03, 0.08], 0.6);
    b.ellipsoid(24, [vx, vy + 0.035, vz + 0.055], [0.03, 0.02, 0.02], 1);
  });
  // A campfire, flickering.
  const fire: V3 = [-0.5, ground(-0.5, 0.35) + 0.02, 0.35];
  for (let i = 0; i < 36; i++) {
    b.pulseDot(
      fire[0] + b.jit(0.02),
      fire[1] + b.r() * 0.04,
      fire[2] + b.jit(0.02),
      0.72,
      0.3,
      b.r() * TAU,
      9,
    );
  }
  return {
    code: "Nyx",
    kind: "Fused optic",
    particles: b.finish(n),
    anchors: [
      {
        label: "HUMAN",
        at: [0, 0, 0],
        r: 0.05,
        side: 1,
        follow: walkers[0] ?? 0,
        meta: "36.9°C · 180 M",
      },
      { label: "VEHICLE", at: [0, 0, 0], r: 0.09, side: -1, follow: vehicle, meta: "ENGINE 84°C" },
      { label: "HEAT", at: fire, r: 0.05, side: -1, meta: "212°C" },
    ],
    nodes: b.nodes,
    links: [],
  };
}

// ---------------------------------------------------------------- 04 Vector: seeker lock

export function vector(n: number): Model {
  const b = builder(79, 1);
  addInterceptor(b);
  // Seeker field of view: a cone ahead of the nose with pulses running out along it.
  const tip = 0.8;
  const far = 1.95;
  const spread = 0.5;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    b.pulsePath(
      46,
      [
        [0, 0, tip],
        [Math.cos(a) * spread, Math.sin(a) * spread, far],
      ],
      0.1,
      0.7,
      5,
      9,
    );
  }
  for (const t of [0.35, 0.6, 0.82, 1]) {
    const z = tip + (far - tip) * t;
    for (let i = 0; i < Math.round(90 * t); i++) {
      const a = b.r() * TAU;
      b.pulseDot(
        Math.cos(a) * spread * t,
        Math.sin(a) * spread * t,
        z,
        0.08,
        0.75,
        (z - tip) * 9,
        5,
      );
    }
  }
  // The target, a drone at the far end of the cone.
  const target = b.group([0.06, 0.05, 1.78], { a: 0.04, b: 0.03, c: 0.9, d: 0, e: 1 }, () =>
    miniDrone(b, [0.06, 0.05, 1.78], 0.07, 0.75),
  );
  return {
    code: "Vector",
    kind: "Seeker",
    particles: b.finish(n),
    anchors: [
      { label: "TARGET", at: [0, 0, 0], r: 0.11, side: 1, follow: target, meta: "LOCK 98%" },
      { label: "SEEKER", at: [0, 0, 0.78], r: 0.06, side: 1 },
      { label: "MOTOR", at: [0, 0, -0.8], r: 0.09, side: -1 },
    ],
    nodes: b.nodes,
    links: [],
  };
}

// ---------------------------------------------------------------- 05 Cortex: neuron chip

export function cortex(n: number): Model {
  const b = builder(97, 1);
  const D = 0.62; // half-width of the die
  // Circuit-board grid across the whole band.
  for (let i = 0; i < 560; i++) {
    const x = Math.round((-2.7 + b.r() * 5.4) / 0.1) * 0.1;
    const z = Math.round((-1.05 + b.r() * 2.1) / 0.1) * 0.1;
    if (Math.abs(x) < D + 0.2 && Math.abs(z) < D + 0.2) continue;
    b.dot(x, -0.03, z, 0.02);
  }
  // Die: double outline and a faint lattice.
  for (const [h, heat] of [
    [D, 0.55],
    [D - 0.06, 0.3],
  ] as const) {
    b.line(120, [-h, 0, -h], [h, 0, -h], heat, 0.002);
    b.line(120, [h, 0, -h], [h, 0, h], heat, 0.002);
    b.line(120, [h, 0, h], [-h, 0, h], heat, 0.002);
    b.line(120, [-h, 0, h], [-h, 0, -h], heat, 0.002);
  }
  for (let i = 0; i < 260; i++) {
    b.dot(
      Math.round(b.jit(D - 0.08) / 0.08) * 0.08,
      0,
      Math.round(b.jit(D - 0.08) / 0.08) * 0.08,
      0.08,
    );
  }
  // Pins on all four sides.
  for (let k = 0; k < 14; k++) {
    const u = -D + 0.06 + (k * (2 * D - 0.12)) / 13;
    b.line(5, [u, 0, D + 0.02], [u, 0, D + 0.16], 0.3, 0.002);
    b.line(5, [u, 0, -D - 0.02], [u, 0, -D - 0.16], 0.3, 0.002);
    b.line(5, [D + 0.02, 0, u], [D + 0.16, 0, u], 0.3, 0.002);
    b.line(5, [-D - 0.02, 0, u], [-D - 0.16, 0, u], 0.3, 0.002);
  }
  // Bus traces from the side pins out across the board, carrying signals away from the chip.
  for (let k = 0; k < 9; k++) {
    const z = -D + 0.1 + k * ((2 * D - 0.2) / 8);
    for (const s of [-1, 1]) {
      const bend = s * (1.0 + b.r() * 0.4);
      const dz = (b.r() * 2 - 1) * 0.3;
      b.pulsePath(
        70,
        [
          [s * (D + 0.16), 0, z],
          [bend, 0, z],
          [bend + s * 0.3, 0, z + dz],
          [s * 2.7, 0, z + dz],
        ],
        0.16,
        0.8,
        3.2,
        7,
        0.002,
      );
    }
  }
  // Neurons on the die: bright cell bodies with branching dendrites that fire.
  const grow = (from: V3, angle: number, depth: number, dist: number) => {
    const len = 0.09 + b.r() * 0.09;
    const to: V3 = [
      Math.max(-D + 0.04, Math.min(D - 0.04, from[0] + Math.cos(angle) * len)),
      0.004,
      Math.max(-D + 0.04, Math.min(D - 0.04, from[2] + Math.sin(angle) * len)),
    ];
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const along = dist + len * t;
      b.pulseDot(
        from[0] + (to[0] - from[0]) * t + b.jit(0.004),
        0.004,
        from[2] + (to[2] - from[2]) * t + b.jit(0.004),
        0.34 - depth * 0.05,
        0.7,
        along * 16,
        2.6,
      );
    }
    if (depth < 3) {
      const kids = depth === 0 ? 1 : 2;
      for (let i = 0; i < kids; i++) grow(to, angle + (b.r() * 2 - 1) * 0.7, depth + 1, dist + len);
    }
  };
  const somas: V3[] = [];
  for (let tries = 0; somas.length < 6 && tries < 500; tries++) {
    const p: V3 = [b.jit(D - 0.16), 0.006, b.jit(D - 0.16)];
    if (somas.every((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.3)) somas.push(p);
  }
  for (const s of somas) {
    b.ellipsoid(40, s, [0.03, 0.012, 0.03], 0.95);
    const branches = 4 + Math.floor(b.r() * 3);
    for (let i = 0; i < branches; i++) grow(s, (i / branches) * TAU + b.r() * 0.5, 0, 0);
  }
  return {
    code: "Cortex",
    kind: "Neuromorphic die",
    particles: b.finish(n),
    anchors: [
      { label: "SYNAPSE", at: somas[0] ?? [0, 0, 0], r: 0.05, side: -1 },
      { label: "CORE", at: [0, 0, 0], r: 0.22, side: 1, meta: "1.2M NEURONS" },
      { label: "BUS", at: [-1.9, 0, 0.1], r: 0.06, side: -1 },
    ],
    nodes: [],
    links: [],
  };
}
