import test from 'node:test';
import assert from 'node:assert/strict';
import { FullscreenController, wantsImmersiveFullscreen } from '../src/fullscreen.js';
import { DeviceInput } from '../src/device-input.js';
import { Renderer } from '../src/renderer.js';

function fullscreenFixture({ supported = true, onTransition = () => {} } = {}) {
  function target(properties = {}) {
    const listeners = new Map();
    return {
      ...properties,
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(listener);
      },
      emit(type, properties = {}) {
        const event = { repeat: false, stopped: false, prevented: false,
          stopImmediatePropagation() { this.stopped = true; },
          preventDefault() { this.prevented = true; }, ...properties };
        for (const listener of listeners.get(type) || []) {
          listener(event);
          if (event.stopped) break;
        }
        return event;
      },
    };
  }
  const document = target({ fullscreenEnabled: supported, fullscreenElement: null });
  const window = target();
  const root = {}, status = { textContent: '' }, notice = { hidden: true };
  const attributes = new Map(), button = target({
    setAttribute: (key, value) => attributes.set(key, value), focus() { this.focused = true; },
  }), dismiss = target();
  let enterCalls = 0, exitCalls = 0, transitions = 0;
  root.requestFullscreen = () => { enterCalls++; return Promise.resolve(); };
  document.exitFullscreen = () => { exitCalls++; return Promise.resolve(); };
  const errors = [];
  const controller = new FullscreenController({ root, button, status, notice, dismiss, document, window,
    onTransition: () => { transitions++; onTransition(); }, onError: (message) => errors.push(message) });
  const change = (element) => { document.fullscreenElement = element; document.emit('fullscreenchange'); };
  return { controller, document, window, root, status, notice, button, dismiss, attributes, errors, change,
    get enterCalls() { return enterCalls; }, get exitCalls() { return exitCalls; },
    get transitions() { return transitions; } };
}

test('optional fullscreen does not request or transition on construction', () => {
  const f = fullscreenFixture();
  assert.equal(f.enterCalls, 0);
  assert.equal(f.transitions, 0);
  assert.equal(f.button.textContent, 'ENTER FULLSCREEN');
  assert.equal(f.attributes.get('aria-pressed'), 'false');
  assert.equal(f.notice.hidden, true);
});

test('immersive desktop fullscreen starts at1000px, preserves explicit touch opt-in and excludes phones/tablets', () => {
  const desktop = { fullscreen: true, desktop: true, width: 1920 };
  assert.equal(wantsImmersiveFullscreen(desktop), true);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, width: 999 }), false);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, width: 1000 }), true);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, touchOverride: true }), false);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, touchOverride: false }), true);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, desktop: false, width: 2560 }), false);
  assert.equal(wantsImmersiveFullscreen({ ...desktop, fullscreen: false }), false);
});

