import * as THREE from 'three';
import type { ShipClass } from '@shared/types';
import type { CameraFocusMode, OceanExperienceAPI, OceanExperienceOptions } from './types';
import { sampleOceanHeight } from './waveMath';
import { createShipBlueprint, SHIP_PARTICLE_COUNT, type ShipBlueprint } from './shipBlueprints';
import { simulationVertex, simulationFragment } from './shaders/oceanSim.glsl';
import { oceanVertex, oceanFragment, createFallbackOceanShaders } from './shaders/oceanRender.glsl';
import { compassVertex, compassFragment } from './shaders/compass.glsl';
import { oceanCoordinate } from './oceanDistribution';
import { warshipVertex, warshipFragment } from './shaders/warship.glsl';

const WAKE_COUNT = 1600;
const DUST_COUNT = 700;

const wakeVertex = `
attribute float aAge;
attribute float aSize;
uniform float uDpr;
varying float vAge;
void main() {
  vAge = aAge;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float grow = mix(0.65, 1.85, aAge);
  gl_PointSize = clamp(aSize * grow * uDpr / max(6.0, -mv.z), 1.0, 9.0 * uDpr);
}
`;

const wakeFragment = `
precision highp float;
varying float vAge;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float soft = exp(-r * r * 2.8) * (1.0 - r);
  float fadeIn = smoothstep(0.0, 0.09, vAge);
  float fadeOut = pow(max(0.0, 1.0 - vAge), 1.65);
  vec3 color = mix(vec3(0.04, 0.52, 0.78), vec3(0.56, 0.68, 0.78), vAge);
  gl_FragColor = vec4(color, soft * fadeIn * fadeOut * 0.52);
}
`;

const dustVertex = `
attribute float aPhase;
uniform float uTime;
uniform float uDpr;
varying float vAlpha;
void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.45 + aPhase) * 0.55;
  p.x += cos(uTime * 0.22 + aPhase * 1.3) * 0.45;
  vAlpha = 0.14 + 0.16 * (0.5 + 0.5 * sin(uTime * 0.78 + aPhase * 2.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((24.0 + 24.0 * (0.5 + 0.5 * sin(aPhase * 7.0))) * uDpr / max(8.0, -mv.z), 1.1, 6.5 * uDpr);
}
`;

const dustFragment = `
precision highp float;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float soft = exp(-r * r * 3.2) * (1.0 - smoothstep(0.6, 1.0, r));
  gl_FragColor = vec4(vec3(0.45, 0.62, 0.74), soft * vAlpha);
}
`;

export class OceanExperience implements OceanExperienceAPI {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
  private ship = new THREE.Group();
  private shipGeometry = new THREE.BufferGeometry();
  private lineGeometry = new THREE.BufferGeometry();
  private lineMaterial = new THREE.LineBasicMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  private oceanMaterial: THREE.ShaderMaterial;
  private shipMaterial: THREE.ShaderMaterial;
  private wakeMaterial: THREE.ShaderMaterial;
  private dustMaterial: THREE.ShaderMaterial;
  private compassMaterial: THREE.ShaderMaterial;
  private pointerMovedAt = -100;
  private simulation?: THREE.ShaderMaterial;
  private simScene = new THREE.Scene();
  private simCamera = new THREE.Camera();
  private offsets: THREE.WebGLRenderTarget[] = [];
  private velocities: THREE.WebGLRenderTarget[] = [];
  private ping = 0;
  private blueprints = new Map<ShipClass, ShipBlueprint>();
  private activeClass: ShipClass;
  private focus: CameraFocusMode = 'hero';
  private frame = 0;
  private disposed = false;
  private time = 0;
  private last = 0;
  private telemetryAt = 0;
  private frames = 0;
  private frameSeconds = 0;
  private morph = 1;
  private morphDuration = 1.25;
  private pulse = -100;
  private gpu = false;
  private observer: ResizeObserver;

  private pointer = new THREE.Vector2();
  private mouse = new THREE.Vector3(100, 0, 100);
  private lastMouse = new THREE.Vector3(100, 0, 100);
  private velocity = new THREE.Vector3();
  private active = 0;
  private pointerInside = false;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private trail = Array.from({ length: 8 }, () => new THREE.Vector4(100, 0, 100, 0));
  private trailClock = 0;

  private wakeGeometry = new THREE.BufferGeometry();
  private wakePositions = new Float32Array(WAKE_COUNT * 3);
  private wakeAges = new Float32Array(WAKE_COUNT);
  private wakeSizes = new Float32Array(WAKE_COUNT);
  private dustGeometry = new THREE.BufferGeometry();

