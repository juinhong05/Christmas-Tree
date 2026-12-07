const tau = Math.PI * 2;

export const treeRadius = 2.34;
export const treeBase = 0.16;
export const treeLength = 5.73;
export const topperHeight = 6.145;
const starRadii = [0.24, 0.109];
const groundScatterRadius = treeRadius * 2.7;

function skirt(height: number) {
  const tier = height * 7.1;
  const phase = tier - Math.floor(tier);
  return Math.exp(-Math.pow((phase - 0.16) / 0.25, 2));
}

export function boughRadius(height: number, angle: number) {
  const taper = Math.pow(Math.max(0, 1 - height), 0.86);
  return treeRadius * taper * (0.82 + 0.23 * skirt(height) + 0.055 * Math.sin(angle * 5 + height * 25));
}

export function ribbonPoint(height: number) {
  const angle = height * tau * 5.55 + 0.46 + 0.17 * Math.sin(height * tau * 2.3);
  const radius = Math.pow(1 - height, 0.86) * treeRadius * (1.03 + 0.07 * Math.sin(height * tau * 5.55));
  return { angle, radius, y: treeBase + height * treeLength - radius * 0.035 };
}

export function starPoint(angle: number, fill: number): [number, number] {
  const step = Math.PI / 5;
  const segment = Math.floor(angle / step);
  const t = angle / step - segment;
  const start = segment * step;
  const end = start + step;
  const pointFirst = segment % 2 === 0;
  const a = starRadii[pointFirst ? 0 : 1];
  const b = starRadii[pointFirst ? 1 : 0];
  return [
    fill * ((1 - t) * a * Math.sin(start) + t * b * Math.sin(end)),
    fill * ((1 - t) * a * Math.cos(start) + t * b * Math.cos(end)),
  ];
}

export function groundSparkle(random: () => number, strand: boolean) {
  const t = random();
  const angle = t * tau * (strand ? 2.55 : 1);
  const radius = strand
    ? 1.50 + t * 3.20 + (random() - 0.5) * (0.16 + t * 0.14)
    : groundScatterRadius * Math.pow(random(), 0.63);
  const size = strand ? 0.034 + random() * 0.053 : 0.029 + random() * 0.051;
  const opacity = strand ? (0.30 + 0.49 * random()) * (1 - t * 0.57)
    : (0.24 + 0.50 * random()) * (1 - Math.pow(radius / groundScatterRadius, 4));
  return { x: Math.cos(angle) * radius, y: 0.025 + random() * 0.042, z: Math.sin(angle) * radius, size, opacity };
}
