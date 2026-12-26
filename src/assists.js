import { ARENA_WIDTH, BELT, ASSISTS, clamp } from './config.js';

export const GUEST_TIMING = { enter: 0.34, exit: 0.42, salute: 0.25, approachSpeed: 2600 };
export const CRYSTAL_THUNDER = Object.freeze({ reach: 720, lane: 75, behind: 16, seconds: 0.16 });
export function crystalTargetInRange(origin, target) {
  const dx = target.x - origin.x, dy = Math.abs(target.y - origin.y);
  return target.hp > 0 && dx * origin.facing >= -CRYSTAL_THUNDER.behind &&
    Math.abs(dx) < CRYSTAL_THUNDER.reach && dy < CRYSTAL_THUNDER.lane;
}
export const GUEST_MOVES = [
  { windup: 6, duration: 0.64, contacts: [
    { at: 0.22, frame: 7, damage: 32, force: 500 },
    { at: 0.36, frame: 8, damage: 32, force: 500 },
    { at: 0.49, frame: 11, damage: 31, force: 500 },
  ] },
  { windup: 6, duration: 0.5, contacts: [{ at: 0.23, frame: 9, damage: 30, force: 280 }] },
  { windup: 10, duration: 0.58, contacts: [{ at: 0.28, frame: 11, damage: 20, force: 200 }] },
  { windup: 6, duration: 0.48, contacts: [
    { at: 0.18, frame: 14, damage: 12, force: 160 },
    { at: 0.3, frame: 7, damage: 12, force: 160 },
  ] },
  { windup: 12, duration: 0.55, contacts: [{ at: 0.25, frame: 13, damage: 42, force: 400 }] },
];

export function createGuest(game, index, player = game.player) {
  if (!Number.isInteger(index) || !GUEST_MOVES[index]) throw new RangeError('Unknown guest fighter.');
  const candidates = game.enemies.filter((enemy) => {
    if (enemy.hp <= 0) return false;
    const dx = enemy.x - player.x, dy = Math.abs(enemy.y - player.y);
    if (index === 0) return crystalTargetInRange(player, enemy);
    if (index === 1) return Math.abs(dx) < 280 && dy < 150;
    if (index === 2) return Math.abs(dx) < 370 && dy < 160;
    if (index === 3) return dx * player.facing >= -16 && Math.abs(dx) < 600 && dy < 110;
    return true;
  }).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  return {
    id: `ally-${ASSISTS[index].id}`, index, arena: game.arena, ownerSlot: player.slot || 0,
    x: player.x - player.facing * 1400, y: player.y, facing: player.facing, entryFacing: player.facing,
    entryX: player.x - player.facing * 100, entryY: player.y,
    phase: 'enter', phaseTime: 0, elapsed: 0, walkPhase: 0, strike: 0,
    targetIds: candidates.map((enemy) => enemy.id), targetCursor: 0,
    ...(index === 0 ? { castOrigin: { x: player.x, y: player.y, facing: player.facing }, thunder: [] } : {}),
  };
}

function moveGuest(guest, x, y, speed, dt) {
  const dx = x - guest.x, dy = y - guest.y;
  const distance = Math.hypot(dx, dy);
  const travel = Math.min(distance, speed * dt);
  if (distance > 0) {
    guest.x += dx / distance * travel;
    guest.y += dy / distance * travel;
    guest.walkPhase = (guest.walkPhase + travel / 22) % (Math.PI * 2);
  }
}

function guestPhase(guest, phase) {
  guest.phase = phase;
  guest.phaseTime = 0;
  guest.strike = 0;
}

