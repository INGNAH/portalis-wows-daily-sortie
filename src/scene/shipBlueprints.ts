import type { ShipClass } from '@shared/types';

export const SHIP_PARTICLE_COUNT = 14400;

export interface ShipBlueprint {
  aPosition: Float32Array;
  aRole: Float32Array;
  aProgress: Float32Array;
  aSeed: Float32Array;
  lines: Float32Array;
}

type PointTuple = [number, number, number, number]; // x, y, z, role (0 hull, 1 superstructure/turrets, 2 crisp highlights/masts/deck)

export function createShipBlueprint(kind: ShipClass): ShipBlueprint {
  const points: PointTuple[] = [];
  const lines: number[] = [];
  let state = 173 + kind.length * 911;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const point = (x: number, y: number, z: number, role = 0) => points.push([x, y, z, role]);

  const seg = (a: [number, number, number], b: [number, number, number], density = 26, role = 2, addLine = true) => {
    if (addLine) lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    for (let i = 0; i < Math.ceil(density * 1.5); i++) {
      const t = density > 1 ? i / (Math.ceil(density * 1.5) - 1) : 0.5;
      point(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, role);
    }
  };

  const box = (
    cx: number,
    cy: number,
    cz: number,
    l: number,
    h: number,
    w: number,
    n = 260,
    role = 1,
    wire = true,
  ) => {
    for (let i = 0; i < Math.ceil(n * 1.6); i++) {
      let ax = rand() - 0.5;
      let ay = rand() - 0.5;
      let az = rand() - 0.5;
      const face = i % 3;
      if (face === 0) ax = ax < 0 ? -0.5 : 0.5;
      else if (face === 1) ay = ay < 0 ? -0.5 : 0.5;
      else az = az < 0 ? -0.5 : 0.5;
      point(cx + ax * l, cy + ay * h, cz + az * w, role);
    }
    if (wire) {
      const x0 = cx - l / 2;
      const x1 = cx + l / 2;
      const y0 = cy - h / 2;
      const y1 = cy + h / 2;
      const z0 = cz - w / 2;
      const z1 = cz + w / 2;
      // Top & vertical crisp edges (no cluttered diagonals)
      seg([x0, y1, z0], [x1, y1, z0], 14, 2, true);
      seg([x0, y1, z1], [x1, y1, z1], 14, 2, true);
      seg([x0, y1, z0], [x0, y1, z1], 10, 2, true);
      seg([x1, y1, z0], [x1, y1, z1], 10, 2, true);
      for (const sx of [x0, x1]) {
        for (const sz of [z0, z1]) {
          seg([sx, y0, sz], [sx, y1, sz], 8, 1, true);
        }
      }
    }
  };

  const tube = (
    a: [number, number, number],
    b: [number, number, number],
    radius = 0.06,
    n = 120,
    role = 2,
    addLine = true,
  ) => {
    if (addLine) lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    for (let i = 0; i < Math.ceil(n * 1.6); i++) {
      const t = rand();
      const q = rand() * Math.PI * 2;
      point(
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t + Math.sin(q) * radius,
        a[2] + (b[2] - a[2]) * t + Math.cos(q) * radius,
        role,
      );
    }
  };

  const isBB = kind === 'Battleship';
  const isCA = kind === 'Cruiser';
  const isDD = kind === 'Destroyer';
  const isCV = kind === 'AirCarrier';
  const isSS = kind === 'Submarine';

  const length = isCV ? 20.5 : isBB ? 19.2 : isCA ? 17.4 : isDD ? 14.8 : 14.2;
  const width = isCV ? 4.2 : isBB ? 3.5 : isCA ? 2.35 : isDD ? 1.65 : 1.55;
  const freeboard = isCV ? 1.65 : isBB ? 1.25 : isCA ? 1.02 : isDD ? 0.72 : 0.35;

  // Sculpted naval hull beam + sheer curve (t = 0 bow, t = 1 stern)
  const hullBeam = (t: number) => {
    const bowSharp = isDD ? 0.68 : isCA ? 0.62 : 0.56;
    const envelope = Math.pow(Math.max(0, Math.sin(Math.PI * t)), bowSharp);
    const sternTaper = isCV ? 1.0 - 0.14 * t : 1.0 - 0.24 * t;
    return width * 0.5 * envelope * sternTaper;
  };
  const deckSheer = (t: number) => {
    if (isSS) return 0.22;
    const bowRise = Math.pow(Math.max(0, 1 - t * 2.7), 2) * (isDD ? 0.52 : isBB ? 0.48 : 0.36);
    const sternDrop = isBB ? -Math.max(0, t - 0.72) * 0.55 : 0;
    return freeboard + bowRise + sternDrop;
  };

  // Sculpted V-flared hull point cloud
  const hullPoints = isSS ? 10000 : 7600;
  for (let i = 0; i < hullPoints; i++) {
    const t = rand();
    const xBase = (0.5 - t) * length;
    const b = hullBeam(t);
    if (isSS) {
      const q = rand() * Math.PI * 2;
      const rY = b * 0.62;
      point(xBase, -0.02 + Math.sin(q) * rY, Math.cos(q) * b, Math.sin(q) > 0.5 ? 2 : 0);
    } else {
      const mode = i % 10;
      const yDeck = deckSheer(t);
      if (mode < 6) {
        // Flared outer hull sides (clipper bow rake & tapered lower keel)
        const v = rand(); // 0 waterline/keel -> 1 deck edge
        const y = -0.35 + v * (yDeck + 0.35);
        const flare = 0.68 + 0.32 * v;
        const bowRake = Math.max(0, 1 - t * 5.0) * (v - 0.3) * 0.85;
        const side = rand() > 0.5 ? 1 : -1;
        const role = v > 0.9 || v < 0.14 ? 2 : 0;
        point(xBase + bowRake, y, side * b * flare, role);
      } else {
        // Main weather deck
        const z = (rand() * 2 - 1) * b * 0.96;
        const bowRake = Math.max(0, 1 - t * 5.0) * 0.6;
        point(xBase + bowRake, yDeck, z, Math.abs(z) > b * 0.84 ? 2 : 0);
      }
    }
  }

  // Crisp hull sheerline & waterline architectural wireframes
  const steps = 44;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const x0 = (0.5 - t0) * length + (isSS ? 0 : Math.max(0, 1 - t0 * 5.0) * 0.6);
      const x1 = (0.5 - t1) * length + (isSS ? 0 : Math.max(0, 1 - t1 * 5.0) * 0.6);
      seg([x0, deckSheer(t0), sign * hullBeam(t0)], [x1, deckSheer(t1), sign * hullBeam(t1)], 8, 2, true);
      if (!isSS && i % 2 === 0) {
        seg([x0, 0.05, sign * hullBeam(t0) * 0.72], [x1, 0.05, sign * hullBeam(t1) * 0.72], 5, 0, true);
      }
    }
  }
  // Clipper bow stem line
  if (!isSS) {
    seg([length * 0.5 - 0.25, -0.3, 0], [length * 0.5 + 0.6, deckSheer(0), 0], 24, 2, true);
  }

  const turret = (x: number, y: number, dir: number, barrels: 2 | 3, scale = 1) => {
    box(x, y, 0, 1.35 * scale, 0.58 * scale, 1.25 * scale, Math.round(280 * scale), 1, true);
    const offsets = barrels === 3 ? [-0.34 * scale, 0, 0.34 * scale] : [-0.22 * scale, 0.22 * scale];
    for (const z of offsets) {
      tube(
        [x + dir * 0.52 * scale, y + 0.1 * scale, z],
        [x + dir * 2.55 * scale, y + 0.26 * scale, z],
        0.042 * scale,
        130,
        2,
        true,
      );
    }
  };

  if (isBB) {
    // Iconic Yamato/Iowa Battleship silhouette
    turret(5.45, 1.56, 1, 3, 1.05);
    turret(3.35, 2.24, 1, 3, 1.0);
    turret(-5.55, 1.48, -1, 3, 1.05);
    // Barbette under B turret
    box(3.35, 1.65, 0, 1.35, 0.75, 1.35, 160, 1, false);
    // Stepped pagoda conning tower
    box(0.85, 2.05, 0, 2.5, 1.5, 1.85, 620, 1, true);
    box(0.55, 3.15, 0, 1.75, 0.9, 1.4, 460, 1, true);
    box(0.32, 3.95, 0, 1.05, 0.75, 0.92, 320, 1, true);
    // Rangefinder wings atop bridge
    seg([0.32, 4.18, -1.25], [0.32, 4.18, 1.25], 28, 2, true);
    // Twin slightly raked funnels
    box(-1.55, 2.25, 0, 0.9, 1.95, 0.95, 320, 1, true);
    tube([-1.55, 2.9, 0], [-1.92, 3.55, 0], 0.22, 130, 2, true);
    box(-3.1, 2.05, 0, 0.78, 1.55, 0.85, 260, 1, true);
    tube([-3.1, 2.6, 0], [-3.42, 3.18, 0], 0.19, 110, 2, true);
    // Tall main radar mast + yardarms
    tube([0.2, 4.25, 0], [-0.15, 6.1, 0], 0.04, 110, 2, true);
    seg([-0.1, 5.45, -1.05], [-0.1, 5.45, 1.05], 22, 2, true);
    seg([-0.75, 1.5, -0.65], [-0.15, 5.7, 0], 20, 2, true);
    seg([-0.75, 1.5, 0.65], [-0.15, 5.7, 0], 20, 2, true);
    // Stern aircraft catapult
    seg([-7.1, 1.25, -0.75], [-8.4, 1.45, 0.75], 20, 2, true);
  } else if (isCA) {
    // Sleek Heavy Cruiser silhouette: 2-fore + 2-aft turrets, split twin funnels
    turret(5.4, 1.28, 1, 2, 0.76);
    turret(3.65, 1.72, 1, 2, 0.74);
    turret(-3.85, 1.52, -1, 2, 0.74);
    turret(-5.6, 1.18, -1, 2, 0.76);
    box(1.5, 1.72, 0, 1.85, 1.25, 1.25, 420, 1, true);
    box(1.3, 2.65, 0, 1.15, 0.68, 0.92, 280, 1, true);
    // Split twin raked funnels
    tube([-0.2, 1.2, 0], [-0.65, 2.95, 0], 0.19, 160, 1, true);
    tube([-2.15, 1.2, 0], [-2.6, 2.8, 0], 0.18, 150, 1, true);
    // Twin slender tripod masts
    tube([1.15, 2.95, 0], [0.85, 4.85, 0], 0.036, 95, 2, true);
    seg([0.85, 4.3, -0.85], [0.85, 4.3, 0.85], 18, 2, true);
    tube([-2.8, 1.3, 0], [-3.1, 3.85, 0], 0.032, 80, 2, true);
  } else if (isDD) {
    // Razor-sharp Destroyer: low compact bridge, twin slim funnels, unmistakable torpedo mounts!
    turret(4.6, 1.08, 1, 2, 0.52);
    turret(-4.85, 0.92, -1, 2, 0.52);
    // Compact low forward bridge (distinct from BB!)
    box(2.15, 1.28, 0, 1.55, 0.92, 1.05, 360, 1, true);
    box(2.05, 1.92, 0, 0.85, 0.45, 0.76, 200, 1, true);
    // Slender forward lattice mast
    tube([1.85, 2.1, 0], [1.45, 3.65, 0], 0.032, 80, 2, true);
    seg([1.52, 3.25, -0.68], [1.52, 3.25, 0.68], 16, 2, true);
    // Low angled funnels
    tube([0.35, 0.85, 0], [-0.05, 2.25, 0], 0.16, 130, 1, true);
    tube([-2.1, 0.85, 0], [-2.45, 2.05, 0], 0.15, 120, 1, true);
    // Midship quintuple torpedo tube clusters (signature DD feature)
    for (const x of [-0.85, -3.25]) {
      for (const z of [-0.48, -0.24, 0, 0.24, 0.48]) {
        tube([x - 0.55, 1.05, z], [x + 0.55, 1.05, z], 0.055, 55, 2, true);
      }
    }
  } else if (isCV) {
    // Iconic Angled-Deck Aircraft Carrier + Starboard Island + Parked Carrier Wing
    box(0.0, 1.78, 0.0, 19.6, 0.26, 4.35, 1850, 0, true);
    // Angled flight deck overhang on port side
    box(-1.6, 1.82, 1.35, 10.4, 0.22, 1.7, 650, 2, true);
    // Runway centerline & angled landing markings
    seg([-9.1, 1.96, 0.1], [9.1, 1.96, 0.1], 48, 2, true);
    seg([-8.8, 1.96, 1.35], [2.4, 1.96, -0.45], 42, 2, true);
    // Asymmetric starboard island superstructure + funnel + radar mast
    box(-0.6, 2.75, -1.68, 3.4, 1.75, 0.82, 620, 1, true);
    box(-0.85, 3.85, -1.68, 1.1, 0.65, 0.62, 210, 1, true);
    tube([-0.9, 4.15, -1.68], [-1.05, 5.55, -1.68], 0.04, 80, 2, true);
    seg([-1.0, 5.1, -2.3], [-1.0, 5.1, -1.05], 16, 2, true);
    // 6 miniature swept-wing carrier aircraft parked on deck
    for (const [ax, az] of [
      [-6.8, -1.0],
      [-4.9, -1.05],
      [-3.1, -1.0],
      [2.6, -1.15],
      [4.5, -1.15],
      [6.4, -1.0],
    ]) {
      tube([ax - 0.52, 2.04, az], [ax + 0.55, 2.04, az], 0.05, 45, 2, true);
      seg([ax + 0.08, 2.06, az - 0.62], [ax - 0.14, 2.06, az + 0.62], 18, 2, true);
      seg([ax - 0.45, 2.08, az - 0.24], [ax - 0.45, 2.08, az + 0.24], 10, 2, true);
    }
  } else if (isSS) {
    // Hydrodynamic Submarine: streamlined sail, periscope cluster, diving planes, tail rudder
    box(0.4, 1.02, 0, 2.55, 1.48, 0.72, 920, 1, true);
    // Sail diving hydroplanes
    box(0.75, 1.18, 0, 0.52, 0.09, 2.25, 220, 2, true);
    // Periscope & snorkel mast cluster
    tube([0.85, 1.72, 0], [0.85, 3.35, 0], 0.036, 95, 2, true);
    tube([0.35, 1.72, 0], [0.35, 2.95, 0], 0.032, 85, 2, true);
    tube([-0.25, 1.72, 0], [-0.25, 2.58, 0], 0.038, 75, 2, true);
    // Forward & stern diving planes + vertical tail fin
    box(4.8, 0.05, 0, 0.75, 0.1, 2.6, 220, 2, true);
    box(-5.6, 0.05, 0, 0.65, 0.1, 2.35, 220, 2, true);
    box(-6.05, 0.35, 0, 0.95, 1.35, 0.1, 240, 2, true);
  }

  // Fine radar mesh, angled deck landing wires, and sculpted sail fittings.
  if (!isSS) {
    const radarX = isBB ? -0.15 : isCV ? -1.05 : isCA ? 0.85 : 1.45;
    const radarY = isBB ? 5.8 : isCV ? 5.3 : isCA ? 4.6 : 3.5;
    const radarZ = isCV ? -1.68 : 0;
    for (let row = 0; row < 5; row++) {
      seg([radarX, radarY + row * 0.11, radarZ - 0.55], [radarX, radarY + row * 0.11, radarZ + 0.55], 20, 2, false);
    }
    for (let col = 0; col < 9; col++) {
      seg([radarX, radarY, radarZ - 0.55 + col * 0.1375], [radarX, radarY + 0.44, radarZ - 0.55 + col * 0.1375], 9, 2, false);
    }
  }
  if (isCV) {
    for (let i = 0; i < 4; i++) {
      seg([-6.7 + i * 0.55, 1.98, -0.15], [-6.5 + i * 0.55, 1.98, 2.0], 30, 2, true);
    }
  }
  if (isSS) {
    for (let i = 0; i < 7; i++) {
      box(0.1 + i * 0.16, 1.65, -0.37, 0.06, 0.16, 0.025, 12, 2, false);
    }
  }

  // Uniform deterministic resample to exact 14,400 points, sorted strictly bow (+x) to stern (-x)
  const sampled: PointTuple[] = Array.from(
    { length: SHIP_PARTICLE_COUNT },
    (_, i) => points[Math.floor((i * points.length) / SHIP_PARTICLE_COUNT)],
  ).sort((a, b) => b[0] - a[0]);

  const aPosition = new Float32Array(SHIP_PARTICLE_COUNT * 3);
  const aRole = new Float32Array(SHIP_PARTICLE_COUNT);
  const aProgress = new Float32Array(SHIP_PARTICLE_COUNT);
  const aSeed = new Float32Array(SHIP_PARTICLE_COUNT * 3);

  sampled.forEach((p, i) => {
    aPosition[i * 3] = p[0];
    aPosition[i * 3 + 1] = p[1];
    aPosition[i * 3 + 2] = p[2];
    aRole[i] = p[3];
    aProgress[i] = i / (SHIP_PARTICLE_COUNT - 1);
    aSeed[i * 3] = rand() * 2 - 1;
    aSeed[i * 3 + 1] = rand() * 2 - 1;
    aSeed[i * 3 + 2] = rand() * 2 - 1;
  });

  return {
    aPosition,
    aRole,
    aProgress,
    aSeed,
    lines: new Float32Array(lines),
  };
}
