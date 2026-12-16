import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS } from '../src/config.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { ArenaSpriteBank, VILLAIN_CAST, VILLAIN_NAMES, villainIdsForGenre, villainSpriteId } from '../src/sprites.js';

function controlledRivals() {
  const images = [];
  const bank = new ArenaSpriteBank(() => {
    const image = { naturalWidth: 1280, naturalHeight: 960, onload: null, onerror: null, src: '' };
    images.push(image);
    return image;
  });
  const finish = (start = 0) => {
    for (const image of images.slice(start)) image.onload?.();
  };
  return { bank, images, finish };
}

test('every faction has three distinct role designs, with all thirteen named characters mapped exactly once', () => {
  assert.deepEqual(Object.keys(VILLAIN_CAST), ARENAS.map((arena) => arena.genre));
  const seen = new Set();
  for (const arena of ARENAS) {
    const ids = ['grunt', 'rusher', 'bruiser'].map((kind) => villainSpriteId({ kind, genre: arena.genre }));
    assert.equal(new Set(ids).size, 3);
    for (const id of ids) {
      assert.ok(!seen.has(id));
      assert.ok(VILLAIN_DATA[id] && VILLAIN_NAMES[id]);
      seen.add(id);
    }
    const loaded = villainIdsForGenre(arena.genre);
    assert.deepEqual(loaded, [...ids, ...(arena.genre === 'GREEK POP' ? ['velvet-king'] : [])]);
  }
  seen.add(villainSpriteId({ kind: 'boss', genre: 'GREEK POP' }));
  assert.equal(seen.size, 13);
  assert.deepEqual([...seen].sort(), Object.keys(VILLAIN_DATA).sort());
  assert.deepEqual([...seen].sort(), Object.keys(VILLAIN_NAMES).sort());
  assert.throws(() => villainIdsForGenre('__proto__'), /Unknown villain genre/);
});

test('arena loading waits for the entire three-person cast and deduplicates repeated requests', async () => {
  const { bank, images, finish } = controlledRivals();
  const loading = bank.load('DISCO');
  assert.equal(bank.load('DISCO'), loading);
  assert.equal(images.length, 3);
  assert.equal(bank.genre, null);
  images[0].onload();
  assert.equal(bank.state, 'loading');
  assert.throws(() => bank.get('disco'), /not ready/);
  finish(1);
  await loading;
  assert.equal(bank.genre, 'DISCO');
  assert.equal(bank.current.images.size, 3);
  assert.ok(bank.get('disco-rusher').src.endsWith('disco-rusher-sprites.png'));
  await bank.load('DISCO');
  assert.equal(images.length, 3, 'A ready cast is not loaded twice.');
});

test('a venue swap is atomic and drops references to the previous cast only after success', async () => {
  const { bank, images, finish } = controlledRivals();
  const first = bank.load('DISCO');
  finish();
  await first;
  const next = bank.load('GREEK POP');
  assert.equal(images.length, 7);
  assert.equal(bank.genre, 'DISCO');
  assert.ok(bank.get('disco'));
  images[3].onload();
  assert.equal(bank.current.images.size, 3);
  finish(4);
  await next;
  assert.equal(bank.genre, 'GREEK POP');
  assert.equal(bank.current.images.size, 4);
  assert.ok(images.slice(0, 3).every((image) => image.src === ''), 'The previous cast releases decoded-image references.');
  assert.ok(bank.get('velvet-king'));
  assert.throws(() => bank.get('disco'), /not ready/);
  const replay = bank.load('DISCO');
  finish(7);
  await replay;
  assert.equal(bank.genre, 'DISCO');
  assert.equal(bank.current.images.size, 3);
});

test('superseded loads are aborted and cannot activate a stale arena', async () => {
  const { bank, images, finish } = controlledRivals();
  const obsolete = bank.load('SYNTH-POP');
  const rejected = assert.rejects(obsolete, /cancelled/);
  const next = bank.load('EDM');
  for (const image of images.slice(0, 3)) {
    assert.equal(image.src, '');
    assert.equal(image.onload, null);
    assert.equal(image.onerror, null);
  }
  finish(3);
  await Promise.all([next, rejected]);
  assert.equal(bank.genre, 'EDM');
  assert.deepEqual([...bank.current.images.keys()], villainIdsForGenre('EDM'));
});

test('load errors retain the old complete cast, cancel partial requests, and permit a clean retry', async () => {
  const { bank, images, finish } = controlledRivals();
  const first = bank.load('DISCO');
  finish();
  await first;
  const failure = bank.load('EDM');
  const rejected = assert.rejects(failure, /edm-rusher/);
  images[4].onerror();
  await rejected;
  assert.equal(bank.state, 'error');
  assert.equal(bank.genre, 'DISCO');
  assert.ok(bank.get('disco'));
  assert.equal(images[3].src, '');
  assert.equal(images[5].src, '');
  await bank.load('DISCO');
  assert.equal(bank.state, 'ready', 'Restarting into the retained first venue must leave the error state.');
  assert.equal(images.length, 6, 'The retained complete Disco cast can be reused after a later venue fails.');
  const retry = bank.load('EDM');
  finish(6);
  await retry;
  assert.equal(bank.state, 'ready');
  assert.equal(bank.genre, 'EDM');
});

test('invalid dimensions fail explicitly and menu cancellation releases a pending cast', async () => {
  const { bank, images } = controlledRivals();
  const failure = bank.load('DISCO');
  const rejected = assert.rejects(failure, /dimensions/);
  images[0].naturalHeight = 1280;
  images[0].onload();
  await rejected;
  assert.equal(bank.state, 'error');
  const loading = bank.load('SYNTH-POP');
  const cancelled = assert.rejects(loading, /cancelled/);
  bank.cancel();
  await cancelled;
  assert.equal(bank.genre, null);
  assert.equal(bank.state, 'idle');
  assert.equal(bank.pending, null);
});

test('current and pending arena art plus all heroes stay within the 64 MiB decoded character budget', () => {
  const bytes = (data) => data.cell * data.columns * data.cell * data.rows * 4;
  const heroes = Object.values(SPRITE_DATA).reduce((sum, data) => sum + bytes(data), 0);
  for (const current of ARENAS) for (const next of ARENAS) {
    const liveIds = new Set([...villainIdsForGenre(current.genre), ...villainIdsForGenre(next.genre)]);
    const total = [...liveIds].reduce((sum, id) => sum + bytes(VILLAIN_DATA[id]), heroes);
    assert.ok(total <= 64 * 1024 * 1024, `${current.genre} -> ${next.genre}: ${total} decoded bytes`);
  }
});
