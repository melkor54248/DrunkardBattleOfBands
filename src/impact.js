export const IMPACT_LEVELS = Object.freeze({ off: 0, low: 0.45, normal: 1 });
export const IMPACT_LIMITS = Object.freeze({ marksPerFrame: 4, particlesPerFrame: 24, activeMarks: 12, shake: 7, targets: 32 });
export const IMPACT_STYLES = Object.freeze({
  light: { rank: 1, radius: 12, life: 0.14, spokes: 4, particles: 4, shake: 2.5, accent: 0 },
  hurt: { rank: 2, radius: 15, life: 0.16, spokes: 4, particles: 5, shake: 3.5, accent: 0 },
  heavy: { rank: 3, radius: 19, life: 0.18, spokes: 6, particles: 7, shake: 4.5, accent: 0.45 },
  guest: { rank: 4, radius: 21, life: 0.18, spokes: 6, particles: 7, shake: 5, accent: 0.45 },
  finisher: { rank: 5, radius: 24, life: 0.2, spokes: 8, particles: 9, shake: 6, accent: 0.6 },
  guard: { rank: 6, radius: 22, life: 0.18, spokes: 4, particles: 6, shake: 5, accent: 0 },
  boss: { rank: 7, radius: 26, life: 0.2, spokes: 8, particles: 9, shake: 7, accent: 0.6 },
});

export function impactScale(level) {
  if (typeof level !== 'string' || !Object.hasOwn(IMPACT_LEVELS, level)) throw new RangeError(`Unknown impact strength: ${level}`);
  return IMPACT_LEVELS[level];
}

export function impactKind(event) {
  if (event.type === 'guard-break') return 'guard';
  if (!['hit', 'hurt'].includes(event.type) || !(event.damage > 0)) return null;
  if (event.type === 'hurt') return ['boss', 'miniboss'].includes(event.attackerKind) ? 'boss' : 'hurt';
  if (['boss', 'miniboss'].includes(event.targetKind)) return 'boss';
  if (event.source === 'guest') return 'guest';
  if (event.impact === 'finisher') return 'finisher';
  return event.impact === 'heavy' || event.heavy ? 'heavy' : 'light';
}

function impactTarget(event) {
  return event.type === 'hurt' ? `player:${event.slot}` : `enemy:${event.targetId ?? `${event.x}/${event.y}`}`;
}

export function selectImpacts(events, level = 'normal') {
  if (!impactScale(level)) return [];
  const selected = new Map();
  for (const [index, event] of events.entries()) {
    const kind = impactKind(event);
    if (!kind) continue;
    const style = IMPACT_STYLES[kind];
    const key = `${event.contactId ?? index}/${impactTarget(event)}`;
    if (!selected.has(key) || selected.get(key).style.rank < style.rank) selected.set(key, { event, kind, style });
  }
  return [...selected.values()].sort((a, b) => b.style.rank - a.style.rank);
}

export class ImpactFeedback {
  constructor() {
    this.level = 'normal';
    this.reducedMotion = false;
    this.clear();
  }

  clear() {
    this.time = 0;
    this.marks = 0;
    this.particles = 0;
    this.recent = new Map();
  }

  configure(level, reducedMotion) {
    impactScale(level);
    const changed = level !== this.level || reducedMotion !== this.reducedMotion;
    this.level = level;
    this.reducedMotion = reducedMotion;
    if (changed) this.clear();
    return changed;
  }

  context(key) {
    if (key === this.key) return false;
    this.key = key;
    this.clear();
    return true;
  }

  advance(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Impact render delta must be finite and nonnegative.');
    this.time += dt;
    this.marks = this.particles = 0;
    for (const [key, time] of this.recent) if (this.time - time > 1) this.recent.delete(key);
  }

  consume(impact, activeMarks = 0) {
    const scale = impactScale(this.level);
    if (!scale || this.marks >= IMPACT_LIMITS.marksPerFrame || activeMarks >= IMPACT_LIMITS.activeMarks) return null;
    const { event, kind, style } = impact;
    if (![event.x, event.y].every(Number.isFinite)) throw new TypeError('Impact position must be finite.');
    const target = impactTarget(event);
    const cooldown = this.reducedMotion ? 0.35 : 0.075;
    if (this.time - (this.recent.get(target) ?? -Infinity) < cooldown) return null;
    this.recent.set(target, this.time);
    if (this.recent.size > IMPACT_LIMITS.targets) this.recent.delete(this.recent.keys().next().value);
    const count = this.reducedMotion ? 0 : Math.min(Math.ceil(style.particles * scale),
      Math.ceil(IMPACT_LIMITS.particlesPerFrame * scale) - this.particles);
    this.marks++;
    this.particles += count;
    return { kind: 'impact', impactKind: kind, x: event.x, y: event.y, vx: 0, vy: 0,
      radius: style.radius * (0.7 + scale * 0.3), spokes: style.spokes, life: style.life, max: style.life,
      static: this.reducedMotion, particles: count, shake: this.reducedMotion ? 0 : Math.min(IMPACT_LIMITS.shake, style.shake * scale) };
  }
}
