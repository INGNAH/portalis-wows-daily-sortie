export const warshipVertex = `
attribute vec3 aPosFrom;
attribute vec3 aPosTo;
attribute vec3 aSeed;
attribute float aRole;
attribute float aProgress;

uniform float uTime;
uniform float uPulse;
uniform float uMorphProgress;
uniform float uDpr;
uniform float uMouseActive;
uniform vec3 uMousePos;

varying float vRole;
varying float vGlow;
varying float vWaterline;

void main() {
  // Staggered bow-to-stern disintegration & morph wave
  float age = uTime - uPulse;
  float ceremony = step(0.0, age) * (1.0 - step(1.6, age));
  float progress = mix(uMorphProgress, clamp((age - 0.15) / 1.45, 0.0, 1.0), ceremony);
  float t = clamp((progress - aProgress * 0.24) / 0.76, 0.0, 1.0);
  float ease = t * t * (3.0 - 2.0 * t);
  float burst = sin(t * 3.14159265);

  vec3 p = mix(aPosFrom, aPosTo, ease);
  vec3 curl = vec3(
    sin(aSeed.y * 6.0 + uTime * 1.4),
    cos(aSeed.z * 6.0 + uTime * 1.1),
    sin(aSeed.x * 6.0 - uTime * 1.3)
  );
  float inhale = sin(clamp(age / 0.15, 0.0, 1.0) * 3.14159265) * ceremony;
  p *= 1.0 - inhale * 0.055;
  p += curl * inhale * 0.045;
  p += burst * (aSeed * 4.4 + curl * 1.75 + vec3(-p.z, 0.65, p.x) * 0.38);

  // Local cursor scatter over the warship sculpture
  vec3 d = p - uMousePos;
  float disturbance = exp(-dot(d, d) / 4.2) * uMouseActive;
  p += normalize(d + vec3(0.01, 0.15, 0.01)) * disturbance * (1.15 + 0.25 * sin(uTime * 6.0 + aSeed.x * 5.0));

  // Living breathing harmonic along hull
  float breathWave = sin(uTime * 0.78 + aProgress * 4.5);
  p.y += breathWave * 0.028;

  vRole = aRole;
  vWaterline = exp(-pow((p.y - 0.02) / 0.24, 2.0)) * (0.6 + 0.4 * sin(uTime * 1.2 + p.x * 0.8));
  float scanPulse = exp(-pow((aProgress - (fract(uTime * 0.09) * 1.4 - 0.2)) / 0.055, 2.0)) * 0.85;
  vGlow = burst * 1.15 + disturbance * 0.65 + scanPulse;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float basePt = aRole > 1.5 ? 58.0 : aRole > 0.5 ? 50.0 : 45.0;
  gl_PointSize = clamp((basePt + vGlow * 18.0) * uDpr / max(5.0, -mv.z), 1.3, 5.6 * uDpr);
}
`;

export const warshipFragment = `
precision highp float;
varying float vRole;
varying float vGlow;
varying float vWaterline;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float aa = max(fwidth(r), 0.05);
  float alpha = 1.0 - smoothstep(0.62 - aa, 1.0, r);
  if (alpha < 0.01) discard;

  // Architectural graphite & slate sculpture with glacier cerulean highlights & waterline reflection
  vec3 hullInk = vec3(0.055, 0.088, 0.16);
  vec3 structureSlate = vec3(0.20, 0.26, 0.36);
  vec3 edgeHighlight = vec3(0.07, 0.13, 0.22);
  vec3 glacierBlue = vec3(0.012, 0.52, 0.78);

  vec3 color = mix(hullInk, structureSlate, clamp(vRole * 0.5, 0.0, 1.0));
  color = mix(color, edgeHighlight, step(1.5, vRole) * 0.55);
  color = mix(color, glacierBlue, clamp(vGlow * 0.72 + vWaterline * 0.28, 0.0, 0.85));

  float coreSoft = 0.78 + 0.22 * exp(-r * r * 3.0);
  gl_FragColor = vec4(color, alpha * coreSoft * 0.95);
}
`;
