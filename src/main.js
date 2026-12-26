import { ARENAS, HEROES, ASSISTS, ARENA_WIDTH, WAVES_PER_AREA, areaIndex } from './config.js';
import { createGame, step } from './simulation.js';
import { Input, wantsTouchControls } from './input.js';
import { DeviceInput, supportsLocalCoop } from './device-input.js';
import { defaultControls, mergeActions } from './bindings.js';
import { ControlsEditor } from './controls-ui.js';
import { AudioEngine } from './audio.js';
import { musicState } from './music-data.js';
import { DEFAULT_SAVE, loadSave, writeSave, loadCoopBest, writeCoopBest, loadControls, writeControls, loadImpactLevel, writeImpactLevel } from './save.js';
import { selectImpacts, impactScale } from './impact.js';
import { Renderer, drawHeroPortrait, drawLeaderPortrait } from './renderer.js';
import { currentLeader, pendingLeaderIntro, completeLeaderIntro } from './leaders.js';
import { leaderStoryFor, leaderStoryNavigation, LEADER_STORY_SETTING } from './leader-stories.js';
import { LEADER_STORY_ART } from './leader-story-art.js';
import { heroSprites, drinkSprites, villainSprites, assistSprites, loadAssistSprites, releaseAssistSprites, signatureSprites, loadSignatureSprites, releaseSignatureSprites } from './sprites.js';
import { signatureFor, signatureVisual } from './signatures.js';
import { INTRO_PANELS, introNavigation } from './intro.js';
import { encoreForProgress, ENCORE_CHAPTERS } from './encores.js';
import { StageArt } from './stage-art.js';
import { BackgroundArt } from './background-art.js';
import { TourCheckpointStore, checkpointFromBoundary, checkpointWithLeaderIntro, restoreTourCheckpoint } from './checkpoints.js';
import { PerformanceHistory } from './performance.js';
import { renderPerformance, renderPerformanceHistory } from './performance-ui.js';
import { FullscreenController, wantsImmersiveFullscreen } from './fullscreen.js';
import { FrameClock } from './frame-clock.js';

const $ = (id) => document.getElementById(id);
function warn(message) {
  console.warn(message);
  $('warning').textContent = message;
  $('warning').hidden = false;
}

