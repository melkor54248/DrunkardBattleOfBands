import { clamp } from './config.js';
import { SIGNATURES, SIGNATURE_DRINK_SECONDS, signatureFor, signatureAction, signatureVisual } from './signatures.js';

export const MOVES = {
  jab: { duration: 0.24, activeAt: 0.05, damage: 16, reach: 105, lane: 44, force: 150 },
  cross: { duration: 0.26, activeAt: 0.05, damage: 16, reach: 105, lane: 44, force: 180 },
  kick: { duration: 0.34, activeAt: 0.07, damage: 28, reach: 120, lane: 44, force: 430 },
  heavy: { duration: 0.58, activeAt: 0.14, damage: 34, reach: 135, lane: 58, force: 430 },
  special: SIGNATURES.denim,
};
export const GUITAR_TILT = 0.62;
export const SHOULDERS = Object.freeze({
  back: Object.freeze([-28, -163]),
  front: Object.freeze([28, -163]),
});

const STANCE = {
  lean: -0.035, hipY: 0, headTilt: 0, backFootX: -26, backFootY: -5,
  frontFootX: 28, frontFootY: -5, backHandX: 40, backHandY: -159,
  frontHandX: 15, frontHandY: -107, guitarX: 6, guitarY: -113,
  guitarAngle: -0.1, trail: 0, stretch: 1,
};

const FRAMES = {
  'guitar-sweep': [
    { lean: -0.2, frontHandX: -35, frontHandY: -145, backHandX: -52, backHandY: -158, guitarAngle: -2.9 },
    { lean: 0.24, frontHandX: 110, frontHandY: -140, backHandX: 88, backHandY: -148, guitarAngle: 0.05, trail: 1 },
    { lean: 0.16, frontHandX: 70, frontHandY: -85, guitarAngle: 0.65, trail: 0.4 },
  ],
  'stick-right': [
    { lean: -0.12, frontHandX: 0, frontHandY: -210, backHandX: 40, backHandY: -140 },
    { lean: 0.18, frontHandX: 105, frontHandY: -158, backHandX: 0, backHandY: -160, trail: 1 },
    { lean: 0.06, frontHandX: 68, frontHandY: -162, trail: 0.4 },
  ],
  'stick-left': [
    { lean: -0.16, backHandX: -30, backHandY: -180, frontHandX: 15, frontHandY: -115 },
    { lean: 0.22, backHandX: 105, backHandY: -150, frontHandX: 0, frontHandY: -155, trail: 1 },
    { lean: 0.1, backHandX: 75, backHandY: -160, trail: 0.4 },
  ],
  'double-stick': [
    { lean: -0.08, frontHandX: 25, frontHandY: -225, backHandX: -15, backHandY: -225 },
    { lean: 0.28, hipY: 10, frontHandX: 92, frontHandY: -80, backHandX: 65, backHandY: -83, trail: 1 },
    { lean: 0.18, hipY: 5, frontHandX: 65, frontHandY: -104, backHandX: 38, backHandY: -110, trail: 0.4 },
  ],
  'bass-slam': [
    { lean: -0.14, frontHandX: 40, frontHandY: -250, backHandX: -30, backHandY: -230, guitarY: -225, guitarAngle: -0.4 },
    { lean: 0.32, hipY: 20, frontHandX: 75, frontHandY: -45, backHandX: 42, backHandY: -67, guitarY: -50, guitarAngle: -0.7, trail: 1 },
    { lean: 0.22, hipY: 12, frontHandX: 55, frontHandY: -60, guitarAngle: -0.4, trail: 0.5 },
  ],
  'v-drive': [
    { lean: -0.25, frontHandX: -25, frontHandY: -160, backHandX: -45, backHandY: -170, guitarAngle: -3 },
    { lean: 0.38, hipY: 8, frontHandX: 135, frontHandY: -152, backHandX: 105, backHandY: -160, guitarAngle: 0, trail: 1 },
    { lean: 0.25, frontHandX: 92, frontHandY: -100, guitarAngle: 0.8, trail: 0.5 },
  ],
  jab: [
    { lean: -0.09, frontHandX: 15, frontHandY: -146 },
    { lean: 0.16, frontHandX: 95, frontHandY: -157, backHandX: -12, backHandY: -148, trail: 1 },
    { lean: 0.1, frontHandX: 88, frontHandY: -154, trail: 0.5 },
  ],
  cross: [
    { lean: -0.15, backHandX: -34, backHandY: -152, frontHandX: 30, frontHandY: -153 },
    { lean: 0.22, backHandX: 47, backHandY: -150, frontHandX: 12, frontHandY: -125, guitarAngle: 0.3, trail: 1 },
    { lean: 0.16, backHandX: 40, backHandY: -151, trail: 0.5 },
  ],
  kick: [
    { lean: -0.17, frontFootX: 18, frontFootY: -50, frontHandY: -157 },
    { lean: -0.24, frontFootX: 109, frontFootY: -109, frontHandX: 9, frontHandY: -151, guitarX: -12, trail: 1 },
    { lean: -0.2, frontFootX: 91, frontFootY: -100, hipY: -3, trail: 0.6 },
  ],
  heavy: [
    { lean: -0.14, frontHandX: 9, frontHandY: -222, backHandX: -18, backHandY: -194, guitarX: 18, guitarY: -202, guitarAngle: -1.7 },
    { lean: 0.28, hipY: 5, frontHandX: 80, frontHandY: -112, backHandX: 36, backHandY: -135, guitarX: 18, guitarY: -120, guitarAngle: 0.8, trail: 1 },
    { lean: 0.22, hipY: 6, frontHandX: 73, frontHandY: -103, guitarX: 20, guitarY: -124, guitarAngle: 0.9, trail: 0.6 },
  ],
  special: [
    { lean: -0.1, hipY: 7, frontHandX: 14, frontHandY: -154, guitarAngle: -0.8 },
    { lean: 0, hipY: -6, frontHandX: 79, frontHandY: -173, backHandX: -63, backHandY: -168, guitarX: 43, guitarY: -153, guitarAngle: 1.4, trail: 1 },
    { lean: 0.07, hipY: -3, frontHandX: 67, frontHandY: -168, backHandX: -53, backHandY: -161, guitarAngle: 1.6, trail: 0.8 },
  ],
};

