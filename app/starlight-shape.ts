const tau = Math.PI * 2;

export const treeRadius = 2.34;
export const treeBase = 0.16;
export const treeLength = 5.73;
export const heartHeight = 6.43;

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

export function heartPoint(angle: number, fill: number): [number, number] {
  const x = Math.pow(Math.sin(angle), 3);
  const y = (13 * Math.cos(angle) - 5 * Math.cos(2 * angle)
    - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 17;
  return [x * fill * 0.56, (y * fill + 0.14) * 0.55];
}
