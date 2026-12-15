import { SPRITE_DATA } from './sprite-data.js';
import { animationState, MOVES, sampleAnimation } from './animation.js';

export class HeroSpriteBank {
  constructor(createImage = () => new Image()) {
    this.createImage = createImage;
    this.images = new Map();
    this.state = 'idle';
    this.loading = null;
  }

  load() {
    if (this.loading) return this.loading;
    this.state = 'loading';
    this.loading = Promise.all(Object.entries(SPRITE_DATA).map(([id, data]) => new Promise((resolve, reject) => {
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

export const heroSprites = new HeroSpriteBank();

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
  ctx.scale(scale * (actor.facing || 1), scale);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, index % data.columns * data.cell, Math.floor(index / data.columns) * data.cell,
    data.cell, data.cell, -data.pivot[0], -data.pivot[1], data.cell, data.cell);
  ctx.restore();
  return index;
}
