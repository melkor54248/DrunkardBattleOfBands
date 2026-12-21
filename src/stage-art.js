import { STAGE_ART_DATA } from './stage-art-data.js';
import { STAGE_RULES } from './stage.js';
import { SpriteBank } from './sprites.js';

export const STAGE_ART_BYTES = 2 * 512 * 512 * 4;
export const CASE_BREAK_FRAMES = Object.freeze([3, 12, 15]);
export const CASE_DEBRIS = Object.freeze([
  { frame: 4, x: 0, y: -59, width: 72, vx: -38, vy: -190, spin: -3.4 },
  { frame: 5, x: -18, y: -35, width: 33, vx: -105, vy: -120, spin: -4.4 },
  { frame: 6, x: 19, y: -35, width: 34, vx: 105, vy: -145, spin: 3.8 },
  { frame: 7, x: 4, y: -32, width: 39, vx: 64, vy: -160, spin: 3.2 },
  { frame: 8, x: -22, y: -5, width: 10, vx: -145, vy: -110, spin: -11 },
  { frame: 9, x: 25, y: -37, width: 8, vx: 158, vy: -95, spin: 9 },
  { frame: 10, x: 5, y: -25, width: 13, vx: -72, vy: -190, spin: -8 },
  { frame: 11, x: 12, y: -46, width: 8, vx: 125, vy: -150, spin: 10 },
].map(Object.freeze));

export function stageCaseFrame(prop, time, reducedMotion = false) {
  if (prop.hp > 0) return prop.hp === STAGE_RULES.propHp ? 0 : prop.hp > STAGE_RULES.propHp / 2 ? 1 : 2;
  if (reducedMotion || prop.brokenAt === null) return 15;
  const age = Math.max(0, time - prop.brokenAt);
  return age < 0.055 ? 3 : age < 0.9 ? 12 : 15;
}

export function caseDebrisAt(prop, time, reducedMotion = false) {
  const age = prop.brokenAt === null ? Infinity : Math.max(0, time - prop.brokenAt);
  if (prop.hp > 0 || reducedMotion || age < 0.055 || age >= 0.9) return [];
  const t = age - 0.055, gravity = 680;
  const direction = prop.hitFacing || 1;
  return CASE_DEBRIS.map(part => {
    const ground = -3;
    const firstImpact = (-part.vy + Math.sqrt(part.vy ** 2 + 2 * gravity * (ground - part.y))) / gravity;
    let remaining = t, y = part.y, velocity = part.vy, settled = false;
    for (let bounce = 0; bounce < 3; bounce++) {
      const impact = (-velocity + Math.sqrt(velocity ** 2 + 2 * gravity * (ground - y))) / gravity;
      if (remaining <= impact) { y += velocity * remaining + gravity * remaining * remaining / 2; break; }
      remaining -= impact;
      velocity = -(velocity + gravity * impact) * 0.26;
      y = ground;
      if (Math.abs(velocity) < 14 || bounce === 2) { settled = true; break; }
    }
    const travel = Math.min(t, firstImpact) + Math.max(0, t - firstImpact) * 0.2;
    return { frame: part.frame, width: part.width, x: prop.x + (part.x + part.vx * travel) * direction,
      y: prop.y + y, rotation: part.spin * Math.min(t, firstImpact + 0.08) * direction,
      opacity: Math.min(1, (0.9 - age) / 0.2), settled };
  });
}

export function speakerMotion(hazard, time, reducedMotion = false) {
  if (reducedMotion) return { excursion: 0, lamp: hazard.phase === 'cooldown' ? 0 : 1 };
  const progress = hazard.phase === 'warning' ? 1 - hazard.left / STAGE_RULES.warningSeconds : 0;
  const recovery = STAGE_RULES.cooldownSeconds - hazard.left;
  const amplitude = hazard.phase === 'active' ? 0.17 : hazard.phase === 'warning' ? 0.035 + progress * 0.075 :
    0.055 * Math.exp(-Math.max(0, recovery) * 8) + 0.012;
  return { excursion: Math.sin(time * Math.PI * 2 * (hazard.phase === 'active' ? 12 : 7)) * amplitude,
    lamp: hazard.phase === 'active' ? 1 : hazard.phase === 'warning' ? 0.55 + progress * 0.3 : 0 };
}

export function stageSpeakerFrame(hazard, time, reducedMotion = false) {
  if (hazard.phase === 'warning') {
    if (reducedMotion) return 7;
    return 4 + Math.min(3, Math.max(0, Math.floor((1 - hazard.left / STAGE_RULES.warningSeconds) * 4)));
  }
  if (hazard.phase === 'active') {
    if (reducedMotion) return 8;
    return 8 + Math.min(3, Math.max(0, Math.floor((1 - hazard.left / STAGE_RULES.activeSeconds) * 4)));
  }
  if (hazard.phase !== 'cooldown') throw new Error(`Unknown speaker art phase: ${hazard.phase}`);
  const recovery = STAGE_RULES.cooldownSeconds - hazard.left;
  if (!reducedMotion && recovery < 0.4) return 12 + Math.max(0, Math.min(3, Math.floor(recovery * 10)));
  return reducedMotion ? 0 : Math.floor(time * 6) % 4;
}

export class StageArt {
  constructor(createImage = () => new Image()) {
    this.bank = new SpriteBank(createImage, STAGE_ART_DATA);
  }

  load(signal) { return this.bank.load(signal); }

