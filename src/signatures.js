export const SIGNATURE_DRINK_SECONDS = 0.6;
export const SIGNATURE_SIP_AT = 0.18;
export const SIGNATURE_LOWER_AT = 0.46;
export const SIGNATURE_COST = 100;

function defineSignature(spec) {
  return Object.freeze({ ...spec, cost: SIGNATURE_COST, protection: 0.16, guardBreak: 2.4,
    duration: SIGNATURE_DRINK_SECONDS + spec.attackDuration,
    activeAt: SIGNATURE_DRINK_SECONDS + spec.contacts[0].at,
    damage: spec.contacts[0].damage, force: spec.contacts[0].force,
    contacts: Object.freeze(spec.contacts.map((contact) => Object.freeze(contact))),
    poses: Object.freeze(spec.poses) });
}

export const SIGNATURES = Object.freeze({
  denim: defineSignature({ name: 'FEEDBACK FRENZY', shape: 'fan', reach: 210, lane: 90, attackDuration: 0.72,
    description: 'Medium-range forward fan. Broad knockback; misses behind you.',
    poses: ['guitar-sweep'], sound: [220, 0.22, 'sawtooth', 0.25, 70],
    contacts: [{ at: 0.14, damage: 58, force: 380, stun: 0.45 }] }),
  plaid: defineSignature({ name: 'BLAST BEAT', shape: 'line', reach: 115, lane: 45, attackDuration: 0.68,
    description: 'Three fast, short-lane strikes. Stay close to land every beat.',
    poses: ['stick-right', 'stick-left', 'double-stick'], sound: [150, 0.09, 'square', 0.18, 45],
    contacts: [{ at: 0.08, damage: 18, force: 20, stun: 0.22 },
      { at: 0.22, damage: 18, force: 20, stun: 0.22 }, { at: 0.36, damage: 18, force: 260, stun: 0.35 }] }),
  beard: defineSignature({ name: 'SUBSONIC DOOM', shape: 'radial', reach: 240, lane: 135, attackDuration: 1,
    description: 'Wide all-around bass slam. Low damage, huge push and long stun; slow recovery.',
    poses: ['bass-slam'], sound: [55, 0.45, 'sawtooth', 0.3, 28],
    contacts: [{ at: 0.28, damage: 36, force: 650, stun: 1.1 }] }),
  bandana: defineSignature({ name: 'WALL OF DEATH', shape: 'line', reach: 320, lane: 55, attackDuration: 1.1,
    description: 'Charged forward shockwave. Huge damage and reach; narrow lane and long vulnerable commitment.',
    poses: ['v-drive'], sound: [82, 0.32, 'sawtooth', 0.32, 32],
    contacts: [{ at: 0.42, damage: 92, force: 780, stun: 0.6 }] }),
});

export function signatureFor(id) {
  const spec = Object.hasOwn(SIGNATURES, id) ? SIGNATURES[id] : null;
  if (!spec) throw new RangeError(`Unknown signature hero: ${id}`);
  return spec;
}

export function signatureAction(actor, speed = 1) {
  if (!Number.isFinite(speed) || speed <= 0) throw new RangeError('Signature speed must be positive.');
  const spec = signatureFor(actor.id);
  const contacts = spec.contacts.map((contact) => ({ ...contact,
    at: SIGNATURE_DRINK_SECONDS + contact.at * speed, damage: Math.round(contact.damage * actor.power) }));
  return { move: 'special', signatureId: actor.id, elapsed: 0, facing: actor.facing,
    duration: SIGNATURE_DRINK_SECONDS + spec.attackDuration * speed, activeAt: contacts[0].at,
    damage: contacts[0].damage, contacts, nextContact: 0, resolved: false, sipped: false, speed };
}

export function signatureHits(spec, dx, dy, facing) {
  if (spec.shape === 'radial') return (dx / spec.reach) ** 2 + (dy / spec.lane) ** 2 <= 1 + 1e-9;
  const forward = dx * facing;
  if (forward < 0 || forward > spec.reach) return false;
  return Math.abs(dy) <= (spec.shape === 'fan' ? spec.lane * (0.5 + forward / spec.reach * 0.5) : spec.lane);
}

export function signatureVisual(action) {
  const spec = signatureFor(action.signatureId);
  if (action.elapsed < SIGNATURE_DRINK_SECONDS) {
    return { phase: 'drink', index: 0, frame: action.elapsed >= SIGNATURE_SIP_AT && action.elapsed < SIGNATURE_LOWER_AT ? 1 : 0, progress: action.elapsed / SIGNATURE_DRINK_SECONDS };
  }
  const contacts = action.contacts;
  const next = contacts.findIndex((contact) => contact.at > action.elapsed + 1e-9);
  const previous = next < 0 ? contacts.length - 1 : next - 1;
  if (previous >= 0 && action.elapsed <= contacts[previous].at + 0.075 * action.speed) {
    return { phase: 'contact', index: previous, progress: 0 };
  }
  if (next >= 0) return { phase: 'anticipation', index: next, progress: 0 };
  return { phase: 'recovery', index: spec.contacts.length - 1,
    progress: Math.min(1, (action.elapsed - contacts.at(-1).at) / (action.duration - contacts.at(-1).at)) };
}
