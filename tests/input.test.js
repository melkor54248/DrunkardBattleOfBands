import test from 'node:test';
import assert from 'node:assert/strict';
import { Input, wantsTouchControls } from '../src/input.js';

class InputTarget {
  constructor(action = null, pad = null) {
    this.dataset = action === null ? {} : { action };
    this.pad = pad;
    this.disabled = false;
    this.listeners = new Map();
    this.captures = new Set();
    this.released = [];
    this.classes = new Set();
    this.classList = {
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
      remove: (name) => this.classes.delete(name)
    };
  }
  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }
  emit(type, values = {}) {
    const event = {
      target: this, pointerId: 1, button: 0, repeat: false, detail: 1, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; }, ...values
    };
    for (const listener of this.listeners.get(type) ?? []) listener(event);
    return event;
  }
  closest(selector) {
    if (selector === '[data-move-pad]') return this.pad;
    return this.dataset.action && (selector === '[data-action]' || selector.includes('button')) ? this : null;
  }
  focus(options) { this.focusOptions = options; }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) {
    assert.ok(this.captures.delete(id), 'Only release an owned capture');
    this.released.push(id);
    this.emit('lostpointercapture', { pointerId: id });
  }
}

function inputFixture(extraActions = [], options = {}) {
  const host = new InputTarget();
  const surface = new InputTarget();
  const pad = {};
  const controls = Object.fromEntries([
    'up', 'down', 'left', 'right', 'up left', 'down right',
    'light', 'heavy', 'jump', 'dodge', 'special', 'assist1', ...extraActions
  ].map((action) => [action, new InputTarget(action, /up|down|left|right/.test(action) ? pad : null)]));
  const document = { querySelectorAll: () => Object.values(controls), elementFromPoint: () => document.hit };
  let time = 0;
  let pauses = 0;
  const input = new Input(surface, () => { pauses++; }, { window: host, document, now: () => time }, options);
  input.active = true;
  return { input, host, surface, controls, document, advance: (ms) => { time += ms; }, pauses: () => pauses };
}

test('pointer-only adapter never duplicates remapped keyboard input and retains native accessibility activation', () => {
  const { input, host, controls, surface } = inputFixture([], { keyboard: false });
  host.emit('keydown', { code: 'KeyJ', target: surface });
  assert.deepEqual(input.sample(), {});
  controls.light.emit('pointerdown', { pointerId: 3 });
  assert.equal(input.sample().light, true);
  input.clear();
  controls.heavy.emit('click', { detail: 0 });
  assert.deepEqual(input.sample(), { heavy: true });
});

test('touch detection includes phones, tablets and wide hybrid devices with manual override', () => {
  for (const capabilities of [
    { width: 390, coarse: false, touchPoints: 0 },
    { width: 1200, coarse: true, touchPoints: 0 },
    { width: 1440, coarse: false, touchPoints: 10 }
  ]) {
    assert.equal(wantsTouchControls(capabilities), true);
    assert.equal(wantsTouchControls(capabilities, false), false);
  }
  const desktop = { width: 1440, coarse: false, touchPoints: 0 };
  assert.equal(wantsTouchControls(desktop), false);
  assert.equal(wantsTouchControls(desktop, true), true);
  assert.throws(() => wantsTouchControls({ ...desktop, width: 0 }), RangeError);
  assert.throws(() => wantsTouchControls(desktop, 'auto'), TypeError);
});

test('keyboard aliases, short attack buffering and inactive input preserve their contracts', () => {
  const { input, host, surface, advance } = inputFixture();
  assert.equal(host.emit('keydown', { code: 'KeyW', target: surface }).defaultPrevented, true);
  host.emit('keydown', { code: 'ArrowUp', target: surface });
  host.emit('keydown', { code: 'KeyJ', target: surface });
  host.emit('keyup', { code: 'KeyW' });
  host.emit('keyup', { code: 'KeyJ' });
  assert.deepEqual(input.sample(), { up: true, light: true });
  advance(121);
  assert.deepEqual(input.sample(), { up: true });
  host.emit('keyup', { code: 'ArrowUp' });
  assert.deepEqual(input.sample(), {});
  input.active = false;
  assert.equal(host.emit('keydown', { code: 'KeyJ', target: surface }).defaultPrevented, false);
  assert.deepEqual(input.sample(), {});
});

test('two fingers can hold diagonal movement and strike simultaneously without scroll focus', () => {
  const { input, controls, surface, advance } = inputFixture();
  controls['up left'].emit('pointerdown', { pointerId: 11, isPrimary: true });
  controls.light.emit('pointerdown', { pointerId: 12, isPrimary: false });
  advance(121);
  assert.deepEqual(input.sample(), { up: true, left: true, light: true });
  assert.deepEqual(surface.focusOptions, { preventScroll: true });
  controls['up left'].emit('pointerup', { pointerId: 11 });
  assert.deepEqual(input.sample(), { light: true });
  controls.light.emit('pointerup', { pointerId: 12 });
  assert.deepEqual(input.sample(), {});
});

