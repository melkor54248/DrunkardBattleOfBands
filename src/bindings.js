export const CONTROL_PROFILES = ['solo', 'p1', 'p2'];
export const CONTROL_ACTIONS = ['up', 'down', 'left', 'right', 'light', 'heavy', 'dodge', 'jump', 'special',
  'revive', 'allyNext', 'allyCall', 'assist1', 'assist2', 'assist3', 'assist4', 'assist5', 'pause'];
export const MENU_ACTIONS = ['up', 'down', 'left', 'right', 'activate', 'back', 'pause'];
export const ACTION_LABELS = {
  up: 'Move up', down: 'Move down', left: 'Move left', right: 'Move right', light: 'Strike', heavy: 'Heavy',
  dodge: 'Dodge', jump: 'Jump', special: 'Signature', revive: 'Hold revive', allyNext: 'Select next alliance',
  allyCall: 'Call selected alliance', assist1: 'Call Crystal Tears', assist2: 'Call Iron Bastion',
  assist3: 'Call Steel Revenants', assist4: 'Call Redline Riot', assist5: 'Call Ashen Requiem',
  pause: 'Pause / resume', activate: 'Confirm', back: 'Back / skip comic',
};
export const INPUT_TIMING = Object.freeze({ tapMs: 120, axisPress: 0.65, menuDelayMs: 350, menuRepeatMs: 120 });
const REQUIRED_GAME_ACTIONS = ['up', 'down', 'left', 'right', 'light', 'heavy', 'dodge', 'jump', 'special'];
const DEVICE_CHOICES = ['keyboard', 'pad0', 'pad1', 'pad2', 'pad3'];
const KEY_PATTERN = /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter|Shift(Left|Right)|Numpad([0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter)|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backspace|CapsLock)$/;
const PAD_PATTERN = /^(b([0-9]|1[0-5])|a[0-3][+-])$/;

const SOLO_KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right', KeyJ: 'light', KeyK: 'heavy', KeyL: 'dodge', Space: 'jump', KeyE: 'special',
  Digit1: 'assist1', Digit2: 'assist2', Digit3: 'assist3', Digit4: 'assist4', Digit5: 'assist5',
};
const PARTY_KEYS = [
  { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyF: 'light', KeyG: 'heavy', KeyH: 'dodge',
    Space: 'jump', KeyR: 'special', KeyT: 'revive', Digit1: 'assist1', Digit2: 'assist2', Digit3: 'assist3', Digit4: 'assist4', Digit5: 'assist5' },
  { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyJ: 'light', KeyK: 'heavy', KeyL: 'dodge',
    Enter: 'jump', KeyO: 'special', ShiftRight: 'revive', Digit6: 'assist1', Digit7: 'assist2', Digit8: 'assist3', Digit9: 'assist4', Digit0: 'assist5' },
];
export const DEFAULT_SOLO_KEYS = Object.freeze(SOLO_KEYS);
export const DEFAULT_COOP_KEYS = Object.freeze(PARTY_KEYS.map((map) => Object.freeze(map)));

function actionMap(actions, entries) {
  return Object.fromEntries(actions.map((action) => [action, [...(entries[action] || [])]]));
}
function keyboardMap(keys) {
  const result = actionMap(CONTROL_ACTIONS, { pause: ['KeyP'] });
  for (const [key, action] of Object.entries(keys)) result[action].push(key);
  return result;
}
function padGame(profile) {
  return actionMap(CONTROL_ACTIONS, {
    up: ['a1-', 'b12'], down: ['a1+', 'b13'], left: ['a0-', 'b14'], right: ['a0+', 'b15'],
    light: ['b2'], heavy: ['b3'], dodge: ['b1'], jump: ['b0'], special: ['b7'],
    revive: profile === 'solo' ? [] : ['b6'], allyNext: ['b4'], allyCall: ['b5'], pause: ['b9'],
  });
}
export function defaultControlProfile(profile) {
  if (!CONTROL_PROFILES.includes(profile)) throw new RangeError('Unknown control profile.');
  return { keyboard: keyboardMap(profile === 'solo' ? SOLO_KEYS : PARTY_KEYS[profile === 'p1' ? 0 : 1]),
    gamepad: padGame(profile), menu: actionMap(MENU_ACTIONS, {
      up: ['a1-', 'b12'], down: ['a1+', 'b13'], left: ['a0-', 'b14'], right: ['a0+', 'b15'],
      activate: ['b0'], back: ['b1'], pause: ['b9'],
    }) };
}
export function defaultControls() {
  return { version: 1, deadZone: 0.24, devices: { solo: 'auto', p1: 'keyboard', p2: 'keyboard' },
    profiles: Object.fromEntries(CONTROL_PROFILES.map((profile) => [profile, defaultControlProfile(profile)])) };
}
export function cloneControls(value) { return JSON.parse(JSON.stringify(value)); }
export function profileFor(mode, slot = 0) { return mode === 'coop' ? slot ? 'p2' : 'p1' : 'solo'; }
export function keyActionMap(map) {
  return Object.fromEntries(Object.entries(map).flatMap(([action, tokens]) => tokens.map((token) => [token, action])));
}

