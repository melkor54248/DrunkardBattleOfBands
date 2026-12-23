import { DEFAULT_COOP_KEYS, CONTROL_ACTIONS, MENU_ACTIONS, INPUT_TIMING, defaultControls, cloneControls, controlsIssues, keyActionMap, profileFor, padTokenValue, controllerFamily, actionLabel, mergeActions } from './bindings.js';

export const COOP_KEYS = DEFAULT_COOP_KEYS;
const HELD_CONTROL_ACTIONS = new Set(['up', 'down', 'left', 'right', 'revive']);
const AXIS_DIRECTIONS = { left: ['moveX', -1], right: ['moveX', 1], up: ['moveY', -1], down: ['moveY', 1] };

export function supportsLocalCoop({ userAgent = '', platform = '', maxTouchPoints = 0, mobile = false }) {
  return !mobile && !/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) &&
    !(platform === 'MacIntel' && maxTouchPoints > 1);
}
export function coopDeviceError(assignments, pads) {
  if (!Array.isArray(assignments) || assignments.length !== 2 ||
      assignments.some((device) => device !== 'keyboard' && !/^pad[0-3]$/.test(device))) return 'Choose a supported device for each player.';
  if (assignments[0] !== 'keyboard' && assignments[0] === assignments[1]) return 'Each controller can belong to only one player.';
  for (const [slot, device] of assignments.entries()) {
    if (device === 'keyboard') continue;
    const pad = pads[Number(device.slice(3))];
    if (!pad?.connected) return `P${slot + 1}: connect controller ${Number(device.slice(3)) + 1} and press a button, or choose keyboard.`;
    if (pad.mapping !== 'standard') return `P${slot + 1}: this controller needs standard browser mapping. Choose another device.`;
  }
  return '';
}

