import { ease } from "./starlight-motion";

const columns = 480;
const rows = 180;
const curtains = [
  { level: 0.61, wave: 0.115, frequency: 6.5, phase: -0.45, span: 0.46, center: 0.31, spread: 0.59, gain: 0.53, rgb: [43, 221, 156] },
  { level: 0.48, wave: 0.097, frequency: 8.3, phase: 1.8, span: 0.42, center: 0.66, spread: 0.52, gain: 0.42, rgb: [68, 184, 202] },
  { level: 0.65, wave: 0.108, frequency: 5.9, phase: 2.65, span: 0.34, center: 0.86, spread: 0.39, gain: 0.27, rgb: [144, 121, 216] },
];

export function createAurora() {
  const imageCanvas = document.createElement("canvas");
  imageCanvas.width = columns;
  imageCanvas.height = rows;
  const context = imageCanvas.getContext("2d");
  if (!context) return null;
  const paint = context;
  const image = paint.createImageData(columns, rows);
  const energy = new Float32Array(image.data.length);
  let lastFrame = -1;

  function update(time: number) {
    energy.fill(0);
    for (const { level, wave, frequency, phase, span, center, spread, gain, rgb } of curtains) {
      for (let x = 0; x < columns; x++) {
        const u = x / (columns - 1);
        const edge = Math.max(0, 1 - Math.abs(u - center) / spread);
        if (!edge) continue;
        const bend = u * frequency + phase + time * 0.40;
        const pleat = Math.sin(u * 79 + time * 0.85 + phase) * Math.sin(u * 33 - time * 0.48);
        const streak = 0.65 + 0.23 * pleat + 0.17 * Math.sin(u * 166 + phase + time * 0.52);
        const ridge = rows * (level + wave * Math.sin(bend) + 0.073 * Math.sin(bend * 2.37 - time * 0.38) + 0.009 * pleat);
        const height = rows * span * (0.78 + pleat * 0.18 + 0.12 * Math.sin(bend));
        const intensity = gain * Math.pow(ease(edge), 0.62) * streak;

        for (let y = Math.max(0, Math.floor(ridge - height)); y < rows && y < ridge + height * 0.14; y++) {
          const offset = (ridge - y) / height;
          const upper = Math.exp(-Math.max(0, offset) * 2.45) * (1 - ease((offset - 0.40) / 0.60))
            * ease((offset + 0.053) / 0.089);
          const hem = Math.exp(-offset * offset * (offset < 0 ? 245 : 102));
          const topFade = ease(y / (rows * 0.17));
          const opacity = intensity * (upper * 0.58 + hem * 0.32) * topFade;
          const i = (y * columns + x) * 4;
          energy[i] += rgb[0] * opacity;
          energy[i + 1] += rgb[1] * opacity;
          energy[i + 2] += rgb[2] * opacity;
          energy[i + 3] += opacity;
        }
      }
    }
    for (let i = 0; i < image.data.length; i += 4) {
      const opacity = energy[i + 3];
      if (opacity < 0.001) {
        image.data[i + 3] = 0;
        continue;
      }
      image.data[i] = energy[i] / opacity;
      image.data[i + 1] = energy[i + 1] / opacity;
      image.data[i + 2] = energy[i + 2] / opacity;
      image.data[i + 3] = Math.min(0.64, opacity) * 255;
    }
    paint.putImageData(image, 0, 0);
  }

  return {
    draw(ctx: CanvasRenderingContext2D, width: number, height: number, elapsed: number, still: boolean) {
      // Reuse the small rendered sky between updates so the tree gets the full frame budget.
      const frame = still ? 0 : Math.floor(elapsed * 18);
      if (frame !== lastFrame) {
        update(frame / 18);
        lastFrame = frame;
      }
      ctx.save();
      ctx.globalAlpha = still ? 1 : ease(elapsed / 2.4);
      ctx.drawImage(imageCanvas, 0, 0, width, Math.min(height * 0.50, height * 0.23 + width * 0.36));
      ctx.restore();
    },
  };
}
