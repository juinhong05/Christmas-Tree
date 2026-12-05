import * as THREE from "three";
import { makeStarlightTree } from "./starlight-tree";
import { clearingArrival, ease, treeMotion } from "./starlight-motion";
import { groundSparkle } from "./starlight-shape";

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeSparkles(points: number[], sizes: number[], strengths: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute("strength", new THREE.Float32BufferAttribute(strengths, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      resolution: { value: 650 }, time: { value: 0 }, fade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float size;
      attribute float strength;
      uniform float resolution;
      varying float phase;
      varying float brightness;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * resolution / -mv.z, 1.15, 7.);
        phase = position.y * 12. + position.x * 18. + position.z * 7.;
        brightness = strength;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float fade;
      varying float phase;
      varying float brightness;
      void main() {
        vec2 centered = gl_PointCoord - 0.5;
        float dist = length(centered) * 2.;
        float aura = exp(-dist * 3.7) * (1. - smoothstep(.6, 1., dist));
        float core = 1. - smoothstep(.10, .28, dist);
        float twinkle = .76 + .24 * sin(phase + time * 2.5);
        vec3 tint = mix(vec3(.28, .36, .49), vec3(.86, .92, 1.), core);
        gl_FragColor = vec4(tint, (aura * .50 + core) * twinkle * fade * brightness);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  return { points: new THREE.Points(geometry, material), geometry, material };
}

function makeGroundSparks(random: () => number) {
  const positions: number[] = [];
  const sizes: number[] = [];
  const strengths: number[] = [];
  for (let i = 0; i < 3200; i++) {
    const { x, y, z, size, opacity } = groundSparkle(random, i % 5 < 2);
    positions.push(x, y, z);
    sizes.push(size);
    strengths.push(opacity);
  }
  return makeSparkles(positions, sizes, strengths);
}

export function createWoodlandTree() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const random = seededRandom(1729);
  const starlight = makeStarlightTree();
  const ground = makeGroundSparks(random);
  scene.add(ground.points, starlight.group);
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
      ground.material.uniforms.resolution.value = height * pixels;
      starlight.resize(height, pixels);
    },
    render(time: number, rotation: number, pitch: number, still: boolean) {
      ground.material.uniforms.time.value = still ? 0 : time;
      ground.material.uniforms.fade.value = still ? 1 : ease((time - clearingArrival) / 1.15);
      ground.points.visible = treeMotion(time).clearing;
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