function interpolatePose(a, b, t) {
  const result = {};
  for (const key of Object.keys(STANCE)) {
    result[key] = (a[key] ?? STANCE[key]) + ((b[key] ?? STANCE[key]) - (a[key] ?? STANCE[key])) * t;
  }
  return result;
}

export function animationState(actor) {
  if (actor.dead || actor.hp <= 0) return 'knockdown';
  if (actor.stun > 0) return 'hurt';
  if (actor.dodge > 0) return 'dodge';
  if (actor.action?.signatureId && actor.action.elapsed < SIGNATURE_DRINK_SECONDS) return 'drink';
  if (actor.action) return actor.action.move;
  if (actor.windupLeft > 0) return 'windup';
  if (actor.recovery > 0) return 'enemy-strike';
  if (actor.jump > 0) return 'jump';
  return actor.moving ? 'walk' : 'idle';
}

export function sampleAnimation(actor, time = 0, still = false) {
  const state = still ? 'idle' : animationState(actor);
  let pose = { ...STANCE };
  const phase = actor.walkPhase || 0;
  const walk = Math.sin(phase);
  if (!actor.instrument) {
    pose.frontHandX = 37; pose.frontHandY = -142;
    pose.backHandX = -25; pose.backHandY = -129;
  }
  if (actor.id === 'beard' || actor.kind === 'bruiser') {
    pose.backFootX = -34; pose.frontFootX = 36; pose.frontHandY = -139;
  } else if (actor.id === 'plaid' || actor.kind === 'rusher') {
    pose.lean = 0.03; pose.frontHandX = 34; pose.frontHandY = -155; pose.backHandX = -17; pose.backHandY = -148;
  } else if (actor.id === 'bandana') {
    pose.lean = -0.06; pose.guitarAngle = -0.23; pose.frontFootX = 33;
  }
  const base = { ...pose };
  if (state === 'idle' && !still) {
    pose.hipY = Math.sin(time * 3.2) * 1.1;
    pose.frontHandY += Math.sin(time * 3.2 + 0.6) * 1.5;
    pose.headTilt = Math.sin(time * 1.6) * 0.012;
  } else if (state === 'walk') {
    pose.backFootX -= walk * 21;
    pose.frontFootX += walk * 21;
    pose.backFootY -= Math.max(0, -walk) * 16;
    pose.frontFootY -= Math.max(0, walk) * 16;
    pose.hipY = -Math.abs(Math.cos(phase)) * 3;
    pose.lean += 0.055;
    pose.frontHandX -= walk * 6;
    pose.backHandX += walk * 8;
    pose.guitarAngle += Math.sin(phase + 0.4) * 0.06;
  } else if (state === 'drink') {
    const sip = signatureVisual(actor.action).frame === 1;
    pose.frontHandX = sip ? 32 : 45; pose.frontHandY = sip ? -208 : -140;
    pose.backHandX = 0; pose.backHandY = -110; pose.headTilt = sip ? -0.12 : 0;
  } else if (actor.action?.signatureId) {
    const visual = signatureVisual(actor.action);
    const move = signatureFor(actor.action.signatureId).poses[visual.index];
    const key = visual.phase === 'anticipation' ? 0 : visual.phase === 'contact' ? 1 : 2;
    const target = { ...base, ...FRAMES[move][key] };
    pose = interpolatePose(target, base, visual.phase === 'recovery' ? visual.progress : 0);
  } else if (FRAMES[state] && actor.action) {
    const move = MOVES[state];
    const contact = move.activeAt / move.duration;
    const t = clamp(actor.action.elapsed / actor.action.duration, 0, 1);
    const windupEnd = contact * 0.62;
    const holdEnd = contact + 0.08;
    const keys = [base, { ...base, ...FRAMES[state][0] }, { ...base, ...FRAMES[state][1] },
      { ...base, ...FRAMES[state][2] }, base];
    const times = [0, windupEnd, contact, holdEnd, 1];
    let segment = 0;
    while (segment < times.length - 2 && t > times[segment + 1]) segment++;
    let mix = clamp((t - times[segment]) / (times[segment + 1] - times[segment]), 0, 1);
    if (segment !== 1) mix = mix * mix * (3 - 2 * mix);
    pose = interpolatePose(keys[segment], keys[segment + 1], mix);
  } else if (state === 'hurt') {
    const strength = clamp(actor.stun / (actor.hurtDuration || 0.4), 0, 1);
    pose.lean = -0.24 * strength;
    pose.frontHandX = 16; pose.frontHandY = -111;
    pose.backHandX = -42; pose.backHandY = -128;
    pose.headTilt = -0.17 * strength;
    pose.hipY = 4;
  } else if (state === 'windup') {
    const strength = 1 - clamp(actor.windupLeft / actor.windup, 0, 1);
    pose.lean = -0.05 - strength * 0.12;
    pose.frontHandX = 7; pose.frontHandY = -158 - strength * 22;
    pose.backHandX = -41; pose.backHandY = -139;
    pose.hipY = strength * 7;
  } else if (state === 'enemy-strike') {
    const strike = clamp(actor.recovery / 0.3, 0, 1);
    pose.lean = 0.22 * strike;
    pose.frontHandX = 35 + strike * 56;
    pose.frontHandY = -149;
    pose.trail = strike > 0.6 ? 0.8 : 0;
  } else if (state === 'dodge') {
    pose.lean = 0.5; pose.hipY = 24;
    pose.frontFootX = 55; pose.backFootX = -45;
    pose.frontHandX = 6; pose.frontHandY = -150;
    pose.guitarAngle = 0.15;
  }
  if (actor.jump > 0 && !still) {
    const height = Math.sin(actor.jump / 0.7 * Math.PI);
    if (state !== 'kick') { pose.frontFootY -= height * 33; pose.frontFootX += height * 14; }
    pose.backFootY -= height * 43; pose.backFootX -= height * 7;
    pose.lean -= height * 0.07;
  } else if (actor.landing > 0 && !still) {
    pose.hipY += Math.sin(actor.landing / 0.12 * Math.PI) * 8;
  }
  let fall = 0;
  if (state === 'knockdown') fall = clamp((actor.deathTime || 0) / 0.46, 0, 1);
  return { ...pose, state, fall, rootAngle: -Math.PI * 0.49 * (1 - (1 - fall) ** 3),
    jumpHeight: still ? 0 : Math.sin((actor.jump || 0) / 0.7 * Math.PI) * 90,
    alpha: state === 'knockdown' ? clamp((0.85 - (actor.deathTime || 0)) / 0.2, 0, 1) : 1 };
}

