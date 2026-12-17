import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, SHOULDERS, sampleAnimation, animationState, solveLimb, armRig, previewActor } from '../src/animation.js';
import { HEROES } from '../src/config.js';
import { createGame, attack, step } from '../src/simulation.js';

function controlled() {
  const game = createGame();
  game.enemies = [game.enemies[0]];
  Object.assign(game.enemies[0], { hp: 1000, x: game.player.x + 70, y: game.player.y, speed: 0, cooldown: 100 });
  return game;
}

test('attack damage occurs once at the contact frame, never at button acceptance', () => {
  for (const move of ['light', 'heavy', 'special']) {
    const game = controlled(), enemy = game.enemies[0];
    game.player.hype = 100;
    assert.equal(attack(game, move), true);
    assert.equal(enemy.hp, 1000);
    const { activeAt } = game.player.action;
    let remaining = activeAt - 0.001;
    while (remaining > 0) {
      const dt = Math.min(0.02, remaining);
      step(game, {}, dt);
      remaining -= dt;
    }
    assert.equal(enemy.hp, 1000);
    const poseBefore = sampleAnimation(game.player);
    step(game, {}, 0.002);
    assert.ok(enemy.hp < 1000);
    const hp = enemy.hp;
    assert.ok(sampleAnimation(game.player).trail > 0.8);
    if (move === 'special') assert.equal(poseBefore.trail, 0, 'Signature anticipation must not display an early impact');
    else assert.ok(poseBefore.trail > 0.8);
    for (let i = 0; i < 50; i++) step(game, {}, 1 / 60);
    assert.equal(enemy.hp, hp);
    assert.equal(game.player.action, null);
  }
});

test('contact checks the target current lane rather than its pre-windup position', () => {
  const game = controlled();
  attack(game, 'heavy');
  game.enemies[0].y += 90;
  for (let i = 0; i < 10; i++) step(game, {}, 1 / 60);
  assert.equal(game.enemies[0].hp, 1000);
});

test('dodge and incoming damage cancel pending attacks', () => {
  const game = controlled();
  attack(game, 'heavy');
  step(game, { dodge: true }, 1 / 60);
  assert.equal(game.player.action, null);
  for (let i = 0; i < 12; i++) step(game, {}, 1 / 60);
  assert.equal(game.enemies[0].hp, 1000);
  const interrupted = controlled(), enemy = interrupted.enemies[0];
  attack(interrupted, 'heavy');
  Object.assign(enemy, { windupLeft: 0.001, attackX: interrupted.player.x - 30,
    attackY: interrupted.player.y, attackFacing: 1 });
  step(interrupted, {}, 1 / 60);
  assert.equal(interrupted.player.action, null);
  assert.equal(animationState(interrupted.player), 'hurt');
});

test('facing is committed until recovery and Overdrive scales contact and total timing together', () => {
  const game = controlled();
  game.player.overdrive = 6;
  attack(game, 'heavy');
  assert.equal(game.player.action.activeAt, MOVES.heavy.activeAt * 0.6);
  assert.equal(game.player.action.duration, MOVES.heavy.duration * 0.6);
  step(game, { left: true }, 1 / 60);
  assert.equal(game.player.facing, 1);
});

test('walk cycles advance by actual distance and stop at rest, windup and arena bounds', () => {
  const game = controlled(), p = game.player, enemy = game.enemies[0];
  step(game, {}, 1 / 60);
  assert.equal(p.moving, false);
  assert.equal(p.walkPhase, 0);
  step(game, { right: true }, 1 / 60);
  assert.ok(p.walkPhase > 0);
  const phase = p.walkPhase;
  step(game, {}, 1 / 60);
  assert.equal(p.walkPhase, phase);
  p.x = 65;
  step(game, { left: true }, 1 / 60);
  assert.equal(p.moving, false);
  enemy.cooldown = 0;
  enemy.x = p.x + 60;
  step(game, {}, 1 / 60);
  assert.equal(enemy.moving, false);
  assert.equal(animationState(enemy), 'windup');
});

test('knockouts leave noncombatant bodies that fall and expire without duplicate rewards', () => {
  const game = controlled(), enemy = game.enemies[0];
  enemy.hp = 1;
  attack(game, 'light');
  for (let i = 0; i < 5; i++) step(game, {}, 1 / 60);
  assert.equal(game.kills, 1);
  assert.equal(game.defeated.length, 1);
  const body = game.defeated[0], score = game.score;
  assert.equal(animationState(body), 'knockdown');
  const startAngle = sampleAnimation(body).rootAngle;
  for (let i = 0; i < 25; i++) step(game, {}, 1 / 60);
  assert.ok(Math.abs(sampleAnimation(body).rootAngle) > Math.abs(startAngle));
  for (let i = 0; i < 40; i++) step(game, {}, 1 / 60);
  assert.equal(game.defeated.length, 0);
  assert.equal(game.kills, 1);
  assert.equal(game.score, score);
});

