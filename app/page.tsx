"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearingArrival, cometPoint, treeMotion, treeTip } from "./starlight-motion";
import type { createWoodlandTree } from "./woodland-tree";

type TreeParticle = {
  height: number;
  angle: number;
  radius: number;
  size: number;
  alpha: number;
  twinkle: number;
  tone: number;
};

type RingParticle = {
  ring: number;
  angle: number;
  jitterX: number;
  jitterY: number;
  size: number;
  alpha: number;
};

type SnowParticle = {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  alpha: number;
  phase: number;
};

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(0.42, color.replace("0.34", "0.12"));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

type ScenePoint = { x: number; y: number; z: number; perspective: number };
type ProjectPoint = (x: number, y: number, z: number) => ScenePoint;

function fillFace(ctx: CanvasRenderingContext2D, points: ScenePoint[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fill();
}

function drawPresents(
  ctx: CanvasRenderingContext2D,
  baseRadius: number,
  treeScale: number,
  project: ProjectPoint,
) {
  const gifts = [
    { x: -0.64, z: 0.32, color: "#b42e45", ribbon: "#ffe39e" },
    { x: -0.34, z: 0.52, color: "#37659c", ribbon: "#e7f4ff" },
    { x: 0.27, z: 0.57, color: "#ae4238", ribbon: "#ffe39e" },
    { x: 0.60, z: 0.39, color: "#714582", ribbon: "#fbe9fa" },
  ];

  const boxes = [];
  for (let index = 0; index < 12; index++) {
    const i = index % gifts.length;
    const pass = Math.floor(index / gifts.length);
    const gift = gifts[i];
    const groundX = (gift.x + Math.sin(index * 2.6) * 0.10 + (pass - 1) * 0.13) * baseRadius;
    const groundZ = (gift.z + pass * 0.17) * baseRadius;
    const landing = project(groundX, 0, groundZ);
    const size = (19 + index * 7 % 17) * Math.max(0.57, treeScale);
    boxes.push({ index, gift, landing, groundX, groundZ, size });
  }

  boxes.sort((a, b) => a.landing.z - b.landing.z);
  for (const { index, gift, landing, groundX, groundZ, size } of boxes) {
    const yaw = 0.27 + Math.sin(index * 2.1) * 0.58;
    const depth = size * (0.71 + index % 3 * 0.1);
    const tall = size * (0.62 + index % 4 * 0.11);
    const point = (u: number, v: number, w: number) => {
      const dx = u * size;
      const dz = w * depth;
      return project(groundX + dx * Math.cos(yaw) - dz * Math.sin(yaw), -v * tall,
        groundZ + dx * Math.sin(yaw) + dz * Math.cos(yaw));
    };
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.ellipse(landing.x + size * 0.1, landing.y - size * 0.04, size * 0.73, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const sides = [
      { map: (u: number, v: number) => point(u, v + 0.5, 0.5), shade: "#00000020" },
      { map: (u: number, v: number) => point(u, v + 0.5, -0.5), shade: "#00000045" },
      { map: (u: number, v: number) => point(0.5, v + 0.5, u), shade: "#00000045" },
      { map: (u: number, v: number) => point(-0.5, v + 0.5, u), shade: "#00000045" },
      { map: (u: number, v: number) => point(u, 1, v), shade: "#ffffff27" },
    ];
    sides.sort((a, b) => a.map(0, 0).z - b.map(0, 0).z);
    for (const { map, shade } of sides) {
      const face = (u0: number, v0: number, u1: number, v1: number) =>
        [map(u0, v0), map(u1, v0), map(u1, v1), map(u0, v1)];
      const panel = face(-0.5, -0.5, 0.5, 0.5);
      fillFace(ctx, panel, gift.color);
      fillFace(ctx, panel, shade);
      fillFace(ctx, face(-0.07, -0.5, 0.07, 0.5), gift.ribbon);
      if (shade === "#ffffff27") fillFace(ctx, face(-0.5, -0.07, 0.5, 0.07), gift.ribbon);
    }
    const bow = point(0, 1, 0);
    const left = point(-0.31, 1.19, 0.02);
    const right = point(0.29, 1.22, -0.02);
    ctx.strokeStyle = gift.ribbon;
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.beginPath();
    ctx.moveTo(bow.x, bow.y);
    ctx.bezierCurveTo(left.x, left.y + size * 0.14, left.x, left.y - size * 0.10, bow.x, bow.y);
    ctx.bezierCurveTo(right.x, right.y - size * 0.10, right.x, right.y + size * 0.14, bow.x, bow.y);
    ctx.stroke();
  }
}

function createTreeParticles(count: number): TreeParticle[] {
  return Array.from({ length: count }, (_, i) => {
    const wire = i > count * 0.76;
    const height = random(0.018, 1);
    const angle = wire
      ? height * Math.PI * (i % 3 ? 68 : 14.5) + Math.sin(height * 39) * 0.14
      : random(0, Math.PI * 2);
    const cone = Math.pow(1 - height, 0.86);
    return {
      height, angle,
      radius: cone * (wire
        ? random(0.95, 1.13)
        : Math.pow(Math.random(), 0.37) * (0.95 + 0.12 * Math.cos(height * 65 + angle))),
      size: random(0.24, 0.95),
      alpha: wire ? random(0.26, 0.61) : random(0.12, 0.51),
      twinkle: random(0, Math.PI * 2),
      tone: random(0, 1),
    };
  });
}

function createRingParticles(count: number) {
  const particles: RingParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    particles.push({
      ring: Math.floor(random(0, 4)),
      angle: random(0, Math.PI * 2),
      jitterX: random(-1, 1),
      jitterY: random(-1, 1),
      size: random(0.45, 1.5),
      alpha: random(0.38, 0.92),
    });
  }
  return particles;
}

function createSnowParticles(count: number, width: number, height: number) {
  const particles: SnowParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: random(0, width),
      y: random(height * 0.1, height * 0.96),
      size: random(0.45, 1.55),
      speed: random(0.16, 0.62),
      drift: random(-0.15, 0.15),
      alpha: random(0.24, 0.86),
      phase: random(0, Math.PI * 2),
    });
  }
  return particles;
}

