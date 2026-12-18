import { validControls, defaultControls } from './bindings.js';
import { IMPACT_LEVELS } from './impact.js';

export const IMPACT_SAVE_KEY = 'drunkard-impact-v1';
export function loadImpactLevel(storage, warn) {
  try {
    const raw = storage.getItem(IMPACT_SAVE_KEY);
    if (raw === null) return 'normal';
    const value = JSON.parse(raw);
    if (value?.version !== 1 || typeof value.level !== 'string' || !Object.hasOwn(IMPACT_LEVELS, value.level)) throw new Error('Unsupported or invalid impact preference');
    return value.level;
  } catch (error) {
    warn(`Cannot load impact feedback: ${error.message}. Using Normal for this session.`);
    return 'normal';
  }
}
export function writeImpactLevel(storage, level, warn) {
  if (typeof level !== 'string' || !Object.hasOwn(IMPACT_LEVELS, level)) throw new TypeError('Refusing to store invalid impact strength.');
  try {
    storage.setItem(IMPACT_SAVE_KEY, JSON.stringify({ version: 1, level }));
    return true;
  } catch (error) {
    warn(`Cannot save impact feedback: ${error.message}. This session still works.`);
    return false;
  }
}

export const SAVE_KEY = 'drunkard-save-v1';
export const DEFAULT_SAVE = { version: 1, best: 0, master: 0.65, music: 0.45, effects: 0.7, muted: false, reducedMotion: false };

export function validSave(value) {
  return value !== null && typeof value === 'object' && value.version === 1 &&
    Number.isSafeInteger(value.best) && value.best >= 0 &&
    ['master', 'music', 'effects'].every((key) => Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= 1) &&
    typeof value.muted === 'boolean' && typeof value.reducedMotion === 'boolean';
}

export function loadSave(storage, warn) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (raw === null) return { ...DEFAULT_SAVE };
    const value = JSON.parse(raw);
    if (!validSave(value)) throw new Error('Unsupported or invalid save schema');
    return { ...DEFAULT_SAVE, ...value };
  } catch (error) {
    warn(`Cannot load saved preferences: ${error.message}. Using session defaults.`);
    return { ...DEFAULT_SAVE };
  }
}

export function writeSave(storage, value, warn) {
  if (!validSave(value)) throw new TypeError('Refusing to store invalid save data.');
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(value));
    return true;
  } catch (error) {
    warn(`Cannot save progress: ${error.message}. This session still works.`);
    return false;
  }

}

export const COOP_BEST_KEY = 'drunkard-coop-best-v1';
export const CONTROLS_KEY = 'drunkard-controls-v1';
export function loadControls(storage, warn) {
  try {
    const raw = storage.getItem(CONTROLS_KEY);
    if (raw === null) return defaultControls();
    const value = JSON.parse(raw);
    if (!validControls(value)) throw new Error('Unsupported, conflicting or invalid controls schema');
    return value;
  } catch (error) {
    warn(`Cannot load controls: ${error.message}. Using session defaults.`);
    return defaultControls();
  }
}
export function writeControls(storage, value, warn) {
  if (!validControls(value)) throw new TypeError('Refusing to store invalid or conflicting controls.');
  try {
    storage.setItem(CONTROLS_KEY, JSON.stringify(value));
    return true;
  } catch (error) {
    warn(`Cannot save controls: ${error.message}. This session still works.`);
    return false;
  }
}
export function loadCoopBest(storage, warn) {
  try {
    const raw = storage.getItem(COOP_BEST_KEY);
    if (raw === null) return 0;
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Number.isSafeInteger(value.best) || value.best < 0) throw new Error('Invalid co-op score schema');
    return value.best;
  } catch (error) {
    warn(`Cannot load co-op best: ${error.message}. Using a session score.`);
    return 0;
  }
}

export function writeCoopBest(storage, best, warn) {
  if (!Number.isSafeInteger(best) || best < 0) throw new TypeError('Invalid co-op best score.');
  try {
    storage.setItem(COOP_BEST_KEY, JSON.stringify({ version: 1, best }));
    return true;
  } catch (error) {
    warn(`Cannot save co-op best: ${error.message}. This session still works.`);
    return false;
  }
}
