export function wantsImmersiveFullscreen({ fullscreen, desktop, width, touchOverride = null }) {
  return fullscreen && desktop && width >= 1000 && touchOverride !== true;
}

export class FullscreenController {
  constructor({ root, button, status, notice, dismiss, document, window, onTransition, onError = console.warn }) {
    this.root = root;
    this.button = button;
    this.status = status;
    this.notice = notice;
    this.document = document;
    this.onTransition = onTransition;
    this.onError = onError;
    this.pending = false;
    this.active = this.isActive();
    this.escapeHeld = false;
    button.addEventListener('click', () => { void this.toggle(); });
    dismiss.addEventListener('click', () => { notice.hidden = true; button.focus({ preventScroll: true }); });
    document.addEventListener('fullscreenchange', () => {
      const active = this.isActive();
      if (active !== this.active) {
        this.active = active;
        this.onTransition();
        this.message(active ? 'Fullscreen on. Use Exit Fullscreen or the browser exit control (usually Escape).' :
          'Fullscreen off. Windowed play is available.');
      }
      this.sync();
    });
    document.addEventListener('fullscreenerror', () => {
      this.failure('The browser rejected fullscreen. Use windowed play, or retry from a supported browser tab.');
      this.sync();
    });
    // Let the browser handle Escape, but not the game's Pause/Back/Resume too.
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      if (!event.repeat) this.escapeHeld = false;
      if (this.isActive() || this.pending || this.escapeHeld) {
        this.escapeHeld = true;
        event.stopImmediatePropagation();
        if (this.isActive() && !this.pending) void this.toggle();
        else this.onTransition();
      }
    }, { capture: true });
    window.addEventListener('keyup', (event) => {
      if (event.code === 'Escape' && this.escapeHeld) {
        this.escapeHeld = false;
        event.stopImmediatePropagation();
      }
    }, { capture: true });
    this.sync();
    if (!this.available()) this.message(this.unavailableMessage(), true);
  }

  isActive() { return this.document.fullscreenElement === this.root; }
  available() {
    return this.document.fullscreenEnabled === true &&
      typeof this.root.requestFullscreen === 'function' && typeof this.document.exitFullscreen === 'function';
  }
  unavailableMessage() {
    return 'Fullscreen is unavailable in this browser or embedded view. Keep playing windowed, or open the game in a browser tab with Fullscreen API support. Some iPhone/iPad browsers do not support this.';
  }
  message(text, visible = false) {
    this.status.textContent = text;
    this.notice.hidden = !visible;
  }
  failure(text) { this.message(text, true); this.onError(text); }
  sync() {
    const active = this.isActive();
    this.button.textContent = active ? 'EXIT FULLSCREEN' : this.available() ? 'ENTER FULLSCREEN' : 'FULLSCREEN HELP';
    this.button.setAttribute('aria-pressed', String(active));
    this.button.setAttribute('aria-busy', String(this.pending));
    this.button.disabled = this.pending;
  }
  async toggle() {
    if (this.pending) return false;
    if (!this.isActive() && !this.available()) {
      this.message(this.unavailableMessage(), true);
      this.sync();
      return false;
    }
    this.pending = true;
    this.sync();
    this.onTransition();
    try {
      // The API call must stay in the original click's user-activation stack.
      if (this.isActive()) await this.document.exitFullscreen();
      else await this.root.requestFullscreen();
      return true;
    } catch (error) {
      this.failure(`Fullscreen change failed: ${error.message || String(error)}. Use windowed play, or retry with the header button in a supported browser tab.`);
      return false;
    } finally {
      this.pending = false;
      this.sync();
    }
  }
}
