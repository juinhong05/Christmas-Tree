import * as THREE from "three";

const TAU = Math.PI * 2;
const TREE_TOP = 5.9;
const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canopyRadius(y: number) {
  return 2.27 * Math.pow(Math.max(0.025, 1 - (y - 0.58) / 5.48), 0.83);
}

function makeFoliage(random: () => number) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.88 });
  const greens = ["#102a22", "#193b2b", "#245239", "#365c3e", "#526943", "#294f3b"].map((v) => new THREE.Color(v));
  const frost = ["#c5dae0", "#e3ebdf", "#9cbac3"].map((v) => new THREE.Color(v));
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.15, 5.58, 9),
    new THREE.MeshStandardMaterial({ color: "#3c2f23", roughness: 0.95 }),
  );
  group.add(trunk);
  const tiers: { mesh: THREE.Mesh; height: number }[] = [];
  for (let level = 0; level < 23; level++) {
    const height = 0.67 + level * 0.225;
    const positions: number[] = [];
    const colors: number[] = [];
    const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color) => {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
    };
    const blade = (start: THREE.Vector3, end: THREE.Vector3, width: number, color: THREE.Color) => {
      const middle = start.clone().lerp(end, 0.33);
      const side = end.clone().sub(start).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(width);
      const a = middle.clone().add(side);
      const b = middle.clone().sub(side);
      const ridge = middle.clone().add(new THREE.Vector3(0, width * 0.63, 0));
      triangle(start, a, ridge, color);
      triangle(start, ridge, b, color);
      triangle(a, end, ridge, color);
      triangle(ridge, end, b, color);
    };
    const boughCount = Math.round(10 - level * 0.21);
    const radius = canopyRadius(height);
    for (let branch = 0; branch < boughCount; branch++) {
      const angle = branch * TAU / boughCount + level * 2.39996 + (random() - 0.5) * 0.42;
      const length = radius * (0.76 + random() * 0.31);
      const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const side = new THREE.Vector3(-outward.z, 0, outward.x);
      const shoulder = (random() - 0.5) * Math.min(radius, 1) * 0.31;
      const lift = (random() - 0.45) * (0.14 + length * 0.09);
      const branchPoint = (t: number) => outward.clone().multiplyScalar(length * t)
        .addScaledVector(side, Math.sin(t * 2.1) * shoulder)
        .setY(lift + 0.16 * length * Math.sin(t * Math.PI * 0.91) - length * t * (0.12 + 0.07 * Math.sin(branch * 3 + level)));
      const legs = 8;
      const snowSide = random() < 0.45;
      for (let j = 1; j <= legs; j++) {
        const t = j / (legs + 1);
        const start = branchPoint(t);
        for (const sign of [-1, 1]) {
          const plume = length * (0.30 + random() * 0.13) * (1 - t * 0.82);
          const end = start.clone().addScaledVector(outward, plume * 0.72)
            .addScaledVector(side, plume * sign * 0.75);
          end.y -= plume * (0.09 + random() * 0.19);
          blade(start, end, plume * 0.105, greens[(branch + level + j) % greens.length]);
          for (let n = 0; n < 14; n++) {
            const from = start.clone().lerp(end, n / 15 + 0.03);
            const reach = plume * (0.50 - n * 0.023) * (0.72 + random() * 0.7);
            const needle = from.clone().addScaledVector(side, reach * ((n % 2 === 0 ? 1 : -1) * 0.8 + sign * 0.27))
              .addScaledVector(outward, reach * (0.70 + random() * 0.34));
            needle.y += reach * (random() * 1.8 - 0.55);
            blade(from, needle, reach * 0.16, greens[Math.floor(random() * greens.length)]);
          }
          if (snowSide && t > 0.25 && t < 0.78 && random() > 0.25) {
            const iceStart = start.clone().add(new THREE.Vector3(0, plume * 0.09 + 0.012, 0));
            const iceEnd = end.clone().lerp(start, 0.20).add(new THREE.Vector3(0, plume * 0.19, 0));
            blade(iceStart, iceEnd, plume * (0.13 + random() * 0.11), frost[Math.floor(random() * frost.length)]);
          }
        }
      }
      blade(branchPoint(0), branchPoint(1.05), length * 0.044, greens[(level + branch) % greens.length]);
      for (let tip = 0; tip < 7; tip++) {
        const start = branchPoint(0.65 + tip * 0.041);
        const end = start.clone().addScaledVector(outward, length * (0.25 - tip * 0.017))
          .addScaledVector(side, length * 0.06 * (tip % 2 ? -1 : 1));
        end.y += length * 0.028;
        blade(start, end, length * 0.031, greens[(level + tip) % greens.length]);
      }
      for (let i = 0; i < 20; i++) {
        const start = branchPoint(0.10 + random() * 0.56);
        const reach = length * (0.17 + random() * 0.22);
        const end = start.clone().addScaledVector(outward, reach * 0.55).addScaledVector(side, (random() - 0.5) * reach);
        end.y += 0.12 + random() * (0.14 + reach * 0.66);
        blade(start, end, reach * 0.21, greens[Math.floor(random() * greens.length)]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = height;
    group.add(mesh);
    tiers.push({ mesh, height });
  }
  return { group, trunk, tiers };
}

function makeRibbon() {
  const group = new THREE.Group();
  const segments = 390;
  const strips = [
    { low: -0.5, high: 0.5, color: "#7f1831", roughness: 0.56, metalness: 0.12 },
    { low: -0.5, high: -0.465, color: "#f1ba72", roughness: 0.34, metalness: 0.52 },
    { low: 0.465, high: 0.5, color: "#f1ba72", roughness: 0.34, metalness: 0.52 },
  ];
  const path = (t: number, side: number, piping: boolean) => {
    const phase = t * TAU * 4.2 + 0.28;
    const y = 0.91 + t * 4.39 + Math.sin(phase * 1.04 + 0.1) * 0.19;
    const width = (0.26 - t * 0.08) * (0.82 + Math.sin(phase + 0.2) * 0.18);
    // Let the ribbon dip into some branch tips instead of riding a perfect cone.
    const r = canopyRadius(y) * (0.91 + Math.sin(phase * 1.32 + 1) * 0.12) + 0.07
      + side * width * Math.sin(phase * 0.63) * 0.36 + (piping ? 0.012 : 0);
    return [Math.cos(phase) * r, y + side * width, Math.sin(phase) * r];
  };
  const geometries = strips.map(({ low, high, color, roughness, metalness }, strip) => {
    const vertices: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      vertices.push(...path(i / segments, low, strip > 0), ...path(i / segments, high, strip > 0));
      const j = i * 2;
      if (i < segments) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, side: THREE.DoubleSide, roughness, metalness, emissive: strip === 0 ? "#210409" : "#563113",
    })));
    return geometry;
  });
  return { group, setProgress: (t: number) => {
    for (const geometry of geometries) geometry.setDrawRange(0, Math.floor(t * segments) * 6);
  } };
}

