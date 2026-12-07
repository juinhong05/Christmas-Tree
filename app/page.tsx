"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createAurora } from "./aurora";
import { advanceSpin, clearingArrival, cometPoint, ease, idleSpinSpeed, treeMotion, treeTip } from "./starlight-motion";
import { boughRadius, groundSparkle, ribbonPoint, starPoint, topperHeight, treeBase, treeLength, treeRadius } from "./starlight-shape";
import type { createWoodlandTree } from "./woodland-tree";

type TreeParticle = {
  height: number;
  angle: number;
  radius: number;
  size: number;
  alpha: number;
  twinkle: number;
  tone: number;
  ribbon: boolean;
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

function createTreeParticles(count: number): TreeParticle[] {
  return Array.from({ length: count }, (_, i) => {
    const ribbon = i > count * 0.79;
    const rim = !ribbon && i > count * 0.59;
    const h = rim
      ? clamp((Math.floor(random(0, 7)) + 0.16 + random(-0.19, 0.19)) / 7.1, 0, 1)
      : Math.pow(Math.random(), 1.36);
    const spiral = ribbon ? ribbonPoint(h) : null;
    const angle = spiral?.angle ?? random(0, Math.PI * 2);
    const spread = spiral
      ? Math.max(0, spiral.radius + random(-0.07, 0.07))
      : boughRadius(h, angle) * (rim ? random(0.80, 1.04) : Math.pow(Math.random(), 0.37));
    return {
      height: clamp(((spiral?.y ?? treeBase + h * treeLength) + random(-0.063, 0.063)) / treeTip, 0, 1),
      angle, ribbon,
      radius: spread / treeRadius,
      size: ribbon ? random(0.65, 1.18) : random(0.24, 0.95),
      alpha: ribbon ? random(0.52, 0.88) : random(0.12, 0.46),
      twinkle: random(0, Math.PI * 2),
      tone: random(0, 1),
    };
  });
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
    ctx.fillStyle = point.ribbon
      ? `rgba(107,162,255,${point.alpha * pulse * edge})`
      : point.tone > 0.7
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
        const p = project(Math.cos(a) * r, -treeHeight * topperHeight / treeTip, Math.sin(a) * r);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }
  if (motion.topper > 0) {
    const center = project(0, -treeHeight * topperHeight / treeTip, 0);
    const size = treeHeight / treeTip * center.perspective * (0.82 + 0.18 * motion.topper);
    const shimmerTime = still ? 1 : time;
    for (let i = 0; i < 920; i++) {
      const angle = i * 2.39996;
      const seed = (i * 0.754877666) % 1;
      const [x, y] = starPoint(angle, i % 3 ? 0.83 + 0.17 * seed : Math.sqrt(seed));
      const dot = Math.max(0.55, scale * (0.60 + seed * 0.66));
      const flicker = 0.56 + 0.36 * Math.sin(i * 3 + shimmerTime * 2.8);
      ctx.fillStyle = `rgba(119,176,255,${motion.topper * flicker})`;
      ctx.fillRect(center.x + x * size, center.y - y * size, dot, dot);
    }
  }
  if (motion.trace > 0) {
    const p = spin(...cometPoint(Math.min(3.34, time)));
    ctx.globalAlpha = motion.trace;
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
    let spinVelocity = idleSpinSpeed;
    let pitchVelocity = 0;
    let isDragging = false;
    let lastFrameAt = performance.now();
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lastPointerTime = 0;
    const dragSpinSensitivity = 0.008;
    const maxPitch = 0.86;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const treeParticles = createTreeParticles(7600);
    const groundParticles = Array.from({ length: 2800 }, (_, i) => groundSparkle(Math.random, i % 5 < 2));
    let snowParticles: SnowParticle[] = [];
    let aurora: ReturnType<typeof createAurora>;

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

      rotation += deltaX * dragSpinSensitivity;
      pitch = clamp(pitch - deltaY * 0.009, 0, maxPitch);
      spinVelocity = clamp(deltaX * dragSpinSensitivity * 1000 / deltaTime, -1, 1);
      pitchVelocity = (-deltaY / deltaTime) * 0.18;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastPointerTime = now;
    };

    const stopRotation = (event: PointerEvent) => {
      if (!isDragging) {
        return;
      }

      if (performance.now() - lastPointerTime > 90) spinVelocity = 0;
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
        rotation -= 0.20;
        spinVelocity = -0.48;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        rotation += 0.20;
        spinVelocity = 0.48;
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
      const seconds = clamp((now - lastFrameAt) / 1000, 0, 0.067);
      lastFrameAt = now;
      frame += reduceMotion ? 0 : 1;
      if (!reduceMotion) {
        if (!isDragging) {
          const spin = advanceSpin(spinVelocity, seconds);
          rotation += spin.angle;
          spinVelocity = spin.speed;
          pitch = clamp(pitch + pitchVelocity, 0, maxPitch);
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
      if (elapsed >= 0 && woodland !== undefined) {
        aurora ??= createAurora();
        aurora?.draw(ctx, width, height, elapsed, reduceMotion);
      }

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
        const groundScale = baseRadius / treeRadius;
        const fade = reduceMotion ? 1 : ease((treeTime - clearingArrival) / 1.15);
        for (const point of groundParticles) {
          const p = projectPoint(point.x * groundScale, -point.y * groundScale, point.z * groundScale);
          const pulse = 0.76 + 0.24 * Math.sin(frame * 0.039 + point.x * 19 + point.z * 7);
          const dot = Math.max(0.65, point.size * groundScale * p.perspective * 0.72);
          ctx.fillStyle = `rgba(196,215,243,${fade * pulse * point.opacity})`;
          ctx.fillRect(p.x, p.y, dot, dot);
        }
      }

      drawStarlight(ctx, treeParticles, treeTime, rotation, treeHeight, baseRadius, scale, projectPoint, reduceMotion);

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