  release() {
    for (const image of this.bank.images.values()) image.src = '';
    this.bank.images.clear();
    this.bank = new SpriteBank(this.bank.createImage, STAGE_ART_DATA);
  }

  draw(ctx, id, frame, x, y, size) {
    if (!Number.isInteger(frame) || frame < 0 || frame > 15) throw new RangeError('Invalid stage sprite frame.');
    const data = STAGE_ART_DATA[id];
    if (!data) throw new RangeError(`Unknown stage artwork: ${id}`);
    const image = this.bank.get(id), scale = size / data.cell;
    ctx.drawImage(image, frame % 4 * data.cell, Math.floor(frame / 4) * data.cell, data.cell, data.cell,
      x - data.pivot[0] * scale, y - data.pivot[1] * scale, size, size);
  }

  drawCase(ctx, prop, time, reducedMotion) {
    const age = prop.hitAt === null ? Infinity : Math.max(0, time - prop.hitAt);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(prop.x, prop.y + 1, 31, 7, 0, 0, Math.PI * 2); ctx.fill();
    const recoil = !reducedMotion && age < 0.24 && prop.hp > 0;
    if (recoil) {
      const progress = age / 0.24, direction = prop.hitFacing || 1;
      ctx.translate(prop.x + Math.sin(progress * Math.PI * 3) * Math.exp(-progress * 3) * 7 * direction, prop.y);
      ctx.rotate(Math.sin(progress * Math.PI * 2) * Math.exp(-progress * 3) * 0.065 * direction);
      this.draw(ctx, 'road-case', stageCaseFrame(prop, time, reducedMotion), 0, 0, 96);
    } else {
      const frame = stageCaseFrame(prop, time, reducedMotion);
      const brokenAge = prop.brokenAt === null ? Infinity : time - prop.brokenAt;
      const settling = !reducedMotion && frame === 12 ? Math.max(0, (brokenAge - 0.7) / 0.2) : 0;
      ctx.globalAlpha *= 1 - settling;
      this.draw(ctx, 'road-case', frame, prop.x, prop.y, 96);
      if (settling > 0) {
        ctx.globalAlpha = settling;
        this.draw(ctx, 'road-case', 15, prop.x, prop.y, 96);
      }
    }
    ctx.restore();
    for (const part of caseDebrisAt(prop, time, reducedMotion)) this.drawFragment(ctx, part);
  }

  drawFragment(ctx, part) {
    const data = STAGE_ART_DATA['road-case'], [left, top, right, bottom] = data.frames[part.frame].contentBox;
    const width = right - left, height = bottom - top, scale = part.width / width;
    ctx.save(); ctx.translate(part.x, part.y); ctx.rotate(part.rotation); ctx.globalAlpha *= part.opacity;
    ctx.drawImage(this.bank.get('road-case'), part.frame % 4 * data.cell + left,
      Math.floor(part.frame / 4) * data.cell + top, width, height,
      -part.width / 2, -height * scale / 2, part.width, height * scale);
    ctx.restore();
  }

  drawSpeaker(ctx, hazard, time, reducedMotion) {
    const data = STAGE_ART_DATA.speaker, scale = 144 / data.cell;
    const base = hazard.y - STAGE_RULES.hazardHalfDepth - 4;
    const motion = speakerMotion(hazard, time, reducedMotion);
    this.draw(ctx, 'speaker', 0, hazard.x, base, 144);
    const frame = stageSpeakerFrame(hazard, time, reducedMotion);
    const cx = hazard.x + (74 - data.pivot[0]) * scale, cy = base + (82 - data.pivot[1]) * scale;
    const rx = 20 * scale, ry = 27 * scale;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    const sx = rx * (1 + motion.excursion), sy = ry * (1 + motion.excursion * 0.7);
    ctx.drawImage(this.bank.get('speaker'), frame % 4 * data.cell + 54,
      Math.floor(frame / 4) * data.cell + 55, 40, 54, cx - sx, cy - sy, sx * 2, sy * 2);
    ctx.restore();
    if (motion.lamp > 0) {
      ctx.save(); ctx.globalAlpha *= motion.lamp; ctx.fillStyle = '#ffc45c';
      ctx.beginPath(); ctx.ellipse(hazard.x - 12 * scale, base - 75 * scale, 2 * scale, 1.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
    }
  }

  drawHazardEnergy(ctx, hazard, reducedMotion) {
    if (hazard.phase !== 'active') return;
    const progress = 1 - hazard.left / STAGE_RULES.activeSeconds;
    ctx.save();
    ctx.beginPath();
    ctx.rect(hazard.x - STAGE_RULES.hazardHalfWidth, hazard.y - STAGE_RULES.hazardHalfDepth,
      STAGE_RULES.hazardHalfWidth * 2, STAGE_RULES.hazardHalfDepth * 2);
    ctx.clip(); ctx.strokeStyle = '#ffc45c'; ctx.lineWidth = 2; ctx.globalAlpha *= reducedMotion ? 0.3 : 0.5;
    ctx.beginPath();
    for (let index = 0; index < 3; index++) {
      const radius = reducedMotion ? 25 + index * 30 : 15 + progress * 60 + index * 28;
      ctx.moveTo(hazard.x + radius, hazard.y);
      ctx.ellipse(hazard.x, hazard.y, radius, radius * 0.3, 0, 0, Math.PI * 2);
    }
    ctx.stroke(); ctx.restore();
  }
}
