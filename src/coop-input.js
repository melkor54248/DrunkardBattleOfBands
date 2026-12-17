export const COOP_KEYS = [
  { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyF: 'light', KeyG: 'heavy',
    KeyH: 'dodge', Space: 'jump', KeyR: 'special', KeyT: 'revive',
    Digit1: 'assist1', Digit2: 'assist2', Digit3: 'assist3', Digit4: 'assist4', Digit5: 'assist5' },
  { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    KeyJ: 'light', KeyK: 'heavy', KeyL: 'dodge', Enter: 'jump', KeyO: 'special', ShiftRight: 'revive',
    Digit6: 'assist1', Digit7: 'assist2', Digit8: 'assist3', Digit9: 'assist4', Digit0: 'assist5' },
];
const COOP_HELD = new Set(['up', 'down', 'left', 'right', 'revive']);
const COOP_PAD_ACTIONS = { 0: 'jump', 1: 'dodge', 2: 'light', 3: 'heavy', 6: 'revive', 7: 'special',
  12: 'up', 13: 'down', 14: 'left', 15: 'right' };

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

export class CoopInput {
  constructor(onPause, onMenu, environment = {
    window, now: () => performance.now(), getPads: () => navigator.getGamepads ? navigator.getGamepads() : [],
  }) {
    this.environment = environment;
    this.onPause = onPause;
    this.onMenu = onMenu;
    this.active = false;
    this.assignments = ['keyboard', 'keyboard'];
    this.keys = new Set();
    this.blockedKeys = new Set();
    this.buffers = [new Map(), new Map()];
    this.held = [{}, {}];
    this.selectedAllies = [0, 0];
    this.previousPads = new Map();
    this.blockedPads = new Set();
    environment.window.addEventListener('keydown', (event) => {
      if (!this.active) return;
      if (['Escape', 'KeyP'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) this.onPause('Tour paused.');
        return;
      }
      if (event.target?.closest?.('button, input, select, textarea')) return;
      for (const [slot, map] of COOP_KEYS.entries()) {
        const action = map[event.code];
        if (!action || this.assignments[slot] !== 'keyboard') continue;
        event.preventDefault();
        if (this.blockedKeys.has(event.code)) return;
        this.keys.add(event.code);
        if (!event.repeat && !COOP_HELD.has(action)) this.queue(slot, action);
      }
    });
    environment.window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code); this.blockedKeys.delete(event.code);
    });
    environment.window.addEventListener('blur', () => this.clear());
    environment.window.addEventListener('gamepaddisconnected', (event) => {
      this.previousPads.delete(event.gamepad.index);
      if (this.active && this.assignments.includes(`pad${event.gamepad.index}`)) {
        this.clear();
        this.onPause('Controller disconnected. Reconnect it or change devices in Keys / Controllers.');
      }
    });
  }

  devicesError(assignments = this.assignments) { return coopDeviceError(assignments, this.environment.getPads()); }

  configure(assignments) {
    const error = this.devicesError(assignments);
    if (error) throw new Error(error);
    this.clear();
    this.assignments = [...assignments];
    this.clear();
  }

  queue(slot, action) {
    if (slot !== 0 && slot !== 1) throw new RangeError('Unknown co-op player.');
    if (!Object.values(COOP_KEYS[slot]).includes(action)) throw new Error(`Unknown co-op action: ${action}`);
    this.buffers[slot].set(action, this.environment.now() + 120);
  }

  clear() {
    for (const key of this.keys) this.blockedKeys.add(key);
    this.keys.clear();
    for (const buffer of this.buffers) buffer.clear();
    this.held = [{}, {}];
    for (const [index, pad] of Array.from(this.environment.getPads()).entries()) {
      if (pad && (pad.buttons.some((button) => button.pressed || button.value > 0.5) || pad.axes.some((axis) => Math.abs(axis) > 0.24))) {
        this.blockedPads.add(index);
      }
    }
  }

  poll() {
    const pads = this.environment.getPads();
    this.held = [{}, {}];
    if (this.active) {
      const error = coopDeviceError(this.assignments, pads);
      if (error) {
        this.previousPads.clear();
        this.clear();
        this.onPause(`Controller disconnected. ${error}`);
        return;
      }
    }
    let menuAction = null;
    for (const [index, pad] of Array.from(pads).entries()) {
      if (!pad?.connected || pad.mapping !== 'standard') { this.previousPads.delete(index); continue; }
      const buttons = pad.buttons.map((button) => Boolean(button.pressed || button.value > 0.5));
      const neutral = !buttons.some(Boolean) && pad.axes.every((axis) => Math.abs(axis) <= 0.24);
      const previous = this.previousPads.get(index);
      this.previousPads.set(index, buttons);
      if (!previous && !neutral) this.blockedPads.add(index);
      if (this.blockedPads.has(index)) {
        if (neutral) this.blockedPads.delete(index);
        continue;
      }
      const pressed = (button) => buttons[button] && !previous?.[button];
      const slot = this.assignments.indexOf(`pad${index}`);
      if (this.active) {
        if (slot < 0) continue;
        if (pressed(9)) { menuAction = 'pause'; continue; }
        for (const [button, action] of Object.entries(COOP_PAD_ACTIONS)) {
          if (buttons[button]) this.held[slot][action] = true;
          if (pressed(button) && !COOP_HELD.has(action)) this.queue(slot, action);
        }
        if (pad.axes[0] < -0.24) this.held[slot].left = true;
        if (pad.axes[0] > 0.24) this.held[slot].right = true;
        if (pad.axes[1] < -0.24) this.held[slot].up = true;
        if (pad.axes[1] > 0.24) this.held[slot].down = true;
        if (pressed(4)) this.selectedAllies[slot] = (this.selectedAllies[slot] + 1) % 5;
        if (pressed(5)) this.queue(slot, `assist${this.selectedAllies[slot] + 1}`);
      } else {
        const commands = { 0: 'activate', 1: 'back', 9: 'resume', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
        for (const [button, command] of Object.entries(commands)) if (pressed(button)) menuAction ||= command;
      }
    }
    if (menuAction === 'pause') this.onPause('Tour paused.');
    else if (menuAction) this.onMenu(menuAction);
  }

  sample() {
    if (!this.active) return [{}, {}];
    return COOP_KEYS.map((map, slot) => {
      const actions = { ...this.held[slot] };
      if (this.assignments[slot] === 'keyboard') for (const key of this.keys) {
        if (map[key]) actions[map[key]] = true;
      }
      for (const [action, until] of this.buffers[slot]) {
        if (until >= this.environment.now()) actions[action] = true;
        else this.buffers[slot].delete(action);
      }
      return actions;
    });
  }
}