function makeOrnaments(random: () => number) {
  const group = new THREE.Group();
  const ball = new THREE.SphereGeometry(1, 24, 16);
  const ribbed = new THREE.SphereGeometry(1, 48, 16);
  const ridge = ribbed.getAttribute("position");
  for (let i = 0; i < ridge.count; i++) {
    const x = ridge.getX(i);
    const z = ridge.getZ(i);
    const rib = 1 + 0.065 * Math.cos(Math.atan2(z, x) * 12);
    ridge.setXYZ(i, x * rib, ridge.getY(i), z * rib);
  }
  ribbed.computeVertexNormals();
  const cap = new THREE.CylinderGeometry(0.36, 0.43, 0.24, 10);
  const thread = new THREE.CylinderGeometry(0.025, 0.025, 1.05, 5);
  const gold = new THREE.MeshStandardMaterial({ color: "#e3b967", metalness: 0.51, roughness: 0.29 });
  const palette = ["#a5233c", "#e3ae61", "#f3e5cb", "#903849", "#ad752c"].map((color, i) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: i % 2 === 0 ? 0.18 : 0.32, metalness: i === 2 ? 0.12 : 0.40, clearcoat: 0.75 }));
  return {
    group,
    ornaments: Array.from({ length: 29 }, (_, i) => {
      const t = i / 29;
      const y = 0.94 + t * 4.43;
      const angle = i * 2.39996 + 0.47;
      const r = canopyRadius(y) * (0.89 + random() * 0.12);
      const size = (0.10 + random() * 0.09) * (1 - t * 0.26);
      const item = new THREE.Group();
      item.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      item.scale.setScalar(size);
      const ornament = new THREE.Mesh(i % 3 === 0 ? ribbed : ball, palette[i % palette.length]);
      ornament.scale.y = i % 3 === 0 ? 1.30 : 1;
      ornament.position.y = -ornament.scale.y - 0.66;
      const collar = new THREE.Mesh(cap, gold);
      collar.position.y = -0.61;
      const hook = new THREE.Mesh(thread, gold);
      hook.position.y = -0.20;
      item.add(ornament, collar, hook);
      group.add(item);
      return { item, at: t * 0.94 };
    }),
  };
}