function exactKeys(value, names) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === names.length && names.every((name) => Object.hasOwn(value, name));
}
export function controlsIssues(value) {
  if (!exactKeys(value, ['version', 'deadZone', 'devices', 'profiles']) || value.version !== 1 ||
      !Number.isFinite(value.deadZone) || value.deadZone < 0.05 || value.deadZone > 0.5 ||
      !exactKeys(value.devices, CONTROL_PROFILES) || !exactKeys(value.profiles, CONTROL_PROFILES)) return ['Unsupported or invalid controls schema.'];
  const issues = [];
  for (const profile of CONTROL_PROFILES) {
    if (![...DEVICE_CHOICES, ...(profile === 'solo' ? ['auto'] : [])].includes(value.devices[profile])) issues.push(`${profile}: invalid device.`);
    const config = value.profiles[profile];
    if (!exactKeys(config, ['keyboard', 'gamepad', 'menu'])) return [`${profile}: invalid binding groups.`];
    for (const kind of ['keyboard', 'gamepad', 'menu']) {
      const actions = kind === 'menu' ? MENU_ACTIONS : CONTROL_ACTIONS;
      const map = config[kind];
      if (!exactKeys(map, actions)) return [`${profile}: invalid ${kind} actions.`];
      const used = new Map();
      for (const action of actions) {
        const tokens = map[action];
        if (!Array.isArray(tokens) || tokens.length > 2 || tokens.some((token) => typeof token !== 'string' ||
            !(kind === 'keyboard' ? KEY_PATTERN : PAD_PATTERN).test(token))) return [`${profile}: invalid ${kind} binding for ${ACTION_LABELS[action]}.`];
        for (const token of tokens) {
          if (used.has(token)) issues.push(`${profile} ${kind}: ${bindingLabel(token, kind)} conflicts between ${ACTION_LABELS[used.get(token)]} and ${ACTION_LABELS[action]}.`);
          used.set(token, action);
        }
      }
      const required = kind === 'menu' ? MENU_ACTIONS : [...REQUIRED_GAME_ACTIONS, ...(profile !== 'solo' ? ['revive'] : []), ...(kind === 'gamepad' ? ['pause'] : [])];
      for (const action of required) if (!map[action].length) issues.push(`${profile} ${kind}: ${ACTION_LABELS[action]} needs a binding.`);
      if (kind !== 'menu' && !['assist1', 'assist2', 'assist3', 'assist4', 'assist5'].every((action) => map[action].length) &&
          !(map.allyNext.length && map.allyCall.length)) issues.push(`${profile} ${kind}: bind all five alliances, or both Select alliance and Call alliance.`);
    }
  }
  if (value.devices.p1 !== 'keyboard' && value.devices.p1 === value.devices.p2) issues.push('Each co-op controller can belong to only one player.');
  if (value.devices.p1 === 'keyboard' && value.devices.p2 === 'keyboard') {
    const first = keyActionMap(value.profiles.p1.keyboard);
    for (const [key, action] of Object.entries(keyActionMap(value.profiles.p2.keyboard))) {
      if (first[key] && !(first[key] === 'pause' && action === 'pause')) issues.push(`Shared keyboard: ${bindingLabel(key, 'keyboard')} conflicts between P1 ${ACTION_LABELS[first[key]]} and P2 ${ACTION_LABELS[action]}.`);
    }
  }
  return issues;
}
export function validControls(value) { return controlsIssues(value).length === 0; }

export function controllerFamily(pad) {
  return /DualSense|DualShock|PlayStation|Sony|054c|^Wireless Controller/i.test(pad?.id || '') ? 'playstation' : 'xbox';
}
export function bindingLabel(token, kind, family = 'xbox') {
  if (!token) return 'Unbound';
  if (kind === 'keyboard') {
    const names = { Space: 'Space', ShiftRight: 'Right Shift', ShiftLeft: 'Left Shift', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
    return names[token] || token.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
  }
  if (token.startsWith('a')) return `${Number(token[1]) < 2 ? 'LS' : 'RS'} ${Number(token[1]) % 2 ? token.endsWith('-') ? 'up' : 'down' : token.endsWith('-') ? 'left' : 'right'}`;
  const xbox = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS click', 'RS click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'];
  const ps = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', ...xbox.slice(12)];
  return (family === 'playstation' ? ps : xbox)[Number(token.slice(1))] || `Button ${token.slice(1)}`;
}
export function actionLabel(controls, profile, kind, action, family = 'xbox') {
  const labels = controls.profiles[profile][kind][action].map((token) => bindingLabel(token, kind, family));
  if (kind === 'keyboard' && action === 'pause') labels.push('Esc');
  return labels.join(' / ') || 'Unbound';
}
export function padTokenValue(pad, token, deadZone = 0.24) {
  if (typeof token !== 'string' || !PAD_PATTERN.test(token)) throw new TypeError('Invalid controller input token.');
  if (token.startsWith('b')) {
    const button = pad.buttons[Number(token.slice(1))];
    return button?.pressed || button?.value > 0.5 ? 1 : 0;
  }
  const raw = pad.axes[Number(token[1])];
  if (!Number.isFinite(raw)) return 0;
  const directed = Math.max(0, Math.min(1, raw * (token.endsWith('-') ? -1 : 1)));
  return directed <= deadZone ? 0 : (directed - deadZone) / (1 - deadZone);
}
export function mergeActions(...sources) {
  const result = {};
  let x = 0, y = 0;
  const analog = sources.some((source) => source.moveX !== undefined || source.moveY !== undefined);
  for (const source of sources) {
    for (const [action, held] of Object.entries(source)) if (held && !['moveX', 'moveY'].includes(action)) result[action] = true;
    x += source.moveX ?? Number(Boolean(source.right)) - Number(Boolean(source.left));
    y += source.moveY ?? Number(Boolean(source.down)) - Number(Boolean(source.up));
  }
  if (analog) {
    const length = Math.max(1, Math.hypot(x, y));
    result.moveX = x / length; result.moveY = y / length;
  }
  return result;
}