export function advanceGuest(game, dt, onContact) {
  const guest = game.guest;
  if (!guest) return;
  if (game.status !== 'playing' || guest.arena !== game.arena) { game.guest = null; return; }
  guest.elapsed += dt;
  guest.phaseTime += dt;
  if (guest.index === 0) guest.thunder = guest.thunder.filter(bolt => game.time - bolt.time + 1e-9 < CRYSTAL_THUNDER.seconds);
  if (guest.phase === 'enter') {
    moveGuest(guest, guest.entryX, guest.entryY, 5000, dt);
    if (guest.phaseTime + 1e-9 >= GUEST_TIMING.enter) guestPhase(guest, guest.targetIds.length ? 'approach' : 'salute');
  } else if (guest.phase === 'salute') {
    if (guest.phaseTime >= GUEST_TIMING.salute) guestPhase(guest, 'exit');
  } else if (guest.phase === 'approach') {
    let target;
    while (guest.targetCursor < guest.targetIds.length) {
      target = game.enemies.find((enemy) => enemy.id === guest.targetIds[guest.targetCursor] && enemy.hp > 0);
      if (target) break;
      guest.targetCursor++;
    }
    if (!target) { guestPhase(guest, 'exit'); return; }
    if (guest.index === 0) { guest.facing = guest.castOrigin.facing; guestPhase(guest, 'attack'); return; }
    guest.facing = target.x >= guest.x ? 1 : -1;
    const start = game.arena * ARENA_WIDTH;
    const x = clamp(target.x - guest.facing * 76, start + 35, start + ARENA_WIDTH - 35);
    const y = clamp(target.y, BELT.top, BELT.bottom);
    moveGuest(guest, x, y, GUEST_TIMING.approachSpeed, dt);
    if (Math.hypot(guest.x - x, guest.y - y) < 8) guestPhase(guest, 'attack');
  } else if (guest.phase === 'attack') {
    const move = GUEST_MOVES[guest.index];
    const target = game.enemies.find((enemy) => enemy.id === guest.targetIds[guest.targetCursor] && enemy.hp > 0);
    if (target && guest.index !== 0) {
      const start = game.arena * ARENA_WIDTH;
      moveGuest(guest, clamp(target.x - guest.facing * 76, start + 35, start + ARENA_WIDTH - 35),
        clamp(target.y, BELT.top, BELT.bottom), 1600, dt);
    }
    while (guest.strike < move.contacts.length && guest.phaseTime + 1e-9 >= move.contacts[guest.strike].at) {
      const contact = move.contacts[guest.strike++];
      const reaches = guest.index === 0 ? target && crystalTargetInRange(guest.castOrigin, target) :
        target?.hp > 0 && (target.x - guest.x) * guest.facing >= -16 &&
        Math.abs(target.x - guest.x) < 115 && Math.abs(target.y - guest.y) < 80;
      if (reaches) {
        if (guest.index === 0) guest.thunder.push({ frame: contact.frame, x: target.x, y: target.y - 95,
          fromX: guest.x, fromY: guest.y, facing: guest.facing,
          time: game.time, seed: guest.targetCursor * 3 + guest.strike });
        onContact(target, contact, guest);
      }
    }
    if (guest.phaseTime + 1e-9 >= move.duration) {
      guest.targetCursor++;
      guestPhase(guest, 'approach');
    }
  } else if (guest.phase === 'exit') {
    guest.facing = guest.entryFacing;
    const owner = game.players?.find((member) => member.slot === guest.ownerSlot) || game.player;
    moveGuest(guest, owner.x + guest.entryFacing * 1400, guest.y, 6500, dt);
    if (guest.phaseTime + 1e-9 >= GUEST_TIMING.exit) game.guest = null;
  } else throw new Error(`Unknown guest phase: ${guest.phase}`);
}

export function sampleGuest(guest) {
  const move = GUEST_MOVES[guest.index];
  if (!move) throw new RangeError('Unknown guest fighter.');
  let frame = 5, hop = 0, rotation = 0;
  if (['enter', 'approach', 'exit'].includes(guest.phase)) {
    frame = guest.phase === 'exit' ? 15 : [1, 3, 2, 4][Math.floor(guest.walkPhase / (Math.PI * 2) * 4) % 4];
  } else if (guest.phase === 'attack') {
    const contact = move.contacts[guest.strike - 1];
    frame = contact ? contact.frame : move.windup;
    if (!contact && guest.index === 1) frame = guest.phaseTime >= 0.16 ? 8 : guest.phaseTime >= 0.08 ? 7 : move.windup;
    if (contact && guest.phaseTime > move.contacts.at(-1).at + 0.12) frame = 5;
    if (guest.index === 4) {
      hop = Math.sin(Math.min(1, guest.phaseTime / 0.38) * Math.PI) * 48;
      rotation = Math.min(1, guest.phaseTime / move.contacts[0].at) * Math.PI * 2 * guest.facing;
    }
  } else if (guest.phase !== 'salute') throw new Error(`Unknown guest phase: ${guest.phase}`);
  return { frame, hop, rotation };
}
