export const KEY_ACTIONS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'dodge', Space: 'jump', KeyE: 'special',
  Digit1: 'assist1', Digit2: 'assist2', Digit3: 'assist3', Digit4: 'assist4', Digit5: 'assist5',
};
const MOVE_ACTIONS = new Set(['up', 'down', 'left', 'right']);
const INPUT_ACTIONS = new Set(Object.values(KEY_ACTIONS));
const TAP_BUFFER_MS = 120;

export function wantsTouchControls({ width, coarse, touchPoints }, override = null) {
  if (!Number.isFinite(width) || width <= 0) throw new RangeError('Viewport width must be positive.');
  if (override !== null && typeof override !== 'boolean') throw new TypeError('Touch override must be boolean or null.');
  return override ?? (coarse || touchPoints > 0 || width < 1000);
}

export class Input {
  constructor(surface, onPause, environment = { window, document, now: () => performance.now() }) {
    this.keys = new Set();
    this.buffered = new Map();
    this.pointers = new Map();
    this.active = false;
    this.surface = surface;
    this.document = environment.document;
    this.now = environment.now;
    this.buttons = [...this.document.querySelectorAll('[data-action]')];
    this.buttonActions = new Map(this.buttons.map((button) => {
      const actions = button.dataset.action.trim().split(/\s+/);
      if (actions.some((action) => !INPUT_ACTIONS.has(action))) throw new Error(`Unknown control action: ${button.dataset.action}`);
      return [button, actions];
    }));
    environment.window.addEventListener('keydown', (event) => {
      if (!this.active) return;
      if (event.code === 'Escape' || event.code === 'KeyP') {
        event.preventDefault();
        if (!event.repeat) onPause();
        return;
      }
      if (event.target?.closest?.('button, input, select, textarea')) return;
      if (KEY_ACTIONS[event.code]) {
        event.preventDefault();
        this.keys.add(event.code);
        const action = KEY_ACTIONS[event.code];
        if (!event.repeat && !MOVE_ACTIONS.has(action)) {
          this.buffered.set(`key:${event.code}`, { action, until: this.now() + TAP_BUFFER_MS, pointerId: null });
        }
      }
    });
    environment.window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    environment.window.addEventListener('blur', () => this.clear());
    environment.window.addEventListener('pointerup', (event) => this.releasePointer(event.pointerId));
    environment.window.addEventListener('pointercancel', (event) => this.releasePointer(event.pointerId, true));
    surface.addEventListener('pointerdown', () => surface.focus({ preventScroll: true }));
    for (const button of this.buttons) {
      button.addEventListener('contextmenu', (event) => event.preventDefault());
      button.addEventListener('pointerdown', (event) => {
        if (!this.active || button.disabled || event.button !== 0) return;
        event.preventDefault();
        const actions = this.buttonActions.get(button);
        this.pointers.set(event.pointerId, { owner: button, button, actions, pad: button.closest('[data-move-pad]') });
        button.setPointerCapture(event.pointerId);
        for (const action of actions) {
          if (!MOVE_ACTIONS.has(action)) this.buffered.set(`pointer:${event.pointerId}:${action}`, { action, until: this.now() + TAP_BUFFER_MS, pointerId: event.pointerId });
        }
        this.refreshPressed(button);
        surface.focus({ preventScroll: true });
      });
      button.addEventListener('pointermove', (event) => {
        const pointer = this.pointers.get(event.pointerId);
        if (!pointer?.pad) return;
        event.preventDefault();
        const hit = this.document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-action]');
        const next = hit && !hit.disabled && hit.closest('[data-move-pad]') === pointer.pad ? hit : null;
        const previous = pointer.button;
        pointer.button = next;
        pointer.actions = next ? this.buttonActions.get(next) : [];
        this.refreshPressed(previous);
        this.refreshPressed(next);
      });
      const release = (event) => this.releasePointer(event.pointerId);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', (event) => this.releasePointer(event.pointerId, true));
      button.addEventListener('lostpointercapture', (event) => this.releasePointer(event.pointerId, true));
      button.addEventListener('click', (event) => {
        if (event.detail !== 0 || !this.active || button.disabled) return;
        for (const action of this.buttonActions.get(button)) this.buffered.set(`click:${action}`, { action, until: this.now() + TAP_BUFFER_MS, pointerId: null });
        surface.focus({ preventScroll: true });
      });
    }
  }

  refreshPressed(button) {
    if (button) button.classList.toggle('pressed', [...this.pointers.values()].some((pointer) => pointer.button === button));
  }

  releasePointer(id, cancelled = false) {
    const pointer = this.pointers.get(id);
    if (!pointer) return;
    this.pointers.delete(id);
    if (cancelled) {
      for (const [key, queued] of this.buffered) if (queued.pointerId === id) this.buffered.delete(key);
    }
    this.refreshPressed(pointer.button);
    if (pointer.owner.hasPointerCapture(id)) pointer.owner.releasePointerCapture(id);
  }

  sample() {
    const actions = {};
    if (!this.active) return actions;
    for (const key of this.keys) actions[KEY_ACTIONS[key]] = true;
    for (const pointer of this.pointers.values()) for (const action of pointer.actions) actions[action] = true;
    for (const [key, queued] of this.buffered) {
      if (queued.until >= this.now()) actions[queued.action] = true;
      else this.buffered.delete(key);
    }
    return actions;
  }

  clear() {
    this.keys.clear();
    this.buffered.clear();
    const captured = [...this.pointers];
    this.pointers.clear();
    for (const [id, pointer] of captured) {
      if (pointer.owner.hasPointerCapture(id)) pointer.owner.releasePointerCapture(id);
    }
    for (const button of this.buttons) button.classList.remove('pressed');
  }
}