test('fullscreen rendering preserves scale, caps DPR at2 and backing storage at3200x1800', () => {
  const previousWindow = globalThis.window;
  try {
    globalThis.window = { devicePixelRatio: 3 };
    for (const [clientWidth, clientHeight, width, height] of [
      [1280, 720, 2560, 1440], [7680, 4320, 3200, 1800],
      [3840, 1080, 3200, 900], [1000, 3000, 600, 1800],
    ]) {
      const canvas = { clientWidth, clientHeight, width: 0, height: 0 };
      Renderer.prototype.resize.call({ canvas });
      assert.equal(canvas.width, width);
      assert.equal(canvas.height, height);
      assert.equal(canvas.width / canvas.height, clientWidth / clientHeight);
    }
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('capability detection requires standard permission and both APIs; unavailable help stays usable', async () => {
  for (const missing of ['permission', 'request', 'exit']) {
    const f = fullscreenFixture({ supported: missing !== 'permission' });
    if (missing === 'request') delete f.root.requestFullscreen;
    if (missing === 'exit') delete f.document.exitFullscreen;
    assert.equal(await f.controller.toggle(), false);
    assert.equal(f.button.textContent, 'FULLSCREEN HELP');
    assert.equal(f.button.disabled, false);
    assert.equal(f.enterCalls, 0);
    assert.equal(f.transitions, 0);
    assert.equal(f.notice.hidden, false);
    assert.match(f.status.textContent, /windowed.*browser tab.*iPhone\/iPad/);
    f.dismiss.emit('click');
    assert.equal(f.notice.hidden, true);
    assert.equal(f.button.focused, true);
  }
});

test('calls native API synchronously in gesture; labels follow actual state, not promise success', async () => {
  const f = fullscreenFixture();
  const pending = f.controller.toggle();
  assert.equal(f.enterCalls, 1);
  assert.equal(f.controller.pending, true);
  assert.equal(f.button.disabled, true);
  assert.equal(f.attributes.get('aria-busy'), 'true');
  assert.equal(f.button.textContent, 'ENTER FULLSCREEN');
  await pending;
  assert.equal(f.button.textContent, 'ENTER FULLSCREEN');
  f.change(f.root);
  assert.equal(f.button.textContent, 'EXIT FULLSCREEN');
  assert.equal(f.attributes.get('aria-pressed'), 'true');
  assert.match(f.status.textContent, /Escape/);
  await f.controller.toggle();
  assert.equal(f.exitCalls, 1);
  assert.equal(f.button.textContent, 'EXIT FULLSCREEN');
  f.change(null);
  assert.equal(f.button.textContent, 'ENTER FULLSCREEN');
  assert.equal(f.attributes.get('aria-pressed'), 'false');
  assert.equal(f.transitions, 4);
});

test('browser-driven exits pause once; unrelated or duplicate events never invent a transition', () => {
  const f = fullscreenFixture();
  f.change({});
  assert.equal(f.transitions, 0);
  f.change(f.root);
  f.change(f.root);
  assert.equal(f.transitions, 1);
  f.change(null);
  assert.equal(f.transitions, 2);
  assert.equal(f.attributes.get('aria-pressed'), 'false');
});

test('coalesces overlapping requests and recovers after rejection without claiming fullscreen', async () => {
  const f = fullscreenFixture();
  let reject;
  f.root.requestFullscreen = () => new Promise((resolve, fail) => { reject = fail; });
  const first = f.controller.toggle();
  assert.equal(await f.controller.toggle(), false);
  assert.equal(f.transitions, 1);
  reject(new TypeError('Permission denied'));
  assert.equal(await first, false);
  assert.match(f.status.textContent, /Permission denied.*windowed/);
  assert.equal(f.errors.length, 1);
  assert.equal(f.notice.hidden, false);
  assert.equal(f.button.disabled, false);
  assert.equal(f.attributes.get('aria-pressed'), 'false');
  f.root.requestFullscreen = () => Promise.resolve();
  assert.equal(await f.controller.toggle(), true);
});

test('synchronous errors, fullscreenerror and failed exits preserve authoritative state', async () => {
  const f = fullscreenFixture();
  f.root.requestFullscreen = () => { throw new Error('Unsupported request'); };
  assert.equal(await f.controller.toggle(), false);
  assert.match(f.status.textContent, /Unsupported request/);
  f.document.emit('fullscreenerror');
  assert.match(f.status.textContent, /browser rejected/);
  f.change(f.root);
  f.document.exitFullscreen = () => Promise.reject(new Error('Exit denied'));
  assert.equal(await f.controller.toggle(), false);
  assert.equal(f.attributes.get('aria-pressed'), 'true');
  assert.equal(f.button.textContent, 'EXIT FULLSCREEN');
  assert.equal(f.notice.hidden, false);
  assert.equal(f.errors.length, 3);
  f.change(null);
  assert.equal(f.attributes.get('aria-pressed'), 'false');
  assert.equal(f.notice.hidden, true);
});

test('button click enters, and external state still permits exit if permission is later restricted', async () => {
  const f = fullscreenFixture();
  f.button.emit('click');
  assert.equal(f.enterCalls, 1);
  await Promise.resolve();
  f.change(f.root);
  f.document.fullscreenEnabled = false;
  assert.equal(await f.controller.toggle(), true);
  assert.equal(f.exitCalls, 1);
});

test('Escape requests native exit, leaves browser default intact and cannot trigger Back/Resume on the same press', async () => {
  const f = fullscreenFixture();
  let backs = 0;
  f.window.addEventListener('keydown', () => backs++);
  f.change(f.root);
  const escape = f.window.emit('keydown', { code: 'Escape' });
  assert.equal(escape.prevented, false);
  assert.equal(escape.stopped, true);
  assert.equal(f.exitCalls, 1);
  assert.equal(backs, 0);
  f.change(null);
  f.window.emit('keydown', { code: 'Escape', repeat: true });
  assert.equal(backs, 0);
  f.window.emit('keyup', { code: 'Escape' });
  await Promise.resolve();
  f.window.emit('keydown', { code: 'Escape' });
  assert.equal(backs, 1);
});

test('transitions neutral-gate held keyboard and controller input for both co-op players', () => {
  let device;
  const f = fullscreenFixture({ onTransition() {
    device.active = false;
    device.context = 'pause';
    device.clear();
  } });
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let resumes = 0;
  device = new DeviceInput(() => { throw new Error('Escape reached gameplay handler'); }, () => resumes++,
    { window: f.window, now: () => 0, getPads: () => [pad] }, { mode: 'coop' });
  device.active = true;
  f.window.emit('keydown', { code: 'KeyD' });
  f.window.emit('keydown', { code: 'ArrowLeft' });
  pad.buttons[0].pressed = true;
  f.change(f.root);
  assert.equal(device.active, false);
  assert.equal(device.keys.size, 0);
  assert.ok(device.blockedKeys.has('KeyD'));
  assert.ok(device.blockedKeys.has('ArrowLeft'));
  assert.ok(device.blockedPads.has(0));
  f.window.emit('keydown', { code: 'Escape' });
  f.change(null);
  f.window.emit('keydown', { code: 'Escape', repeat: true });
  assert.equal(resumes, 0);
  device.active = true;
  f.window.emit('keydown', { code: 'KeyD', repeat: true });
  assert.equal(device.keys.size, 0);
  f.window.emit('keyup', { code: 'KeyD' });
  f.window.emit('keydown', { code: 'KeyD' });
  assert.ok(device.keys.has('KeyD'));
});
