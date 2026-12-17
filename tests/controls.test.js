import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultControls, defaultControlProfile, cloneControls, controlsIssues, validControls, actionLabel,
  controllerFamily, bindingLabel, padTokenValue, mergeActions } from '../src/bindings.js';
import { DeviceInput } from '../src/device-input.js';
import { loadControls, writeControls, CONTROLS_KEY, SAVE_KEY, COOP_BEST_KEY } from '../src/save.js';
import { createGame, step } from '../src/simulation.js';
import { HEROES, CAMPAIGN_ENEMIES } from '../src/config.js';

function standardPad(id = 'Xbox Wireless Controller') {
  return { id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
}
function devicesFixture({ mode = 'solo', controls = defaultControls(), pads = [] } = {}) {
  const listeners = new Map(), pauses = [], menus = [], warnings = [];
  let time = 0, problem = null;
  const host = { addEventListener(type, callback) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(callback);
  } };
  const device = new DeviceInput((message) => {
    pauses.push(message); device.active = false; device.context = 'pause'; device.clear();
  }, (action) => menus.push(action),
  { window: host, now: () => time, getPads: () => { if (problem) throw problem; return pads; } },
  { mode, controls, warn: (message) => warnings.push(message) });
  const emit = (type, code = '', properties = {}) => {
    const event = { code, repeat: false, target: null, prevented: false,
      preventDefault() { this.prevented = true; }, stopImmediatePropagation() {}, ...properties };
    for (const listener of listeners.get(type) || []) listener(event);
    return event;
  };
  return { device, pads, pauses, menus, warnings, emit, advance: (ms) => { time += ms; },
    deny: () => { problem = Object.assign(new Error('permission denied'), { name: 'SecurityError' }); } };
}
function replaceBinding(controls, profile, kind, action, tokens) {
  controls.profiles[profile][kind][action] = tokens;
  return controls;
}

test('default profiles preserve solo aliases, both split keyboards, every alliance and independent menu defaults', () => {
  const controls = defaultControls();
  assert.deepEqual(controlsIssues(controls), []);
  assert.equal(controls.devices.solo, 'auto');
  assert.deepEqual(controls.profiles.solo.keyboard.up, ['KeyW', 'ArrowUp']);
  assert.deepEqual(controls.profiles.p1.keyboard.light, ['KeyF']);
  assert.deepEqual(controls.profiles.p2.keyboard.special, ['KeyO']);
  assert.deepEqual(controls.profiles.solo.gamepad.allyNext, ['b4']);
  assert.deepEqual(controls.profiles.solo.gamepad.allyCall, ['b5']);
  controls.profiles.solo.gamepad.light[0] = 'b10';
  assert.deepEqual(defaultControls().profiles.solo.gamepad.light, ['b2']);
  assert.throws(() => defaultControlProfile('bad'), /profile/);
});

test('strict validation rejects unknown schemas/actions, invalid tokens, browser/system keys and missing critical actions', () => {
  for (const value of [null, [], { version: 99 }, { ...defaultControls(), extra: true }]) assert.equal(validControls(value), false);
  for (const bad of ['Escape', 'Tab', 'F5', 'ControlLeft', '__proto__', 2, null]) {
    const controls = replaceBinding(defaultControls(), 'solo', 'keyboard', 'light', [bad]);
    assert.equal(validControls(controls), false);
  }
  for (const bad of ['b16', 'b99', 'a4+', 'a0', 'b-1']) assert.equal(validControls(replaceBinding(defaultControls(), 'solo', 'gamepad', 'light', [bad])), false);
  for (const deadZone of [0, -0.1, 0.9, NaN, Infinity]) assert.equal(validControls({ ...defaultControls(), deadZone }), false);
  assert.equal(validControls(replaceBinding(defaultControls(), 'solo', 'keyboard', 'heavy', [])), false);
  const controls = defaultControls(); controls.profiles.solo.keyboard.unknown = [];
  assert.equal(validControls(controls), false);
  assert.throws(() => devicesFixture({ controls: null }), /schema/);
  assert.throws(() => devicesFixture({ mode: 'bad' }), /mode/);
});

test('conflicts are checked inside contexts and across a shared keyboard, not across unrelated controller/menu contexts', () => {
  let controls = replaceBinding(defaultControls(), 'solo', 'keyboard', 'heavy', ['KeyJ']);
  assert.match(controlsIssues(controls).join(), /conflict/);
  controls = replaceBinding(defaultControls(), 'p2', 'keyboard', 'light', ['KeyF']);
  assert.match(controlsIssues(controls).join(), /Shared keyboard/);
  controls.devices.p1 = 'pad0';
  assert.equal(validControls(controls), true);
  controls.devices.p2 = 'pad0';
  assert.match(controlsIssues(controls).join(), /only one/);
  controls = defaultControls();
  assert.equal(controls.profiles.solo.menu.activate[0], controls.profiles.solo.gamepad.jump[0]);
  assert.equal(validControls(controls), true, 'A may jump in gameplay and confirm in menus');
});