function makeSparkles(points: number[], sizes: number[], color: string) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      hue: { value: new THREE.Color(color) }, resolution: { value: 650 }, time: { value: 0 }, fade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float size;
      uniform float resolution;
      varying float phase;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * resolution / -mv.z, 2., 62.);
        phase = position.y * 12. + position.x * 18. + position.z * 7.;
      }
    `,
    fragmentShader: `
      uniform vec3 hue;
      uniform float time;
      uniform float fade;
      varying float phase;
      void main() {
        vec2 centered = gl_PointCoord - 0.5;
        float dist = length(centered) * 2.;
        float aura = exp(-dist * 3.7) * (1. - smoothstep(.6, 1., dist));
        float core = 1. - smoothstep(.10, .28, dist);
        float twinkle = .76 + .24 * sin(phase + time * 2.5);
        gl_FragColor = vec4(mix(hue, vec3(1., .96, .82), core), (aura * .73 + core) * twinkle * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  return { points: new THREE.Points(geometry, material), geometry, material };
}

function makeStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? 0.37 : 0.17;
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07, bevelEnabled: true, bevelSize: 0.028, bevelThickness: 0.045, bevelSegments: 2, steps: 1,
  });
  geometry.translate(0, 0, -0.035);
  const mesh = new THREE.Mesh(geometry, [
    new THREE.MeshStandardMaterial({ color: "#ffe8a1", emissive: "#e2a12d", emissiveIntensity: 0.80, metalness: 0.48, roughness: 0.23 }),
    new THREE.MeshStandardMaterial({ color: "#ffd46a", emissive: "#9c5017", emissiveIntensity: 0.51, metalness: 0.56, roughness: 0.33 }),
  ]);
  const facets = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const colors: number[] = [];
  const highlights = ["#fff1ba", "#c5863d", "#ffe49a"].map((color) => new THREE.Color(color));
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5;
    const b = a + Math.PI / 5;
    const r1 = i % 2 === 0 ? 0.37 : 0.17;
    const r2 = i % 2 === 0 ? 0.17 : 0.37;
    vertices.push(0, 0, 0.122, Math.cos(a) * r1, Math.sin(a) * r1, 0.043, Math.cos(b) * r2, Math.sin(b) * r2, 0.043);
    const color = highlights[i % highlights.length];
    for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b);
  }
  facets.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  facets.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  facets.computeVertexNormals();
  mesh.add(new THREE.Mesh(facets, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.22, roughness: 0.46, emissive: "#b45a17", emissiveIntensity: 0.32,
  })));
  mesh.position.y = TREE_TOP + 0.25;
  const group = new THREE.Group();
  const glow = makeSparkles([0, mesh.position.y, -0.06], [1.15], "#f1ab46");
  group.add(mesh, glow.points);
  return { group, mesh, glow };
}

