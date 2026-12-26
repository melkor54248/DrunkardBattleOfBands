import { CRYSTAL_THUNDER } from './assists.js';

export function crystalThunderPaths(guest, time, data, reducedMotion = false) {
  if (!guest || guest.index !== 0) return [];
  const paths = [], scale = 1.04 * 320 / data.cell;
  for (const bolt of guest.thunder) {
    const age = time - bolt.time;
    if (age < 0 || age + 1e-9 >= CRYSTAL_THUNDER.seconds) continue;
    const tips = data.thunderTips[bolt.frame];
    if (!tips?.length) throw new Error(`Missing Crystal Tears drumstick tips for frame ${bolt.frame}.`);
    for (const [tipX, tipY] of tips) {
      const x = bolt.fromX + (tipX - data.pivot[0]) * scale * bolt.facing;
      const y = bolt.fromY + (tipY - data.pivot[1]) * scale;
      const dx = bolt.x - x, dy = bolt.y - y, distance = Math.max(1, Math.hypot(dx, dy));
      const points = [[x, y]];
      for (let index = 1; index < 8; index++) {
        const t = index / 8;
        const jitter = reducedMotion ? 0 : (index % 2 ? 1 : -1) *
          (12 + Math.sin(index * 2.8 + bolt.seed) * 4) * Math.sin(t * Math.PI);
        points.push([x + dx * t - dy / distance * jitter, y + dy * t + dx / distance * jitter]);
      }
      points.push([bolt.x, bolt.y]);
      const branches = reducedMotion ? [] : [3, 5].map((index, branch) => {
        const point = points[index], side = branch ? -1 : 1;
        return [point, [point[0] + dx * 0.08 - dy / distance * 20 * side,
          point[1] + dy * 0.08 + dx / distance * 20 * side]];
      });
      paths.push({ points, branches, alpha: 0.75 * (1 - age / CRYSTAL_THUNDER.seconds) });
    }
  }
  return paths;
}