  // Reusable scratch vectors to eliminate per-frame GC allocations
  private cameraTarget = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private desiredAim = new THREE.Vector3();
  private localMouse = new THREE.Vector3();
  private scratchHit = new THREE.Vector3();
  private scratchVel = new THREE.Vector3();
  private scratchShipCenter = new THREE.Vector3();
  private common: Record<string, THREE.IUniform>;

  constructor(private options: OceanExperienceOptions) {
    this.activeClass = options.initialClass ?? 'Battleship';
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0xfafcff, 0);
    this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    options.container.appendChild(this.renderer.domElement);

    this.common = {
      uTime: { value: 0 },
      uDpr: { value: this.renderer.getPixelRatio() },
      uMousePos: { value: this.mouse },
      uMouseVel: { value: this.velocity },
      uMouseActive: { value: 0 },
      uTrail: { value: this.trail },
      uPulse: { value: -100 },
    };

    this.initSimulation();

    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: { ...this.common, uOffset: { value: this.offsets[0]?.texture } },
      ...(this.gpu
        ? { vertexShader: oceanVertex, fragmentShader: oceanFragment }
        : createFallbackOceanShaders()),
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const count = this.gpu ? 65536 : 16000;
    const side = this.gpu ? 256 : Math.ceil(Math.sqrt(count));
    const positions = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const gx = (i % side + 0.5) / side;
      const gz = (Math.floor(i / side) + 0.5) / side;
      const [x, z] = oceanCoordinate(gx, gz);
      positions[i * 3] = x;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = z;
      uv[i * 2] = gx;
      uv[i * 2 + 1] = gz;
    }
    const oceanGeo = new THREE.BufferGeometry();
    oceanGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    oceanGeo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    const ocean = new THREE.Points(oceanGeo, this.oceanMaterial);
    ocean.frustumCulled = false;
    this.scene.add(ocean);

    for (const kind of ['Battleship', 'Cruiser', 'Destroyer', 'AirCarrier', 'Submarine'] as ShipClass[]) {
      this.blueprints.set(kind, createShipBlueprint(kind));
    }
    const b = this.blueprints.get(this.activeClass)!;
    this.shipGeometry.setAttribute('position', new THREE.BufferAttribute(b.aPosition.slice(), 3));
    this.shipGeometry.setAttribute('aPosFrom', new THREE.BufferAttribute(b.aPosition.slice(), 3));
    this.shipGeometry.setAttribute('aPosTo', new THREE.BufferAttribute(b.aPosition.slice(), 3));
    this.shipGeometry.setAttribute('aRole', new THREE.BufferAttribute(b.aRole, 1));
    this.shipGeometry.setAttribute('aProgress', new THREE.BufferAttribute(b.aProgress, 1));
    this.shipGeometry.setAttribute('aSeed', new THREE.BufferAttribute(b.aSeed, 3));

    this.shipMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.common.uTime,
        uDpr: this.common.uDpr,
        uMorphProgress: { value: 1 },
        uPulse: this.common.uPulse,
        uMouseActive: this.common.uMouseActive,
        uMousePos: { value: this.localMouse },
      },
      vertexShader: warshipVertex,
      fragmentShader: warshipFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const sculpture = new THREE.Points(this.shipGeometry, this.shipMaterial);
    sculpture.frustumCulled = false;
    this.ship.add(sculpture);

    this.lineGeometry.setAttribute('position', new THREE.BufferAttribute(b.lines, 3));
    this.ship.add(new THREE.LineSegments(this.lineGeometry, this.lineMaterial));
    this.scene.add(this.ship);
    this.compassMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: this.common.uTime, uPulse: this.common.uPulse, uFloat: { value: 0 } },
      vertexShader: compassVertex,
      fragmentShader: compassFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const compass = new THREE.Mesh(new THREE.PlaneGeometry(96, 96, 48, 48), this.compassMaterial);
    compass.frustumCulled = false;
    this.scene.add(compass);

    // Custom soft-foam Kelvin Wake shader layer
    for (let i = 0; i < WAKE_COUNT; i++) {
      this.wakeSizes[i] = 28 + this.random(i + 4100) * 34;
    }
    this.wakeGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.wakePositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.wakeGeometry.setAttribute(
      'aAge',
      new THREE.BufferAttribute(this.wakeAges, 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.wakeGeometry.setAttribute('aSize', new THREE.BufferAttribute(this.wakeSizes, 1));
    this.wakeMaterial = new THREE.ShaderMaterial({
      uniforms: { uDpr: this.common.uDpr },
      vertexShader: wakeVertex,
      fragmentShader: wakeFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const wake = new THREE.Points(this.wakeGeometry, this.wakeMaterial);
    wake.frustumCulled = false;
    this.scene.add(wake);

    // Atmospheric breathing bokeh dust layer
    const dustPositions = new Float32Array(DUST_COUNT * 3);
    const dustPhases = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      dustPositions[i * 3] = (this.random(i) - 0.5) * 68;
      dustPositions[i * 3 + 1] = this.random(i + 550) * 11 + 1.2;
      dustPositions[i * 3 + 2] = (this.random(i + 1100) - 0.5) * 50;
      dustPhases[i] = this.random(i + 2200) * Math.PI * 2;
    }
    this.dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    this.dustGeometry.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
    this.dustMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: this.common.uTime, uDpr: this.common.uDpr },
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.scene.add(new THREE.Points(this.dustGeometry, this.dustMaterial));

    this.camera.position.set(22, 13.5, 27.5);
    this.camera.lookAt(0, 0.8, 0);

    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(options.container);
    this.resize();

    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('pointerout', this.onLeave);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.frame = requestAnimationFrame(this.animate);
  }

  private random(i: number) {
    return THREE.MathUtils.euclideanModulo(Math.sin(i * 127.1 + 311.7) * 43758.5453, 1);
  }

  private initSimulation() {
    // Conservative low-power gate; float framebuffer support is still probed below.
    if (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) return;
    if (!this.renderer.capabilities.isWebGL2 || !this.renderer.extensions.has('EXT_color_buffer_float')) {
      return;
    }
    try {
      this.renderer.setClearColor(0x000000, 0);
      for (let i = 0; i < 2; i++) {
        for (const list of [this.offsets, this.velocities]) {
          const rt = new THREE.WebGLRenderTarget(256, 256, {
            type: THREE.HalfFloatType,
            format: THREE.RGBAFormat,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
            depthBuffer: false,
            stencilBuffer: false,
          });
          list.push(rt);
          this.renderer.setRenderTarget(rt);
          const gl = this.renderer.getContext();
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw new Error('Float framebuffer incomplete');
          }
          this.renderer.clear();
        }
      }
      this.simulation = new THREE.ShaderMaterial({
        uniforms: {
          ...this.common,
          uOffset: { value: this.offsets[0].texture },
          uVelocity: { value: this.velocities[0].texture },
          uDelta: { value: 0 },
          uPass: { value: 0 },
          uSpringK: { value: 3.6 },
          uDamping: { value: 2.15 },
        },
        vertexShader: simulationVertex,
        fragmentShader: simulationFragment,
        depthTest: false,
        depthWrite: false,
      });
      this.simScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.simulation));
      this.gpu = true;
    } catch {
      this.offsets.forEach((t) => t.dispose());
      this.velocities.forEach((t) => t.dispose());
      this.offsets = [];
      this.velocities = [];
      this.gpu = false;
    } finally {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearColor(0xfafcff, 0);
    }
  }

  private resize = () => {
    const { width, height } = this.options.container.getBoundingClientRect();
    this.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    this.camera.aspect = Math.max(1, width) / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  };

  private onPointer = (e: PointerEvent) => {
    this.pointerMovedAt = this.time;
    const r = this.options.container.getBoundingClientRect();
    this.pointerInside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    this.pointer.set(
      ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1,
      1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2,
    );
  };

  private onLeave = (e: PointerEvent) => {
    if (!e.relatedTarget) this.pointerInside = false;
  };

  private onBlur = () => {
    this.pointerInside = false;
  };

  private onVisibility = () => {
    cancelAnimationFrame(this.frame);
    this.last = 0;
    if (!document.hidden && !this.disposed) this.frame = requestAnimationFrame(this.animate);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frame);
  };

  private onContextRestored = () => {
    this.last = 0;
    if (!this.disposed && !document.hidden) this.frame = requestAnimationFrame(this.animate);
  };

  setFocusMode(mode: CameraFocusMode) {
    this.focus = mode;
  }

  setShipClass(kind: ShipClass, options?: { burst?: boolean }) {
    if (this.disposed || (!options?.burst && kind === this.activeClass)) return;
    const b = this.blueprints.get(kind);
    if (!b) return;
    const from = this.shipGeometry.getAttribute('aPosFrom') as THREE.BufferAttribute;
    const to = this.shipGeometry.getAttribute('aPosTo') as THREE.BufferAttribute;
    for (let i = 0; i < SHIP_PARTICLE_COUNT; i++) {
      let t = THREE.MathUtils.clamp((this.morph - (i / (SHIP_PARTICLE_COUNT - 1)) * 0.24) / 0.76, 0, 1);
      t = t * t * (3 - 2 * t);
      const base = i * 3;
      from.array[base] = from.array[base] * (1 - t) + to.array[base] * t;
      from.array[base + 1] = from.array[base + 1] * (1 - t) + to.array[base + 1] * t;
      from.array[base + 2] = from.array[base + 2] * (1 - t) + to.array[base + 2] * t;
    }
    from.needsUpdate = true;
    to.copyArray(b.aPosition);
    to.needsUpdate = true;
    this.shipGeometry.setAttribute('aRole', new THREE.BufferAttribute(b.aRole, 1));
    this.activeClass = kind;
    this.morphDuration = options?.burst ? 1.6 : 1.15;
    this.morph = 0;
    this.lineGeometry.setAttribute('position', new THREE.BufferAttribute(b.lines, 3));
    this.lineGeometry.computeBoundingSphere();
  }

  triggerSortiePulse(kind: ShipClass) {
    this.pulse = this.time;
    this.common.uPulse.value = this.pulse;
    this.setShipClass(kind, { burst: true });
  }

  private animate = (now: number) => {
    if (this.disposed || document.hidden) return;
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.04) : 1 / 60;
    this.last = now;
    this.time += dt;
    this.frames++;
    this.frameSeconds += dt;

    const smooth = 1 - Math.exp(-dt * 4.5);
    this.common.uTime.value = this.time;
    this.active = THREE.MathUtils.lerp(this.active, this.pointerInside ? Math.exp(-Math.max(0, this.time - this.pointerMovedAt - 0.08) * 3.8) : 0, smooth);
    this.common.uMouseActive.value = this.active;

    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.ray.intersectPlane(this.plane, this.scratchHit);
    if (hit && this.pointerInside) {
      if (this.active < 0.08) this.lastMouse.copy(hit);
      this.mouse.lerp(hit, 1 - Math.exp(-dt * 14));
      this.scratchVel
        .subVectors(this.mouse, this.lastMouse)
        .divideScalar(Math.max(dt, 0.001))
        .clampLength(0, 26);
      this.velocity.lerp(this.scratchVel, smooth);
      this.lastMouse.copy(this.mouse);
    } else {
      this.velocity.multiplyScalar(Math.exp(-dt * 4.5));
    }

    this.trailClock += dt;
    for (const t of this.trail) t.w *= Math.exp(-dt * 2.1);
    if (this.trailClock > 0.036 && this.pointerInside && this.time - this.pointerMovedAt < 0.12) {
      this.trailClock = 0;
      for (let i = 7; i > 0; i--) this.trail[i].copy(this.trail[i - 1]);
      // Scale trail strength gently so resting cursor leaves soft halo while moving cursor cuts dramatic vortex
      const moveBoost = Math.min(1, 0.08 + this.velocity.length() / 10);
      this.trail[0].set(this.mouse.x, this.time, this.mouse.z, this.active * moveBoost);
    }

    if (this.simulation) {
      const next = 1 - this.ping;
      const u = this.simulation.uniforms;
      u.uOffset.value = this.offsets[this.ping].texture;
      u.uVelocity.value = this.velocities[this.ping].texture;
      u.uDelta.value = dt;
      u.uPass.value = 0;
      this.renderer.setRenderTarget(this.velocities[next]);
      this.renderer.render(this.simScene, this.simCamera);

      // Semi-implicit Euler: feed freshly computed velocity texture directly into Pass 1
      u.uVelocity.value = this.velocities[next].texture;
      u.uPass.value = 1;
      this.renderer.setRenderTarget(this.offsets[next]);
      this.renderer.render(this.simScene, this.simCamera);

      this.renderer.setRenderTarget(null);
      this.ping = next;
      this.oceanMaterial.uniforms.uOffset.value = this.offsets[next].texture;
    }

    // 4-point hydrodynamic buoyancy matching GPU ocean waves
    const bow = sampleOceanHeight(6.5, 0, this.time);
    const stern = sampleOceanHeight(-6.5, 0, this.time);
    const port = sampleOceanHeight(0, 1.5, this.time);
    const star = sampleOceanHeight(0, -1.5, this.time);
    const subOffset = this.activeClass === 'Submarine' ? -0.18 : 0.14;
    this.ship.position.y = THREE.MathUtils.lerp(
      this.ship.position.y,
      (bow + stern + port + star) * 0.25 + subOffset,
      smooth,
    );
    this.ship.rotation.z = THREE.MathUtils.lerp(
      this.ship.rotation.z,
      Math.atan2(bow - stern, 13.0) * 0.85,
      smooth,
    );
    this.ship.rotation.x = THREE.MathUtils.lerp(
      this.ship.rotation.x,
      Math.atan2(port - star, 3.0) * 0.45,
      smooth,
    );

    this.compassMaterial.uniforms.uFloat.value = this.ship.position.y;
    this.ship.updateMatrixWorld();
    this.scratchShipCenter.set(this.ship.position.x, this.ship.position.y + 1.8, this.ship.position.z);
    this.ray.ray.closestPointToPoint(this.scratchShipCenter, this.localMouse);
    this.ship.worldToLocal(this.localMouse);

    this.morph = Math.min(1, this.morph + dt / this.morphDuration);
    this.shipMaterial.uniforms.uMorphProgress.value = this.morph;
    this.lineMaterial.opacity = 0.16 * THREE.MathUtils.smoothstep(this.morph, 0.7, 1);

    // Soft V-shaped Kelvin wake + bow foam organically hugging the ocean surface
    for (let i = 0; i < WAKE_COUNT; i++) {
      const seed = this.random(i * 1.37);
      const age = (this.time * 0.19 + seed) % 1;
      const side = i % 2 === 0 ? 1 : -1;
      const spreadNoise = (this.random(i + 1500) - 0.5) * (0.45 + age * 2.4);
      let x: number;
      let z: number;
      if (i < 1180) {
        // Stern Kelvin V-wake + center propeller foam
        const isPropWash = i % 5 === 0;
        x = -8.4 - age * 21.0;
        z = isPropWash
          ? spreadNoise * 0.65
          : side * (1.05 + age * 6.4) + spreadNoise;
      } else {
        // Bow wave parting spray
        x = 8.8 - age * 7.5;
        z = side * (0.55 + age * 2.8) + spreadNoise * 0.45;
      }
      const wy = sampleOceanHeight(x, z, this.time) + 0.05;
      const base = i * 3;
      this.wakePositions[base] = x;
      this.wakePositions[base + 1] = wy;
      this.wakePositions[base + 2] = z;
      this.wakeAges[i] = age;
    }
    this.wakeGeometry.attributes.position.needsUpdate = true;
    this.wakeGeometry.attributes.aAge.needsUpdate = true;

    // Smooth camera framing aligned with active HUD panels
    const shift = this.focus === 'deck' ? -4.2 : this.focus === 'drawer' ? 4.2 : 0;
    const wide = this.focus === 'zen' ? 1.16 : 1.0;
    this.cameraTarget.set(
      22 * wide + shift + this.pointer.x * 0.75,
      13.5 * wide + Math.sin(this.time * 0.26) * 0.35 - this.pointer.y * 0.45,
      27.5 * wide + this.pointer.y * 0.45,
    );
    const pulseAge = this.time - this.pulse;
    const cameraBreath = pulseAge < 2 ? Math.sin(pulseAge * 10) * Math.exp(-pulseAge * 3.6) * 0.6 : 0;
    this.cameraTarget.multiplyScalar(1 - cameraBreath * 0.025);
    this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-dt * 1.9));
    this.desiredAim.set(shift * 0.85, 0.85, 0);
    this.aim.lerp(this.desiredAim, smooth);
    this.camera.lookAt(this.aim);

    this.renderer.render(this.scene, this.camera);

    if (this.time - this.telemetryAt > 0.5) {
      this.telemetryAt = this.time;
      this.options.onTelemetry?.({
        fps: Math.round(this.frames / Math.max(this.frameSeconds, 0.001)),
        particleCount: (this.gpu ? 65536 : 16000) + SHIP_PARTICLE_COUNT + WAKE_COUNT + DUST_COUNT,
        simulationMode: this.gpu ? 'gpgpu-fbo' : 'analytical-fallback',
        activeClass: this.activeClass,
        turbulenceEnergy: Math.min(
          1,
          (this.active * this.velocity.length()) / 20 + Math.exp(-(this.time - this.pulse) * 1.5),
        ),
      });
      this.frames = 0;
      this.frameSeconds = 0;
    }

    this.frame = requestAnimationFrame(this.animate);
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('pointerout', this.onLeave);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    for (const s of [this.scene, this.simScene]) {
      s.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            m.dispose();
          }
        }
      });
    }
    [...this.offsets, ...this.velocities].forEach((t) => t.dispose());
    this.blueprints.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