test('two-bone solver maintains limb lengths and clamps unreachable targets', () => {
  for (const end of [[0, 0], [1000, -1000], [0, 70], [-30, -15]]) {
    const result = solveLimb([0, 0], end, 35, 36);
    assert.ok(result.joint.every(Number.isFinite));
    assert.ok(result.end.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...result.joint) - 35) < 0.001);
    assert.ok(Math.abs(Math.hypot(result.end[0] - result.joint[0], result.end[1] - result.joint[1]) - 36) < 0.001);
  }
});

test('all roster clips produce finite, distinct poses at deterministic sample times', () => {
  const clips = ['idle', 'walk', 'combo', 'heavy', 'special', 'jump', 'dodge', 'hurt', 'knockdown'];
  for (const hero of HEROES) {
    for (const clip of clips) {
      for (let frame = 0; frame < 90; frame++) {
        const time = frame / 60;
        const pose = sampleAnimation(previewActor(hero, clip, time), time);
        assert.ok(Object.values(pose).every((value) => typeof value !== 'number' || Number.isFinite(value)), `${hero.id}/${clip}/${frame}`);
      }
    }
  }
  const actor = previewActor(HEROES[0], 'idle', 0);
  const stance = sampleAnimation(actor, 0);
  for (const move of ['jab', 'cross', 'kick', 'heavy']) {
    actor.action = { move, elapsed: MOVES[move].activeAt, duration: MOVES[move].duration };
    assert.notDeepEqual(sampleAnimation(actor, 0), stance);
    assert.equal(sampleAnimation(actor, 0).trail, 1);
  }
  assert.notDeepEqual(sampleAnimation(previewActor(HEROES[1], 'idle', 0)), stance);
});

test('animation priority prevents stun, windup, and death from playing a walk cycle', () => {
  assert.equal(animationState({ moving: true, stun: 0.2 }), 'hurt');
  assert.equal(animationState({ moving: true, windupLeft: 0.5 }), 'windup');
  assert.equal(animationState({ moving: true, recovery: 0.1 }), 'enemy-strike');
  assert.equal(animationState({ moving: true, dead: true }), 'knockdown');
  assert.equal(animationState({ moving: true, dodge: 0.1 }), 'dodge');
});

test('hands meet instrument anchors and wrist rotation follows the forearm in every authored clip', () => {
  for (const hero of HEROES) for (const clip of ['idle', 'walk', 'combo', 'heavy', 'jump', 'dodge', 'hurt', 'knockdown']) {
    for (let frame = 0; frame < 180; frame++) {
      const actor = previewActor(hero, clip, frame / 120);
      const arms = armRig(actor, sampleAnimation(actor, frame / 120));
      for (const arm of Object.values(arms)) {
        assert.ok(Number.isFinite(arm.angle));
        assert.ok(Math.abs(Math.hypot(arm.wrist[0] - arm.joint[0], arm.wrist[1] - arm.joint[1]) - 33) < 0.001);
        assert.ok(Math.abs(Math.hypot(arm.palm[0] - arm.wrist[0], arm.palm[1] - arm.wrist[1]) - 6) < 0.001);
        if (arm.grip) assert.ok(Math.hypot(arm.palm[0] - arm.target[0], arm.palm[1] - arm.target[1]) < 0.01,
          `${hero.id}/${clip}/${frame}: floating grip`);
      }
    }
  }
});

test('arm roots stay pinned to the torso shoulders through attacks, turns and recoil', () => {
  for (const hero of HEROES) for (const facing of [-1, 1]) {
    for (const clip of ['idle', 'walk', 'combo', 'heavy', 'special', 'jump', 'dodge', 'hurt', 'knockdown']) {
      for (let frame = 0; frame < 180; frame++) {
        const actor = { ...previewActor(hero, clip, frame / 120), facing };
        const arms = armRig(actor, sampleAnimation(actor, frame / 120));
        for (const side of ['back', 'front']) {
          assert.deepEqual(arms[side].shoulder, SHOULDERS[side], `${hero.id}/${clip}/${frame}: detached ${side} shoulder`);
          assert.ok(Math.abs(Math.hypot(arms[side].joint[0] - arms[side].shoulder[0],
            arms[side].joint[1] - arms[side].shoulder[1]) - 39) < 0.001);
        }
      }
    }
  }
});

test('reduced-motion still sampling is stable without hiding critical gameplay animations', () => {
  const actor = previewActor(HEROES[0], 'walk', 0.2);
  assert.deepEqual(sampleAnimation(actor, 0, true), sampleAnimation(actor, 100, true));
  assert.equal(sampleAnimation(actor, 0, true).state, 'idle');
});
