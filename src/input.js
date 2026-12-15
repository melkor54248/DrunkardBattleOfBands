export const KEY_ACTIONS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'dodge', Space: 'jump', KeyE: 'special',
  Digit1: 'assist1', Digit2: 'assist2', Digit3: 'assist3', Digit4: 'assist4', Digit5: 'assist5',
};

export class Input {
  constructor(surface, onPause) {
    this.keys = new Set();
    this.buffered = new Map();
    this.pointers = new Map();
    this.active = false;
    this.surface = surface;
    window.addEventListener('keydown', (event) => {
      if (!this.active || event.target.closest('button, input, select, textarea')) return;
      if (event.code === 'Escape' || event.code === 'KeyP') {
        event.preventDefault();
        if (!event.repeat) onPause();
      } else if (KEY_ACTIONS[event.code]) {
        event.preventDefault();
        this.keys.add(event.code);
        const action = KEY_ACTIONS[event.code];
        if (!event.repeat && !['up', 'down', 'left', 'right'].includes(action)) {
          this.buffered.set(action, performance.now() + 120);
        }
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    surface.addEventListener('pointerdown', () => surface.focus());
    for (const button of document.querySelectorAll('[data-action]')) {
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        if (!this.active) return;
        button.setPointerCapture(event.pointerId);
        this.pointers.set(event.pointerId, button.dataset.action);
        if (!['up', 'down', 'left', 'right'].includes(button.dataset.action)) {
          this.buffered.set(button.dataset.action, performance.now() + 120);
        }
        button.classList.add('pressed');
        surface.focus();
      });
      const release = (event) => {
        this.pointers.delete(event.pointerId);
        button.classList.remove('pressed');
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    }
  }

  sample() {
    const actions = {};
    for (const key of this.keys) actions[KEY_ACTIONS[key]] = true;
    for (const action of this.pointers.values()) actions[action] = true;
    for (const [action, until] of this.buffered) {
      if (until >= performance.now()) actions[action] = true;
      else this.buffered.delete(action);
    }
    return actions;
  }

  clear() {
    this.keys.clear();
    this.buffered.clear();
    this.pointers.clear();
    for (const button of document.querySelectorAll('[data-action]')) button.classList.remove('pressed');
  }
}