export function solveLimb(start, end, upper, lower, bend = 1) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const distance = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
  const angle = Math.atan2(dy, dx);
  const offset = Math.acos(clamp((upper * upper + distance * distance - lower * lower) / (2 * upper * distance), -1, 1));
  return {
    joint: [start[0] + Math.cos(angle + bend * offset) * upper, start[1] + Math.sin(angle + bend * offset) * upper],
    end: [start[0] + Math.cos(angle) * distance, start[1] + Math.sin(angle) * distance],
  };
}

export function guitarPoint(actor, pose, point) {
  const sx = actor.instrument === 'bass' ? 0.9 : 0.8;
  const sy = actor.instrument === 'bass' ? 0.95 : 0.85;
  const x = (point[0] * Math.cos(GUITAR_TILT) - point[1] * Math.sin(GUITAR_TILT)) * sx;
  const y = (point[0] * Math.sin(GUITAR_TILT) + point[1] * Math.cos(GUITAR_TILT)) * sy;
  return [pose.guitarX + x * Math.cos(pose.guitarAngle) - y * Math.sin(pose.guitarAngle),
    pose.guitarY + x * Math.sin(pose.guitarAngle) + y * Math.cos(pose.guitarAngle)];
}

export function armRig(actor, pose) {
  const heavy = pose.state === 'heavy';
  const holding = actor.instrument && actor.instrument !== 'sticks' &&
    !['hurt', 'knockdown', 'special'].includes(pose.state);
  let backTarget = [pose.backHandX, pose.backHandY];
  let frontTarget = [pose.frontHandX, pose.frontHandY];
  let backGrip = false, frontGrip = false;
  if (holding) {
    if (pose.state !== 'cross') {
      backTarget = guitarPoint(actor, pose, heavy ? [0, -17] : [0, -62]);
      backGrip = true;
    }
    if (pose.state !== 'jab') {
      frontTarget = guitarPoint(actor, pose, heavy ? [0, -45] : [1, 10]);
      frontGrip = true;
    }
  }
  const solve = (shoulder, target, bend, grip) => {
    const extended = solveLimb(shoulder, target, 39, 39, bend);
    const wrist = [extended.joint[0] + (extended.end[0] - extended.joint[0]) * 33 / 39,
      extended.joint[1] + (extended.end[1] - extended.joint[1]) * 33 / 39];
    return { shoulder, joint: extended.joint, wrist, palm: extended.end, target, grip,
      angle: Math.atan2(wrist[1] - extended.joint[1], wrist[0] - extended.joint[0]) };
  };
  return {
    back: solve(SHOULDERS.back, backTarget, 1, backGrip),
    front: solve(SHOULDERS.front, frontTarget, -1, frontGrip),
  };
}

