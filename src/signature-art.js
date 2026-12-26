import { SIGNATURE_DRINK_SECONDS, signatureVisual } from './signatures.js';

export function signatureSpriteFrame(action) {
  if (action.elapsed < SIGNATURE_DRINK_SECONDS) return null;
  const visual = signatureVisual(action);
  if (visual.phase === 'recovery' && visual.progress >= 0.9) return null;
  if (action.signatureId === 'plaid') {
    if (visual.phase === 'recovery' && visual.progress >= 0.55) return null;
    if (visual.phase === 'anticipation') return visual.index * 2;
    return visual.index * 2 + 1;
  }
  return visual.phase === 'anticipation' ? 0 : visual.phase === 'contact' ? 1 :
    visual.progress < 0.55 ? 2 : 3;
}