test('alliance coverage cannot be lost by rebinding; direct calls or select-and-call both satisfy it', () => {
  let controls = replaceBinding(defaultControls(), 'solo', 'gamepad', 'allyCall', []);
  assert.match(controlsIssues(controls).join(), /five alliances/);
  controls = defaultControls();
  controls.profiles.solo.keyboard.assist5 = [];
  assert.equal(validControls(controls), false);
  controls.profiles.solo.keyboard.allyNext = ['KeyQ'];
  controls.profiles.solo.keyboard.allyCall = ['KeyR'];
  assert.equal(validControls(controls), true);
});

test('controls persist independently without changing solo scores/preferences or co-op best; corruption/quota warn explicitly', () => {
  const store = new Map([[SAVE_KEY, 'existing solo bytes'], [COOP_BEST_KEY, 'existing coop bytes']]), warnings = [];
  const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const controls = replaceBinding(defaultControls(), 'solo', 'keyboard', 'light', ['KeyF']);
  assert.equal(writeControls(storage, controls, (warning) => warnings.push(warning)), true);
  assert.deepEqual(loadControls(storage, (warning) => warnings.push(warning)), controls);
  assert.equal(store.get(SAVE_KEY), 'existing solo bytes');
  assert.equal(store.get(COOP_BEST_KEY), 'existing coop bytes');
  assert.equal(warnings.length, 0);
  store.set(CONTROLS_KEY, '{"version":99}');
  assert.deepEqual(loadControls(storage, (warning) => warnings.push(warning)), defaultControls());
  assert.match(warnings[0], /Cannot load controls/);
  assert.throws(() => writeControls(storage, {}, () => {}), /invalid/);
  assert.equal(writeControls({ setItem() { throw new Error('quota'); } }, controls, (warning) => warnings.push(warning)), false);
  assert.match(warnings.at(-1), /quota/);
});

test('Xbox and PlayStation labels describe the same physical bindings, including remapped buttons', () => {
  assert.equal(controllerFamily(standardPad('Xbox Wireless Controller')), 'xbox');
  assert.equal(controllerFamily(standardPad('DualSense Wireless Controller (Vendor:054c)')), 'playstation');
  assert.equal(controllerFamily(standardPad('Wireless Controller (STANDARD GAMEPAD)')), 'playstation');
  const controls = defaultControls();
  assert.equal(actionLabel(controls, 'solo', 'gamepad', 'jump', 'xbox'), 'A');
  assert.equal(actionLabel(controls, 'solo', 'gamepad', 'jump', 'playstation'), 'Cross');
  assert.equal(bindingLabel('b7', 'gamepad', 'playstation'), 'R2');
  assert.equal(actionLabel(controls, 'solo', 'keyboard', 'pause'), 'P / Esc');
  controls.profiles.solo.gamepad.light = ['b10'];
  assert.equal(actionLabel(controls, 'solo', 'gamepad', 'light', 'playstation'), 'L3');
});

test('rebinding replaces old keys and preserves held attacks, short taps and one-shot pause edges', () => {
  const controls = replaceBinding(defaultControls(), 'solo', 'keyboard', 'light', ['KeyF']);
  const f = devicesFixture({ controls });
  f.device.active = true;
  f.emit('keydown', 'KeyJ'); assert.deepEqual(f.device.sample(), [{}, {}]);
  f.emit('keydown', 'KeyF'); f.emit('keyup', 'KeyF');
  assert.equal(f.device.sample()[0].light, true);
  f.advance(121); assert.deepEqual(f.device.sample(), [{}, {}]);
  f.emit('keydown', 'KeyK'); f.advance(500);
  assert.equal(f.device.sample()[0].heavy, true);
  f.emit('keydown', 'KeyP'); f.emit('keydown', 'KeyP', { repeat: true });
  assert.equal(f.pauses.length, 1);
  assert.deepEqual(f.device.sample(), [{}, {}]);
});

