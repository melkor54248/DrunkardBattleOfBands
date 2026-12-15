import { SPRITE_DATA } from './sprite-data.js';
import { VILLAIN_DATA } from './villain-data.js';
import { animationState, MOVES, sampleAnimation } from './animation.js';

export class SpriteBank {
  constructor(createImage = () => new Image(), registry = SPRITE_DATA) {
    this.createImage = createImage;
    this.registry = registry;
    this.images = new Map();
    this.state = 'idle';
    this.loading = null;
  }

  load() {
    if (this.loading) return this.loading;
    this.state = 'loading';
    this.loading = Promise.all(Object.entries(this.registry).map(([id, data]) => new Promise((resolve, reject) => {
      const image = this.createImage();
      image.decoding = 'async';
      image.onload = () => {
        if (image.naturalWidth !== data.cell * data.columns || image.naturalHeight !== data.cell * data.rows) {
          reject(new Error(`Invalid sprite atlas dimensions for ${id}.`));
          return;
        }
        this.images.set(id, image);
        resolve();
      };
      image.onerror = () => reject(new Error(`Cannot load generated artwork for ${id} (${id}-sprites.png).`));
      image.src = data.url;
    }))).then(() => { this.state = 'ready'; }).catch((error) => {
      this.state = 'error';
      throw error;
    });
    return this.loading;
  }

  get(id) {
    if (this.state !== 'ready' || !this.images.has(id)) throw new Error(`Sprite atlas is not ready for ${id}.`);
    return this.images.get(id);
  }
}

export const heroSprites = new SpriteBank();
export const villainSprites = new SpriteBank(() => new Image(), VILLAIN_DATA);
export const VILLAIN_ROLES = {
  grunt: { label: 'GRUNT', width: 1 },
  rusher: { label: 'RUSHER', width: 0.9 },
  bruiser: { label: 'BRUISER', width: 1.12 },
  boss: { label: 'BOSS', width: 1.06 },
};

export function villainSpriteId(actor) {
  if (!Object.hasOwn(VILLAIN_ROLES, actor.kind)) throw new Error(`Unknown villain role: ${actor.kind}`);
  if (actor.kind === 'boss') return 'velvet-king';
  const key = { DISCO: 'disco', 'SYNTH-POP': 'synth', EDM: 'edm', 'GREEK POP': 'greek-pop' }[actor.genre];
  if (!key || !VILLAIN_DATA[key]) throw new Error(`Unknown villain genre: ${actor.genre}`);
  return key;
}

export function selectVillainFrame(actor, time = 0) {
  if (!Object.hasOwn(VILLAIN_ROLES, actor.kind)) throw new Error(`Unknown villain role: ${actor.kind}`);
  if (actor.dead || actor.hp <= 0) return (actor.deathTime || 0) < 0.1 ? 10 : 11;
  if (actor.stun > 0) return 10;
  const heavy = actor.kind === 'bruiser' || actor.kind === 'boss';
  if (actor.windupLeft > 0) return heavy ? 8 : 6;
  if (actor.recovery > 0) return heavy ? 9 : 7;
  if (actor.moving) {
    const phase = ((actor.walkPhase || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return [4, 2, 5, 3][Math.min(3, Math.floor(phase / (Math.PI * 2) * 4))];
  }
  const rate = { grunt: 2.5, rusher: 3.4, bruiser: 1.8, boss: 1.6 }[actor.kind];
  if (!rate) throw new Error(`Unknown villain animation role: ${actor.kind}`);
  return Math.floor(time * rate) % 2;
}

export function selectSpriteFrame(actor, time = 0) {
  const state = animationState(actor);
  if (state === 'knockdown') return (actor.deathTime || 0) < 0.1 ? 14 : 15;
  if (state === 'hurt') return 14;
  if (state === 'dodge' || actor.landing > 0) return 13;
  if (actor.action) {
    const action = actor.action, timing = MOVES[action.move];
    if (!timing) throw new Error(`No sprite animation for move ${action.move}.`);
    const contact = action.activeAt ?? timing.activeAt * action.duration / timing.duration;
    const anticipation = { jab: 6, cross: 6, kick: 12, heavy: 10, special: 10 }[action.move];
    const impact = { jab: 7, cross: 8, kick: 9, heavy: 11, special: 11 }[action.move];
    if (action.elapsed + 1e-9 < contact) return anticipation;
    if (action.elapsed < action.duration * 0.82) return impact;
    return action.move === 'heavy' || action.move === 'special' ? 11 : 0;
  }
  if (state === 'jump') return 12;
  if (state === 'walk') {
    const phase = ((actor.walkPhase || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return [4, 2, 5, 3][Math.min(3, Math.floor(phase / (Math.PI * 2) * 4))];
  }
  return Math.floor(time * 2.5) % 2;
}

export function drawHeroSprite(ctx, actor, time, scale = 1, portrait = false) {
  const data = SPRITE_DATA[actor.id];
  if (!data) throw new Error(`Unknown generated hero: ${actor.id}`);
  const image = heroSprites.get(actor.id);
  const index = selectSpriteFrame(actor, time);
  return paintSprite(ctx, actor, data, image, index, time, scale, portrait);
}

export function drawVillainSprite(ctx, actor, time, scale = 1) {
  const id = villainSpriteId(actor);
  return paintSprite(ctx, actor, VILLAIN_DATA[id], villainSprites.get(id), selectVillainFrame(actor, time),
    time, scale, false, VILLAIN_ROLES[actor.kind].width);
}

function paintSprite(ctx, actor, data, image, index, time, scale, portrait, widthScale = 1) {
  const pose = sampleAnimation(actor, time);
  const box = data.frames[index].contentBox;
  let x = actor.x, y = actor.y - pose.jumpHeight;
  if (portrait) {
    scale = Math.min(1.05, 238 / (box[2] - box[0]), 260 / (box[3] - box[1] + Math.min(pose.jumpHeight, 40)));
    x = 130 - ((box[0] + box[2]) / 2 - data.pivot[0]) * scale;
    y = 286 - Math.min(pose.jumpHeight, 40);
  }
  ctx.save();
  ctx.globalAlpha *= pose.alpha;
  ctx.translate(x, y);
  ctx.scale(scale * (actor.facing || 1) * widthScale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, index % data.columns * data.cell, Math.floor(index / data.columns) * data.cell,
    data.cell, data.cell, -data.pivot[0], -data.pivot[1], data.cell, data.cell);
  ctx.restore();
  return index;
}
