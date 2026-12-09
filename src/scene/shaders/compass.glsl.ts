import { oceanWaveGLSL } from '../waveMath';

export const compassVertex = `
uniform float uTime;
uniform float uFloat;
varying vec2 vChart;
${oceanWaveGLSL}
void main() {
  vChart = position.xy;
  vec3 p = vec3(position.x, 0.0, position.y);
  p.y = oceanSurface(p.xz, uTime).y * 0.28 + uFloat * 0.25 - 0.12;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const compassFragment = `
precision highp float;
uniform float uTime;
uniform float uPulse;
varying vec2 vChart;
const float TAU = 6.28318530718;
float hairline(float distance, float width) {
  return 1.0 - smoothstep(width, width + max(fwidth(distance), 0.012), abs(distance));
}
float sonar(float age, float r) {
  float gate = step(0.0, age) * (1.0 - smoothstep(2.6, 3.8, age));
  return hairline(r - 3.5 - age * 11.5, 0.045 + max(age, 0.0) * 0.022) * gate;
}
void main() {
  float r = length(vChart);
  float age = uTime - uPulse;
  float calibration = max(age, 0.0) * exp(-max(age, 0.0) * 3.0) * 1.6;
  float a = atan(vChart.y, vChart.x);
  float angle = a + uTime * 0.018 + calibration;
  float tickAngle = abs(fract(angle / TAU * 180.0 + 0.5) - 0.5);
  float major = 1.0 - smoothstep(0.01, 0.04, abs(sin(angle * 2.0)));
  float medium = 1.0 - smoothstep(0.02, 0.10, abs(sin(angle * 18.0)));
  float ticks = (1.0 - smoothstep(0.06, 0.06 + fwidth(tickAngle), tickAngle));
  ticks *= smoothstep(10.4 - medium * 0.3 - major * 0.5, 10.45 - medium * 0.3 - major * 0.5, r);
  ticks *= 1.0 - smoothstep(10.95, 11.0, r);
  float rings = hairline(r - 11.25, 0.015) * 0.55 + hairline(r - 9.65, 0.018) * 0.38;
  float dash = smoothstep(-0.15, 0.15, sin((a - uTime * 0.026) * 48.0));
  rings += hairline(r - 8.9, 0.022) * dash * 0.42;
  float sector = pow(1.0 - fract((a - uTime * 0.13) / TAU + 1.0), 32.0);
  sector *= smoothstep(4.0, 6.0, r) * (1.0 - smoothstep(9.5, 11.0, r));
  float pulses = sonar(age, r) + sonar(age - 0.32, r) * 0.72;
  float alpha = (rings + ticks * 0.7) * 0.23 + sector * 0.065 + pulses * 0.55;
  alpha *= 1.0 - smoothstep(40.0, 47.0, r);
  if (alpha < 0.002) discard;
  vec3 color = mix(vec3(0.20, 0.36, 0.47), vec3(0.008, 0.52, 0.78), clamp(pulses + sector, 0.0, 1.0));
  gl_FragColor = vec4(color, min(alpha, 0.7));
}
`;
