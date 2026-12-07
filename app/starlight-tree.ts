import * as THREE from "three";
import { cometPoint, treeMotion, unit } from "./starlight-motion";
import { boughRadius, ribbonPoint, starPoint, topperHeight, treeBase, treeLength } from "./starlight-shape";

const TAU = Math.PI * 2;

function randomSource() {
  let seed = 6524;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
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
      varying float alpha, height, flare;
      void main() {
        vec3 p = position;
        float phase = style.y;
        height = clamp(p.y / 5.94, 0., 1.);
        alpha = style.z;
        flare = 0.;
        if (kind < .5 || (kind > 4.5 && kind < 5.5)) {
          float covered = smoothstep(-.065, .055, growth * 1.06 - height);
          float twist = (1. - covered) * .56 + .018 * sin(time * 1.7 + phase);
          p.xz = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * p.xz;
          p.y -= (1. - covered) * .25;
          float shimmer = .5 + .5 * sin(time * 3.2 + phase);
          alpha *= covered * (.45 + .55 * pow(shimmer, 1.3)) * (1. - pow(height, 4.) * .64);
          if (kind < .5 && style.x > .145) {
            flare = .35 * shimmer;
            alpha *= .5 + shimmer * .5;
          }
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
        } else if (kind > 5.5) {
          float pulse = 1. + .023 * sin(time * 2.2);
          p.xy *= pulse;
          alpha *= .55 + .45 * sin(phase + time * 3.4);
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
      varying float alpha, height, flare;
      void main() {
        vec2 p = (gl_PointCoord - .5) * 2.;
        float r = length(p);
        float center = 1. - smoothstep(.09, .97, r);
        float light = center;
        if (flare > .05) {
          float tilt = .36 + .11 * sin(time * 1.15);
          vec2 d = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p;
          float rays = exp(-abs(d.x) * 66.) * exp(-abs(d.y) * 2.7)
                     + exp(-abs(d.y) * 58.) * exp(-abs(d.x) * 2.45);
          float horizontal = exp(-abs(p.y) * 120.) * exp(-abs(p.x) * 2.1);
          float starLight = exp(-r * 4.7) * .62 + (1. - smoothstep(.025, .145, r)) * 2.2
            + rays * .86 + horizontal * .35;
          light = mix(center, starLight * (1. - smoothstep(.72, 1.0, r)), flare);
        }
        vec3 ice = vec3(.28, .54, .91);
        vec3 white = vec3(1.0, .99, .93);
        vec3 tint = mix(ice, white, .31 + .55 * height + .10 * flare);
        if (kind < .5) {
          tint = mix(vec3(.028, .19, .72), vec3(.81, .91, 1.), .39 + height * .18 + flare * .18);
        } else if (kind > 4.5) {
          tint = kind < 5.5 ? vec3(.076, .30, 1.) : vec3(.18, .49, 1.);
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
  const treeParts = new THREE.Group();
  const tree = particleField(33500, 0);
  const ribbon = particleField(8300, 5);
  const dust = particleField(7300, 1);
  const halo = particleField(1000, 2);
  const comet = particleField(1, 3);
  const topper = particleField(1950, 6);
  const trace = particleField(1080, 4);
  const fields = [tree, ribbon, dust, halo, comet, topper, trace];
  treeParts.add(tree.points, ribbon.points, dust.points, halo.points, comet.points, trace.points);
  group.add(treeParts, topper.points);
  topper.points.position.y = topperHeight;

  const capacity = tree.position.count;
  for (let i = 0; i < capacity; i++) {
    const rim = i >= 24000;
    const t = rim
      ? unit((Math.floor(random() * 7) + .16 + (random() + random() - 1) * .24) / 7.1)
      : Math.pow(random(), 1.46);
    const a = random() * TAU;
    const outer = boughRadius(t, a);
    const r = outer * (rim ? .80 + random() * .26 : .08 + .97 * Math.pow(random(), .41));
    const y = treeBase + t * treeLength + (random() - .5) * .15 - r * (rim ? .052 : .028);
    const pinpoint = random() > .992;
    tree.position.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    tree.style.setXYZ(i,
      pinpoint ? .16 + random() * .19 : .040 + random() * (rim ? .077 : .055),
      random() * TAU, pinpoint ? .85 : (rim ? .43 : .36) * (.49 + random() * .63),
    );
  }
  for (let i = 0; i < ribbon.position.count; i++) {
    const t = Math.pow(random(), 1.35);
    const { angle, radius, y } = ribbonPoint(t);
    const scatter = (random() + random() - 1);
    const r = Math.max(0, radius + scatter * (.13 - .08 * t));
    const h = y + (random() + random() - 1) * (.14 - .065 * t);
    ribbon.position.setXYZ(i, Math.cos(angle) * r, h, Math.sin(angle) * r);
    ribbon.style.setXYZ(i, .068 + random() * .066, random() * TAU, .34 + random() * .31);
  }
  for (let i = 0; i < topper.position.count; i++) {
    const angle = random() * TAU;
    const fill = i % 3 === 0 ? Math.sqrt(random()) : .83 + random() * .17;
    const [x, y] = starPoint(angle, fill);
    const jitter = (random() - .5) * .019;
    topper.position.setXYZ(i, x + jitter, y + (random() - .5) * .019, (random() - .5) * .075);
    topper.style.setXYZ(i, .034 + random() * .043, random() * TAU, .27 + random() * .39);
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
    halo.position.setXYZ(i, Math.cos(a) * r, topperHeight + (random() - .5) * .09, Math.sin(a) * r);
    halo.style.setXYZ(i, .055 + random() * .095, random() * 20, .45 + random() * .45);
  }
  for (let i = 0; i < trace.position.count; i++) {
    const t = i / (trace.position.count - 1);
    const grit = i % 5 > 1;
    trace.style.setXYZ(i, grit ? .035 + random() * .069 : .053 + random() * .032, random() * 13,
      (grit ? .37 : .69) * (.2 + t * .8));
  }
  trace.position.setUsage(THREE.DynamicDrawUsage);
  comet.position.setUsage(THREE.DynamicDrawUsage);
  comet.style.setXYZ(0, 1.92, 0, 1);

  return {
    group,
    resize(height: number, dpr: number) {
      for (const { material: { uniforms } } of fields) {
        uniforms.resolution.value = height * dpr;
        uniforms.pixelRatio.value = dpr;
      }
    },
    render(seconds: number, rotation: number, still: boolean, view: THREE.Quaternion) {
      const t = treeMotion(seconds);
      treeParts.rotation.y = rotation;
      topper.points.quaternion.copy(view);
      for (const field of fields) field.material.uniforms.time.value = still ? 1 : seconds;
      tree.points.visible = t.growth > 0;
      tree.material.uniforms.growth.value = t.growth;
      ribbon.points.visible = t.growth > 0;
      ribbon.material.uniforms.growth.value = t.growth;
      topper.points.visible = t.topper > 0;
      topper.points.scale.setScalar(.82 + .18 * t.topper);
      topper.material.uniforms.opacity.value = t.topper;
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
      comet.points.visible = t.trace > 0;
      if (comet.points.visible) {
        const center = cometPoint(Math.min(3.34, seconds));
        comet.position.setXYZ(0, ...center);
        comet.material.uniforms.opacity.value = t.trace;
        comet.position.needsUpdate = true;
      }
    },
  };
}
