import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, ARENA_WIDTH } from '../src/config.js';
import { createGame, step } from '../src/simulation.js';
import { ENCORE_CHAPTERS, encoreForProgress } from '../src/encores.js';
import { introNavigation } from '../src/intro.js';

test('four two-panel chapters reward each genre audience and lead to the next venue or final results', () => {
  assert.equal(ENCORE_CHAPTERS.length, ARENAS.length);
  const ids = new Set(), urls = new Set();
  for (const [arena, chapter] of ENCORE_CHAPTERS.entries()) {
    assert.equal(chapter.arena, arena);
    assert.equal(chapter.nextArena, arena === ARENAS.length - 1 ? null : arena + 1);
    assert.equal(chapter.panels.length, 2);
    assert.ok(chapter.series);
    for (const panel of chapter.panels) {
      assert.ok(!ids.has(panel.id));
      assert.ok(!urls.has(panel.url));
      ids.add(panel.id); urls.add(panel.url);
      for (const field of ['title', 'caption', 'alt', 'location']) assert.ok(panel[field].trim());
      assert.ok(panel.lines.length > 0 && panel.lines.length <= 2);
      for (const line of panel.lines) {
        assert.ok(['Orestis', 'Sakis', 'Savvas', 'John'].includes(line.speaker));
        assert.ok(line.text.length > 0 && line.text.length < 110);
      }
    }
    assert.match(chapter.panels[0].id, /live$/);
    if (chapter.nextArena !== null) assert.ok(chapter.panels[1].location.includes(ARENAS[chapter.nextArena].name));
  }
  assert.match(ENCORE_CHAPTERS.at(-1).panels.at(-1).caption, /No genre lost its voice/);
});

test('reading a two-panel chapter supports Back, Next and Skip without carrying opening-comic length assumptions', () => {
  assert.deepEqual(introNavigation(0, 'back', 2), { index: 0, complete: false });
  assert.deepEqual(introNavigation(0, 'next', 2), { index: 1, complete: false });
  assert.deepEqual(introNavigation(1, 'back', 2), { index: 0, complete: false });
  assert.deepEqual(introNavigation(1, 'next', 2), { index: 1, complete: true });
  for (const index of [0, 1]) assert.equal(introNavigation(index, 'skip', 2).complete, true);
  for (const count of [0, -1, 1.5, NaN]) assert.throws(() => introNavigation(0, 'next', count), RangeError);
});

test('normal waves and a cleared room do not interrupt play; crossing each actual gate selects the completed venue comic', () => {
  const game = createGame('beard');
  for (let arena = 0; arena < ARENAS.length - 1; arena++) {
    assert.equal(encoreForProgress(arena, game), null);
    game.enemies = [];
    step(game, {}, 1 / 60);
    assert.equal(game.wave, 1);
    assert.equal(encoreForProgress(arena, game), null);
    game.wave = ARENAS[arena].waves.length - 1;
    game.enemies = [];
    step(game, {}, 1 / 60);
    assert.equal(game.cleared, true);
    assert.equal(encoreForProgress(arena, game), null, 'The existing move-right exit remains deliberate.');
    game.player.hp = 80;
    game.assists.fill(false);
    game.player.x = (arena + 1) * ARENA_WIDTH - 100;
    step(game, { right: true }, 1 / 60);
    assert.equal(game.arena, arena + 1);
    assert.equal(game.player.hp, 110, 'Gate healing still occurs exactly once.');
    assert.ok(game.assists.every(Boolean));
    assert.ok(game.enemies.every((enemy) => enemy.genre === ARENAS[arena + 1].genre));
    const snapshot = JSON.stringify(game);
    assert.equal(encoreForProgress(arena, game), ENCORE_CHAPTERS[arena]);
    introNavigation(0, 'skip', 2);
    assert.equal(JSON.stringify(game), snapshot, 'Comic selection/navigation cannot mutate campaign state.');
    assert.equal(encoreForProgress(game.arena, game), null, 'Resuming the new venue does not re-trigger the chapter.');
  }
});

test('final victory selects the final concert before results and leaves the terminal score unchanged', () => {
  const game = createGame();
  game.arena = 3;
  game.wave = ARENAS[3].waves.length - 1;
  game.enemies = [];
  game.score = 456;
  step(game, {}, 1 / 60);
  assert.equal(game.status, 'won');
  const score = game.score;
  assert.equal(encoreForProgress(3, game), ENCORE_CHAPTERS[3]);
  introNavigation(1, 'next', 2);
  step(game, { right: true, light: true }, 0.1);
  assert.equal(game.score, score);
  assert.equal(game.arena, 3);
});

test('loss never shows a victory chapter, restart begins at arena zero, and invalid progress is rejected', () => {
  const game = createGame();
  game.status = 'lost';
  assert.equal(encoreForProgress(0, game), null);
  assert.equal(encoreForProgress(0, createGame()), null);
  for (const arena of [-1, 4, NaN, 0.5]) assert.throws(() => encoreForProgress(arena, game), RangeError);
  assert.throws(() => encoreForProgress(0, { status: 'playing', arena: 2 }), RangeError);
  assert.throws(() => encoreForProgress(0, { status: 'invalid' }), /Unknown campaign status/);
  assert.throws(() => encoreForProgress(0, { status: 'won', arena: 0 }), /final venue/);
});