test('apply/reset/device switches clear old input and require release instead of replaying held keys', () => {
  const f = devicesFixture();
  f.device.active = true; f.emit('keydown', 'KeyJ');
  assert.equal(f.device.sample()[0].light, true);
  f.device.setControls(defaultControls());
  f.emit('keydown', 'KeyJ');
  assert.deepEqual(f.device.sample(), [{}, {}]);
  f.emit('keyup', 'KeyJ'); f.emit('keydown', 'KeyJ');
  assert.equal(f.device.sample()[0].light, true);
  f.emit('blur');
  assert.deepEqual(f.device.sample(), [{}, {}]);
});

test('native Enter/Space activation stays available on focused controls even when Enter is rebound to pause', () => {
  const controls = replaceBinding(defaultControls(), 'solo', 'keyboard', 'pause', ['Enter']);
  const f = devicesFixture({ controls }), target = { closest: () => ({}) };
  f.device.active = true;
  assert.equal(f.emit('keydown', 'Enter', { target }).prevented, false);
  assert.equal(f.emit('keydown', 'Space', { target }).prevented, false);
  assert.equal(f.pauses.length, 0);
  f.emit('keyup', 'Enter'); f.emit('keydown', 'Enter');
  assert.equal(f.pauses.length, 1);
  f.emit('keyup', 'Enter');
  assert.equal(f.emit('keydown', 'Enter', { target }).prevented, false);
  assert.deepEqual(f.menus, []);
});

test('solo auto discovers an Xbox or PlayStation controller and routes the existing actions without keyboard input', () => {
  for (const id of ['Xbox Wireless Controller', 'DualSense Wireless Controller']) {
    const pad = standardPad(id), f = devicesFixture({ pads: [pad] });
    f.device.poll(); pad.buttons[0].pressed = true; f.device.poll();
    assert.equal(f.menus.at(-1), 'activate');
    assert.equal(f.device.autoPadIndex, 0);
    pad.buttons[0].pressed = false; f.device.poll();
    f.device.active = true; pad.buttons[2].pressed = true; f.device.poll();
    assert.equal(f.device.sample()[0].light, true);
    assert.equal(f.device.prompt(0, 'special'), id.startsWith('Xbox') ? 'RT' : 'R2');
  }
});

test('dead zones preserve neutral drift, proportional stick strength and normalized diagonal speed', () => {
  const pad = standardPad(), f = devicesFixture({ pads: [pad] });
  f.device.active = true; f.device.poll();
  pad.axes[0] = 0.2; f.device.poll(); assert.deepEqual(f.device.sample(), [{}, {}]);
  pad.axes[0] = 0.62; f.device.poll();
  const half = f.device.sample()[0];
  assert.ok(Math.abs(half.moveX - 0.5) < 1e-10);
  const game = createGame(), x = game.player.x;
  step(game, [half], 0.1);
  assert.ok(Math.abs(game.player.x - x - game.player.speed * 0.05) < 1e-9);
  pad.axes[0] = 1; pad.axes[1] = 1; f.device.poll();
  const diagonal = f.device.sample()[0];
  assert.ok(Math.abs(Math.hypot(diagonal.moveX, diagonal.moveY) - 1) < 1e-10);
  assert.ok(Math.abs(diagonal.moveX - Math.SQRT1_2) < 1e-10);
  assert.throws(() => step(game, { moveX: NaN }, 1 / 60), /Movement intent/);
  assert.throws(() => step(game, { moveY: 2 }, 1 / 60), /Movement intent/);
});

test('touch/keyboard/controller intent merging preserves simultaneous actions without additive speed boosts', () => {
  assert.deepEqual(mergeActions({ right: true }, { light: true }), { right: true, light: true });
  const merged = mergeActions({ moveX: 0.8, moveY: 0, right: true }, { right: true, light: true });
  assert.equal(merged.moveX, 1); assert.equal(merged.light, true);
  const cancelled = mergeActions({ moveX: -1, moveY: 0, left: true }, { right: true });
  assert.equal(cancelled.moveX, 0);
  assert.throws(() => padTokenValue(standardPad(), 'b31'), /Invalid controller/);
  const missing = standardPad(); missing.buttons.length = 2;
  assert.equal(padTokenValue(missing, 'b15'), 0);
});

test('mixed co-op consumes remapped P2 keyboard and P1 analog attacks in the actual shared simulation', () => {
  const controls = defaultControls();
  controls.devices.p1 = 'pad0'; controls.profiles.p2.keyboard.light = ['KeyF'];
  const pad = standardPad(), f = devicesFixture({ mode: 'coop', controls, pads: [pad] });
  const game = createGame('denim', 'bandana');
  game.enemies.forEach((enemy) => { enemy.stun = 10000; });
  const before = game.players.map((player) => ({ x: player.x, hp: player.hp }));
  f.device.active = true; f.device.poll();
  pad.axes[0] = 0.62; pad.buttons[2].pressed = true;
  f.emit('keydown', 'ArrowLeft'); f.emit('keydown', 'KeyF');
  for (let tick = 0; tick < 3; tick++) { f.device.poll(); step(game, f.device.sample(), 1 / 60); f.advance(1000 / 60); }
  assert.ok(game.players[0].x > before[0].x);
  assert.ok(game.players[1].x < before[1].x);
  assert.deepEqual(game.players.map((player) => player.action.move), ['jab', 'jab']);
  assert.deepEqual(game.players.map((player) => player.hp), before.map((player) => player.hp));
});