function makeGifts() {
  const group = new THREE.Group();
  const palette = ["#97283b", "#ddcbb0", "#244b44", "#9d583f", "#c69457"];
  const bows = ["#eec77e", "#a12938", "#dcb66e", "#f5d8a7", "#7b293a"];
  const layouts = [
    [-1.17, 1.0, 0.79, 0.61, 0.70, -0.29],
    [1.14, 1.04, 0.67, 0.52, 0.69, 0.24],
    [-0.45, 1.48, 0.53, 0.37, 0.48, 0.12],
    [1.60, 0.48, 0.51, 0.71, 0.51, -0.29],
    [0.32, 1.66, 0.66, 0.43, 0.53, -0.11],
    [-1.64, 0.40, 0.47, 0.58, 0.61, 0.22],
    [-1.26, 1.70, 0.36, 0.33, 0.37, -0.26],
    [1.39, -0.56, 0.60, 0.47, 0.52, 0.46],
    [-1.44, -0.62, 0.61, 0.59, 0.48, -0.44],
    [1.21, 1.68, 0.38, 0.31, 0.37, 0.16],
    [0.44, -1.42, 0.61, 0.57, 0.56, -0.16],
    [-0.53, -1.43, 0.40, 0.30, 0.46, 0.26],
  ];
  const addBox = (to: THREE.Group, size: number[], at: number[], material: THREE.Material) => {
    const [w, h, d] = size;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(at[0], at[1], at[2]);
    to.add(mesh);
  };
  const giftMaterials = palette.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  const ribbonMaterials = bows.map((color) => new THREE.MeshStandardMaterial({
    color, roughness: 0.28, metalness: 0.38, side: THREE.DoubleSide,
  }));
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const paint = shadowCanvas.getContext("2d");
  if (paint) {
    const fade = paint.createRadialGradient(32, 32, 10, 32, 32, 32);
    fade.addColorStop(0, "rgba(24,32,37,.5)");
    fade.addColorStop(1, "rgba(24,32,37,0)");
    paint.fillStyle = fade;
    paint.fillRect(0, 0, 64, 64);
  }
  const shadow = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false,
  });
  const shadowPlane = new THREE.PlaneGeometry(1, 1);
  for (const [i, [x, z, w, h, d, yaw]] of layouts.entries()) {
    const box = new THREE.Group();
    const material = giftMaterials[i % palette.length];
    const ribbon = ribbonMaterials[i % bows.length];
    const cap = 0.08;
    const band = Math.min(w, d) * 0.13;
    addBox(box, [w, h - cap / 3, d], [0, h / 2 - cap / 6, 0], material);
    addBox(box, [w + 0.026, cap, d + 0.026], [0, h - cap / 2, 0], material);
    addBox(box, [band, 0.006, d + 0.032], [0, h + 0.004, 0], ribbon);
    addBox(box, [w + 0.032, 0.006, band], [0, h + 0.006, 0], ribbon);
    for (const direction of [-1, 1]) {
      addBox(box, [band, h, 0.006], [0, h / 2, direction * (d / 2 + 0.016)], ribbon);
      addBox(box, [0.006, h, band], [direction * (w / 2 + 0.016), h / 2, 0], ribbon);
      const loop = new THREE.CubicBezierCurve3(
        new THREE.Vector3(0, h + 0.028, 0),
        new THREE.Vector3(w * 0.52 * direction, h + 0.28, d * 0.34 * direction),
        new THREE.Vector3(w * 0.43 * direction, h + 0.025, -d * 0.22 * direction),
        new THREE.Vector3(0, h + 0.028, 0),
      );
      const vertices: number[] = [];
      const indices: number[] = [];
      for (let j = 0; j <= 20; j++) {
        const p = loop.getPoint(j / 20);
        const half = band * (0.25 + 0.31 * Math.sin(j * Math.PI / 20));
        vertices.push(p.x, p.y - half * 0.46, p.z - half, p.x, p.y + half * 0.46, p.z + half);
        const k = j * 2;
        if (j < 20) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      box.add(new THREE.Mesh(geometry, ribbon));
    }
    addBox(box, [band, 0.059, band], [0, h + 0.03, 0], ribbon);
    box.position.set(x, 0.06, z);
    box.rotation.y = yaw;
    const contact = new THREE.Mesh(shadowPlane, shadow);
    contact.rotation.x = -Math.PI / 2;
    contact.scale.set(w * 1.7, d * 1.65, 1);
    contact.position.set(x + 0.075, 0.058, z - 0.06);
    contact.renderOrder = 2;
    group.add(box, contact);
  }
  return group;
}

function makeClearing(random: () => number) {
  const group = new THREE.Group();
  const positions: number[] = [0, 0, 0];
  const colors: number[] = [];
  const indices: number[] = [];
  const snow = new THREE.Color("#a9c8cf");
  colors.push(snow.r, snow.g, snow.b, 1);
  for (let row = 1; row <= 13; row++) {
    for (let j = 0; j < 96; j++) {
      const angle = j * TAU / 96;
      const spread = (row / 13) * (2.77 + 0.12 * Math.sin(angle * 5) + 0.09 * Math.sin(angle * 9));
      const y = -0.005 + random() * 0.029 + 0.014 * Math.sin(angle * 8 + row * 0.63);
      positions.push(Math.cos(angle) * spread, y, Math.sin(angle) * spread);
      const tint = snow.clone().multiplyScalar(0.56 + random() * 0.24);
      const alpha = 1 - smooth((row - 9.2 + random() * 0.9) / 3.7);
      colors.push(tint.r, tint.g, tint.b, alpha);
      const offset = 1 + (row - 1) * 96;
      const next = offset + (j + 1) % 96;
      const here = offset + j;
      if (row === 1) indices.push(0, next, here);
      else indices.push(next - 96, next, here, here, here - 96, next - 96);
    }
  }
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  snowGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  snowGeometry.setIndex(indices);
  snowGeometry.computeVertexNormals();
  const ground = new THREE.Mesh(snowGeometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.96, transparent: true, depthWrite: false,
  }));
  ground.renderOrder = 1;
  group.add(ground);
  const path = (t: number) => {
    const a = t * TAU * 2.26;
    const r = 2.28 + t * 0.50 + Math.sin(a * 2) * 0.07;
    return new THREE.Vector3(Math.cos(a) * r, 0.045, Math.sin(a) * r);
  };
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 300 }, (_, i) => path(i / 299))),
    new THREE.LineBasicMaterial({ color: "#d8ae6c", transparent: true, opacity: 0.52 }),
  ));
  const specks = makeSparkles(
    Array.from({ length: 185 }, (_, i) => path(i / 184).toArray()).flat(),
    Array.from({ length: 185 }, () => 0.036 + random() * 0.029), "#ffc677",
  );
  group.add(specks.points);
  const crystals: number[] = [];
  for (let i = 0; i < 1650; i++) {
    const a = random() * TAU;
    const r = 2.4 + (random() + random() - 1) * 0.89;
    crystals.push(Math.cos(a) * r, random() * 0.025 + 0.04, Math.sin(a) * r);
  }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(crystals, 3)),
    new THREE.PointsMaterial({ color: "#aacad8", size: 0.020, opacity: 0.49, transparent: true, depthWrite: false }));
  dust.renderOrder = 2;
  specks.points.renderOrder = 3;
  group.add(dust);
  return { group, specks };
}

