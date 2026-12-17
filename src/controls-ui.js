import { CONTROL_PROFILES, CONTROL_ACTIONS, MENU_ACTIONS, ACTION_LABELS, cloneControls, defaultControls, defaultControlProfile, controlsIssues, bindingLabel, actionLabel, controllerFamily } from './bindings.js';

export class ControlsEditor {
  constructor(root, inputDevices, { getControls, getMode, apply, close }) {
    this.root = root; this.inputDevices = inputDevices;
    this.getControls = getControls; this.getMode = getMode; this.apply = apply; this.close = close;
    this.draft = cloneControls(getControls());
    this.profile = 'solo'; this.kind = 'keyboard'; this.context = 'gamepad'; this.family = 'xbox';
    const find = (id) => root.querySelector(`#${id}`);
    this.find = find;
    for (const [id, label] of [['solo', 'SOLO'], ['p1', 'CO-OP P1'], ['p2', 'CO-OP P2']]) {
      find('binding-profile').add(new Option(label, id));
      document.getElementById('help-profile').add(new Option(label, id));
    }
    for (const profile of CONTROL_PROFILES) {
      const select = find(`device-${profile}`);
      for (const [value, label] of [...(profile === 'solo' ? [['auto', 'KEYBOARD + AUTO CONTROLLER']] : []),
        ['keyboard', 'KEYBOARD'], ...[0, 1, 2, 3].map((index) => [`pad${index}`, `CONTROLLER ${index + 1}`])]) {
        select.add(new Option(label, value));
      }
      select.addEventListener('change', () => { this.draft.devices[profile] = select.value; this.validate(); });
    }
    find('binding-profile').addEventListener('change', (event) => {
      this.inputDevices.cancelCapture(); this.profile = event.target.value; this.render();
    });
    find('binding-device').addEventListener('change', (event) => {
      this.inputDevices.cancelCapture(); this.kind = event.target.value; this.render();
    });
    find('binding-context').addEventListener('change', (event) => {
      this.inputDevices.cancelCapture(); this.context = event.target.value; this.render();
    });
    find('binding-labels').addEventListener('change', (event) => { this.family = event.target.value; this.render(); });
    find('control-dead-zone').addEventListener('input', (event) => {
      this.draft.deadZone = Number(event.target.value) / 100;
      find('dead-zone-value').textContent = `${event.target.value}%`;
      this.validate();
    });
    find('controls-reset-profile').addEventListener('click', () => {
      this.inputDevices.cancelCapture(); this.draft.profiles[this.profile] = defaultControlProfile(this.profile); this.render();
      this.status('Profile defaults restored in the draft. Apply to keep them.');
    });
    find('controls-reset-all').addEventListener('click', () => {
      this.inputDevices.cancelCapture(); this.draft = defaultControls(); this.refreshFields(); this.render();
      this.status('All controls reset in the draft. Apply to keep them.');
    });
    find('capture-cancel').addEventListener('click', () => this.inputDevices.cancelCapture());
    find('controls-save').addEventListener('click', () => {
      if (!this.validate()) return;
      this.inputDevices.cancelCapture(); this.apply(cloneControls(this.draft)); this.close();
    });
    find('controls-cancel').addEventListener('click', () => { this.inputDevices.cancelCapture(); this.close(); });
    document.getElementById('help-profile').addEventListener('change', (event) => this.renderHelp(event.target.value));
  }
  status(message) { this.find('capture-status').textContent = message; }
  updateDevices(pads) {
    for (const profile of CONTROL_PROFILES) {
      for (const index of [0, 1, 2, 3]) {
        const pad = pads[index];
        const label = `CONTROLLER ${index + 1} (${!pad?.connected ? 'DISCONNECTED' :
          pad.mapping !== 'standard' ? 'UNMAPPED' : controllerFamily(pad).toUpperCase()})`;
        const option = [...this.find(`device-${profile}`).options].find((item) => item.value === `pad${index}`);
        if (option.textContent !== label) option.textContent = label;
      }
    }
  }
  open() {
    this.inputDevices.cancelCapture();
    this.draft = cloneControls(this.getControls()); this.profile = this.getMode() === 'coop' ? 'p1' : 'solo';
    const active = this.inputDevices.lastDevice[0];
    const pad = active.startsWith('pad') ? this.inputDevices.padSnapshots[Number(active.slice(3))] :
      this.inputDevices.padSnapshots.find((item) => item?.connected && item.mapping === 'standard');
    if (active.startsWith('pad')) this.kind = 'gamepad';
    if (pad) this.family = controllerFamily(pad);
    this.find('binding-labels').value = this.family;
    this.refreshFields(); this.render();
    this.updateDevices(this.inputDevices.padSnapshots);
    this.find('capture-cancel').hidden = true;
    this.root.scrollTop = 0;
    this.status('Changes are a draft until Apply. Choose a binding, release controls, then press a key/button or push a stick fully. Escape cancels capture; controller Back also cancels keyboard capture.');
  }
  refreshFields() {
    for (const profile of CONTROL_PROFILES) this.find(`device-${profile}`).value = this.draft.devices[profile];
    this.find('solo-device-row').hidden = this.getMode() === 'coop';
    this.find('party-device-rows').hidden = this.getMode() !== 'coop';
    this.find('control-dead-zone').value = Math.round(this.draft.deadZone * 100);
    this.find('dead-zone-value').textContent = `${Math.round(this.draft.deadZone * 100)}%`;
  }
  validate() {
    const issues = controlsIssues(this.draft);
    this.find('binding-issues').textContent = issues.join('\n');
    this.find('binding-issues').hidden = !issues.length;
    this.find('controls-save').disabled = Boolean(issues.length || this.inputDevices.capture);
    return issues.length === 0;
  }
  render() {
    this.find('solo-device-row').hidden = this.profile !== 'solo';
    this.find('party-device-rows').hidden = this.profile === 'solo';
    this.find('binding-profile').value = this.profile;
    this.find('binding-device').value = this.kind;
    this.find('binding-context').disabled = this.kind === 'keyboard';
    this.find('binding-context').value = this.kind === 'keyboard' ? 'gamepad' : this.context;
    const group = this.kind === 'keyboard' ? 'keyboard' : this.context;
    const map = this.draft.profiles[this.profile][group];
    const rows = this.find('binding-rows');
    rows.replaceChildren();
    for (const action of group === 'menu' ? MENU_ACTIONS : CONTROL_ACTIONS) {
      if (action === 'revive' && this.profile === 'solo') continue;
      const row = document.createElement('div'); row.className = 'binding-row';
      const title = document.createElement('strong'); title.textContent = ACTION_LABELS[action];
      row.append(title);
      for (const index of [0, 1]) {
        const cell = document.createElement('div'); cell.className = 'binding-cell';
        const change = document.createElement('button'); change.className = 'secondary';
        change.textContent = bindingLabel(map[action][index], this.kind, this.family);
        change.dataset.bindingAction = action; change.dataset.bindingIndex = String(index);
        change.setAttribute('aria-label', `${ACTION_LABELS[action]}, binding ${index + 1}: ${change.textContent}. Change.`);
        change.addEventListener('click', () => {
          this.status(`Listening for ${ACTION_LABELS[action]}, binding ${index + 1}. Release held controls first. Escape cancels.`);
          this.find('capture-cancel').hidden = false;
          this.inputDevices.beginCapture(this.kind, (result) => {
            if (result.error) { this.status(result.error); return; }
            this.find('capture-cancel').hidden = true;
            if (result.cancelled) { this.status('Capture cancelled; binding unchanged.'); this.validate(); return; }
            const target = this.draft.profiles[this.profile][group][action];
            if (index >= target.length) target.push(result.token);
            else target[index] = result.token;
            this.render();
            this.status(`Captured ${bindingLabel(result.token, this.kind, this.family)}. Resolve any conflicts, then Apply.`);
            this.find('binding-rows').querySelector(`[data-binding-action="${action}"][data-binding-index="${index}"]`)?.focus({ preventScroll: true });
          });
          this.validate();
        });
        const clear = document.createElement('button'); clear.className = 'text-button'; clear.textContent = 'CLEAR';
        clear.disabled = !map[action][index];
        clear.setAttribute('aria-label', `Clear ${ACTION_LABELS[action]} binding ${index + 1}`);
        clear.addEventListener('click', () => {
          this.inputDevices.cancelCapture(); map[action].splice(index, 1); this.render();
        });
        cell.append(change, clear); row.append(cell);
      }
      rows.append(row);
    }
    this.validate();
  }
  renderHelp(profile = this.getMode() === 'coop' ? 'p1' : 'solo') {
    const controls = this.getControls();
    document.getElementById('help-profile').value = profile;
    const body = document.getElementById('current-bindings-help');
    body.replaceChildren();
    for (const action of CONTROL_ACTIONS) {
      if (action === 'revive' && profile === 'solo') continue;
      const row = document.createElement('tr');
      for (const text of [ACTION_LABELS[action], actionLabel(controls, profile, 'keyboard', action),
        actionLabel(controls, profile, 'gamepad', action, 'xbox'), actionLabel(controls, profile, 'gamepad', action, 'playstation')]) {
        const cell = document.createElement('td'); cell.textContent = text; row.append(cell);
      }
      body.append(row);
    }
    for (const action of MENU_ACTIONS) {
      const row = document.createElement('tr');
      const keyboard = action === 'activate' ? 'Enter' : action === 'back' ? 'Esc' :
        action === 'pause' ? actionLabel(controls, profile, 'keyboard', 'pause') :
          action === 'up' || action === 'down' ? 'Tab / Shift+Tab' : 'Comic: mapped movement / arrows';
      for (const text of [`Menu: ${ACTION_LABELS[action]}`, keyboard,
        actionLabel(controls, profile, 'menu', action, 'xbox'), actionLabel(controls, profile, 'menu', action, 'playstation')]) {
        const cell = document.createElement('td'); cell.textContent = text; row.append(cell);
      }
      body.append(row);
    }
  }
}