test('one finger releasing a shared button leaves the other finger held and visibly pressed', () => {
  const { input, controls, advance } = inputFixture();
  controls.light.emit('pointerdown', { pointerId: 1 });
  controls.light.emit('pointerdown', { pointerId: 2 });
  advance(121);
  controls.light.emit('pointerup', { pointerId: 1 });
  assert.deepEqual(input.sample(), { light: true });
  assert.ok(controls.light.classes.has('pressed'));
  controls.light.emit('pointerup', { pointerId: 2 });
  assert.deepEqual(input.sample(), {});
  assert.equal(controls.light.classes.has('pressed'), false);
  assert.deepEqual(controls.light.released, [1, 2]);
});

test('the captured D-pad slides between directions, neutral, outside and back without triggering attacks', () => {
  const { input, controls, document } = inputFixture();
  const owner = controls.up;
  owner.emit('pointerdown', { pointerId: 7 });
  for (const [hit, expected] of [
    [controls['down right'], { down: true, right: true }],
    [null, {}], [controls.light, {}], [controls.left, { left: true }]
  ]) {
    document.hit = hit;
    owner.emit('pointermove', { pointerId: 7, clientX: 20, clientY: 20 });
    assert.deepEqual(input.sample(), expected);
  }
  assert.ok(owner.hasPointerCapture(7));
  assert.ok(controls.left.classes.has('pressed'));
  assert.equal(owner.classes.has('pressed'), false);
  owner.emit('pointerup', { pointerId: 7 });
  assert.deepEqual(input.sample(), {});
  assert.equal(controls.left.classes.has('pressed'), false);
});

test('cancel and lost capture remove only their own buffered presses', () => {
  const { input, controls, advance } = inputFixture();
  controls.light.emit('pointerdown', { pointerId: 1 });
  controls.light.emit('pointerdown', { pointerId: 2 });
  controls.light.emit('pointerup', { pointerId: 2 });
  controls.light.emit('pointercancel', { pointerId: 1 });
  assert.deepEqual(input.sample(), { light: true }, 'The second finger tap still counts');
  advance(121);
  assert.deepEqual(input.sample(), {});
  controls.heavy.emit('pointerdown', { pointerId: 3 });
  controls.heavy.releasePointerCapture(3);
  assert.deepEqual(input.sample(), {});
  assert.equal(controls.heavy.classes.has('pressed'), false);
});

test('window release and cancel clean up controls even if a button becomes disabled', () => {
  const { input, controls, host, advance } = inputFixture();
  controls.special.emit('pointerdown', { pointerId: 1 });
  controls.special.disabled = true;
  advance(121);
  host.emit('pointerup', { pointerId: 1 });
  assert.deepEqual(input.sample(), {});
  controls.light.emit('pointerdown', { pointerId: 2 });
  host.emit('pointercancel', { pointerId: 2 });
  assert.deepEqual(input.sample(), {});
});

test('clear and blur release captures, queued taps, held keys and pressed visuals reentrantly', () => {
  const { input, controls, host, surface } = inputFixture();
  for (const clear of [() => input.clear(), () => host.emit('blur')]) {
    host.emit('keydown', { code: 'KeyJ', target: surface });
    controls.left.emit('pointerdown', { pointerId: 1 });
    controls.light.emit('pointerdown', { pointerId: 2 });
    clear();
    assert.deepEqual(input.sample(), {});
    assert.equal(input.pointers.size, 0);
    for (const button of Object.values(controls)) {
      assert.equal(button.captures.size, 0);
      assert.equal(button.classes.has('pressed'), false);
    }
  }
});

test('disabled buttons, right clicks and inactive controls do not capture or queue input', () => {
  const { input, controls } = inputFixture();
  controls.special.disabled = true;
  controls.special.emit('pointerdown');
  controls.light.emit('pointerdown', { button: 2 });
  input.active = false;
  controls.left.emit('pointerdown');
  controls.heavy.emit('click', { detail: 0 });
  input.active = true;
  assert.deepEqual(input.sample(), {});
  assert.equal(input.pointers.size, 0);
});

test('keyboard and assistive button activation uses the same named actions exactly once', () => {
  const { input, controls, surface, advance } = inputFixture();
  controls.assist1.emit('click', { detail: 0 });
  controls.left.emit('click', { detail: 0 });
  controls.heavy.emit('click', { detail: 1 });
  assert.deepEqual(input.sample(), { assist1: true, left: true });
  assert.deepEqual(surface.focusOptions, { preventScroll: true });
  advance(121);
  assert.deepEqual(input.sample(), {});
});

test('pause keys work from focused buttons, while ordinary button keyboard input is left native', () => {
  const { input, controls, host, pauses } = inputFixture();
  host.emit('keydown', { code: 'Escape', target: controls.light });
  host.emit('keydown', { code: 'KeyP', target: controls.light });
  host.emit('keydown', { code: 'KeyP', target: controls.light, repeat: true });
  assert.equal(pauses(), 2);
  const event = host.emit('keydown', { code: 'KeyJ', target: controls.light });
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(input.sample(), {});
});

test('surface pointer focus never scrolls and unknown action wiring fails explicitly', () => {
  const { surface } = inputFixture();
  surface.emit('pointerdown');
  assert.deepEqual(surface.focusOptions, { preventScroll: true });
  assert.throws(() => inputFixture(['teleport']), /Unknown control action: teleport/);
});
