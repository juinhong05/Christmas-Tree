const tau = Math.PI * 2;
export const treeTip = 5.94;
export const starArrival = 8.05;
export const treeComplete = 8.70;
export const clearingArrival = starArrival + 1.07;

export const unit = (value: number) => Math.max(0, Math.min(1, value));
export const ease = (value: number) => {
  const t = unit(value);
  return t * t * (3 - 2 * t);
};

export function treeMotion(seconds: number) {
  return {
    trace: 1 - ease((seconds - 3.34) / 0.7),
    gathering: ease((seconds - 3.23) / 0.43) * (1 - ease((seconds - 5.49) / 1.54)),
    growth: ease((seconds - 5.28) / 2.77),
    aura: ease((seconds - 3.45) / 2.2),
    star: ease((seconds - starArrival) / (treeComplete - starArrival)),
    burst: seconds >= clearingArrival ? 1 : unit((seconds - starArrival) / 1.07),
    clearing: seconds >= clearingArrival,
  };
}

export function cometPoint(seconds: number): [number, number, number] {
  const startAngle = 2.57;
  const startRadius = 2.92;
  const startHeight = 0.22;
  if (seconds < 0.94) {
    const t = unit(seconds / 0.94);
    const entryX = -4.65;
    return [
      entryX + t * (Math.cos(startAngle) * startRadius - entryX),
      1 + (startHeight - 1) * t + 0.36 * Math.sin(t * Math.PI),
      0.98 * (1 - t) + Math.sin(startAngle) * startRadius * t,
    ];
  }
  const t = unit((seconds - 0.94) / 2.34);
  const angle = startAngle + t * tau * 3.25;
  const radius = startRadius * Math.pow(1 - t, 0.84);
  return [Math.cos(angle) * radius, startHeight + (treeTip - startHeight) * t, Math.sin(angle) * radius];
}
