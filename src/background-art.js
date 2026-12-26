import { BACKGROUND_ART_DATA } from './background-art-data.js';

export const BACKGROUND_ART_BYTES = 1480 * 720 * 4;

export class BackgroundArt {
  constructor(createImage = () => new Image()) {
    this.createImage = createImage;
    this.image = null;
    this.key = null;
    this.pending = null;
    this.state = 'idle';
  }

  load(arena, area) {
    const key = `${arena}:${area}`, data = BACKGROUND_ART_DATA[key];
    if (!data) return Promise.reject(new RangeError(`Unknown background room: ${key}.`));
    if (this.key === key && this.state === 'ready') return Promise.resolve();
    if (this.pending?.key === key) return this.pending.promise;
    this.release();
    this.state = 'loading';
    const image = this.createImage();
    let resolve, reject;
    const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
    const pending = { key, image, promise, reject };
    this.pending = pending;
    const finish = (error = null) => {
      if (this.pending !== pending) return;
      image.onload = image.onerror = null;
      this.pending = null;
      if (error) {
        image.src = '';
        this.state = 'error';
        reject(error);
      } else {
        this.image = image;
        this.key = key;
        this.state = 'ready';
        resolve();
      }
    };
    image.decoding = 'async';
    image.onload = () => {
      if (image.naturalWidth !== data.width || image.naturalHeight !== data.height) {
        finish(new Error(`Invalid background dimensions for ${key}; expected ${data.width}x${data.height}.`));
      } else finish();
    };
    image.onerror = () => finish(new Error(`Cannot load illustrated background for ${key} (${data.name}).`));
    try { image.src = data.url; }
    catch (error) { finish(error); }
    return promise;
  }

  release() {
    if (this.pending) {
      const pending = this.pending;
      this.pending = null;
      pending.image.onload = pending.image.onerror = null;
      pending.image.src = '';
      pending.reject(new Error('Background artwork load cancelled.'));
    }
    if (this.image) this.image.src = '';
    this.image = null;
    this.key = null;
    this.state = 'idle';
  }

  get(arena, area) {
    if (this.state !== 'ready' || this.key !== `${arena}:${area}` || !this.image) {
      throw new Error(`Background artwork is not ready for ${arena}:${area}.`);
    }
    return this.image;
  }
}