let storage;
let settings;
try {
  storage = window.localStorage;
  settings = loadSave(storage, warn);
} catch (error) {
  warn(`Browser storage is unavailable: ${error.message}. Scores will only last this session.`);
  settings = { ...DEFAULT_SAVE };
}
if (matchMedia('(prefers-reduced-motion: reduce)').matches) settings.reducedMotion = true;
let controlSettings = storage ? loadControls(storage, warn) : defaultControls();
let impactLevel = storage ? loadImpactLevel(storage, warn) : 'normal';
const tourStore = new TourCheckpointStore(storage, warn);
const performanceHistory = new PerformanceHistory(storage, warn);
let completedTourComics = [];
let newTourApproved = false;
let pendingNewTourAction = null;
let newTourReturnScreen = 'menu';
let controlsRevision = 0;
let bindingSnapshot = '';
const audio = new AudioEngine(warn, (message, blocked) => {
  $('audio-status').textContent = message;
  $('audio-unlock').hidden = !blocked;
  if (!blocked && /^(Audio unavailable:|Music unavailable \(|Sound effects unavailable:)/.test($('warning').textContent)) $('warning').hidden = true;
});
const canvas = $('game');
const renderer = new Renderer(canvas);
const frameClock = new FrameClock(performance.now());
const campaignStageArt = new StageArt();
const backgroundArt = new BackgroundArt();
const input = new Input(canvas, () => pauseTour(), undefined, { keyboard: false });
const coopAllowed = supportsLocalCoop({ userAgent: navigator.userAgent, platform: navigator.platform,
  maxTouchPoints: navigator.maxTouchPoints, mobile: navigator.userAgentData?.mobile });
let coopBest = storage ? loadCoopBest(storage, warn) : 0;
let game = null;
let screen = 'menu';
let returnScreen = 'menu';
let selectedHero = HEROES[0].id;
let selectedPartner = HEROES[1].id;
let selectedMode = 'solo';
let selectingSlot = 0;
let allyOwner = 0;
let announcementTimer = 0;
let hudSnapshot = '';
const portraits = new Map();
let previewClip = 'idle';
let previewTime = 0;
let previewPaused = settings.reducedMotion;
let portraitAccumulator = 0;
let artworkReady = false;
let signaturePreviewRequest = 0;
let signaturePreviewWarning = '';
let touchOverride = null;
let touchControlsEnabled = false;
const coarsePointer = matchMedia('(any-pointer: coarse)');
let introIndex = 0;
let introCompleted = false;
let introImage = null;
let introImageRequest = 0;
let comicPanels = INTRO_PANELS;
let comicChapter = null;
let comicRun = null;
let comicResumePaused = false;
let comicWarning = '';
let leaderIntro = null;
let leaderIntroRun = null;
let leaderPortraitWarning = '';
let leaderHudSnapshot = '';
let leaderPhaseSnapshot = '';
let leaderStoryIndex = 0;
let leaderStoryImage = null;
let leaderStoryRequest = 0;
let rivalLoadRequest = 0;
let rivalLoadPaused = false;
let rivalLoadWarning = '';
let guestArtIntent = null;
let queuedGuestIntent = null;
let stageArtController = new AbortController();
const fullscreen = new FullscreenController({
  root: $('app'), button: $('fullscreen-button'), status: $('fullscreen-status'),
  notice: $('fullscreen-notice'), dismiss: $('fullscreen-dismiss'), document, window,
  onTransition: () => {
    const wasPlaying = screen === 'playing';
    pauseForFocus();
    syncTouchControls();
    if (wasPlaying) $('pause-reason').textContent = 'Display mode changed. The whole tour is paused; release controls, then resume.';
    accumulator = 0;
    frameClock.reset(performance.now());
  },
  onError: (message) => console.warn(message),
});
const deviceInput = new DeviceInput(pauseTour, controllerMenu, undefined, { mode: 'solo', controls: controlSettings, warn });
const controlsEditor = new ControlsEditor($('controls-screen'), deviceInput, {
  getControls: () => controlSettings, getMode: () => game?.mode || selectedMode,
  apply: (value) => {
    controlSettings = value; controlsRevision++; deviceInput.setControls(value);
    if (storage) writeControls(storage, value, warn);
    hudSnapshot = ''; syncBindingPrompts(true); updateHud();
  },
  close: () => show(returnScreen),
});
const partnerHud = $('player-one-hud').cloneNode(true);
partnerHud.id = 'player-two-hud';
partnerHud.hidden = true;
for (const element of partnerHud.querySelectorAll('[id]')) element.id += '-p2';
$('player-one-hud').after(partnerHud);

function pauseTour(message = 'Tour paused. Release controls before resuming.') {
  if (screen !== 'playing') return;
  $('pause-reason').textContent = message;
  show('pause');
}

function refreshCheckpointUi() {
  const checkpoint = tourStore.checkpoint;
  $('continue-button').hidden = !tourStore.canContinue;
  $('continue-button').disabled = !artworkReady;
  $('retry-checkpoint').hidden = !(screen === 'lost' && game?.mode === 'solo' && tourStore.canContinue);
  const message = tourStore.message || (checkpoint ?
    checkpoint.kind === 'completed' ? 'TOUR COMPLETED. Start a new tour for another encore.' :
      `${HEROES.find(hero => hero.id === checkpoint.heroId).name} / ${ARENAS[checkpoint.arena].areas[checkpoint.area].name}. Saved at area entry${checkpoint.pendingComic !== null ? ' with a chapter waiting' : ''}.` :
    'Solo tours checkpoint at area entry. Co-op is session-only.');
  if ($('checkpoint-note').textContent !== message) $('checkpoint-note').textContent = message;
  $('checkpoint-note').dataset.error = String(Boolean(tourStore.message));
}

function persistTourCheckpoint(checkpoint) {
  const previousWarning = tourStore.message;
  const saved = tourStore.save(checkpoint);
  if (saved && previousWarning && $('warning').textContent === previousWarning) $('warning').hidden = true;
  refreshCheckpointUi();
  return saved;
}

function saveTourBoundary(pendingComic = null, completed = false) {
  if (game?.mode !== 'solo') return;
  persistTourCheckpoint(checkpointFromBoundary(game, completedTourComics, pendingComic, completed));
}

function requestNewTour(action) {
  if (tourStore.needsReplacementConfirmation && !newTourApproved) {
    pendingNewTourAction = action;
    newTourReturnScreen = screen;
    $('new-tour-copy').textContent = tourStore.status === 'invalid' ?
      'The saved tour is unreadable or unsupported and has not been erased. A new SOLO tour replaces it only when you hit the stage. Co-op leaves it untouched. Settings and best scores stay.' :
      'A solo checkpoint already exists. A new SOLO tour replaces it only when you hit the stage. Co-op leaves it untouched. Cancel or Continue to keep that tour.';
    show('new-tour');
    return;
  }
  action();
}

function cancelNewTour() {
  pendingNewTourAction = null; newTourApproved = false;
  show(newTourReturnScreen);
}

function continueTour() {
  if (!artworkReady) { warn('Character artwork is not ready. Wait for loading or reload if it failed.'); return; }
  if (!tourStore.canContinue) { warn(tourStore.message || 'No unfinished solo checkpoint is available.'); return; }
  const checkpoint = tourStore.checkpoint;
  game = restoreTourCheckpoint(checkpoint);
  if (!game.performance.runId) game.performance.runId = crypto.randomUUID();
  completedTourComics = [...checkpoint.completedComics];
  selectedHero = checkpoint.heroId;
  if (selectedPartner === selectedHero) selectedPartner = HEROES.find(hero => hero.id !== selectedHero).id;
  selectMode('solo');
  newTourApproved = false; pendingNewTourAction = null;
  introCompleted = true;
  renderer.clearFeedback(); renderer.camera = game.arena * ARENA_WIDTH;
  hudSnapshot = ''; announcementTimer = 0;
  input.clear(); deviceInput.clear();
  void audio.unlock(settings);
  if (checkpoint.pendingComic !== null) beginEncore(ENCORE_CHAPTERS[checkpoint.pendingComic]);
  else void loadArenaRivals();
}

function resumeTour() {
  if (fullscreen.pending) {
    $('pause-reason').textContent = 'Wait for the fullscreen request to finish, then resume deliberately.';
    return;
  }
  audio.setFocus(!document.hidden && document.hasFocus());
  void audio.unlock(settings);
  show('playing');
}

function recordBest() {
  if (game.mode === 'coop') {
    coopBest = Math.max(coopBest, game.score);
    if (storage) writeCoopBest(storage, coopBest, warn);
    $('coop-best-score').textContent = String(coopBest).padStart(6, '0');
  } else {
    settings.best = Math.max(settings.best, game.score);
    persist();
  }
}

function recordTourPerformance() {
  if (game.mode !== 'solo') return;
  const previousWarning = performanceHistory.message;
  if (performanceHistory.record(game) && previousWarning && $('warning').textContent === previousWarning) $('warning').hidden = true;
}

function controllerMenu(action) {
  if (fullscreen.pending) return;
  if (document.hidden || screen === 'playing') return;
  if (screen === 'boss-intro' && ['back', 'resume'].includes(action)) { finishLeaderIntro(); return; }
  if (screen === 'boss-intro' && ['left', 'right'].includes(action)) { navigateLeaderStory(action === 'left' ? 'back' : 'next'); return; }
  if (screen === 'intro') {
    const navigation = { left: 'back', right: 'next', activate: 'next', back: 'skip' }[action];
    if (navigation) navigateIntro(navigation);
    return;
  }
  if (action === 'resume' && screen === 'pause') { resumeTour(); return; }
  if (action === 'resume' && screen === 'controls') {
    if (!$('controls-save').disabled) $('controls-save').click();
    else controlsEditor.status('Resolve binding conflicts or finish capture before applying.');
    return;
  }
  if (action === 'back') {
    if (screen === 'pause') resumeTour();
    else if (['settings', 'controls', 'help', 'credits', 'performance'].includes(screen)) show(returnScreen);
    else if (screen === 'select') show('menu');
    else if (['won', 'lost'].includes(screen)) { game = null; show('menu'); }
    else if (screen === 'new-tour') cancelNewTour();
    return;
  }
  const panel = $(['won', 'lost'].includes(screen) ? 'result-screen' : `${screen}-screen`);
  const controls = [...(panel?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary') || [])]
    .filter((element) => element.getClientRects().length > 0);
  const current = document.activeElement;
  if (action === 'activate') {
    if (controls.includes(current)) { if (current.tagName !== 'SELECT') current.click(); }
    else focusMenuControl(controls[0]);
  } else if (['left', 'right'].includes(action) && current?.tagName === 'SELECT') {
    current.selectedIndex = Math.max(0, Math.min(current.options.length - 1, current.selectedIndex + (action === 'left' ? -1 : 1)));
    current.dispatchEvent(new Event('change'));
  } else if (['left', 'right'].includes(action) && current?.tagName === 'INPUT' && current.type === 'range') {
    current.value = String(Math.max(Number(current.min), Math.min(Number(current.max),
      Number(current.value) + Number(current.step || 1) * (action === 'left' ? -1 : 1))));
    current.dispatchEvent(new Event('input'));
    current.dispatchEvent(new Event('change'));
  } else if (controls.length && ['up', 'down', 'left', 'right'].includes(action)) {
    const offset = ['up', 'left'].includes(action) ? -1 : 1;
    focusMenuControl(controls[(controls.indexOf(current) + offset + controls.length) % controls.length]);
  }
}

function focusMenuControl(element) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function syncModeLabel() {
  document.documentElement.dataset.mode = game?.mode || selectedMode;
  syncBindingPrompts(true);
}

function syncBindingPrompts(force = false) {
  const signature = [controlsRevision, deviceInput.mode, screen, ...deviceInput.lastDevice,
    ...deviceInput.padSnapshots.map((pad) => pad?.id || '')].join('/');
  if (!force && signature === bindingSnapshot) return;
  bindingSnapshot = signature; hudSnapshot = '';
  const prompts = (slot) => `MOVE ${deviceInput.prompt(slot, 'left')} / ${deviceInput.prompt(slot, 'right')} / ${deviceInput.prompt(slot, 'up')} / ${deviceInput.prompt(slot, 'down')}; STRIKE ${deviceInput.prompt(slot, 'light')}; HEAVY ${deviceInput.prompt(slot, 'heavy')}; DODGE ${deviceInput.prompt(slot, 'dodge')}; JUMP ${deviceInput.prompt(slot, 'jump')}; SIGNATURE ${deviceInput.prompt(slot, 'special')}`;
  const party = deviceInput.mode === 'coop';
  const slots = party ? [0, 1] : [0];
  const owner = (slot) => party ? `P${slot + 1}: ` : '';
  const text = party ? `P1: ${prompts(0)} | P2: ${prompts(1)}` : prompts(0);
  $('footer-controls').textContent = screen === 'playing' ? text :
    `KEYBOARD: TAB / ENTER / ESC | ${slots.map((slot) => `${owner(slot)}${deviceInput.prompt(slot, 'activate', null, true)} CONFIRM / ${deviceInput.prompt(slot, 'back', null, true)} BACK${screen === 'pause' ? ` / ${deviceInput.prompt(slot, 'pause', null, true)} RESUME` : ''}`).join(' | ')}`;
  $('pause-key').textContent = slots.map((slot) => `${owner(slot)}${deviceInput.prompt(slot, 'pause')}`).join(' / ');
  $('controls-menu-hint').textContent = slots.map((slot) => `${owner(slot)}${deviceInput.prompt(slot, 'pause', null, true)} applies the draft; ${deviceInput.prompt(slot, 'back', null, true)} cancels.`).join(' | ') + ' Keyboard Escape always backs out.';
  document.querySelector('.comic-reading-hint').textContent = `READ AT YOUR PACE / ${deviceInput.prompt(0, 'left', null, true)} BACK / ${deviceInput.prompt(0, 'right', null, true)} NEXT / ${deviceInput.prompt(0, 'activate', null, true)} ADVANCE / ${deviceInput.prompt(0, 'back', null, true)} SKIP. Keyboard: mapped left/right, arrows and Escape.`;
  canvas.setAttribute('aria-label', `${party ? 'Two-player shared game field.' : 'Game field.'} ${text}. Pause ${$('pause-key').textContent}. Escape always pauses.`);
}

function refreshDeviceStatus() {
  if (screen === 'controls') controlsEditor.updateDevices(deviceInput.padSnapshots);
  const error = deviceInput.devicesError(undefined, deviceInput.padSnapshots);
  const message = error || deviceInput.gamepadProblem || 'Devices ready. Release held controls before starting or resuming.';
  if ($('coop-device-message').textContent !== message) $('coop-device-message').textContent = message;
  $('start-button').disabled = !artworkReady || Boolean(error);
  refreshCheckpointUi();
  $('resume-button').disabled = Boolean(error);
  $('leader-fight').disabled = Boolean(error);
  $('leader-skip').disabled = Boolean(error);
  if (screen === 'boss-intro') {
    if (error) $('leader-intro-note').textContent = `Controller disconnected. ${error}`;
    else if ($('leader-intro-note').textContent.startsWith('Controller disconnected.')) {
      $('leader-intro-note').textContent = 'Devices ready. Choose Fight or Skip when ready.';
    }
  }
  if (screen === 'pause') {
    if (error) $('pause-reason').textContent = `Controller disconnected. ${error}`;
    else if ($('pause-reason').textContent.startsWith('Controller disconnected.')) $('pause-reason').textContent = message;
  }
}

async function loadArenaRivals(pauseOnReady = false, guestIntent = null) {
  const run = game;
  const genre = ARENAS[run.arena].genre;
  const area = areaIndex(run);
  const request = ++rivalLoadRequest;
  guestArtIntent = guestIntent;
  queuedGuestIntent = null;
  releaseAssistSprites();
  signaturePreviewRequest++;
  releaseSignatureSprites();
  backgroundArt.release();
  renderer.backgroundArt = null;
  renderer.backdrops.clear();
  renderer.stageArt = null;
  stageArtController.abort(new Error('Stage artwork load superseded.'));
  campaignStageArt.release();
  stageArtController = new AbortController();
  rivalLoadPaused = document.hidden || pauseOnReady;
  $('rival-retry').hidden = true;
  $('rival-loading-status').textContent = `ENTERING ${ARENAS[run.arena].areas[area].name} / LOADING ${genre} RIVALS...`;
  document.documentElement.dataset.villainStatus = 'loading';
  show('loading');
  try {
    await villainSprites.load(genre, area);
    if (request !== rivalLoadRequest || game !== run) return;
    $('rival-loading-status').textContent = 'LOADING CHARACTER SIGNATURE ANIMATIONS...';
    await loadSignatureSprites();
    if (request !== rivalLoadRequest || game !== run) return;
    refreshSignaturePreviews();
    $('rival-loading-status').textContent = `LOADING ${ARENAS[run.arena].areas[area].name} BACKGROUND...`;
    await backgroundArt.load(run.arena, area);
    if (request !== rivalLoadRequest || game !== run) return;
    renderer.backgroundArt = backgroundArt;
    if (area === 1) {
      $('rival-loading-status').textContent = 'LOADING ANIMATED STAGE EQUIPMENT...';
      await campaignStageArt.load(stageArtController.signal);
      if (request !== rivalLoadRequest || game !== run) return;
      renderer.stageArt = campaignStageArt;
    }
    if (guestIntent) {
      $('rival-loading-status').textContent = `LOADING ${ASSISTS[guestIntent.index].name.toUpperCase()}...`;
      await loadAssistSprites(`ally-${ASSISTS[guestIntent.index].id}`);
    }
    if (request !== rivalLoadRequest || game !== run) return;
    queuedGuestIntent = guestIntent ? { ...guestIntent, run } : null;
    guestArtIntent = null;
    document.documentElement.dataset.villainStatus = 'ready';
    document.documentElement.dataset.villainGenre = genre;
    document.documentElement.dataset.area = String(area);
    if (rivalLoadWarning && $('warning').textContent === rivalLoadWarning) $('warning').hidden = true;
    rivalLoadWarning = '';
    show(rivalLoadPaused ? 'pause' : 'playing');
  } catch (error) {
    if (request !== rivalLoadRequest || game !== run) return;
    document.documentElement.dataset.villainStatus = 'error';
    $('rival-loading-status').textContent = `${error.message} Retry artwork loading or return to the menu.`;
    $('rival-retry').hidden = false;
    rivalLoadWarning = `Venue artwork could not load: ${error.message} Combat is paused; use Retry or Main Menu.`;
    warn(rivalLoadWarning);
    $('rival-retry').focus({ preventScroll: true });
  }
}

function renderIntro() {
  const panel = comicPanels[introIndex];
  const request = ++introImageRequest;
  $('intro-screen').dataset.panel = panel.id;
  $('intro-counter').textContent = `PANEL ${String(introIndex + 1).padStart(2, '0')} / ${String(comicPanels.length).padStart(2, '0')}`;
  $('intro-location').textContent = panel.location;
  $('intro-title').textContent = panel.title;
  $('intro-caption').textContent = panel.caption;
  $('intro-dialogue').replaceChildren(...panel.lines.map((line) => {
    const balloon = document.createElement('blockquote');
    const speaker = document.createElement('b');
    speaker.textContent = line.speaker;
    const text = document.createElement('p');
    text.textContent = line.text;
    balloon.append(speaker, text);
    return balloon;
  }));
  $('intro-progress').replaceChildren(...comicPanels.map((_, index) => {
    const mark = document.createElement('span');
    mark.classList.toggle('current', index === introIndex);
    mark.classList.toggle('read', index < introIndex);
    return mark;
  }));
  $('intro-back').disabled = introIndex === 0;
  $('intro-next').textContent = introIndex === comicPanels.length - 1 ?
    comicChapter ? (comicChapter.nextArena === null ? 'SEE TOUR RESULTS' : 'NEXT VENUE \u2192') : 'CHOOSE YOUR MEMBER' : 'NEXT PANEL \u2192';
  const art = $('intro-art');
  introImage?.remove();
  if (introImage) {
    introImage.onload = null;
    introImage.onerror = null;
    introImage.src = '';
  }
  art.setAttribute('aria-busy', 'true');
  art.dataset.status = 'loading';
  $('intro-art-status').hidden = false;
  $('intro-art-status').textContent = 'LOADING COMIC ART...';
  const image = new Image();
  introImage = image;
  image.alt = panel.alt;
  image.decoding = 'async';
  image.onload = () => {
    if (request !== introImageRequest) return;
    if (image.naturalWidth < 960 || Math.abs(image.naturalWidth / image.naturalHeight - 16 / 9) > 0.02) {
      showIntroArtError(`Invalid comic dimensions for ${panel.id}.`);
      return;
    }
    art.setAttribute('aria-busy', 'false');
    art.dataset.status = 'ready';
    $('intro-art-status').hidden = true;
    if (comicWarning && $('warning').textContent === comicWarning) $('warning').hidden = true;
    comicWarning = '';
    art.append(image);
  };
  image.onerror = () => {
    if (request === introImageRequest) showIntroArtError(`Cannot load comic panel ${panel.id}.`);
  };
  image.src = panel.url;
  $('intro-panel').scrollTop = 0;
  $('intro-copy').scrollTop = 0;
}

function showIntroArtError(message) {
  $('intro-art').setAttribute('aria-busy', 'false');
  $('intro-art').dataset.status = 'error';
  $('intro-art-status').hidden = false;
  $('intro-art-status').textContent = 'COMIC ART UNAVAILABLE. READ THE STORY TEXT, THEN CONTINUE OR SKIP.';
  comicWarning = `${message} Reload to retry. Story text and Skip remain available.`;
  warn(comicWarning);
}

function beginIntro() {
  game = null;
  comicPanels = INTRO_PANELS;
  comicChapter = null;
  comicRun = null;
  comicResumePaused = false;
  $('intro-screen').dataset.chapter = 'opening';
  $('intro-screen').setAttribute('aria-label', 'Drunkard opening comic');
  $('intro-series').textContent = 'DRUNKARD / ISSUE ZERO';
  $('intro-skip').textContent = 'SKIP INTRO';
  introIndex = 0;
  show('intro');
  renderIntro();
  $('intro-panel').focus({ preventScroll: true });
}

function beginEncore(chapter) {
  comicChapter = chapter;
  comicPanels = chapter.panels;
  comicRun = game;
  comicResumePaused = document.hidden;
  introIndex = 0;
  game.guest = null;
  input.clear();
  renderer.effects = [];
  renderer.shake = 0;
  announcementTimer = 0;
  $('intro-screen').dataset.chapter = chapter.id;
  $('intro-screen').setAttribute('aria-label', `${ARENAS[chapter.arena].name} victory comic`);
  $('intro-series').textContent = chapter.series;
  $('intro-skip').textContent = 'SKIP CHAPTER';
  if (game.status === 'won') {
    recordBest();
    recordTourPerformance();
  }
  show('intro');
  renderIntro();
  $('intro-panel').focus({ preventScroll: true });
}

function navigateIntro(action) {
  const next = introNavigation(introIndex, action, comicPanels.length);
  if (next.complete) {
    if (comicChapter) {
      if (game !== comicRun) throw new Error('Comic completion belongs to an obsolete tour.');
      if (!completedTourComics.includes(comicChapter.arena)) completedTourComics.push(comicChapter.arena);
      if (game.mode === 'solo') {
        saveTourBoundary(null, comicChapter.nextArena === null);
      }
      if (comicChapter.nextArena === null) result();
      else void loadArenaRivals(comicResumePaused);
      return;
    }
    introCompleted = true;
    $('play-button').textContent = 'NEW TOUR';
    show('select');
    return;
  }
  introIndex = next.index;
  renderIntro();
  $('intro-panel').focus({ preventScroll: true });
}

function syncTouchControls() {
  const immersive = wantsImmersiveFullscreen({
    fullscreen: document.fullscreenElement === $('app'), desktop: coopAllowed,
    width: window.innerWidth, touchOverride: game?.mode === 'coop' ? false : touchOverride,
  });
  document.documentElement.dataset.immersiveFullscreen = String(immersive);
  touchControlsEnabled = !immersive && game?.mode !== 'coop' && wantsTouchControls({
    width: window.innerWidth, coarse: coarsePointer.matches, touchPoints: navigator.maxTouchPoints
  }, touchOverride);
  document.documentElement.dataset.touchControls = String(touchControlsEnabled);
  $('touch-controls').hidden = screen !== 'playing' || !touchControlsEnabled;
  $('touch-button').setAttribute('aria-pressed', String(touchControlsEnabled));
  $('touch-button').setAttribute('aria-label', touchControlsEnabled ? 'Hide touch controls' : 'Show touch controls');
  hudSnapshot = '';
  updateHud();
}

function persist() {
  if (storage) writeSave(storage, settings, warn);
  $('best-score').textContent = String(settings.best).padStart(6, '0');
}

function prepareLeaderIntro(leader) {
  leaderIntro = leader;
  leaderIntroRun = game;
  $('leader-intro-role').textContent = leader.role;
  $('leader-intro-name').textContent = leader.name;
  $('leader-intro-venue').textContent = `${leader.venue} / ${leader.genre} / ${LEADER_STORY_SETTING.district}, ${LEADER_STORY_SETTING.city}`;
  $('leader-intro-band').textContent = leader.band;
  $('leader-intro-note').textContent = 'Combat is paused. Read at your pace, then choose Fight or Skip.';
  $('leader-portrait').setAttribute('aria-label', `${leader.name}, ${leader.role.toLowerCase()} of ${leader.venue}`);
  $('leader-portrait').hidden = false;
  $('leader-portrait-note').hidden = true;
  if (leaderPortraitWarning && $('warning').textContent === leaderPortraitWarning) $('warning').hidden = true;
  leaderPortraitWarning = '';
  try {
    if (villainSprites.state !== 'ready' || villainSprites.genre !== leader.genre || villainSprites.area !== areaIndex(game)) {
      throw new Error('Current encounter artwork is not ready');
    }
    drawLeaderPortrait($('leader-portrait'), leader.enemy);
  } catch (error) {
    $('leader-portrait').hidden = true;
    $('leader-portrait-note').hidden = false;
    $('leader-portrait-note').textContent = 'Portrait unavailable. Encounter information and controls remain available.';
    leaderPortraitWarning = `Leader portrait unavailable: ${error.message}. You can still read and continue.`;
    warn(leaderPortraitWarning);
  }
  leaderStoryIndex = 0;
  renderLeaderStory();
}

function clearLeaderStoryImage() {
  leaderStoryRequest++;
  if (leaderStoryImage) {
    leaderStoryImage.onload = leaderStoryImage.onerror = null;
    leaderStoryImage.removeAttribute('src');
    leaderStoryImage.remove();
    leaderStoryImage = null;
  }
}

function renderLeaderStory() {
  clearLeaderStoryImage();
  const request = leaderStoryRequest;
  const story = leaderStoryFor(leaderIntro.key), panel = story.panels[leaderStoryIndex];
  $('leader-story-series').textContent = `${story.title} / PANEL ${leaderStoryIndex + 1} OF ${story.panels.length}`;
  $('leader-story-title').textContent = panel.title;
  $('leader-story-caption').textContent = panel.caption;
  $('leader-story-dialogue').replaceChildren();
  for (const line of panel.lines) {
    const bubble = document.createElement('p'), speaker = document.createElement('strong');
    speaker.textContent = `${line.speaker}: `;
    bubble.append(speaker, document.createTextNode(line.text));
    $('leader-story-dialogue').append(bubble);
  }
  $('leader-story-back').disabled = leaderStoryIndex === 0;
  const last = leaderStoryIndex === story.panels.length - 1;
  $('leader-fight').textContent = last ? 'FIGHT / CONTINUE' : 'NEXT PANEL';
  $('leader-fight').setAttribute('aria-label', last ? `Fight ${leaderIntro.name}` : `Next story panel for ${leaderIntro.name}`);
  $('leader-portrait-note').hidden = false;
  $('leader-portrait-note').textContent = 'Loading illustrated story panel...';
  const url = LEADER_STORY_ART[leaderIntro.key]?.[leaderStoryIndex];
  if (!url) throw new Error(`Missing illustrated leader story: ${leaderIntro.key}/${leaderStoryIndex}`);
  const image = new Image();
  image.alt = panel.alt;
  image.decoding = 'async';
  leaderStoryImage = image;
  image.onload = () => {
    if (request !== leaderStoryRequest) return;
    if (image.naturalWidth < 640 || image.naturalHeight < 300) { image.onerror(); return; }
    $('leader-portrait').hidden = true;
    $('leader-portrait-note').hidden = true;
    $('leader-story-art').append(image);
  };
  image.onerror = () => {
    if (request !== leaderStoryRequest) return;
    $('leader-portrait-note').textContent = 'Illustration unavailable. The story and navigation remain available.';
    leaderPortraitWarning = `Leader story art unavailable: ${panel.title}. Read the text or skip to the encounter.`;
    warn(leaderPortraitWarning);
  };
  image.src = url;
  $('leader-intro-body').scrollTop = 0;
  if (screen === 'boss-intro') $('leader-fight').focus({ preventScroll: true });
}

function navigateLeaderStory(direction) {
  if (screen !== 'boss-intro') return;
  const next = leaderStoryNavigation(leaderStoryIndex, direction);
  if (next.complete) { finishLeaderIntro(); return; }
  leaderStoryIndex = next.index;
  renderLeaderStory();
}

function finishLeaderIntro() {
  if (screen !== 'boss-intro') return;
  if (game !== leaderIntroRun) throw new Error('Leader introduction belongs to an obsolete tour.');
  const error = deviceInput.devicesError();
  if (error) { warn(`Cannot start the encounter: ${error}`); return; }
  completeLeaderIntro(game, leaderIntro.key);
  const saved = tourStore.checkpoint;
  if (game.mode === 'solo' && saved?.kind === 'area' && saved.heroId === game.player.id &&
      saved.arena === game.arena && saved.area === areaIndex(game)) {
    persistTourCheckpoint(checkpointWithLeaderIntro(saved, leaderIntro.key));
  }
  void audio.unlock(settings);
  if (villainSprites.state !== 'ready' || villainSprites.genre !== ARENAS[game.arena].genre || villainSprites.area !== areaIndex(game)) {
    void loadArenaRivals();
  } else show('playing');
}

function updateLeaderHud() {
  const leader = screen === 'playing' ? currentLeader(game) : null;
  const active = String(Boolean(leader));
  if (document.documentElement.dataset.leaderActive !== active) document.documentElement.dataset.leaderActive = active;
  $('leader-hud').hidden = !leader;
  if (!leader) {
    if (leaderHudSnapshot) $('leader-phase-status').textContent = '';
    leaderHudSnapshot = leaderPhaseSnapshot = '';
    return;
  }
  const snapshot = `${leader.key}/${leader.enemy.id}/${leader.hp}/${leader.maxHp}/${leader.phase}`;
  if (snapshot === leaderHudSnapshot) return;
  leaderHudSnapshot = snapshot;
  $('leader-hud-name').textContent = leader.name;
  $('leader-hud-role').textContent = `${leader.role} / ${leader.genre}`;
  $('leader-hud-hp').textContent = `${Math.ceil(leader.hp)} / ${leader.maxHp}`;
  $('leader-hud-phase').textContent = `PHASE ${leader.phase} / 3`;
  $('leader-health-fill').style.width = `${leader.percent}%`;
  $('leader-health').setAttribute('aria-label', `${leader.name} health`);
  $('leader-health').setAttribute('aria-valuenow', leader.hp);
  $('leader-health').setAttribute('aria-valuemax', leader.maxHp);
  $('leader-health').setAttribute('aria-valuetext', `${Math.ceil(leader.hp)} of ${leader.maxHp}. Phase ${leader.phase} of 3.`);
  for (const [index, threshold] of leader.thresholds.entries()) $(`leader-threshold-${index}`).style.left = `${threshold * 100}%`;
  const phaseKey = `${leader.key}/${leader.phase}`;
  if (phaseKey !== leaderPhaseSnapshot) {
    $('leader-phase-status').textContent = `${leader.name}: phase ${leader.phase} of 3.`;
    leaderPhaseSnapshot = phaseKey;
  }
}

function refreshSettings() {
  for (const name of ['master', 'music', 'effects']) {
    $(name).value = settings[name];
    $(`${name}-value`).textContent = `${Math.round(settings[name] * 100)}%`;
  }
  $('muted').checked = settings.muted;
  $('reducedMotion').checked = settings.reducedMotion;
  for (const button of document.querySelectorAll('[data-impact-level]')) {
    button.setAttribute('aria-pressed', String(button.dataset.impactLevel === impactLevel));
  }
  renderer.setFeedback(impactLevel, settings.reducedMotion);
  $('mute-button').textContent = settings.muted ? 'SOUND OFF' : 'SOUND ON';
  $('mute-button').setAttribute('aria-label', settings.muted ? 'Unmute audio' : 'Mute audio');
  document.documentElement.dataset.reducedMotion = settings.reducedMotion;
  if (settings.reducedMotion) { previewPaused = true; updatePreviewToggle(); }
  audio.apply(settings);
}

function show(next) {
  if (next === 'playing' && fullscreen.pending) {
    $('pause-reason').textContent = 'Display mode is changing. Wait, then resume deliberately.';
    next = 'pause';
  }
  if (next === 'menu') { newTourApproved = false; pendingNewTourAction = null; }
  if (next === 'menu' || next === 'select' || next === 'won' || next === 'lost') queuedGuestIntent = null;
  if (screen === 'controls' && next !== 'controls') deviceInput.cancelCapture();
  deviceInput.setMode(game?.mode || selectedMode);
  if (next === 'playing' && game) {
    const error = deviceInput.devicesError();
    if (error) {
      $('pause-reason').textContent = `Controller disconnected. ${error}`;
      next = 'pause';
    }
    if (next === 'playing') {
      const leader = pendingLeaderIntro(game);
      if (leader) { prepareLeaderIntro(leader); next = 'boss-intro'; }
    }
  }
  if (screen === 'loading' && !['loading', 'playing', 'pause', 'boss-intro'].includes(next)) {
    rivalLoadRequest++;
    villainSprites.cancel();
    releaseAssistSprites();
    signaturePreviewRequest++;
    releaseSignatureSprites();
    stageArtController.abort(new Error('Stage artwork load cancelled.'));
    campaignStageArt.release();
    backgroundArt.release();
    renderer.backgroundArt = null;
    renderer.stageArt = null;
    guestArtIntent = queuedGuestIntent = null;
    document.documentElement.dataset.villainStatus = villainSprites.state;
    document.documentElement.dataset.villainGenre = villainSprites.genre || '';
    document.documentElement.dataset.area = String(villainSprites.area ?? 0);
  }
  if (screen === 'boss-intro' && next !== 'boss-intro') {
    clearLeaderStoryImage();
    leaderIntro = leaderIntroRun = null;
    if (leaderPortraitWarning && $('warning').textContent === leaderPortraitWarning) $('warning').hidden = true;
    leaderPortraitWarning = '';
  }
  if (screen === 'intro' && next !== 'intro') {
    introImageRequest++;
    introImage?.remove();
    if (introImage) {
      introImage.onload = null;
      introImage.onerror = null;
      introImage.src = '';
    }
    introImage = null;
    comicChapter = null;
    comicRun = null;
    if (comicWarning && $('warning').textContent === comicWarning) $('warning').hidden = true;
    comicWarning = '';
  }
  const enteringPlay = next === 'playing' && screen !== 'playing';
  screen = next;
  if (!game && ['menu', 'select'].includes(next) && artworkReady) refreshSignaturePreviews();
  if (!game && ['menu', 'select'].includes(next)) {
    backgroundArt.release();
    renderer.backgroundArt = null;
  }
  syncMusicState();
  document.documentElement.dataset.screen = next;
  syncModeLabel();
  input.active = next === 'playing' && game?.mode !== 'coop';
  input.clear();
  deviceInput.active = next === 'playing';
  deviceInput.context = next === 'intro' ? 'comic' : next === 'boss-intro' ? 'leader-story' : next;
  deviceInput.clear();
  for (const element of document.querySelectorAll('.screen')) {
    const panelId = next === 'won' || next === 'lost' ? 'result-screen' : `${next}-screen`;
    element.hidden = element.id !== panelId;
  }
  const inGame = game && !['menu', 'select', 'intro', 'boss-intro', 'loading', 'credits', 'help', 'new-tour', 'performance'].includes(next);
  $('hud').hidden = !inGame;
  $('arena-bottom').hidden = !inGame;
  $('pause-button').hidden = next !== 'playing';
  $('touch-button').hidden = !['playing', 'pause'].includes(next) || game?.mode === 'coop';
  $('player-two-hud').hidden = game?.mode !== 'coop';
  $('ally-owner-controls').hidden = game?.mode !== 'coop';
  if (next === 'controls') controlsEditor.open();
  if (next === 'boss-intro') $('boss-intro-screen').scrollTop = 0;
  if (next === 'help') { controlsEditor.renderHelp(); $('help-screen').scrollTop = 0; }
  if (next === 'performance') renderPerformanceHistory($('performance-history'), performanceHistory);
  syncTouchControls();
  $('assist-controls').hidden = next !== 'playing';
  if (next === 'playing') canvas.focus({ preventScroll: true });
  else {
    const panel = next === 'won' || next === 'lost' ? $('result-screen') : $(`${next}-screen`);
    panel?.querySelector('button:not([hidden]):not(:disabled), input, select')?.focus({ preventScroll: true });
  }
  refreshDeviceStatus();
  if (enteringPlay) {
    accumulator = 0;
    frameClock.reset(performance.now());
  }
}

function chooseHero(id) {
  if (selectedMode === 'coop' && selectingSlot === 1) {
    if (id === selectedHero) selectedHero = selectedPartner;
    selectedPartner = id;
  } else {
    if (id === selectedPartner) selectedPartner = selectedHero;
    selectedHero = id;
  }
  for (const button of document.querySelectorAll('button[data-hero]')) {
    const owner = button.dataset.hero === selectedHero ? 'P1' : button.dataset.hero === selectedPartner ? 'P2' : '';
    button.dataset.owner = selectedMode === 'coop' ? owner : '';
    button.setAttribute('aria-pressed', String(button.dataset.hero === (selectingSlot === 1 && selectedMode === 'coop' ? selectedPartner : selectedHero)));
  }
  $('hero-tagline').textContent = HEROES.find((hero) => hero.id === id).tagline;
  const chosen = selectedMode === 'coop' ? [selectedHero, selectedPartner] : [selectedHero];
  $('signature-notes').textContent = chosen.map((heroId, slot) => {
    const hero = HEROES.find((member) => member.id === heroId), spec = signatureFor(heroId);
    return `${selectedMode === 'coop' ? `P${slot + 1} / ` : ''}${hero.name}: ${spec.name}. ${spec.description}`;
  }).join(' | ') + ' Each costs 100 Hype: stand still for a retsina sip first, then strike. No healing or self-recharge; windup can be interrupted.';
  $('party-selection').textContent = `P1: ${HEROES.find((hero) => hero.id === selectedHero).name} / P2: ${HEROES.find((hero) => hero.id === selectedPartner).name}. Choosing P${selectingSlot + 1}; choosing an occupied hero swaps players.`;
}

function selectMode(mode) {
  if (mode === 'coop' && !coopAllowed) { warn('Two-player co-op is available only on PC. Mobile supports solo play.'); return; }
  selectedMode = mode;
  deviceInput.setMode(mode);
  syncModeLabel();
  selectingSlot = 0;
  $('solo-mode').setAttribute('aria-pressed', String(mode === 'solo'));
  $('coop-mode').setAttribute('aria-pressed', String(mode === 'coop'));
  for (const id of ['selecting-slot', 'party-selection']) $(id).hidden = mode !== 'coop';
  $('select-p1').setAttribute('aria-pressed', 'true');
  $('select-p2').setAttribute('aria-pressed', 'false');
  chooseHero(selectedHero);
  refreshDeviceStatus();
}
$('coop-mode').disabled = !coopAllowed;
if (!coopAllowed) $('coop-platform-note').textContent = 'Two-player co-op is PC only. Enjoy the full solo tour with touch controls on mobile.';
$('solo-mode').addEventListener('click', () => selectMode('solo'));
$('coop-mode').addEventListener('click', () => selectMode('coop'));
for (const slot of [0, 1]) $(`select-p${slot + 1}`).addEventListener('click', () => {
  selectingSlot = slot;
  $('select-p1').setAttribute('aria-pressed', String(slot === 0));
  $('select-p2').setAttribute('aria-pressed', String(slot === 1));
  chooseHero(slot ? selectedPartner : selectedHero);
});

for (const [index, hero] of HEROES.entries()) {
  const button = document.createElement('button');
  button.className = 'hero-card';
  button.dataset.hero = hero.id;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', `${hero.name}, ${hero.role}. ${hero.look} Signature: ${hero.special}. ${signatureFor(hero.id).description} Drink retsina first. Costs 100 personal Hype.`);
  const number = document.createElement('small');
  number.textContent = `MEMBER 0${index + 1} / ${hero.role.split(' / ')[0]}`;
  const portrait = document.createElement('canvas');
  portrait.width = 520;
  portrait.height = 620;
  portrait.getContext('2d').scale(2, 2);
  portrait.setAttribute('aria-hidden', 'true');
  const title = document.createElement('h3');
  title.textContent = hero.name;
  const role = document.createElement('small');
  role.textContent = `${hero.nickname} / ${hero.role.split(' / ')[1]}`;
  const description = document.createElement('p');
  description.textContent = hero.look;
  button.append(number, portrait, title, role, description);
  for (const [i, label] of ['POWER', 'SPEED', 'TOUGHNESS'].entries()) {
    const stat = document.createElement('div');
    stat.className = 'hero-stat';
    stat.textContent = label;
    const pips = document.createElement('span');
    pips.className = 'stat-pips';
    pips.setAttribute('aria-label', `${hero.stats[i]} out of 5`);
    for (let j = 0; j < 5; j++) {
      const pip = document.createElement('i');
      if (j < hero.stats[i]) pip.className = 'on';
      pips.append(pip);
    }
    stat.append(pips);
    button.append(stat);
  }
  button.addEventListener('click', () => { chooseHero(hero.id); void audio.unlock(settings); });
  $('hero-grid').append(button);
  portraits.set(hero.id, portrait);
  drawHeroPortrait(portrait, hero.id);
}

function drawPreviews() {
  if (previewClip === 'special' && signatureSprites.state !== 'ready') return;
  for (const [id, portrait] of portraits) drawHeroPortrait(portrait, id, previewClip, previewTime);
}
function refreshSignaturePreviews() {
  if (signatureSprites.state === 'ready') {
    document.querySelector('[data-preview="special"]').disabled = false;
    $('signature-art-status').textContent = '';
    $('signature-art-status').hidden = true;
    $('signature-art-retry').hidden = true;
    if (signaturePreviewWarning && $('warning').textContent === signaturePreviewWarning) $('warning').hidden = true;
    signaturePreviewWarning = '';
    return;
  }
  const request = ++signaturePreviewRequest;
  document.querySelector('[data-preview="special"]').disabled = true;
  $('signature-art-status').textContent = 'Loading distinct character signatures...';
  $('signature-art-status').hidden = false;
  $('signature-art-retry').hidden = true;
  if (previewClip === 'special') previewClip = 'idle';
  void loadSignatureSprites().then(() => {
    if (request !== signaturePreviewRequest) return;
    refreshSignaturePreviews();
    drawPreviews();
  }).catch((error) => {
    if (request !== signaturePreviewRequest) return;
    $('signature-art-status').textContent = `Signature preview failed: ${error.message}`;
    $('signature-art-retry').hidden = false;
    signaturePreviewWarning = `Signature artwork could not load: ${error.message} Use Retry Signature Art, or start the tour to retry in its loading screen.`;
    warn(signaturePreviewWarning);
  });
}
$('signature-art-retry').addEventListener('click', refreshSignaturePreviews);
for (const button of document.querySelectorAll('[data-preview]')) {
  button.addEventListener('click', () => {
    previewClip = button.dataset.preview;
    previewTime = 0.14;
    for (const entry of document.querySelectorAll('[data-preview]')) entry.setAttribute('aria-pressed', String(entry === button));
    drawPreviews();
  });
}
function updatePreviewToggle() {
  $('preview-toggle').textContent = previewPaused ? 'PLAY PREVIEW' : 'PAUSE PREVIEW';
  $('preview-toggle').setAttribute('aria-pressed', String(previewPaused));
}
$('preview-toggle').addEventListener('click', () => { previewPaused = !previewPaused; updatePreviewToggle(); });
updatePreviewToggle();
$('start-button').disabled = true;
$('start-button').textContent = 'LOADING GENERATED ART...';
document.documentElement.dataset.spriteStatus = 'loading';
Promise.all([heroSprites.load(), drinkSprites.load(), villainSprites.load(), loadSignatureSprites()]).then(() => {
  artworkReady = true;
  document.documentElement.dataset.spriteStatus = 'ready';
  document.documentElement.dataset.villainStatus = 'ready';
  document.documentElement.dataset.villainGenre = 'DISCO';
  document.documentElement.dataset.area = '0';
  refreshDeviceStatus();
  $('start-button').textContent = 'HIT THE STAGE ↗';
  document.querySelector('[data-preview="special"]').disabled = false;
  drawPreviews();
}).catch((error) => {
  document.documentElement.dataset.spriteStatus = 'error';
  $('start-button').textContent = 'ARTWORK FAILED / RELOAD';
  warn(`Generated artwork could not load: ${error.message} Reload the page to retry.`);
});

function start() {
  if (!artworkReady) {
    warn('Generated character artwork is not ready. Wait for loading or reload if it failed.');
    return;
  }
  if (selectedMode === 'coop') {
    if (!coopAllowed) { warn('PC local co-op is unavailable on mobile. Select Solo Tour.'); return; }
  }
  if (selectedMode === 'solo' && tourStore.needsReplacementConfirmation && !newTourApproved) {
    requestNewTour(start);
    return;
  }
  deviceInput.setMode(selectedMode);
  const error = deviceInput.devicesError();
  if (error) { warn(error); return; }
  void audio.unlock(settings);
  game = createGame(selectedHero, selectedMode === 'coop' ? selectedPartner : null);
  if (game.mode === 'solo') game.performance.runId = crypto.randomUUID();
  completedTourComics = [];
  newTourApproved = false;
  saveTourBoundary();
  allyOwner = 0;
  renderer.effects = [];
  renderer.camera = 0;
  renderer.shake = 0;
  hudSnapshot = '';
  void loadArenaRivals();
  updateHud();
}

function result() {
  const won = game.status === 'won';
  recordBest();
  if (won) recordTourPerformance();
  renderPerformance($('performance-summary'), game);
  $('performance-save-status').textContent = game.mode === 'solo' ? performanceHistory.message : '';
  $('result-kicker').textContent = `${game.mode === 'coop' ? 'PC CO-OP / SHARED SCORE / ' : ''}${won ? 'FOUR SCENES. ONE UNFORGETTABLE ENCORE.' : 'THE TOUR IS NOT OVER'}`;
  $('result-title').textContent = won ? 'CROWD WON OVER.' : 'DOWN. NOT OUT.';
  $('result-copy').textContent = won ? `${game.players.map((member) => member.name).join(' & ')} and Drunkard won the crowd on every rival's home turf. Metal never needed permission.` :
    'Watch the windups, dodge through the crowd, and choose a safe moment for your retsina sip and signature.';
  $('result-score').textContent = String(game.score).padStart(6, '0');
  $('result-kills').textContent = game.kills;
  show(game.status);
}

function updateHud() {
  updateLeaderHud();
  if (!game) return;
  const p = game.player;
  const signature = [p.hp, p.hype, game.score, game.streak, game.arena, game.wave, game.enemies.length, game.cleared,
    ...game.players.flatMap((member) => [member.hp, member.hype, member.downed, member.jump > 0,
      member.action?.signatureId ? signatureVisual(member.action).phase : '', Math.floor(member.reviveProgress * 50)]),
    controlsRevision, ...deviceInput.lastDevice, allyOwner, deviceInput.selectedAllies.join(), game.assists.join(''), Math.ceil(game.assistCooldown), Math.ceil(p.overdrive), game.guest?.index, game.guest?.phase].join('/');
  if (signature === hudSnapshot) return;
  hudSnapshot = signature;
  for (const [slot, member] of game.players.entries()) {
    const element = (id) => $(id + (slot === 1 ? '-p2' : ''));
    element('hero-name').textContent = `${game.mode === 'coop' ? `P${slot + 1} / ` : ''}${member.name}`;
    element('hud-avatar').textContent = member.name[0];
    element('hud-avatar').dataset.hero = member.id;
    element('health-label').textContent = member.downed ? `DOWN / REVIVE ${Math.floor(member.reviveProgress / 2 * 100)}%` : `${Math.ceil(member.hp)} / ${member.maxHp}`;
    element('health-fill').style.width = `${member.hp / member.maxHp * 100}%`;
    element('health-meter').setAttribute('aria-label', `${game.mode === 'coop' ? `P${slot + 1} ${member.name} ` : ''}Health`);
    element('health-meter').setAttribute('aria-valuenow', Math.ceil(member.hp));
    element('health-meter').setAttribute('aria-valuemax', member.maxHp);
    element('health-meter').setAttribute('aria-valuemin', 0);
    element('hype-fill').style.width = `${member.hype}%`;
    element('hype-meter').setAttribute('aria-label', `${game.mode === 'coop' ? `P${slot + 1} ${member.name} ` : ''}Hype`);
    element('hype-meter').setAttribute('aria-valuenow', member.hype);
    element('hype-meter').setAttribute('aria-valuemin', 0);
    element('hype-meter').setAttribute('aria-valuemax', 100);
    element('hype-label').textContent = member.hype;
    const key = deviceInput.prompt(slot, 'special');
    const phase = member.action?.signatureId ? signatureVisual(member.action).phase : '';
    element('special-label').textContent = member.downed ? 'TEAMMATE: HOLD REVIVE NEARBY' :
      phase === 'drink' ? 'RETSINA / SIP FIRST' : `${key} - ${member.special}${member.hype === 100 ? ' READY' : ''}`;
  }
  $('touch-special').disabled = p.hype < 100 || p.jump > 0;
  $('touch-special-name').textContent = p.special;
  $('touch-hype').textContent = p.hype === 100 ? 'READY!' : `${p.hype}% HYPE`;
  $('touch-special').setAttribute('aria-label', `${p.special}. ${signatureFor(p.id).description} Drink retsina first; stand on the ground. ${p.hype} of 100 Hype.`);
  $('score').textContent = String(game.score).padStart(6, '0');
  $('combo').textContent = game.streak > 1 ? `${game.streak} HITS / x${Math.min(5, 1 + Math.floor(game.streak / 6))}` : 'MAKE SOME NOISE';
  $('arena-number').textContent = `SIDE A / TRACK 0${game.arena + 1}`;
  $('arena-name').textContent = ARENAS[game.arena].name;
  const area = areaIndex(game);
  $('wave-label').textContent = `AREA ${area + 1}/3: ${ARENAS[game.arena].areas[area].name} / SET ${game.wave % WAVES_PER_AREA + 1}/${WAVES_PER_AREA} / ${game.enemies.length} LEFT`;
  $('gate-label').textContent = game.cleared ? (game.mode === 'coop' ? 'BOTH PLAYERS AT THE DOOR / REVIVE FIRST >>' :
    area < 2 ? 'NEXT AREA / MOVE RIGHT >>' : 'VENUE WON / MOVE RIGHT >>') : 'EXIT LOCKED / CLEAR THE PIT';
  for (const slot of [0, 1]) $(`ally-owner-p${slot + 1}`).setAttribute('aria-pressed', String(slot === allyOwner));
  $('coop-alliance-hint').textContent = game.players.map((member, slot) => {
    const next = deviceInput.prompt(slot, 'allyNext'), call = deviceInput.prompt(slot, 'allyCall');
    const direct = [1, 2, 3, 4, 5].map((number) => deviceInput.prompt(slot, `assist${number}`)).filter((label) => label !== 'Unbound');
    return `${game.mode === 'coop' ? `P${slot + 1}: ` : ''}${next !== 'Unbound' && call !== 'Unbound' ?
      `${ASSISTS[deviceInput.selectedAllies[slot]].name} / ${next} SELECT / ${call} CALL` : 'ALLIANCE KEYS'}${direct.length ? ` / DIRECT: ${direct.join(', ')}` : ''}`;
  }).join(' | ');
  for (const [index, ally] of ASSISTS.entries()) {
    const button = $(`assist-${index + 1}`);
    const ready = game.assists[index] && game.assistCooldown === 0 && !game.guest && (game.mode !== 'coop' || game.players[allyOwner].hp > 0);
    button.disabled = !ready;
    const onStage = game.guest?.index === index;
    const status = onStage ? 'Guest fighter on stage.' : !game.assists[index] ? 'Used. Interior doors restore one spent alliance; venue exits restore all.' :
      game.assistCooldown > 0 ? `Ready in ${Math.ceil(game.assistCooldown)} seconds.` : game.guest ? 'Waiting for the guest to exit.' : 'Ready.';
    button.querySelector('small').textContent = onStage ? 'ON STAGE' :
      !game.assists[index] ? (touchControlsEnabled ? 'USED' : 'USED / REFILL AT DOOR') :
      game.assistCooldown > 0 ? `${touchControlsEnabled ? '' : 'WAIT '}${Math.ceil(game.assistCooldown)}s` :
      game.guest ? 'ALLY ON STAGE' : touchControlsEnabled ? 'READY' : ally.ability;
    const owner = game.mode === 'coop' ? allyOwner : 0;
    const direct = deviceInput.prompt(owner, `assist${index + 1}`);
    const key = direct === 'Unbound' ? `${deviceInput.prompt(owner, 'allyNext')} / ${deviceInput.prompt(owner, 'allyCall')}` : direct;
    button.querySelector('kbd').textContent = key;
    button.setAttribute('aria-label', `${game.mode === 'coop' ? `P${allyOwner + 1}, ` : ''}${key}: ${ally.name}. ${ally.description} ${status}`);
  }
  $('ally-status').textContent = game.guest ? `${ASSISTS[game.guest.index].name.toUpperCase()} / ON STAGE` :
    p.overdrive > 0 ? `OVERDRIVE / ${Math.ceil(p.overdrive)}s` : 'DOORS REFILL ONE / VENUES REFILL ALL';
  const fallen = game.players.find((member) => member.downed);
  if (fallen) $('ally-status').textContent = `P${fallen.slot + 1} DOWN / TEAMMATE: HOLD ${deviceInput.prompt(1 - fallen.slot, 'revive')} NEARBY TO REVIVE`;
}

for (const slot of [0, 1]) $(`ally-owner-p${slot + 1}`).addEventListener('click', () => {
  allyOwner = slot; hudSnapshot = ''; updateHud(); canvas.focus({ preventScroll: true });
});

for (let index = 0; index < ASSISTS.length; index++) {
  const button = $(`assist-${index + 1}`);
  button.querySelector('b').textContent = ASSISTS[index].name;
  button.title = ASSISTS[index].description;
  button.addEventListener('click', () => {
    if (game?.mode !== 'coop' || screen !== 'playing' || button.disabled) return;
    deviceInput.queue(allyOwner, `assist${index + 1}`);
    canvas.focus({ preventScroll: true });
  });
}
$('play-button').addEventListener('click', () => {
  void audio.unlock(settings);
  newTourApproved = false;
  requestNewTour(() => { if (introCompleted) show('select'); else beginIntro(); });
});
$('continue-button').addEventListener('click', continueTour);
$('retry-checkpoint').addEventListener('click', continueTour);
$('new-tour-confirm').addEventListener('click', () => {
  const action = pendingNewTourAction;
  pendingNewTourAction = null;
  if (!action) throw new Error('No new-tour action is awaiting confirmation.');
  newTourApproved = true;
  action();
});
$('new-tour-cancel').addEventListener('click', cancelNewTour);
$('intro-next').addEventListener('click', () => navigateIntro('next'));
$('intro-back').addEventListener('click', () => navigateIntro('back'));
$('intro-skip').addEventListener('click', () => navigateIntro('skip'));
$('replay-intro').addEventListener('click', beginIntro);
$('start-button').addEventListener('click', start);
$('leader-fight').addEventListener('click', () => navigateLeaderStory('next'));
$('leader-story-back').addEventListener('click', () => navigateLeaderStory('back'));
$('leader-skip').addEventListener('click', finishLeaderIntro);
$('replay-button').addEventListener('click', start);
$('change-hero-button').addEventListener('click', () => { game = null; show('select'); });
$('resume-button').addEventListener('click', resumeTour);
$('pause-button').addEventListener('click', () => pauseTour());
$('rival-retry').addEventListener('click', () => { void loadArenaRivals(rivalLoadPaused, guestArtIntent); });
$('touch-button').addEventListener('click', () => {
  input.clear();
  touchOverride = !touchControlsEnabled;
  syncTouchControls();
  if (screen === 'playing') canvas.focus({ preventScroll: true });
});
window.addEventListener('resize', () => { input.clear(); syncTouchControls(); });
coarsePointer.addEventListener('change', () => { input.clear(); syncTouchControls(); });
$('home-link').addEventListener('click', (event) => { event.preventDefault(); game = null; show('menu'); });
for (const button of document.querySelectorAll('[data-menu]')) button.addEventListener('click', () => { game = null; show('menu'); });
for (const button of document.querySelectorAll('[data-open]')) {
  button.addEventListener('click', () => {
    returnScreen = screen;
    refreshSettings();
    show(button.dataset.open);
  });
}
for (const button of document.querySelectorAll('[data-back]')) button.addEventListener('click', () => show(returnScreen));
for (const key of ['master', 'music', 'effects', 'muted', 'reducedMotion']) {
  $(key).addEventListener('input', () => {
    settings[key] = $(key).type === 'checkbox' ? $(key).checked : Number($(key).value);
    refreshSettings();
    persist();
    void audio.unlock(settings);
  });
}
for (const button of document.querySelectorAll('[data-impact-level]')) {
  button.addEventListener('click', () => {
    impactLevel = button.dataset.impactLevel;
    refreshSettings();
    if (storage) writeImpactLevel(storage, impactLevel, warn);
  });
}
$('mute-button').addEventListener('click', () => {
  settings.muted = !settings.muted;
  refreshSettings();
  persist();
  void audio.unlock(settings);
  $('mute-button').blur();
  if (screen === 'playing') canvas.focus({ preventScroll: true });
});
$('audio-unlock').addEventListener('click', () => { audio.sfx?.clear(); void audio.unlock(settings); });
document.addEventListener('click', (event) => {
  const button = event.target.closest?.('button, a');
  if (!button || button.closest('#touch-controls, #assist-controls')) return;
  const back = button.matches('[data-back], [data-menu], #home-link, #controls-cancel') ||
    /^(BACK|CANCEL|DONE|END TOUR)/.test(button.textContent.trim());
  audio.play(back ? 'ui-back' : 'ui-confirm');
});
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, (event) => {
  if (event.isTrusted && (!audio.context || audio.context.state !== 'running')) void audio.unlock(settings);
}, { capture: true });
function pauseForFocus() {
  audio.setFocus(!document.hidden && document.hasFocus());
  input.clear();
  deviceInput.clear();
  if (screen === 'loading') rivalLoadPaused = true;
  if (screen === 'intro' && comicChapter) comicResumePaused = true;
  if (screen === 'boss-intro') $('leader-intro-note').textContent = 'Focus changed. Combat remains paused; choose Fight or Skip when ready.';
  if (screen === 'playing') pauseTour('Focus changed. The whole tour is paused; release controls, then resume.');
}
window.addEventListener('blur', pauseForFocus);
window.addEventListener('focus', () => { audio.setFocus(true); });
if (window.screen.orientation) window.screen.orientation.addEventListener('change', pauseForFocus);
else window.addEventListener('orientationchange', pauseForFocus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForFocus();
  else audio.setFocus(document.hasFocus());
});
chooseHero(selectedHero);
refreshSettings();
$('best-score').textContent = String(settings.best).padStart(6, '0');
$('coop-best-score').textContent = String(coopBest).padStart(6, '0');
show('menu');

frameClock.reset(performance.now());
let accumulator = 0;
function syncMusicState() {
  const context = `${screen}/${game?.arena ?? '-'}/${game?.wave ?? '-'}`;
  renderer.feedbackContext(context);
  audio.setScene(context, screen === 'playing');
  audio.tick(0, musicState({ screen, returnScreen, game, chapter: comicChapter }));
}
function frame(now) {
  const dt = frameClock.sample(now);
  if (!document.hidden) deviceInput.poll();
  refreshDeviceStatus();
  syncBindingPrompts();
  if (screen === 'boss-intro' && (game !== leaderIntroRun || currentLeader(game)?.key !== leaderIntro?.key)) {
    if (!game) show('menu');
    else if (game.status === 'playing') {
      $('pause-reason').textContent = 'Encounter changed while its introduction was open. Review the tour, then resume deliberately.';
      show('pause');
    }
    else result();
  }
  if (screen === 'select' && !previewPaused) {
    previewTime += dt;
    portraitAccumulator += dt;
    if (portraitAccumulator >= 1 / 30) { drawPreviews(); portraitAccumulator = 0; }
  }
  if (screen === 'playing') {
    accumulator += dt;
    while (accumulator >= 1 / 60 && screen === 'playing') {
      const previousArena = game.arena;
      const previousArea = areaIndex(game);
      const actions = deviceInput.sample();
      if (game.mode === 'solo') actions[0] = mergeActions(actions[0], input.sample());
      if (queuedGuestIntent) {
        const intent = queuedGuestIntent;
        queuedGuestIntent = null;
        if (intent.run === game) {
          actions[intent.slot] ||= {};
          actions[intent.slot][`assist${intent.index + 1}`] = true;
        }
      }
      let missingGuest = null;
      if (!game.guest && game.assistCooldown <= 1 / 60) {
        for (const player of game.players) {
          if (player.hp <= 0) continue;
          // Match updatePlayer's first-request priority, including unavailable charges.
          const index = ASSISTS.findIndex((entry, i) => actions[player.slot]?.[`assist${i + 1}`]);
          if (index >= 0 && game.assists[index]) {
            if (!assistSprites.images.has(`ally-${ASSISTS[index].id}`)) missingGuest = { index, slot: player.slot };
            break;
          }
        }
      }
      if (missingGuest) {
        void loadArenaRivals(false, missingGuest);
        accumulator = 0;
        break;
      }
      step(game, actions, 1 / 60);
      accumulator -= 1 / 60;
      const soundEvents = [...game.events];
      for (const event of game.events) {
        if (['wave', 'clear', 'drink', 'special', 'assist', 'downed', 'revive', 'stage-warn', 'stage-break'].includes(event.type)) {
          $('announcement').textContent = event.text;
          announcementTimer = 2;
        }
      }
      game.events.length = 0;
      const chapter = encoreForProgress(previousArena, game);
      if (game.mode === 'solo' && (chapter || game.arena !== previousArena || areaIndex(game) !== previousArea)) {
        saveTourBoundary(chapter?.arena ?? null);
      }
      if (chapter) beginEncore(chapter);
      else if (game.status !== 'playing') result();
      else if (villainSprites.genre !== ARENAS[game.arena].genre || villainSprites.area !== areaIndex(game)) void loadArenaRivals();
      else if (pendingLeaderIntro(game)) show('playing');
      syncMusicState();
      const impacts = screen === 'playing' ? selectImpacts(soundEvents, impactLevel) : [];
      if (screen === 'playing') {
        for (const event of soundEvents) renderer.event(event, settings.reducedMotion);
        renderer.presentImpacts(impacts);
      }
      for (const event of soundEvents) {
        if (event.type === 'clear' && soundEvents.some((entry) => entry.type === 'won')) continue;
        audio.play(event.type, event.signatureId, event);
      }
      for (const impact of impacts) {
        if (impact.event.type !== 'hit' || !impact.style.accent) continue;
        audio.play('impact-accent', null, { ...impact.event, gainScale: impact.style.accent * impactScale(impactLevel) });
      }
    }
    updateHud();
  } else accumulator = 0;
  if (announcementTimer > 0 && screen === 'playing') {
    announcementTimer -= dt;
    if (announcementTimer <= 0) $('announcement').textContent = '';
  }
  $('announcement').hidden = screen !== 'playing';
  const live = screen === 'playing';
  if (screen !== 'loading' && !(screen === 'intro' && comicChapter)) renderer.draw(game, live ? dt : 0, settings.reducedMotion);
  syncMusicState();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