export function createWoodlandTree() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const random = seededRandom(1729);
  const subject = new THREE.Group();
  subject.scale.set(1.075, 1, 1.075);
  scene.add(subject, new THREE.HemisphereLight("#c9e2ff", "#675331", 1.65));
  const key = new THREE.DirectionalLight("#ffdbad", 2.5);
  key.position.set(-4, 7, 4);
  const rim = new THREE.DirectionalLight("#a3d9f4", 1.65);
  rim.position.set(4, 6, -5);
  scene.add(key, rim);
  const foliage = makeFoliage(random);
  const ribbon = makeRibbon();
  const ornaments = makeOrnaments(random);
  const star = makeStar();
  const gifts = makeGifts();
  const clearing = makeClearing(random);
  const lights: number[] = [];
  const bulbSizes: number[] = [];
  for (let i = 0; i < 212; i++) {
    const t = i / 211;
    const y = 0.80 + t * 4.78;
    const a = i * 2.39996;
    const r = canopyRadius(y) * (0.88 + random() * 0.15);
    lights.push(Math.cos(a) * r, y, Math.sin(a) * r);
    bulbSizes.push(0.145 + random() * 0.155);
  }
  const bulbs = makeSparkles(lights, bulbSizes, "#ffaa49");
  scene.add(clearing.group);
  subject.add(foliage.group, ribbon.group, ornaments.group, star.group, bulbs.points);
  scene.add(gifts);
  const sizes = [bulbs, clearing.specks, star.glow];
  let aspect = 1;
  return {
    canvas: renderer.domElement,
    resize(width: number, height: number, dpr: number) {
      if (width <= 0 || height <= 0) return;
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const pixels = Math.min(1.6, dpr);
      renderer.setPixelRatio(pixels);
      renderer.setSize(width, height, false);
      for (const item of sizes) item.material.uniforms.resolution.value = height * pixels;
    },
    render(time: number, growth: number, decor: number, topper: number, rotation: number, pitch: number, still: boolean) {
      const height = Math.max(0.02, 5.6 * growth);
      foliage.trunk.scale.y = height / 5.58;
      foliage.trunk.position.y = height / 2;
      for (const { mesh, height: y } of foliage.tiers) {
        const openness = smooth((growth * 6.25 - y + 0.17) / 0.56);
        mesh.visible = openness > 0;
        mesh.scale.set(openness, 0.35 + 0.65 * openness, openness);
      }
      subject.rotation.y = rotation;
      ribbon.setProgress(decor);
      for (const { item, at } of ornaments.ornaments) item.visible = decor > at;
      bulbs.geometry.setDrawRange(0, Math.floor(decor * bulbSizes.length));
      for (const item of sizes) item.material.uniforms.time.value = still ? 0 : time;
      star.group.visible = topper > 0;
      star.glow.material.uniforms.fade.value = topper;
      star.mesh.scale.setScalar(Math.max(0.02, smooth(topper)));
      gifts.visible = topper >= 1;
      const target = 2.79 - pitch * 0.32;
      const elevation = 0.10 + pitch * 0.80;
      const distance = Math.max(14.4, 9.4 / aspect);
      camera.position.set(0, target + Math.sin(elevation) * distance, Math.cos(elevation) * distance);
      camera.lookAt(0, target, 0);
      star.mesh.quaternion.copy(subject.quaternion).invert().multiply(camera.quaternion);
      renderer.render(scene, camera);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
          geometries.add(object.geometry);
          for (const material of [object.material].flat()) materials.add(material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose();
        material.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
