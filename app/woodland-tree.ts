import * as THREE from "three";
import { makeStarlightTree } from "./starlight-tree";
import { treeMotion } from "./starlight-motion";

const TAU = Math.PI * 2;
const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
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
  scene.add(new THREE.HemisphereLight("#c9e2ff", "#675331", 1.65));
  const key = new THREE.DirectionalLight("#ffdbad", 2.5);
  key.position.set(-4, 7, 4);
  const rim = new THREE.DirectionalLight("#a3d9f4", 1.65);
  rim.position.set(4, 6, -5);
  scene.add(key, rim);
  const starlight = makeStarlightTree();
  const gifts = makeGifts();
  const clearing = makeClearing(random);
  scene.add(clearing.group, starlight.group, gifts);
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
      clearing.specks.material.uniforms.resolution.value = height * pixels;
      starlight.resize(height, pixels);
    },
    render(time: number, rotation: number, pitch: number, still: boolean) {
      starlight.render(time, rotation, still);
      clearing.specks.material.uniforms.time.value = still ? 0 : time;
      clearing.group.visible = gifts.visible = treeMotion(time).clearing;
      const target = 2.79 - pitch * 0.32;
      const elevation = -0.05 + pitch * 0.96;
      const distance = Math.max(14.4, 9.4 / aspect);
      camera.position.set(0, target + Math.sin(elevation) * distance, Math.cos(elevation) * distance);
      camera.lookAt(0, target, 0);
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