test('remapped buttons and stick directions feed gameplay and menus in separate contexts', () => {
  const controls = defaultControls();
  controls.profiles.solo.gamepad.light = ['b10'];
  controls.profiles.solo.menu.activate = ['b3'];
  const pad = standardPad(), f = devicesFixture({ controls, pads: [pad] });
  f.device.poll(); pad.buttons[3].pressed = true; f.device.poll();
  assert.deepEqual(f.menus, ['activate']);
  pad.buttons[3].pressed = false; f.device.clear(); f.device.active = true; f.device.poll();
  pad.buttons[2].pressed = true; f.device.poll();
  assert.equal(f.device.sample()[0].light, undefined);
  pad.buttons[10].pressed = true; f.device.poll();
  assert.equal(f.device.sample()[0].light, true);
});

test('menu stick/button edges repeat only after the configured delay and never auto-activate across a screen change', () => {
  const pad = standardPad(), f = devicesFixture({ pads: [pad] });
  f.device.poll(); pad.axes[1] = 1; f.device.poll();
  assert.deepEqual(f.menus, ['down']);
  f.advance(349); f.device.poll(); assert.equal(f.menus.length, 1);
  f.advance(1); f.device.poll(); assert.equal(f.menus.length, 2);
  f.device.clear(); f.advance(1000); f.device.poll();
  assert.equal(f.menus.length, 2);
  pad.axes[1] = 0; f.device.poll();
  pad.buttons[0].pressed = true; f.device.poll(); f.device.clear(); f.device.poll();
  assert.equal(f.menus.filter((action) => action === 'activate').length, 1);
});

test('all five alliances remain callable through remapped select/call controls and direct keyboard keys', () => {
  const controls = defaultControls();
  controls.profiles.solo.gamepad.allyNext = ['b10']; controls.profiles.solo.gamepad.allyCall = ['b11'];
  const pad = standardPad(), f = devicesFixture({ controls, pads: [pad] });
  f.device.active = true; f.device.poll();
  for (let index = 0; index < 5; index++) {
    pad.buttons[11].pressed = true; f.device.poll();
    assert.equal(f.device.sample()[0][`assist${index + 1}`], true);
    pad.buttons[11].pressed = false; f.advance(121); f.device.poll();
    pad.buttons[10].pressed = true; f.device.poll();
    pad.buttons[10].pressed = false; f.device.poll();
  }
  assert.equal(f.device.selectedAllies[0], 0);
  for (const [index, key] of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].entries()) {
    f.emit('keydown', key); assert.equal(f.device.sample()[0][`assist${index + 1}`], true);
    f.emit('keyup', key); f.advance(121);
  }
});

test('capture ignores the initiating held key/button, consumes the captured input and supports cancellation', () => {
  const pad = standardPad(), f = devicesFixture({ pads: [pad] }), captures = [];
  f.emit('keydown', 'Enter');
  f.device.beginCapture('keyboard', (result) => captures.push(result));
  f.emit('keydown', 'Enter'); assert.equal(captures.length, 0);
  f.emit('keyup', 'Enter'); f.emit('keydown', 'KeyZ');
  assert.deepEqual(captures, [{ token: 'KeyZ' }]);
  assert.equal(f.device.capture, null);
  assert.deepEqual(f.menus, []);
  pad.buttons[0].pressed = true;
  f.device.beginCapture('gamepad', (result) => captures.push(result)); f.device.poll();
  assert.equal(captures.length, 1);
  pad.buttons[0].pressed = false; f.device.poll();
  pad.buttons[3].pressed = true; f.device.poll();
  assert.deepEqual(captures.at(-1), { token: 'b3' });
  assert.deepEqual(f.menus, []);
  f.device.beginCapture('keyboard', (result) => captures.push(result));
  f.emit('keydown', 'Escape'); assert.deepEqual(captures.at(-1), { cancelled: true });
  pad.buttons[3].pressed = false; f.device.poll();
  f.device.beginCapture('keyboard', (result) => captures.push(result));
  pad.buttons[1].pressed = true; f.device.poll();
  assert.equal(f.device.capture, null, 'Controller-only users can escape accidental keyboard capture');
  assert.deepEqual(captures.at(-1), { cancelled: true });
  assert.deepEqual(f.menus, []);
});

