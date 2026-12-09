import { oceanWaveGLSL } from '../waveMath';

const declarations = `
uniform float uTime;
uniform float uDpr;
uniform float uMouseActive;
uniform float uPulse;
uniform vec4 uTrail[8];
uniform vec3 uMousePos;
uniform vec3 uMouseVel;
varying float vEnergy;
varying float vCrest;
varying float vFade;
varying float vDepth;
varying float vBreath;
varying float vCaustic;
${oceanWaveGLSL}
`;

const finish = `
  float b = breath(uTime);
  vBreath = b;
  vCrest = smoothstep(-0.65, 1.05, p.y);
  vEnergy = energy;
  float ribbon = sin(position.x * 0.21 + position.z * 0.14 - uTime * 0.48
    + sin(position.z * 0.31 + uTime * 0.22) * 1.8);
  vCaustic = pow(max(0.0, ribbon), 18.0) * (0.35 + 0.65 * b);
  p.y += energy * max(0.0, sin(position.x * 19.0 + position.z * 23.0 + uTime * 5.0)) * 0.3;
  float radialFade = (1.0 - smoothstep(26.0, 44.0, abs(position.x))) * (1.0 - smoothstep(20.0, 36.0, abs(position.z)));
  vFade = radialFade;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
  float sizeScale = 44.0 + vCrest * 28.0 + b * 14.0 + energy * 48.0 + vCaustic * 14.0;
  gl_PointSize = clamp(sizeScale * uDpr / max(7.5, -mv.z), 1.15, 9.2 * uDpr);
}
`;

export const oceanVertex = `
${declarations}
uniform sampler2D uOffset;
attribute vec2 aUv;
void main() {
  vec4 o = texture2D(uOffset, aUv);
  vec3 p = oceanSurface(position.xz, uTime) + o.xyz;
  float energy = o.w;
${finish}
`;

export const oceanFragment = `
precision highp float;
varying float vEnergy;
varying float vCrest;
varying float vFade;
varying float vDepth;
varying float vBreath;
varying float vCaustic;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float aa = max(fwidth(r), 0.04);
  float disk = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (disk < 0.01) discard;

  // Sculptural porcelain palette: airy pale silver troughs -> crisp ink slate crests -> glacier cerulean shimmer
  vec3 troughColor = vec3(0.58, 0.64, 0.72);
  vec3 crestColor = vec3(0.20, 0.255, 0.333);
  vec3 glacierColor = vec3(0.012, 0.52, 0.78);
  vec3 sprayColor = vec3(0.055, 0.65, 0.91);

  vec3 color = mix(troughColor, crestColor, pow(vCrest, 1.2));
  color = mix(color, glacierColor, smoothstep(0.68, 1.0, vCrest) * (0.48 + 0.27 * vBreath));
  color = mix(color, sprayColor, clamp(vEnergy * 0.85, 0.0, 0.88));

  color = mix(color, mix(glacierColor, vec3(0.051, 0.58, 0.53), vBreath * 0.32), vCaustic * 0.48);
  float radialSoft = 0.34 + 0.66 * exp(-r * r * 2.6);
  float depthFade = mix(0.92, 0.24, smoothstep(26.0, 84.0, vDepth));
  float crestAlpha = mix(0.23, 0.84, vCrest) + vCaustic * 0.12;
  float alpha = disk * radialSoft * vFade * depthFade * max(crestAlpha, vEnergy * 0.95);
  gl_FragColor = vec4(color, alpha);
}
`;

export function createFallbackOceanShaders() {
  return {
    fragmentShader: oceanFragment,
    vertexShader: `
${declarations}
void main() {
  vec3 p = oceanSurface(position.xz, uTime);
  float energy = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 d = p.xz - uTrail[i].xz;
    float r = length(d);
    float w = exp(-(r * r) / 17.0) * uTrail[i].w;
    float age = max(0.0, uTime - uTrail[i].y);
    // Exact underdamped spring impulse: k=3.6, damping=2.15.
    float spring = exp(-1.075 * age) * sin(1.56345 * age) / 1.56345;
    float speed = min(length(uMouseVel), 26.0);
    vec2 n = d / max(r, 0.12);
    p.y += (sin(r * 1.8 - age * 4.0) * 0.35 + spring * (1.8 + speed * 0.18)) * w;
    p.xz += (n + vec2(-n.y, n.x)) * w * spring * 3.0;
    energy += w * (0.3 + speed * 0.035);
  }
  float age = uTime - uPulse;
  float rad = length(p.xz);
  float ring = exp(-pow((rad - age * 11.5) / 1.9, 2.0)) * exp(-max(age, 0.0) * 0.65) * step(0.0, age) * step(age, 5.0);
  float echoAge = age - 0.32;
  ring += exp(-pow((rad - echoAge * 11.5) / 1.5, 2.0)) * exp(-max(echoAge, 0.0) * 0.8) * step(0.0, echoAge) * step(echoAge, 5.0) * 0.65;
  p.y += ring * 1.1;
  energy += ring;
${finish}
`,
  };
}
