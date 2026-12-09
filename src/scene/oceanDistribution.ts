// The simulation and draw lattice must share the same perspective-focused map.
export function oceanCoordinate(u: number, v: number): [number, number] {
  const x = u * 2 - 1;
  const z = v * 2 - 1;
  return [
    x * (0.52 + 0.48 * x * x) * 45 + Math.sin(u * 1931 + v * 733) * 0.13,
    z * (0.52 + 0.48 * z * z) * 37 + Math.sin(v * 1723 + u * 997) * 0.13,
  ];
}

export const oceanDistributionGLSL = `
vec3 oceanOrigin(vec2 uv) {
  vec2 q = uv * 2.0 - 1.0;
  vec2 p = q * (0.52 + 0.48 * q * q) * vec2(45.0, 37.0);
  p += sin(vec2(uv.x * 1931.0 + uv.y * 733.0, uv.y * 1723.0 + uv.x * 997.0)) * 0.13;
  return vec3(p.x, 0.0, p.y);
}
`;