test('solo disconnect/reconnection and controller identity changes freeze safely until deliberate resume and neutral', () => {
  const pad = standardPad(), f = devicesFixture({ pads: [pad] });
  f.device.poll(); pad.buttons[2].pressed = true; f.device.poll();
  pad.buttons[2].pressed = false; f.device.poll(); f.device.active = true;
  f.pads[0] = null; f.device.poll();
  assert.equal(f.pauses.length, 1); assert.equal(f.device.active, false);
  assert.match(f.device.devicesError(), /connect controller/);
  const replacement = standardPad('DualSense Wireless Controller'); replacement.buttons[0].pressed = true;
  f.pads[0] = replacement; f.device.poll();
  assert.equal(f.menus.at(-1), undefined);
  f.device.active = true; f.device.clear(); f.device.poll(); assert.deepEqual(f.device.sample(), [{}, {}]);
  replacement.buttons[0].pressed = false; f.device.poll();
  replacement.buttons[0].pressed = true; f.device.poll(); assert.equal(f.device.sample()[0].jump, true);
  replacement.buttons[0].pressed = false; f.advance(121); f.device.poll();
  replacement.id = 'Another Xbox controller'; f.device.poll();
  assert.equal(f.pauses.length, 2);
});

test('permission denial is surfaced once; keyboard-only recovery remains available rather than crashing the frame loop', () => {
  const f = devicesFixture();
  f.deny(); f.device.poll(); f.device.poll();
  assert.equal(f.warnings.length, 1);
  assert.match(f.warnings[0], /permissions block controllers/);
  f.device.active = true; f.emit('keydown', 'KeyJ');
  assert.equal(f.device.sample()[0].light, true);
});

test('comic keys follow current movement bindings while native arrows and emergency Escape remain available', () => {
  const controls = defaultControls();
  controls.profiles.solo.keyboard.left = ['KeyQ']; controls.profiles.solo.keyboard.right = ['KeyR'];
  const f = devicesFixture({ controls });
  f.device.context = 'comic';
  f.emit('keydown', 'KeyR'); f.emit('keyup', 'KeyR');
  f.emit('keydown', 'ArrowLeft'); f.emit('keyup', 'ArrowLeft');
  f.emit('keydown', 'Escape');
  assert.deepEqual(f.menus, ['right', 'left', 'back']);
  const partyControls = defaultControls();
  partyControls.profiles.p2.keyboard.pause = ['KeyU'];
  const party = devicesFixture({ mode: 'coop', controls: partyControls });
  party.device.context = 'pause'; party.emit('keydown', 'KeyU');
  assert.deepEqual(party.menus, ['resume']);
});

for (const hero of HEROES) {
  test(`${hero.name} finishes a complete controller-only intent tour with no health/enemy cheats`, () => {
    const game = createGame(hero.id), pad = standardPad(hero.id === 'bandana' ? 'DualSense Wireless Controller' : 'Xbox Wireless Controller');
    const f = devicesFixture({ pads: [pad] });
    f.device.active = true; f.device.poll();
    for (let tick = 0; tick < 24000 && game.status === 'playing'; tick++) {
      const p = game.player;
      const target = [...game.enemies].sort((a, b) => Math.hypot(a.x - p.x, (a.y - p.y) * 2) - Math.hypot(b.x - p.x, (b.y - p.y) * 2))[0];
      let x = 1, y = 0;
      if (target) {
        const dx = target.x - p.x, dy = target.y - p.y;
        x = dx > 65 ? 1 : dx < -65 ? -1 : 0; y = dy > 12 ? 1 : dy < -12 ? -1 : 0;
        if (Math.abs(dx) <= 65 && Math.sign(dx) !== p.facing) x = Math.sign(dx);
      }
      pad.axes[0] = x; pad.axes[1] = y;
      pad.buttons[3].pressed = true; pad.buttons[0].pressed = tick % 70 === 0;
      pad.buttons[7].pressed = p.hype === 100;
      f.device.poll(); step(game, f.device.sample(), 1 / 60); f.advance(1000 / 60);
      game.events.length = 0;
    }
    assert.equal(game.status, 'won', `${hero.name}: venue ${game.arena}, wave ${game.wave}, hp ${game.player.hp}`);
    assert.equal(game.kills, CAMPAIGN_ENEMIES);
    assert.equal(f.pauses.length, 0);
  });
}
