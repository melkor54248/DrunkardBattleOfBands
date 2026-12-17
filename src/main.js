import { ARENAS, HEROES, ASSISTS, WAVES_PER_AREA, areaIndex } from './config.js';
import { createGame, step } from './simulation.js';
import { Input, wantsTouchControls } from './input.js';
import { AudioEngine } from './audio.js';
import { DEFAULT_SAVE, loadSave, writeSave } from './save.js';
import { Renderer, drawHeroPortrait } from './renderer.js';
import { heroSprites, villainSprites, assistSprites, loadAssistSprites, releaseAssistSprites } from './sprites.js';
import { INTRO_PANELS, introNavigation } from './intro.js';
import { encoreForProgress } from './encores.js';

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
const audio = new AudioEngine(warn);
const canvas = $('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas, () => { if (screen === 'playing') show('pause'); });
let game = null;
let screen = 'menu';
let returnScreen = 'menu';
let selectedHero = HEROES[0].id;
let announcementTimer = 0;
let hudSnapshot = '';
const portraits = new Map();
let previewClip = 'idle';
let previewTime = 0;
let previewPaused = settings.reducedMotion;
let portraitAccumulator = 0;
let artworkReady = false;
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
let rivalLoadRequest = 0;
let rivalLoadPaused = false;
let rivalLoadWarning = '';

async function loadArenaRivals(pauseOnReady = false) {
  const run = game;
  const genre = ARENAS[run.arena].genre;
  const area = areaIndex(run);
  const request = ++rivalLoadRequest;
  releaseAssistSprites();
  rivalLoadPaused = document.hidden || pauseOnReady;
  $('rival-retry').hidden = true;
  $('rival-loading-status').textContent = `ENTERING ${ARENAS[run.arena].areas[area].name} / LOADING ${genre} RIVALS...`;
  document.documentElement.dataset.villainStatus = 'loading';
  show('loading');
  try {
    await villainSprites.load(genre, area);
    if (request !== rivalLoadRequest || game !== run) return;
    $('rival-loading-status').textContent = 'LOADING BACKSTAGE GUESTS...';
    await loadAssistSprites();
    if (request !== rivalLoadRequest || game !== run) return;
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
    settings.best = Math.max(settings.best, game.score);
    persist();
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
      if (comicChapter.nextArena === null) result();
      else void loadArenaRivals(comicResumePaused);
      return;
    }
    introCompleted = true;
    $('play-button').textContent = 'CHOOSE YOUR MEMBER \u2197';
    show('select');
    return;
  }
  introIndex = next.index;
  renderIntro();
  $('intro-panel').focus({ preventScroll: true });
}

