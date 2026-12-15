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