export class DeviceInput {
  constructor(onPause, onMenu, environment = {
    window, now: () => performance.now(), getPads: () => navigator.getGamepads ? navigator.getGamepads() : [],
    supported: typeof navigator.getGamepads === 'function',
  }, options = {}) {
    this.environment = environment;
    this.onPause = onPause; this.onMenu = onMenu;
    this.warn = options.warn || ((message) => console.warn(message));
    this.active = false; this.context = 'menu'; this.mode = options.mode === undefined ? 'coop' : options.mode;
    if (!['solo', 'coop'].includes(this.mode)) throw new RangeError('Unknown input mode.');
    const controls = options.controls === undefined ? defaultControls() : options.controls;
    const issues = controlsIssues(controls);
    if (issues.length) throw new TypeError(issues[0]);
    this.controls = cloneControls(controls);
    this.assignments = [this.controls.devices.p1, this.controls.devices.p2];
    this.keys = new Set(); this.physicalKeys = new Set(); this.blockedKeys = new Set();
    this.buffers = [new Map(), new Map()]; this.held = [{}, {}]; this.axisMove = [{}, {}];
    this.selectedAllies = [0, 0]; this.lastDevice = ['keyboard', 'keyboard'];
    this.previousPads = new Map(); this.blockedPads = new Set(); this.menuRepeats = new Map();
    this.autoPadIndex = null; this.capture = null;
    this.gamepadProblem = environment.supported === false ? 'Gamepad API is unavailable in this browser; keyboard/touch still work.' : '';
    this.padSnapshots = []; this.padFamilies = new Map();
    this.resetPromptDevices();
    environment.window.addEventListener('keydown', (event) => this.keyDown(event), { capture: true });
    environment.window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code); this.physicalKeys.delete(event.code); this.blockedKeys.delete(event.code);
    });
    environment.window.addEventListener('blur', () => this.clear());
    environment.window.addEventListener('gamepaddisconnected', (event) => {
      this.previousPads.delete(event.gamepad.index);
      if (this.active && this.ownedSlots().some((device) => device === `pad${event.gamepad.index}`)) {
        this.clear();
        this.onPause('Controller disconnected. Reconnect it or choose keyboard in Controls.');
      }
    });
  }

  readPads() {
    try {
      const pads = Array.from(this.environment.getPads());
      if (this.environment.supported !== false) this.gamepadProblem = '';
      return pads;
    }
    catch (error) {
      if (error.name !== 'SecurityError') throw error;
      if (!this.gamepadProblem) {
        this.gamepadProblem = 'Browser permissions block controllers. Use keyboard/touch, or enable Gamepad API access.';
        this.warn(this.gamepadProblem);
      }
      return [];
    }
  }
  ownedSlots() {
    if (this.mode === 'coop') return this.assignments;
    const device = this.controls.devices.solo;
    return [device === 'auto' ? this.autoPadIndex === null ? 'keyboard' : `pad${this.autoPadIndex}` : device];
  }
  profile(slot = 0) { return profileFor(this.mode, slot); }
  resetPromptDevices() {
    const devices = this.ownedSlots();
    this.lastDevice = [0, 1].map((slot) => devices[slot]?.startsWith('pad') ? devices[slot] : 'keyboard');
  }
  devicesError(assignments = this.assignments, snapshot = null) {
    const pads = snapshot || this.readPads();
    const devices = this.mode === 'coop' ? assignments : this.ownedSlots();
    const error = coopDeviceError([devices[0], devices[1] || 'keyboard'], pads);
    if (error) return this.gamepadProblem || error;
    for (const [slot, device] of devices.entries()) {
      if (device === 'keyboard') continue;
      const pad = pads[Number(device.slice(3))], config = this.controls.profiles[this.profile(slot)];
      const required = ['up', 'down', 'left', 'right', 'light', 'heavy', 'dodge', 'jump', 'special', 'pause',
        ...(this.mode === 'coop' ? ['revive'] : [])];
      const available = (token) => token.startsWith('b') ? Number(token.slice(1)) < pad.buttons.length : Number(token[1]) < pad.axes.length;
      for (const [kind, actions] of [['gamepad', required], ['menu', MENU_ACTIONS]]) {
        for (const action of actions) if (!config[kind][action].some(available)) return `P${slot + 1}: this controller lacks a binding for ${action}. Rebind or reset Controls.`;
      }
      if (!['assist1', 'assist2', 'assist3', 'assist4', 'assist5'].every((action) => config.gamepad[action].some(available)) &&
          !['allyNext', 'allyCall'].every((action) => config.gamepad[action].some(available))) return `P${slot + 1}: controller alliance bindings are unavailable. Rebind Controls.`;
    }
    return '';
  }
  configure(assignments) {
    const error = this.devicesError(assignments);
    if (error) throw new Error(error);
    this.clear(); this.assignments = [...assignments]; this.clear();
  }
  setMode(mode) {
    if (!['solo', 'coop'].includes(mode)) throw new RangeError('Unknown input mode.');
    if (mode === this.mode) return;
    this.clear(); this.mode = mode;
    this.resetPromptDevices();
    this.clear();
  }
  setControls(value) {
    const issues = controlsIssues(value);
    if (issues.length) throw new TypeError(issues[0]);
    this.clear();
    if (this.controls.devices.solo !== value.devices.solo) this.autoPadIndex = null;
    this.controls = cloneControls(value);
    this.assignments = [value.devices.p1, value.devices.p2];
    this.resetPromptDevices();
    this.clear();
  }
  queue(slot, action) {
    if (slot !== 0 && slot !== 1) throw new RangeError('Unknown co-op player.');
    if (!CONTROL_ACTIONS.includes(action)) throw new Error(`Unknown control action: ${action}`);
    this.buffers[slot].set(action, this.environment.now() + INPUT_TIMING.tapMs);
  }
  keyDown(event) {
    if (event.repeat && !this.physicalKeys.has(event.code)) this.blockedKeys.add(event.code);
    this.physicalKeys.add(event.code);
    if (this.capture) {
      event.preventDefault(); event.stopImmediatePropagation?.();
      if (event.code === 'Escape') { this.finishCapture({ cancelled: true }); return; }
      if (this.capture.kind === 'keyboard' && !event.repeat && !this.blockedKeys.has(event.code)) {
        if (event.ctrlKey || event.altKey || event.metaKey) this.capture.callback({ error: 'Browser/system shortcuts cannot be bound. Press a single key.' });
        else this.finishCapture({ token: event.code });
      }
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation?.();
      if (!event.repeat) this.active ? this.onPause('Tour paused.') : this.onMenu('back');
      return;
    }
    const interactive = event.target?.closest?.('button, input, select, textarea, [contenteditable="true"]');
    if (interactive && ['Enter', 'Space'].includes(event.code)) {
      if (event.repeat || this.blockedKeys.has(event.code)) {
        event.preventDefault(); event.stopImmediatePropagation?.();
      }
      return;
    }
    if (!this.active) {
      if (['comic', 'leader-story'].includes(this.context) && !event.repeat) {
        const maps = (this.mode === 'coop' ? ['p1', 'p2'] : ['solo']).map((id) => this.controls.profiles[id].keyboard);
        const command = event.code === 'ArrowLeft' || maps.some((map) => map.left.includes(event.code)) ? 'left' :
          event.code === 'ArrowRight' || maps.some((map) => map.right.includes(event.code)) ? 'right' : null;
        if (command) { event.preventDefault(); this.onMenu(command); }
      } else if (this.context === 'pause' && !event.repeat &&
          (this.mode === 'coop' ? ['p1', 'p2'] : ['solo']).some((id) =>
            this.controls.profiles[id].keyboard.pause.includes(event.code))) {
        event.preventDefault(); this.onMenu('resume');
      }
      return;
    }
    for (let slot = 0; slot < (this.mode === 'coop' ? 2 : 1); slot++) {
      if (this.mode === 'coop' && this.assignments[slot] !== 'keyboard') continue;
      const action = keyActionMap(this.controls.profiles[this.profile(slot)].keyboard)[event.code];
      if (!action) continue;
      if (action === 'pause') { event.preventDefault(); if (!event.repeat) this.onPause('Tour paused.'); return; }
      if (interactive) return;
      event.preventDefault();
      if (this.blockedKeys.has(event.code)) return;
      this.keys.add(event.code);
      this.lastDevice[slot] = 'keyboard';
      if (!event.repeat && action === 'allyNext') this.selectedAllies[slot] = (this.selectedAllies[slot] + 1) % 5;
      else if (!event.repeat && action === 'allyCall') this.queue(slot, `assist${this.selectedAllies[slot] + 1}`);
      else if (!event.repeat && !HELD_CONTROL_ACTIONS.has(action)) this.queue(slot, action);
    }
  }
  clear() {
    for (const key of this.physicalKeys) this.blockedKeys.add(key);
    this.keys.clear(); this.buffers.forEach((buffer) => buffer.clear());
    this.held = [{}, {}]; this.axisMove = [{}, {}]; this.menuRepeats.clear();
    for (const [index, pad] of this.readPads().entries()) if (pad && !this.padNeutral(pad)) this.blockedPads.add(index);
  }
  padNeutral(pad) {
    return !pad.buttons.some((button) => button.pressed || button.value > 0.5) &&
      pad.axes.every((axis) => Math.abs(axis) <= this.controls.deadZone);
  }
  beginCapture(kind, callback) {
    if (!['keyboard', 'gamepad'].includes(kind)) throw new RangeError('Unknown capture device.');
    this.clear(); this.capture = { kind, callback };
  }
  finishCapture(result) {
    const callback = this.capture?.callback;
    this.capture = null; this.clear(); callback?.(result);
  }
  cancelCapture() { if (this.capture) this.finishCapture({ cancelled: true }); }
  prompt(slot, action, kind = null, menu = false) {
    const device = this.lastDevice[slot];
    const keyboardOnly = this.mode === 'coop' ? this.assignments[slot] === 'keyboard' : this.controls.devices.solo === 'keyboard';
    const pad = !keyboardOnly && device.startsWith('pad') ? this.padSnapshots[Number(device.slice(3))] : null;
    const usePad = !keyboardOnly && device.startsWith('pad');
    const family = pad ? controllerFamily(pad) : usePad ? this.padFamilies.get(Number(device.slice(3))) || 'xbox' : 'xbox';
    return actionLabel(this.controls, this.profile(slot), menu ? 'menu' : kind || (usePad ? 'gamepad' : 'keyboard'), action, family);
  }
  poll() {
    const pads = this.readPads();
    this.padSnapshots = pads;
    this.held = [{}, {}]; this.axisMove = [{}, {}];
    if (this.active) {
      const error = this.devicesError(this.assignments, pads);
      if (error) { this.previousPads.clear(); this.clear(); this.onPause(`Controller disconnected. ${error}`); return; }
    }
    let menuAction = null;
    for (const [index, pad] of pads.entries()) {
      if (!pad?.connected || pad.mapping !== 'standard') { this.previousPads.delete(index); continue; }
      this.padFamilies.set(index, controllerFamily(pad));
      const buttons = pad.buttons.map((button) => Boolean(button.pressed || button.value > 0.5));
      const neutral = this.padNeutral(pad), previous = this.previousPads.get(index);
      const snapshot = { buttons, values: new Map(), id: pad.id || String(index) };
      this.previousPads.set(index, snapshot);
      if (!previous && !neutral) this.blockedPads.add(index);
      if (this.blockedPads.has(index)) {
        if (neutral) this.blockedPads.delete(index);
        continue;
      }
      if (this.capture) {
        if (this.capture.kind === 'keyboard') {
          const owner = Math.max(0, this.ownedSlots().indexOf(`pad${index}`));
          const tokens = this.controls.profiles[this.profile(owner)].menu.back;
          const value = Math.max(0, ...tokens.map((token) => padTokenValue(pad, token, this.controls.deadZone)));
          snapshot.values.set('captureBack', value);
          if (value >= INPUT_TIMING.axisPress && (previous?.values.get('captureBack') || 0) < INPUT_TIMING.axisPress) {
            this.finishCapture({ cancelled: true }); return;
          }
        } else {
          const button = buttons.findIndex((held, buttonIndex) => held && !previous?.buttons[buttonIndex]);
          const axis = pad.axes.findIndex((value) => Math.abs(value) >= INPUT_TIMING.axisPress);
          if (button >= 0 || axis >= 0) { this.finishCapture({ token: button >= 0 ? `b${button}` : `a${axis}${pad.axes[axis] < 0 ? '-' : '+'}` }); return; }
        }
        continue;
      }
      if (this.mode === 'solo' && this.controls.devices.solo === 'auto' && this.autoPadIndex === null && !neutral) this.autoPadIndex = index;
      const owned = this.ownedSlots();
      const slot = owned.indexOf(`pad${index}`);
      if (this.active && slot < 0) continue;
      if (this.active && previous && previous.id !== snapshot.id) {
        this.clear(); this.onPause('Controller changed. Release controls, then resume deliberately.'); return;
      }
      const profile = this.profile(Math.max(0, slot));
      const map = this.controls.profiles[profile][this.active ? 'gamepad' : 'menu'];
      for (const [action, tokens] of Object.entries(map)) {
        const value = Math.max(0, ...tokens.map((token) => padTokenValue(pad, token, this.controls.deadZone)));
        snapshot.values.set(action, value);
        const was = previous?.values.get(action) || 0;
        const pressed = value >= INPUT_TIMING.axisPress && was < INPUT_TIMING.axisPress;
        if (this.active) {
          if (value > 0) this.lastDevice[slot] = `pad${index}`;
          if (action === 'pause') { if (pressed) menuAction = 'pause'; continue; }
          if (action === 'allyNext') { if (pressed) this.selectedAllies[slot] = (this.selectedAllies[slot] + 1) % 5; continue; }
          if (action === 'allyCall') { if (pressed) this.queue(slot, `assist${this.selectedAllies[slot] + 1}`); continue; }
          if (AXIS_DIRECTIONS[action]) {
            const axisValue = Math.max(0, ...tokens.filter((token) => token.startsWith('a')).map((token) => padTokenValue(pad, token, this.controls.deadZone)));
            if (axisValue) {
              const [coordinate, sign] = AXIS_DIRECTIONS[action];
              this.axisMove[slot][coordinate] = (this.axisMove[slot][coordinate] || 0) + sign * axisValue;
            }
            if (tokens.some((token) => token.startsWith('b') && padTokenValue(pad, token))) this.held[slot][action] = true;
          } else {
            if (value >= INPUT_TIMING.axisPress && (action !== 'revive' || this.mode === 'coop')) this.held[slot][action] = true;
            if (pressed && !HELD_CONTROL_ACTIONS.has(action)) this.queue(slot, action);
          }
        } else {
          const repeatKey = `${index}:${action}`;
          if (value < INPUT_TIMING.axisPress) this.menuRepeats.delete(repeatKey);
          const due = this.menuRepeats.get(repeatKey);
          const repeat = AXIS_DIRECTIONS[action] && due !== undefined && this.environment.now() >= due;
          if (pressed || repeat) {
            this.lastDevice[Math.max(0, slot)] = `pad${index}`;
            menuAction ||= action === 'pause' ? 'resume' : action;
            this.menuRepeats.set(repeatKey, this.environment.now() + (pressed ? INPUT_TIMING.menuDelayMs : INPUT_TIMING.menuRepeatMs));
          }
        }
      }
    }
    if (menuAction === 'pause') this.onPause('Tour paused.');
    else if (menuAction) this.onMenu(menuAction);
  }
  sample() {
    if (!this.active) return [{}, {}];
    return [0, 1].map((slot) => {
      if (this.mode === 'solo' && slot) return {};
      const actions = { ...this.held[slot] };
      if (this.mode === 'solo' || this.assignments[slot] === 'keyboard') {
        const map = keyActionMap(this.controls.profiles[this.profile(slot)].keyboard);
        for (const key of this.keys) if (map[key] && !['allyNext', 'allyCall', 'pause'].includes(map[key])) actions[map[key]] = true;
      }
      for (const [action, until] of this.buffers[slot]) {
        if (until >= this.environment.now()) actions[action] = true;
        else this.buffers[slot].delete(action);
      }
      const axis = this.axisMove[slot];
      if (axis.moveX || axis.moveY) {
        const x = (axis.moveX || 0) + Number(Boolean(actions.right)) - Number(Boolean(actions.left));
        const y = (axis.moveY || 0) + Number(Boolean(actions.down)) - Number(Boolean(actions.up));
        const length = Math.max(1, Math.hypot(x, y));
        actions.moveX = x / length; actions.moveY = y / length;
        if (x) actions[x > 0 ? 'right' : 'left'] = true;
        if (y) actions[y > 0 ? 'down' : 'up'] = true;
      }
      return mergeActions(actions);
    });
  }
}
