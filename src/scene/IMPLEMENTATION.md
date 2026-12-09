# Porcelain naval particle experience

## Rendering
- Ocean: 256 × 256 = 65,536 particles with paired half-float offset/velocity FBOs; shared CPU/GLSL perspective-focused distribution with organic micro-jitter.
- Fallback: 16,000 analytical particles when float attachments are unavailable/incomplete or the device reports at most four hardware threads.
- Sculpture: 14,400 points per class, generated from denser primitives; fine radar grids, carrier arrestor wires/aircraft and submarine sail fittings.
- Atmosphere: 1,600 Kelvin wake/bow foam particles and 700 breathing depth-scaled bokeh particles.
- Total: 82,236 GPU particles or 32,700 fallback particles. The procedural compass is a mesh, not additional particles.

## Interaction
The ocean spring uses k = 3.6 and damping = 2.15. Pointer trails stop being injected when movement stops, allowing return to equilibrium. Fast gestures add tangential forces, elevated spray, glacier coloration and soft enlarged particles. Analytical fallback uses the corresponding underdamped impulse response.

The compass uses derivative-antialiased GLSL rings, 180 heading ticks including four cardinal accents, counter-rotating dashed arcs and a restrained scanning sector. Sortie emits two expanding sonar rings separated by 0.32 seconds and briefly calibrates the tick ring. Its height follows the shared ocean wave field and the ship's buoyancy.

Sortie choreography lasts 1.6 seconds: a 0.15-second contraction/micro-shake, followed by 1.45 seconds of curl scatter and bow-to-stern reassembly. A damped camera breath accompanies the event. Blueprint scanning and waterline reflection run continuously.

## Ownership and cleanup
OceanExperienceAPI and types.ts are unchanged. No dependencies were added. New compass mesh/material participate in the existing scene traversal disposal; all four simulation targets are released explicitly. Animation uses existing scratch vectors. CSS retains all existing classes and only adjusts porcelain lighting, glass gradients and specular borders.

## Verification
- All five blueprints: exactly 14,400 finite points with descending bow-to-stern ordering.
- npx tsc --noEmit passed with zero diagnostics.
- Headless Edge native GPU rendered five classes through sortie phases on FBO and forced extension-unavailable fallback paths: no console errors, 82,236 / 32,700 particles, canvas removed after dispose.
- Deterministic frame stepping validates shaders and API behavior, not real-world FPS; no sustained performance benchmark or subjective screenshot review is claimed.
