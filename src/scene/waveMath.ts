// Single source of truth for CPU 4-point ship buoyancy and GPU ocean waves.
export const WAVES = [
  [0.93, 0.36, 0.64, 0.24, 0.72],
  [0.34, 0.94, 0.39, 0.44, 0.98],
  [-0.78, 0.62, 0.19, 0.76, 1.32],
  [0.58, -0.81, 0.10, 1.24, 1.68],
] as const;

export function getBreathingEnvelope(time: number): number {
  const slowBreath = 0.5 + 0.5 * Math.sin(time * 0.78);
  const subHarmonic = 0.5 + 0.5 * Math.sin(time * 0.39 + 1.1);
  return 0.72 + 0.42 * slowBreath + 0.12 * subHarmonic;
}

export function sampleOceanSurface(x: number, z: number, time: number) {
  const envelope = getBreathingEnvelope(time);
  let qx = x;
  let qz = z;
  for (let iteration = 0; iteration < 4; iteration++) {
    let ox = 0;
    let oz = 0;
    for (const [vx, vz, a, k, s] of WAVES) {
      const c = a * 0.42 * Math.cos(k * (vx * qx + vz * qz) - s * time) * envelope;
      ox += vx * c;
      oz += vz * c;
    }
    qx = x - ox;
    qz = z - oz;
  }

  let height = 0;
  let dx = 0;
  let dz = 0;
  let xx = 1;
  let xz = 0;
  let zz = 1;
  for (const [vx, vz, a, k, s] of WAVES) {
    const p = k * (vx * qx + vz * qz) - s * time;
    height += a * Math.sin(p) * envelope;
    dx += a * k * vx * Math.cos(p) * envelope;
    dz += a * k * vz * Math.cos(p) * envelope;
    const d = -a * 0.42 * k * Math.sin(p) * envelope;
    xx += vx * vx * d;
    xz += vx * vz * d;
    zz += vz * vz * d;
  }

  const nx = dz * xz - zz * dx;
  const ny = zz * xx - xz * xz;
  const nz = xz * dx - dz * xx;
  const length = Math.hypot(nx, ny, nz) || 1;
  return { height, normal: { x: nx / length, y: ny / length, z: nz / length } };
}

export const sampleOceanHeight = (x: number, z: number, time: number) =>
  sampleOceanSurface(x, z, time).height;

export const oceanWaveGLSL = `
float breath(float t) {
  float slowBreath = 0.5 + 0.5 * sin(t * 0.78);
  float subHarmonic = 0.5 + 0.5 * sin(t * 0.39 + 1.1);
  return 0.75 * slowBreath + 0.25 * subHarmonic;
}
vec3 oceanSurface(vec2 p, float t) {
  vec3 result = vec3(p.x, 0.0, p.y);
  float e = 0.72 + 0.42 * (0.5 + 0.5 * sin(t * 0.78)) + 0.12 * (0.5 + 0.5 * sin(t * 0.39 + 1.1));
  ${WAVES.map(
    ([x, z, a, k, s]) =>
      `{ vec2 d = vec2(${x.toFixed(4)}, ${z.toFixed(4)}); float phase = ${k.toFixed(4)} * dot(d, p) - ${s.toFixed(4)} * t; result.y += ${a.toFixed(4)} * sin(phase) * e; result.xz += d * ${(a * 0.42).toFixed(5)} * cos(phase) * e; }`,
  ).join('\n  ')}
  return result;
}
`;
