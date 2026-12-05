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
    vertexColors: true, roughness: 0.96, transparent: true, depthWrite: false, opacity: 0.56,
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
  const clearing = makeClearing(random);
  scene.add(clearing.group, starlight.group);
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
      clearing.specks.material.uniforms.time.value = still ? 0 : time;
      clearing.group.visible = treeMotion(time).clearing;
      const target = 2.79 - pitch * 0.32;
      const elevation = -0.05 + pitch * 0.96;
      const distance = Math.max(14.4, 9.4 / aspect);
      camera.position.set(0, target + Math.sin(elevation) * distance, Math.cos(elevation) * distance);
      camera.lookAt(0, target, 0);
      starlight.render(time, rotation, still, camera.quaternion);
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
      for (const material of materials) material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