function syncTouchControls() {
  touchControlsEnabled = wantsTouchControls({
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

function refreshSettings() {
  for (const name of ['master', 'music', 'effects']) {
    $(name).value = settings[name];
    $(`${name}-value`).textContent = `${Math.round(settings[name] * 100)}%`;
  }
  $('muted').checked = settings.muted;
  $('reducedMotion').checked = settings.reducedMotion;
  $('mute-button').textContent = settings.muted ? 'SOUND OFF' : 'SOUND ON';
  $('mute-button').setAttribute('aria-label', settings.muted ? 'Unmute audio' : 'Mute audio');
  document.documentElement.dataset.reducedMotion = settings.reducedMotion;
  if (settings.reducedMotion) { previewPaused = true; updatePreviewToggle(); }
  audio.apply(settings);
}

function show(next) {
  if (screen === 'loading' && !['loading', 'playing', 'pause'].includes(next)) {
    rivalLoadRequest++;
    villainSprites.cancel();
    releaseAssistSprites();
    document.documentElement.dataset.villainStatus = villainSprites.state;
    document.documentElement.dataset.villainGenre = villainSprites.genre || '';
    document.documentElement.dataset.area = String(villainSprites.area ?? 0);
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
  screen = next;
  document.documentElement.dataset.screen = next;
  input.active = next === 'playing';
  input.clear();
  for (const element of document.querySelectorAll('.screen')) {
    const panelId = next === 'won' || next === 'lost' ? 'result-screen' : `${next}-screen`;
    element.hidden = element.id !== panelId;
  }
  const inGame = game && !['menu', 'select', 'intro', 'loading', 'credits', 'help'].includes(next);
  $('hud').hidden = !inGame;
  $('arena-bottom').hidden = !inGame;
  $('pause-button').hidden = next !== 'playing';
  $('touch-button').hidden = next !== 'playing';
  syncTouchControls();
  $('assist-controls').hidden = next !== 'playing';
  if (next === 'playing') canvas.focus({ preventScroll: true });
  else {
    const panel = next === 'won' || next === 'lost' ? $('result-screen') : $(`${next}-screen`);
    panel?.querySelector('button:not([hidden]), input')?.focus({ preventScroll: true });
  }
}

function chooseHero(id) {
  selectedHero = id;
  for (const button of document.querySelectorAll('[data-hero]')) {
    button.setAttribute('aria-pressed', String(button.dataset.hero === id));
  }
  $('hero-tagline').textContent = HEROES.find((hero) => hero.id === id).tagline;
}

for (const [index, hero] of HEROES.entries()) {
  const button = document.createElement('button');
  button.className = 'hero-card';
  button.dataset.hero = hero.id;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', `${hero.name}, ${hero.role}. ${hero.look}`);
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
  for (const [id, portrait] of portraits) drawHeroPortrait(portrait, id, previewClip, previewTime);
}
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
Promise.all([heroSprites.load(), villainSprites.load(), loadAssistSprites()]).then(() => {
  artworkReady = true;
  document.documentElement.dataset.spriteStatus = 'ready';
  document.documentElement.dataset.villainStatus = 'ready';
  document.documentElement.dataset.villainGenre = 'DISCO';
  document.documentElement.dataset.area = '0';
  $('start-button').disabled = false;
  $('start-button').textContent = 'HIT THE STAGE ↗';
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
  void audio.unlock(settings);
  game = createGame(selectedHero);
  renderer.effects = [];
  renderer.camera = 0;
  renderer.shake = 0;
  hudSnapshot = '';
  if (villainSprites.state === 'ready' && villainSprites.genre === ARENAS[0].genre && villainSprites.area === 0 && assistSprites.state === 'ready') show('playing');
  else void loadArenaRivals();
  updateHud();
}

function result() {
  const won = game.status === 'won';
  settings.best = Math.max(settings.best, game.score);
  persist();
  $('result-kicker').textContent = won ? 'FOUR SCENES. ONE UNFORGETTABLE ENCORE.' : 'THE TOUR IS NOT OVER';
  $('result-title').textContent = won ? 'CROWD WON OVER.' : 'DOWN. NOT OUT.';
  $('result-copy').textContent = won ? `${game.player.name} and Drunkard won the crowd on every rival's home turf. Metal never needed permission.` :
    'Watch the windups, dodge through the crowd, and save your Mosh for when you are surrounded.';
  $('result-score').textContent = String(game.score).padStart(6, '0');
  $('result-kills').textContent = game.kills;
  show(game.status);
}

function updateHud() {
  if (!game) return;
  const p = game.player;
  const signature = [p.hp, p.hype, game.score, game.streak, game.arena, game.wave, game.enemies.length, game.cleared,
    game.assists.join(''), Math.ceil(game.assistCooldown), Math.ceil(p.overdrive), game.guest?.index, game.guest?.phase].join('/');
  if (signature === hudSnapshot) return;
  hudSnapshot = signature;
  $('hero-name').textContent = p.name;
  $('hud-avatar').textContent = p.name[0];
  $('hud-avatar').dataset.hero = p.id;
  $('health-label').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  $('health-fill').style.width = `${p.hp / p.maxHp * 100}%`;
  $('health-meter').setAttribute('aria-valuenow', Math.ceil(p.hp));
  $('health-meter').setAttribute('aria-valuemax', p.maxHp);
  $('health-meter').setAttribute('aria-valuemin', 0);
  $('hype-fill').style.width = `${p.hype}%`;
  $('hype-meter').setAttribute('aria-valuenow', p.hype);
  $('hype-meter').setAttribute('aria-valuemin', 0);
  $('hype-meter').setAttribute('aria-valuemax', 100);
  $('hype-label').textContent = p.hype;
  $('special-label').textContent = p.hype === 100 ? 'E - MOSH READY!' : 'E - BUILD THE PIT';
  $('touch-special').disabled = p.hype < 100;
  $('touch-hype').textContent = p.hype === 100 ? 'READY!' : `${p.hype}% HYPE`;
  $('touch-special').setAttribute('aria-label', p.hype === 100 ? 'Mosh ready. Clear the pit.' : `Mosh unavailable. ${p.hype} of 100 percent Hype.`);
  $('score').textContent = String(game.score).padStart(6, '0');
  $('combo').textContent = game.streak > 1 ? `${game.streak} HITS / x${Math.min(5, 1 + Math.floor(game.streak / 6))}` : 'MAKE SOME NOISE';
  $('arena-number').textContent = `SIDE A / TRACK 0${game.arena + 1}`;
  $('arena-name').textContent = ARENAS[game.arena].name;
  const area = areaIndex(game);
  $('wave-label').textContent = `AREA ${area + 1}/3: ${ARENAS[game.arena].areas[area].name} / SET ${game.wave % WAVES_PER_AREA + 1}/${WAVES_PER_AREA} / ${game.enemies.length} LEFT`;
  $('gate-label').textContent = game.cleared ? (area < 2 ? 'NEXT AREA / MOVE RIGHT >>' : 'VENUE WON / MOVE RIGHT >>') : 'EXIT LOCKED / CLEAR THE PIT';
  for (const [index, ally] of ASSISTS.entries()) {
    const button = $(`assist-${index + 1}`);
    const ready = game.assists[index] && game.assistCooldown === 0 && !game.guest;
    button.disabled = !ready;
    const onStage = game.guest?.index === index;
    const status = onStage ? 'Guest fighter on stage.' : !game.assists[index] ? 'Used. Interior doors restore one spent alliance; venue exits restore all.' :
      game.assistCooldown > 0 ? `Ready in ${Math.ceil(game.assistCooldown)} seconds.` : game.guest ? 'Waiting for the guest to exit.' : 'Ready.';
    button.querySelector('small').textContent = onStage ? 'ON STAGE' :
      !game.assists[index] ? (touchControlsEnabled ? 'USED' : 'USED / REFILL AT DOOR') :
      game.assistCooldown > 0 ? `${touchControlsEnabled ? '' : 'WAIT '}${Math.ceil(game.assistCooldown)}s` :
      game.guest ? 'ALLY ON STAGE' : touchControlsEnabled ? 'READY' : ally.ability;
    button.setAttribute('aria-label', `${index + 1}: ${ally.name}. ${ally.description} ${status}`);
  }
  $('ally-status').textContent = game.guest ? `${ASSISTS[game.guest.index].name.toUpperCase()} / ON STAGE` :
    p.overdrive > 0 ? `OVERDRIVE / ${Math.ceil(p.overdrive)}s` : 'DOORS REFILL ONE / VENUES REFILL ALL';
}

for (let index = 0; index < ASSISTS.length; index++) {
  const button = $(`assist-${index + 1}`);
  button.querySelector('b').textContent = ASSISTS[index].name;
  button.title = ASSISTS[index].description;
}
$('play-button').addEventListener('click', () => {
  void audio.unlock(settings);
  if (introCompleted) show('select');
  else beginIntro();
});
$('intro-next').addEventListener('click', () => navigateIntro('next'));
$('intro-back').addEventListener('click', () => navigateIntro('back'));
$('intro-skip').addEventListener('click', () => navigateIntro('skip'));
$('replay-intro').addEventListener('click', beginIntro);
$('start-button').addEventListener('click', start);
$('replay-button').addEventListener('click', start);
$('change-hero-button').addEventListener('click', () => { game = null; show('select'); });
$('resume-button').addEventListener('click', () => { void audio.unlock(settings); show('playing'); });
$('pause-button').addEventListener('click', () => show('pause'));
$('rival-retry').addEventListener('click', () => { void loadArenaRivals(rivalLoadPaused); });
$('touch-button').addEventListener('click', () => {
  input.clear();
  touchOverride = !touchControlsEnabled;
  syncTouchControls();
  canvas.focus({ preventScroll: true });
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
$('mute-button').addEventListener('click', () => {
  settings.muted = !settings.muted;
  refreshSettings();
  persist();
  void audio.unlock(settings);
  $('mute-button').blur();
  if (screen === 'playing') canvas.focus({ preventScroll: true });
});
window.addEventListener('keydown', (event) => {
  if (screen === 'intro') {
    const action = { ArrowRight: 'next', ArrowLeft: 'back', Escape: 'skip' }[event.code];
    if (action) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) navigateIntro(action);
    }
    return;
  }
  if (event.code !== 'Escape') return;
  if (screen === 'pause') { show('playing'); event.stopImmediatePropagation(); }
  else if (['settings', 'help', 'credits'].includes(screen)) show(returnScreen);
  else if (screen === 'select') show('menu');
}, { capture: true });
function pauseForFocus() {
  input.clear();
  if (screen === 'loading') rivalLoadPaused = true;
  if (screen === 'intro' && comicChapter) comicResumePaused = true;
  if (screen === 'playing') show('pause');
}
window.addEventListener('blur', pauseForFocus);
if (window.screen.orientation) window.screen.orientation.addEventListener('change', pauseForFocus);
else window.addEventListener('orientationchange', pauseForFocus);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseForFocus(); });
chooseHero(selectedHero);
refreshSettings();
$('best-score').textContent = String(settings.best).padStart(6, '0');
show('menu');

let previous = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  if (screen === 'select' && !previewPaused) {
    previewTime += dt;
    portraitAccumulator += dt;
    if (portraitAccumulator >= 1 / 30) { drawPreviews(); portraitAccumulator = 0; }
  }
  if (screen === 'playing') {
    accumulator += dt;
    while (accumulator >= 1 / 60 && screen === 'playing') {
      const previousArena = game.arena;
      step(game, input.sample(), 1 / 60);
      accumulator -= 1 / 60;
      for (const event of game.events) {
        audio.play(event.type);
        renderer.event(event, settings.reducedMotion);
        if (['wave', 'clear', 'special', 'assist'].includes(event.type)) {
          $('announcement').textContent = event.text;
          announcementTimer = 2;
        }
      }
      game.events.length = 0;
      const chapter = encoreForProgress(previousArena, game);
      if (chapter) beginEncore(chapter);
      else if (game.status !== 'playing') result();
      else if (villainSprites.genre !== ARENAS[game.arena].genre || villainSprites.area !== areaIndex(game)) void loadArenaRivals();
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
  audio.tick(dt, live ? 'fight' : ['menu', 'intro', 'select', 'credits', 'help'].includes(screen) ? 'menu' : 'paused');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