function drawStarlight(
  ctx: CanvasRenderingContext2D, points: TreeParticle[], time: number, rotation: number,
  treeHeight: number, radius: number, scale: number, project: ProjectPoint, still: boolean,
) {
  const motion = treeMotion(time);
  const spin = (x: number, y: number, z: number) => project(
    (x * Math.cos(rotation) - z * Math.sin(rotation)) * radius / 2.26,
    -y * treeHeight / treeTip,
    (x * Math.sin(rotation) + z * Math.cos(rotation)) * radius / 2.26,
  );
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (motion.aura > 0) {
    const height = Math.max(motion.growth, motion.gathering * 0.28);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 52; i++) {
        const t = i / 52;
        if (t > height) break;
        const a = side * radius * (0.96 * Math.pow(1 - t, 0.88) + 0.06 + 0.08 * Math.sin(t * 14 - (still ? 1 : time) * 0.72 + side));
        const center = project(a, -treeHeight * t, -radius * 0.48);
        const next = project(a, -treeHeight * (i + 1) / 52, -radius * 0.48);
        const width = Math.max(1, radius * (0.33 - t * 0.18) * center.perspective);
        const fade = Math.min(1, t * 7, (1 - t) * 3.2, (height - t) * 8);
        const veil = ctx.createLinearGradient(center.x - width, 0, center.x + width, 0);
        veil.addColorStop(0, "rgba(222,225,229,0)");
        veil.addColorStop(0.52, `rgba(222,225,229,${motion.aura * fade * 0.13})`);
        veil.addColorStop(1, "rgba(222,225,229,0)");
        ctx.fillStyle = veil;
        ctx.fillRect(center.x - width, next.y, 2 * width, center.y - next.y + 0.5);
      }
    }
  }
  if (motion.trace > 0) {
    const head = Math.min(3.34, time);
    const length = Math.min(2.61, head);
    ctx.strokeStyle = `rgba(207,232,255,${motion.trace * 0.78})`;
    ctx.lineWidth = Math.max(0.65, scale);
    ctx.beginPath();
    for (let i = 0; i <= 260; i++) {
      const p = spin(...cometPoint(head - (1 - i / 260) * length));
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  if (motion.gathering > 0) {
    for (let i = 0; i < 2200; i++) {
      const point = points[i];
      const a = point.angle + time * 0.62;
      const r = radius * (0.20 + 0.96 * Math.sqrt(point.tone));
      const p = project(Math.cos(a) * r, -treeHeight * 0.18 * Math.pow(point.height, 3.1), Math.sin(a) * r);
      ctx.fillStyle = `rgba(154,193,254,${motion.gathering * point.alpha})`;
      ctx.fillRect(p.x, p.y, Math.max(0.65, scale), Math.max(0.65, scale));
    }
  }
  for (const point of points) {
    const edge = clamp((motion.growth - point.height + 0.015) * 11, 0, 1);
    if (edge <= 0) continue;
    const a = point.angle + rotation;
    const r = point.radius * radius;
    const p = project(Math.cos(a) * r, -treeHeight * (point.height - (1 - edge) * 0.08), Math.sin(a) * r);
    const pulse = 0.62 + 0.38 * Math.sin((still ? 0 : time) * 3.5 + point.twinkle);
    const size = Math.max(0.45, point.size * scale) * p.perspective;
    ctx.fillStyle = point.tone > 0.7
      ? `rgba(213,235,255,${point.alpha * pulse * edge})`
      : `rgba(116,169,255,${point.alpha * pulse * edge * 0.79})`;
    ctx.fillRect(p.x, p.y, size, size);
  }
  if (motion.burst > 0 && motion.burst < 1 && !still) {
    ctx.strokeStyle = `rgba(221,240,255,${(1 - motion.burst) * 0.61})`;
    for (const spread of [0.7, 1]) {
      const r = radius * motion.burst * spread * 0.72;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const a = i * Math.PI / 40;
        const p = project(Math.cos(a) * r, -treeHeight, Math.sin(a) * r);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }
  if (motion.trace > 0 || motion.star > 0) {
    const p = motion.trace > 0 ? spin(...cometPoint(Math.min(3.34, time))) : project(0, -treeHeight, 0);
    ctx.globalAlpha = Math.max(motion.star, motion.trace);
    const reach = Math.max(12, 33 * scale) * (1 + (1 - motion.burst) * 0.45);
    drawGlow(ctx, p.x, p.y, reach, "rgba(143,190,255,0.34)");
    ctx.fillStyle = "#f7fcff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.8, 4.6 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.39);
    ctx.strokeStyle = "#daeaff";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.lineTo(reach, 0);
    ctx.moveTo(0, -reach * 0.79);
    ctx.lineTo(0, reach * 0.79);
    ctx.stroke();
  }
  ctx.restore();
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicPageActiveRef = useRef(false);
  const resumeMusicRef = useRef(false);
  const surpriseActiveRef = useRef(false);
  const [surpriseRevealed, setSurpriseRevealed] = useState(false);
  const [needsMusicStart, setNeedsMusicStart] = useState(true);

  const startMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !musicPageActiveRef.current || document.visibilityState !== "visible") {
      return;
    }

    void audio.play().then(
      () => {
        resumeMusicRef.current = true;
        if (!musicPageActiveRef.current || document.visibilityState !== "visible") {
          audio.pause();
          return;
        }
        setNeedsMusicStart(!surpriseActiveRef.current);
      },
      () => {
        if (musicPageActiveRef.current && document.visibilityState === "visible") {
          setNeedsMusicStart(true);
        }
      },
    );
  }, []);

  const revealSurprise = useCallback(() => {
    surpriseActiveRef.current = true;
    setSurpriseRevealed(true);
    setNeedsMusicStart(false);
    startMusic();
  }, [startMusic]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    audio.volume = 0.32;
    musicPageActiveRef.current = document.visibilityState === "visible" && document.hasFocus();
    const pauseMusic = () => {
      musicPageActiveRef.current = false;
      audio.pause();
    };
    const restoreMusic = () => {
      musicPageActiveRef.current = document.visibilityState === "visible" && document.hasFocus();
      if (musicPageActiveRef.current && resumeMusicRef.current) {
        startMusic();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        restoreMusic();
      } else {
        pauseMusic();
      }
    };
    // Also guard native playback (for example, mobile lock-screen media controls).
    const guardPlayback = () => {
      if (!musicPageActiveRef.current || document.visibilityState !== "visible") {
        audio.pause();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", pauseMusic);
    window.addEventListener("pageshow", restoreMusic);
    window.addEventListener("blur", pauseMusic);
    window.addEventListener("focus", restoreMusic);
    audio.addEventListener("play", guardPlayback);
    startMusic();
    window.addEventListener("pointerdown", startMusic, { once: true });
    window.addEventListener("keydown", startMusic, { once: true });

    return () => {
      pauseMusic();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", pauseMusic);
      window.removeEventListener("pageshow", restoreMusic);
      window.removeEventListener("blur", pauseMusic);
      window.removeEventListener("focus", restoreMusic);
      audio.removeEventListener("play", guardPlayback);
      window.removeEventListener("pointerdown", startMusic);
      window.removeEventListener("keydown", startMusic);
    };
  }, [startMusic]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    let animation = 0;
    let frame = 0;
    let revealStartedAt: number | undefined;
    let woodland: ReturnType<typeof createWoodlandTree> | null | undefined;
    let requestedWoodland = false;
    let disposed = false;
    let width = 0;
    let height = 0;
    let rotation = 0;
    let pitch = 0;
    let spinVelocity = 0.0032;
    let pitchVelocity = 0;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lastPointerTime = 0;
    const maxPitch = 0.86;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const treeParticles = createTreeParticles(7600);
    const ringParticles = createRingParticles(3300);
    let snowParticles: SnowParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      woodland?.resize(width, height, dpr);
      snowParticles = createSnowParticles(Math.max(360, Math.floor((width * height) / 1800)), width, height);
    };

    const setDraggingClass = (dragging: boolean) => {
      canvas.classList.toggle("is-dragging", dragging);
    };

    const startRotation = (event: PointerEvent) => {
      if (!surpriseActiveRef.current) return;
      isDragging = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastPointerTime = performance.now();
      spinVelocity = 0;
      pitchVelocity = 0;
      setDraggingClass(true);
      canvas.setPointerCapture(event.pointerId);
    };

    const rotateWithPointer = (event: PointerEvent) => {
      if (!isDragging) {
        return;
      }

      const now = performance.now();
      const deltaX = event.clientX - lastPointerX;
      const deltaY = event.clientY - lastPointerY;
      const deltaTime = Math.max(16, now - lastPointerTime);

      rotation += deltaX * 0.012;
      pitch = clamp(pitch - deltaY * 0.009, 0, maxPitch);
      spinVelocity = (deltaX / deltaTime) * 0.22;
      pitchVelocity = (-deltaY / deltaTime) * 0.18;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastPointerTime = now;
    };

    const stopRotation = (event: PointerEvent) => {
      if (!isDragging) {
        return;
      }

      isDragging = false;
      setDraggingClass(false);
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    };

    const cancelCapturedRotation = () => {
      isDragging = false;
      setDraggingClass(false);
    };

    const rotateWithKeyboard = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        rotation -= 0.28;
        spinVelocity = -0.025;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        rotation += 0.28;
        spinVelocity = 0.025;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        pitch = clamp(pitch + 0.18, 0, maxPitch);
        pitchVelocity = 0.018;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        pitch = clamp(pitch - 0.18, 0, maxPitch);
        pitchVelocity = -0.018;
      }
    };

    const drawScene = (now = performance.now()) => {
      frame += reduceMotion ? 0 : 1;
      if (!reduceMotion) {
        if (!isDragging) {
          rotation += spinVelocity;
          pitch = clamp(pitch + pitchVelocity, 0, maxPitch);
          spinVelocity = spinVelocity * 0.985 + 0.0032 * 0.015;
          pitchVelocity *= 0.94;
        }
      }
      ctx.clearRect(0, 0, width, height);

      ctx.fillStyle = woodland && surpriseActiveRef.current ? "#080f12" : "#020403";
      ctx.fillRect(0, 0, width, height);

      if (surpriseActiveRef.current) revealStartedAt ??= now;
      if (revealStartedAt !== undefined && !requestedWoodland) {
        requestedWoodland = true;
        import("./woodland-tree").then(({ createWoodlandTree }) => {
          if (disposed) return;
          woodland = createWoodlandTree();
          woodland.resize(width, height, window.devicePixelRatio || 1);
          revealStartedAt = performance.now();
        }).catch(() => {
          if (!disposed) {
            woodland = null;
            revealStartedAt = performance.now();
          }
        });
      }
      const elapsed = revealStartedAt === undefined ? -1 : (now - revealStartedAt) / 1000;
      const treeTime = reduceMotion ? Math.max(elapsed, clearingArrival) : elapsed;

      const cx = width * 0.515;
      const baseY = height * 0.82;
      const treeHeight = Math.min(height * 0.62, width * 0.72, 460);
      const baseRadius = Math.min(width * 0.3, treeHeight * 0.52);
      const scale = treeHeight / 470;
      const pitchSin = Math.sin(pitch);
      const pitchCos = Math.cos(pitch);
      const pitchAmount = Math.abs(pitchSin);
      const viewCenterY = baseY - treeHeight * 0.38 * pitchAmount;
      const projectPoint = (localX: number, localY: number, localZ: number) => {
        const cameraY = localY * pitchCos + localZ * pitchSin + localZ * pitchCos * 0.12;
        const cameraZ = localZ * pitchCos - localY * pitchSin;
        const perspective = clamp(1 + cameraZ / (treeHeight * 2.35), 0.56, 1.62);

        return {
          x: cx + localX * perspective,
          y: viewCenterY + cameraY * perspective,
          z: cameraZ,
          perspective,
        };
      };
      const basePoint = projectPoint(0, 0, 0);

      for (const flake of snowParticles) {
        if (!reduceMotion) {
          flake.y += flake.speed;
          flake.x += flake.drift + Math.sin(frame / 70 + flake.phase) * 0.08;
          if (flake.y > height + 8) {
            flake.y = height * 0.08;
            flake.x = random(0, width);
          }
        }
        ctx.fillStyle = `rgba(255,255,255,${flake.alpha})`;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.size * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed < 0 || woodland === undefined) {
        animation = window.requestAnimationFrame(drawScene);
        return;
      }

      if (woodland) {
        woodland.render(treeTime, rotation, pitch, reduceMotion);
        ctx.drawImage(woodland.canvas, 0, 0, width, height);
        animation = window.requestAnimationFrame(drawScene);
        return;
      }

      const clearingVisible = treeMotion(treeTime).clearing;
      if (clearingVisible) {
        drawGlow(ctx, cx, basePoint.y - treeHeight * 0.06 * pitchCos, baseRadius * (1.08 + pitchAmount * 0.18), "rgba(255,255,255,0.34)");
        const ringWidths = [0.55, 0.78, 1.02, 1.24];
        for (const point of ringParticles) {
          const wobble = Math.sin(frame / 120 + point.angle * 2 + point.ring) * 0.012;
          const angle = point.angle + wobble + rotation * 0.18;
          const ringWidth = width * ringWidths[point.ring] * 0.5;
          const ringDepth = ringWidth * 0.52;
          const projected = projectPoint(Math.cos(angle) * ringWidth, 0, Math.sin(angle) * ringDepth);
          const x = projected.x + point.jitterX * 9 * scale;
          const y = projected.y + point.jitterY * 5 * scale;
          const frontBoost = Math.sin(angle) > 0 ? 0.18 : -0.06;
          ctx.fillStyle = `rgba(245,250,255,${Math.max(0.1, point.alpha + frontBoost)})`;
          ctx.beginPath();
          ctx.arc(x, y, point.size * scale * projected.perspective, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawStarlight(ctx, treeParticles, treeTime, rotation, treeHeight, baseRadius, scale, projectPoint, reduceMotion);
      if (clearingVisible) drawPresents(ctx, baseRadius, scale, projectPoint);

      animation = window.requestAnimationFrame(drawScene);
    };

    resize();
    drawScene();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", rotateWithKeyboard);
    canvas.addEventListener("pointerdown", startRotation);
    canvas.addEventListener("pointermove", rotateWithPointer);
    canvas.addEventListener("pointerup", stopRotation);
    canvas.addEventListener("pointercancel", stopRotation);
    canvas.addEventListener("lostpointercapture", cancelCapturedRotation);

    return () => {
      disposed = true;
      woodland?.dispose();
      window.cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", rotateWithKeyboard);
      canvas.removeEventListener("pointerdown", startRotation);
      canvas.removeEventListener("pointermove", rotateWithPointer);
      canvas.removeEventListener("pointerup", stopRotation);
      canvas.removeEventListener("pointercancel", stopRotation);
      canvas.removeEventListener("lostpointercapture", cancelCapturedRotation);
    };
  }, []);

  return (
    <main className={surpriseRevealed ? "particle-stage" : "particle-stage is-awaiting-surprise"} aria-label="Christmas tree scene">
      <audio ref={audioRef} src="/last-christmas.mp3" loop preload="auto" />
      <canvas ref={canvasRef} className="particle-canvas" aria-label="Drag left or right to spin the particle Christmas tree; drag upward for a limited top view" tabIndex={0} />
      {surpriseRevealed ? (
        <>
          <h1 className="sr-only">Merry Christmas starlight tree</h1>
          <p className="christmas-script">Merry Christmas</p>
          {needsMusicStart && (
            <button className="music-start-prompt" type="button" onClick={startMusic}>Resume music</button>
          )}
        </>
      ) : (
        <div className="christmas-intro">
          <header className="christmas-intro-copy">
            <h1>Merry Christmas</h1>
            <p>May your Christmas be filled with warmth, laughter, and a little magic.</p>
          </header>
          <button className="music-start-prompt christmas-intro-action" type="button" onClick={revealSurprise}>
            Tap here for Christmas surprise
          </button>
        </div>
      )}
    </main>
  );
}
