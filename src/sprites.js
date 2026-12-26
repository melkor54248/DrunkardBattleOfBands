import { SPRITE_DATA } from './sprite-data.js';
import { VILLAIN_DATA } from './villain-data.js';
import { ASSIST_DATA } from './assist-data.js';
import { DRINK_DATA } from './drink-data.js';
import { SIGNATURE_ART_DATA } from './signature-art-data.js';
import { signatureSpriteFrame } from './signature-art.js';
import { signatureVisual } from './signatures.js';
import { animationState, MOVES, sampleAnimation } from './animation.js';
import { sampleGuest } from './assists.js';
import { areaRoles } from './config.js';

export class SpriteBank {
  constructor(createImage = () => new Image(), registry = SPRITE_DATA) {
    this.createImage = createImage;
    this.registry = registry;
    this.images = new Map();
    this.state = 'idle';
    this.loading = null;
  }

  load(signal) {
    if (this.loading) return this.loading;
    if (signal?.aborted) return Promise.reject(signal.reason);
    this.state = 'loading';
    this.loading = Promise.all(Object.entries(this.registry).map(([id, data]) => new Promise((resolve, reject) => {
      const image = this.createImage();
      const cleanup = () => {
        signal?.removeEventListener('abort', cancel);
        image.onload = null;
        image.onerror = null;
      };
      const cancel = () => {
        cleanup();
        image.src = '';
        reject(signal.reason);
      };
      image.decoding = 'async';
      image.onload = () => {
        cleanup();
        if (image.naturalWidth !== (data.cellWidth ?? data.cell) * data.columns || image.naturalHeight !== data.cell * data.rows) {
          image.src = '';
          reject(new Error(`Invalid sprite atlas dimensions for ${id}.`));
          return;
        }
        this.images.set(id, image);
        resolve();
      };
      image.onerror = () => {
        cleanup();
        image.src = '';
        const filename = data.url.startsWith('data:') ? id : data.url.split('/').pop();
        reject(new Error(`Cannot load generated artwork for ${id} (${filename}).`));
      };
      signal?.addEventListener('abort', cancel, { once: true });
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
export const drinkSprites = new SpriteBank(() => new Image(), DRINK_DATA);
export let signatureSprites = new SpriteBank(() => new Image(), SIGNATURE_ART_DATA);
let signatureArtController = new AbortController();
export function loadSignatureSprites() {
  if (signatureSprites.state === 'error') releaseSignatureSprites();
  return signatureSprites.load(signatureArtController.signal);
}
export function releaseSignatureSprites() {
  signatureArtController.abort(new Error('Signature artwork load cancelled.'));
  for (const image of signatureSprites.images.values()) image.src = '';
  signatureSprites.images.clear();
  signatureSprites = new SpriteBank(() => new Image(), SIGNATURE_ART_DATA);
  signatureArtController = new AbortController();
}
export let assistSprites = new SpriteBank(() => new Image(), ASSIST_DATA);
let assistArtController = new AbortController();

export function loadAssistSprites(id = null) {
  if (id !== null) {
    if (!Object.hasOwn(ASSIST_DATA, id)) throw new RangeError(`Unknown guest artwork: ${id}`);
    if (assistSprites.state === 'ready' && assistSprites.images.has(id) && assistSprites.images.size === 1) return Promise.resolve();
    releaseAssistSprites();
    assistSprites = new SpriteBank(() => new Image(), { [id]: ASSIST_DATA[id] });
  }
  return assistSprites.load(assistArtController.signal);
}

export function releaseAssistSprites() {
  assistArtController.abort(new Error('Guest artwork load cancelled.'));
  for (const image of assistSprites.images.values()) image.src = '';
  assistSprites.images.clear();
  assistSprites = new SpriteBank(() => new Image(), ASSIST_DATA);
  assistArtController = new AbortController();
}

export function drawAssistSprite(ctx, guest, scale = 1, reducedMotion = false) {
  const data = ASSIST_DATA[guest.id];
  if (!data) throw new Error(`Unknown guest sprite: ${guest.id}`);
  const pose = sampleGuest(guest);
  const y = guest.y - (reducedMotion ? Math.min(20, pose.hop) : pose.hop);
  ctx.save();
  if (!reducedMotion && pose.rotation) {
    ctx.translate(guest.x, y - 112);
    ctx.rotate(pose.rotation);
    ctx.translate(-guest.x, -y + 112);
  }
  const frame = paintSprite(ctx, { ...guest, y }, data, assistSprites.get(guest.id),
    pose.frame, guest.elapsed, scale * 320 / data.cell, false);
  ctx.restore();
  return frame;
}
export const VILLAIN_CAST = {
  DISCO: { grunt: 'disco', rusher: 'disco-rusher', bruiser: 'disco-bruiser', guard: 'disco-guard', flanker: 'disco-flanker', miniboss: 'disco-miniboss', boss: 'disco-boss' },
  'SYNTH-POP': { grunt: 'synth', rusher: 'synth-rusher', bruiser: 'synth-bruiser', guard: 'synth-guard', flanker: 'synth-flanker', miniboss: 'synth-miniboss', boss: 'synth-boss' },
  EDM: { grunt: 'edm', rusher: 'edm-rusher', bruiser: 'edm-bruiser', guard: 'edm-guard', flanker: 'edm-flanker', miniboss: 'edm-miniboss', boss: 'edm-boss' },
  'GREEK POP': { grunt: 'greek-pop', rusher: 'greek-pop-rusher', bruiser: 'greek-pop-bruiser', guard: 'greek-pop-guard', flanker: 'greek-pop-flanker', miniboss: 'greek-pop-miniboss', boss: 'velvet-king' },
};
export const VILLAIN_NAMES = {
  disco: 'MIRRORBALL', 'disco-rusher': 'STARLIGHT', 'disco-bruiser': 'GOLD STANDARD',
  synth: 'VELVET SIGNAL', 'synth-rusher': 'STATIC', 'synth-bruiser': 'CHROME',
  edm: 'DROP UNIT', 'edm-rusher': 'GLITCH', 'edm-bruiser': 'BASSWALL',
  'greek-pop': 'VELVET ENCORE', 'greek-pop-rusher': 'SPOTLIGHT', 'greek-pop-bruiser': 'VELVET ROPE',
  'velvet-king': 'THE VELVET KING',
  'disco-guard': 'GROOVE GUARD', 'disco-flanker': 'SPOTLIGHT FLANKER', 'disco-miniboss': 'PLATFORM TITAN', 'disco-boss': 'MIRRORBALL MONARCH',
  'synth-guard': 'ECHO DUELIST', 'synth-flanker': 'PULSE STRIKER', 'synth-miniboss': 'PRISM SENTINEL', 'synth-boss': 'NEON REGENT',
  'edm-guard': 'SUBWOOFER GUARD', 'edm-flanker': 'DROP DASHER', 'edm-miniboss': 'STACKBREAKER', 'edm-boss': 'CIRCUIT SOVEREIGN',
  'greek-pop-guard': 'ENCORE DUELIST', 'greek-pop-flanker': 'VELVET FLANKER', 'greek-pop-miniboss': 'GOLDEN MAESTRO',
};

export function villainIdsForGenre(genre, area = 0) {
  if (!Object.hasOwn(VILLAIN_CAST, genre)) throw new Error(`Unknown villain genre: ${genre}`);
  return areaRoles(genre, area).map((role) => VILLAIN_CAST[genre][role]);
}

export class ArenaSpriteBank {
  constructor(createImage = () => new Image()) {
    this.createImage = createImage;
    this.current = null;
    this.pending = null;
    this.genre = null;
    this.area = null;
    this.state = 'idle';
  }

  load(genre = 'DISCO', area = 0) {
    const ids = villainIdsForGenre(genre, area);
    if (this.pending?.genre === genre && this.pending.area === area) return this.pending.promise;
    this.cancel();
    if (this.genre === genre && this.area === area && this.current?.state === 'ready') {
      this.state = 'ready';
      return Promise.resolve();
    }
    const registry = Object.fromEntries(ids.map((id) => {
      if (!VILLAIN_DATA[id]) throw new Error(`Missing villain design: ${id}`);
      return [id, VILLAIN_DATA[id]];
    }));
    const bank = new SpriteBank(this.createImage, registry);
    const controller = new AbortController();
    const pending = { genre, area, bank, controller, promise: null };
    this.pending = pending;
    this.state = 'loading';
    pending.promise = bank.load(controller.signal).then(() => {
      if (this.pending !== pending) throw new Error('Obsolete villain load completed.');
      const previous = this.current;
      this.current = bank;
      this.genre = genre;
      this.area = area;
      this.pending = null;
      this.state = 'ready';
      if (previous) {
        for (const image of previous.images.values()) image.src = '';
        previous.images.clear();
      }
    }).catch((error) => {
      if (this.pending === pending) {
        this.pending = null;
        this.state = 'error';
        controller.abort(error);
      }
      for (const image of bank.images.values()) image.src = '';
      bank.images.clear();
      throw error;
    });
    return pending.promise;
  }

  cancel() {
    if (!this.pending) return;
    const pending = this.pending;
    this.pending = null;
    this.state = this.current ? 'ready' : 'idle';
    pending.controller.abort(new Error('Villain load cancelled.'));
    for (const image of pending.bank.images.values()) image.src = '';
    pending.bank.images.clear();
  }

  get(id) {
    if (!this.current) throw new Error(`Villain artwork is not ready for ${id}.`);
    return this.current.get(id);
  }
}

export const villainSprites = new ArenaSpriteBank();
export const VILLAIN_ROLES = {
  grunt: { label: 'GRUNT', width: 1 },
  rusher: { label: 'RUSHER', width: 0.9 },
  bruiser: { label: 'BRUISER', width: 1.12 },
  guard: { label: 'GUARD', width: 1 },
  flanker: { label: 'FLANKER', width: 0.94 },
  miniboss: { label: 'MINI-BOSS', width: 1.08 },
  boss: { label: 'BOSS', width: 1.06 },
};

export function villainSpriteId(actor) {
  if (!Object.hasOwn(VILLAIN_ROLES, actor.kind)) throw new Error(`Unknown villain role: ${actor.kind}`);
  if (!Object.hasOwn(VILLAIN_CAST, actor.genre)) throw new Error(`Unknown villain genre: ${actor.genre}`);
  const key = VILLAIN_CAST[actor.genre][actor.kind];
  if (!key || !VILLAIN_DATA[key]) throw new Error(`Unknown villain genre: ${actor.genre}`);
  return key;
}

export function selectVillainFrame(actor, time = 0) {
  if (!Object.hasOwn(VILLAIN_ROLES, actor.kind)) throw new Error(`Unknown villain role: ${actor.kind}`);
  if (actor.dead || actor.hp <= 0) return (actor.deathTime || 0) < 0.1 ? 10 : 11;
  if (actor.stun > 0) return 10;
  const heavy = ['bruiser', 'miniboss', 'boss'].includes(actor.kind);
  if (actor.windupLeft > 0) return heavy ? 8 : 6;
  if (actor.recovery > 0 || actor.dashLeft > 0) return heavy ? 9 : 7;
  if (actor.moving) {
    const phase = ((actor.walkPhase || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return [4, 2, 5, 3][Math.min(3, Math.floor(phase / (Math.PI * 2) * 4))];
  }
  const rate = { grunt: 2.5, rusher: 3.4, bruiser: 1.8, guard: 2, flanker: 3.6, miniboss: 1.8, boss: 1.6 }[actor.kind];
  if (!rate) throw new Error(`Unknown villain animation role: ${actor.kind}`);
  return Math.floor(time * rate) % 2;
}

export function selectSpriteFrame(actor, time = 0) {
  const state = animationState(actor);
  if (state === 'knockdown') return (actor.deathTime || 0) < 0.1 ? 14 : 15;
  if (state === 'hurt') return 14;
  if (state === 'dodge' || actor.landing > 0) return 13;
  if (state === 'drink') return signatureVisual(actor.action).frame;
  if (actor.action) {
    const action = actor.action, timing = MOVES[action.move];
    if (action.signatureId) {
      return signatureSpriteFrame(action) ?? 0;
    }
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
  const state = animationState(actor);
  const drinking = state === 'drink';
  const signatureFrame = state === 'special' && !actor.landing && actor.action?.signatureId ?
    signatureSpriteFrame(actor.action) : null;
  if (signatureFrame !== null) {
    const data = SIGNATURE_ART_DATA[actor.id];
    if (!data) throw new Error(`Unknown signature artwork: ${actor.id}`);
    return paintSprite(ctx, actor, data, signatureSprites.get(actor.id), signatureFrame, time,
      scale * data.drawScale, portrait);
  }
  const data = (drinking ? DRINK_DATA : SPRITE_DATA)[actor.id];
  if (!data) throw new Error(`Unknown generated hero: ${actor.id}`);
  const image = (drinking ? drinkSprites : heroSprites).get(actor.id);
  const index = selectSpriteFrame(actor, time);
  return paintSprite(ctx, actor, data, image, index, time, scale * (data.drawScale || 1), portrait);
}

export function drawVillainSprite(ctx, actor, time, scale = 1) {
  const id = villainSpriteId(actor);
  return paintSprite(ctx, actor, VILLAIN_DATA[id], villainSprites.get(id), selectVillainFrame(actor, time),
    time, scale * 320 / VILLAIN_DATA[id].cell, false, VILLAIN_ROLES[actor.kind].width);
}

function paintSprite(ctx, actor, data, image, index, time, scale, portrait, widthScale = 1) {
  const pose = sampleAnimation(actor, time);
  const box = data.frames[index].contentBox;
  let x = actor.x, y = actor.y - pose.jumpHeight;
  if (portrait) {
    scale = Math.min(1.05 * (data.drawScale || 1), 238 / (box[2] - box[0]), 260 / (box[3] - box[1] + Math.min(pose.jumpHeight, 40)));
    x = 130 - ((box[0] + box[2]) / 2 - data.pivot[0]) * scale;
    y = 286 - Math.min(pose.jumpHeight, 40);
  }
  ctx.save();
  ctx.globalAlpha *= pose.alpha;
  ctx.translate(x, y);
  ctx.scale(scale * (actor.facing || 1) * widthScale, scale);
  ctx.imageSmoothingEnabled = true;
  const cellWidth = data.cellWidth ?? data.cell;
  ctx.drawImage(image, index % data.columns * cellWidth, Math.floor(index / data.columns) * data.cell,
    cellWidth, data.cell, -data.pivot[0], -data.pivot[1], cellWidth, data.cell);
  ctx.restore();
  return index;
}
