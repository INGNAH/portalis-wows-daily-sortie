import { oceanDistributionGLSL } from '../oceanDistribution';
export const simulationVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const simulationFragment = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uOffset;
uniform sampler2D uVelocity;
uniform float uTime;
uniform float uDelta;
uniform float uPass;
uniform float uMouseActive;
uniform float uSpringK;
uniform float uDamping;
uniform float uPulse;
uniform vec3 uMousePos;
uniform vec3 uMouseVel;
uniform vec4 uTrail[8];

${oceanDistributionGLSL}
void main() {
  vec4 o = texture2D(uOffset, vUv);
  vec4 v = texture2D(uVelocity, vUv);
  vec3 basePos = oceanOrigin(vUv);
  vec3 p = basePos + o.xyz;

  // Damped harmonic spring back to breathing lattice
  vec3 acc = -uSpringK * o.xyz - uDamping * v.xyz;

  float energy = 0.0;
  float speed = min(length(uMouseVel), 26.0);

  // Interactive cursor fluid repulsion + curl swirl + velocity spray across 8-point wake
  for (int i = 0; i < 8; i++) {
    vec2 d = p.xz - uTrail[i].xz;
    float r = length(d);
    vec2 n = d / max(r, 0.12);
    float radiusSq = mix(15.0, 22.0, float(i) / 7.0);
    float w = exp(-(r * r) / radiusSq) * uTrail[i].w * (1.0 - float(i) * 0.085);
    vec2 swirl = vec2(-n.y, n.x) * (3.2 + speed * 0.34);
    acc.xz += (n * (8.5 + speed * 0.18) + swirl + uMouseVel.xz * 0.24) * w;
    acc.y += (3.8 + speed * 0.85) * w * (1.0 - smoothstep(2.0, 5.5, r));
    energy += w * (0.28 + speed * 0.045);
  }

  // Sortie ceremony expanding radial resonance ring
  float age = uTime - uPulse;
  float rad = length(p.xz);
  float ring = exp(-pow((rad - age * 11.5) / 1.9, 2.0)) * exp(-max(age, 0.0) * 0.65) * step(0.0, age) * step(age, 5.0);
  float echoAge = age - 0.32;
  ring += exp(-pow((rad - echoAge * 11.5) / 1.5, 2.0)) * exp(-max(echoAge, 0.0) * 0.8) * step(0.0, echoAge) * step(echoAge, 5.0) * 0.65;
  acc += vec3(p.x / max(rad, 0.1) * 9.0, 7.5, p.z / max(rad, 0.1) * 9.0) * ring;

  // Subtle living curl micro-drift so undisturbed ocean feels organic
  acc += vec3(
    sin(p.z * 0.42 + uTime * 0.85),
    sin(p.x * 0.35 - uTime * 0.72) * 0.22,
    cos(p.x * 0.42 + uTime * 0.85)
  ) * 0.055;

  if (uPass < 0.5) {
    vec3 velocity = clamp(v.xyz + acc * uDelta, vec3(-20.0), vec3(20.0));
    float hash = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor = vec4(velocity, hash);
  } else {
    // Semi-implicit Euler using freshly integrated velocity from Pass 0
    vec3 nextOffset = clamp(o.xyz + v.xyz * uDelta, vec3(-14.0), vec3(14.0));
    float nextEnergy = clamp(max(o.w * exp(-uDelta * 1.65), energy * 0.38 + ring * 1.1), 0.0, 1.0);
    gl_FragColor = vec4(nextOffset, nextEnergy);
  }
}
`;
