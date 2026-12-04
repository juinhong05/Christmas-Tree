import * as THREE from "three";
import { cometPoint, treeMotion, treeTip, unit } from "./starlight-motion";

const TAU = Math.PI * 2;

function randomSource() {
  let seed = 6524;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeTreeAura(side: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 64);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, strength: { value: 0 }, height: { value: 0 }, side: { value: side } },
    vertexShader: `
      uniform float time, side;
      varying vec2 cloth;
      void main() {
        cloth = uv;
        float h = uv.y;
        float drift = sin(h * 14. - time * .72 + side * .9) * .19
                    + sin(h * 25. + time * .36) * .08;
        float spread = 2.14 * pow(1. - h, .88);
        float width = 1.57 - h * .89;
        float x = side * (spread + .13 + drift) + (uv.x - .5) * width;
        vec3 p = vec3(x, .15 + h * 5.69, -1.08 - .38 * sin(h * 3.14159) - side * .13);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      uniform float time, strength, height, side;
      varying vec2 cloth;
      void main() {
        float u = cloth.x;
        float v = cloth.y;
        float shift = .11 * sin(v * 18. - time * .83 + side);
        float primary = u - (.46 + shift);
        float secondary = u - (.66 - shift * .75);
        float veil = exp(-17. * primary * primary);
        float fold = exp(-110. * secondary * secondary) * .31;
        float edge = smoothstep(0., .18, u) * (1. - smoothstep(.83, 1., u));
        float taper = smoothstep(0., .14, v) * (1. - smoothstep(.68, 1., v));
        float lift = 1. - smoothstep(height - .15, height + .02, v);
        float glimmer = .76 + .24 * sin(v * 26. - time * 1.2 + side * 1.4);
        gl_FragColor = vec4(vec3(.78, .79, .80), (veil + fold) * edge * taper * lift * glimmer * strength * .18);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}

function particleField(capacity: number, kind: number) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  const style = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("style", style);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, resolution: { value: 720 }, growth: { value: 0 },
      opacity: { value: 1 }, kind: { value: kind }, burst: { value: 0 }, pixelRatio: { value: 1 },
    },
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 style;
      uniform float time, resolution, growth, kind, burst, pixelRatio;
      varying float alpha, height, flare, age;
      void main() {
        vec3 p = position;
        float phase = style.y;
        height = clamp(p.y / 5.94, 0., 1.);
        age = burst;
        alpha = style.z;
        flare = 0.;
        if (kind < 0.5) {
          float covered = smoothstep(-.065, .055, growth * 1.06 - height);
          float twist = (1. - covered) * .6 + .026 * sin(time * 1.7 + phase);
          p.xz = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * p.xz;
          p.y -= (1. - covered) * .25;
          alpha *= covered * (.42 + .58 * pow(.5 + .5 * sin(time * 3.2 + phase), 1.3));
        } else if (kind < 1.5) {
          float a = time * (.34 + fract(phase) * .21);
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          p.y += .17 * sin(time * 2.8 + phase);
          alpha *= .55 + .45 * sin(time * 1.6 + phase);
        } else if (kind < 2.5) {
          p.xz *= .27 + 1.8 * burst;
          p.y += .20 * sin(phase * 2.) * burst;
          alpha *= (1. - burst) * (.62 + .38 * sin(phase + time * 4.4));
          height = 1.;
        } else if (kind < 3.5) {
          flare = 1.;
          height = 1.;
        } else {
          alpha *= .62 + .38 * sin(phase + time * 5.6);
        }
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(style.x * resolution / max(1., -view.z), 1.1 * pixelRatio, 215. * pixelRatio);
      }
    `,
    fragmentShader: `
      uniform float time, opacity, kind;
      varying float alpha, height, flare, age;
      void main() {
        vec2 p = (gl_PointCoord - .5) * 2.;
        float r = length(p);
        float center = 1. - smoothstep(.09, .97, r);
        float light = center;
        if (flare > .5) {
          float tilt = .36 + .11 * sin(time * 1.15);
          vec2 d = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p;
          float rays = exp(-abs(d.x) * 66.) * exp(-abs(d.y) * 2.7)
                     + exp(-abs(d.y) * 58.) * exp(-abs(d.x) * 2.45);
          float horizontal = exp(-abs(p.y) * 120.) * exp(-abs(p.x) * 2.1);
          light = exp(-r * 4.7) * .62 + (1. - smoothstep(.025, .145, r)) * 2.2
            + rays * .86 + horizontal * .35;
          light *= 1. - smoothstep(.72, 1.0, r);
        }
        vec3 ice = vec3(.28, .54, .91);
        vec3 white = vec3(1.0, .99, .93);
        vec3 tint = mix(ice, white, .31 + .55 * height + .10 * flare);
        if (kind < .5) {
          tint = mix(tint, vec3(.27, .54, 1.), .31 - height * .17);
        }
        gl_FragColor = vec4(tint, light * opacity * alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { geometry, position, style, material, points };
}

export function makeStarlightTree() {
  const random = randomSource();
  const group = new THREE.Group();
  const particles = new THREE.Group();
  const aura = [makeTreeAura(-1), makeTreeAura(1)];
  const tree = particleField(31700, 0);
  const coils = particleField(5500, 0);
  const dust = particleField(7300, 1);
  const halo = particleField(1000, 2);
  const star = particleField(1, 3);
  const trace = particleField(1080, 4);
  const fields = [tree, coils, dust, halo, star, trace];
  particles.add(...fields.map((field) => field.points));
  group.add(...aura, particles);

  const capacity = tree.position.count;
  for (let i = 0; i < capacity; i++) {
    const wire = i > 25100;
    const loose = i > 30300;
    const t = wire ? random() : Math.pow(random(), 1.19);
    const base = Math.pow(1 - t, 0.86) * 2.26;
    const a = wire
      ? t * TAU * (loose ? 7.25 : 35) + (loose ? .32 : (i % 2) * Math.PI) + .12 * Math.sin(t * 32)
      : random() * TAU;
    const whorl = .94 + .078 * Math.cos(t * 37 * TAU - a * 2.0) + .048 * Math.sin(t * 11 * TAU + a * 3);
    const r = wire
      ? base * (loose ? 1.10 + .12 * Math.sin(t * 30) : .9 + .10 * Math.sin(t * 25 + a)) + (random() - .5) * (loose ? .088 : .056)
      : base * whorl * (.12 + .88 * Math.pow(random(), .30));
    const y = .13 + t * 5.72 + ((random() - .5) * (wire ? .041 : .123) - r * (wire ? .013 : .048));
    const pinpoint = random() > .989;
    tree.position.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    tree.style.setXYZ(i,
      pinpoint ? .086 + random() * .064 : .041 + random() * (wire ? .065 : .044),
      random() * TAU, pinpoint ? .85 : (loose ? .55 : wire ? .49 : .38) * (.46 + random() * .63),
    );
  }
  for (let i = 0; i < coils.position.count; i++) {
    const band = i < 2600;
    const t = band ? i / 2599 : (i - 2600) / 2899;
    const a = t * TAU * (band ? 8.85 : 28.4) + (band ? .19 : 2.4) + Math.sin(t * TAU * 3.2) * .16;
    const envelope = 2.20 * Math.pow(1 - t, .84);
    const r = envelope * (band ? 1.13 + .13 * Math.sin(t * TAU * 4.9) : .92 + .12 * Math.sin(t * TAU * 5.25));
    const noise = (random() - .5) * (band ? .065 : .09);
    const h = .16 + t * 5.71 + .057 * (1 - t) * Math.sin(a * .53) + noise;
    coils.position.setXYZ(i, Math.cos(a) * (r + noise), h, Math.sin(a) * (r + noise));
    coils.style.setXYZ(i, (band ? .051 : .045) + random() * .026, random() * TAU, (band ? .47 : .26) + random() * .24);
  }
  for (let i = 0; i < dust.position.count; i++) {
    const a = random() * TAU;
    const r = 2.30 * Math.sqrt(random()) * (.82 + random() * .32);
    const y = .18 + Math.pow(random(), 4.1) * (1.65 + (1 - r / 2.8) * 1.65);
    dust.position.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    dust.style.setXYZ(i, .037 + random() * .075, random() * 22, .18 + random() * .34);
  }
  for (let i = 0; i < halo.position.count; i++) {
    const a = random() * TAU;
    const r = (i % 2 ? .80 : 1.26) + (random() - .5) * .11;
    halo.position.setXYZ(i, Math.cos(a) * r, treeTip + (random() - .5) * .09, Math.sin(a) * r);
    halo.style.setXYZ(i, .055 + random() * .095, random() * 20, .45 + random() * .45);
  }
  for (let i = 0; i < trace.position.count; i++) {
    const t = i / (trace.position.count - 1);
    const grit = i % 5 > 1;
    trace.style.setXYZ(i, grit ? .035 + random() * .069 : .053 + random() * .032, random() * 13,
      (grit ? .37 : .69) * (.2 + t * .8));
  }
  trace.position.setUsage(THREE.DynamicDrawUsage);
  star.position.setUsage(THREE.DynamicDrawUsage);
  star.style.setUsage(THREE.DynamicDrawUsage);

  return {
    group,
    resize(height: number, dpr: number) {
      for (const { material: { uniforms } } of fields) {
        uniforms.resolution.value = height * dpr;
        uniforms.pixelRatio.value = dpr;
      }
    },
    render(seconds: number, rotation: number, still: boolean) {
      const t = treeMotion(seconds);
      particles.rotation.y = rotation;
      for (const veil of aura) {
        veil.visible = t.aura > 0;
        veil.material.uniforms.time.value = still ? 1 : seconds;
        veil.material.uniforms.strength.value = t.aura;
        veil.material.uniforms.height.value = Math.max(t.growth, t.gathering * .28);
      }
      for (const field of fields) field.material.uniforms.time.value = still ? 1 : seconds;
      tree.points.visible = t.growth > 0;
      tree.material.uniforms.growth.value = t.growth;
      coils.points.visible = t.growth > 0;
      coils.material.uniforms.growth.value = t.growth;
      dust.points.visible = t.gathering > 0;
      dust.material.uniforms.opacity.value = t.gathering;
      dust.points.scale.set(1 + .25 * unit((seconds - 3.36) / 1.55), 1, 1 + .25 * unit((seconds - 3.36) / 1.55));
      halo.points.visible = t.burst > 0 && t.burst < 1 && !still;
      halo.material.uniforms.burst.value = t.burst;
      halo.points.rotation.y = seconds * .22;
      trace.points.visible = t.trace > 0;
      if (trace.points.visible) {
        const headTime = Math.min(3.34, seconds);
        const length = Math.min(2.61, headTime);
        trace.material.uniforms.opacity.value = t.trace;
        for (let i = 0; i < trace.position.count; i++) {
          const along = i / (trace.position.count - 1);
          const [x, y, z] = cometPoint(headTime - length * (1 - along));
          const phase = trace.style.getY(i);
          const drift = i % 5 > 1 ? (.024 + .26 * (1 - along)) * (.5 + .5 * Math.sin(phase * 8)) : 0;
          trace.position.setXYZ(i, x + Math.sin(phase * 5) * drift, y - drift * 1.8, z + Math.cos(phase * 7) * drift);
        }
        trace.position.needsUpdate = true;
      }
      star.points.visible = t.trace > 0 || t.star > 0;
      if (star.points.visible) {
        const center = t.trace > 0 ? cometPoint(Math.min(3.34, seconds)) : [0, treeTip, 0] as const;
        star.position.setXYZ(0, center[0], center[1], center[2]);
        star.style.setXYZ(0, t.trace > 0 ? 1.92 : 1.68 + (1 - t.burst) * .97, 0, 1);
        star.material.uniforms.opacity.value = Math.max(t.trace, t.star);
        star.position.needsUpdate = star.style.needsUpdate = true;
      }
    },
  };
}