export function previewActor(hero, clip, time) {
  const actor = { ...hero, hp: hero.maxHp, x: 113, y: 286, facing: 1, walkPhase: time * 8 };
  if (clip === 'special') {
    const action = signatureAction(actor);
    const section = time % (action.duration + 0.5);
    if (section < action.duration) actor.action = { ...action, elapsed: section };
  } else if (clip === 'walk') actor.moving = true;
  else if (clip === 'combo' || MOVES[clip]) {
    const moves = clip === 'combo' ? ['jab', 'cross', 'kick'] : [clip];
    const section = time % (moves.length * 0.6 + 0.4);
    const index = Math.floor(section / 0.6);
    if (index < moves.length) {
      const move = moves[index], elapsed = section - index * 0.6;
      if (elapsed < MOVES[move].duration) actor.action = { move, elapsed, duration: MOVES[move].duration };
    }
  } else if (clip === 'jump') {
    const t = time % 1.15;
    actor.jump = Math.max(0, 0.7 - t);
    actor.landing = t >= 0.7 && t < 0.82 ? 0.82 - t : 0;
  } else if (clip === 'dodge') actor.dodge = time % 1 < 0.24 ? 0.24 - time % 1 : 0;
  else if (clip === 'hurt') {
    actor.stun = Math.max(0, 0.4 - time % 1);
    actor.hurtDuration = 0.4;
  } else if (clip === 'knockdown') {
    actor.dead = time % 1.4 < 0.85;
    actor.deathTime = time % 1.4;
  }
  return actor;
}

export function portraitFrame(actor, clip, time) {
  const fallAngle = Math.abs(sampleAnimation(actor, time).rootAngle);
  const views = { combo: { scale: 1, x: 104 }, heavy: { scale: 0.74, x: 108 },
    jump: { scale: 0.86, x: 113 }, dodge: { scale: 0.98, x: 95 },
    knockdown: { scale: 0.86, x: 105 + Math.sin(fallAngle) * 120, y: 270 - Math.sin(fallAngle) * 33 } };
  const view = views[clip];
  return { actor: { ...actor, x: view?.x ?? actor.x, y: view?.y ?? actor.y }, scale: view?.scale ?? 1.12 };
}
