import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEROES, ARENAS, ENEMIES } from '../src/config.js';
import { SIGNATURES, SIGNATURE_COST, SIGNATURE_DRINK_SECONDS, SIGNATURE_SIP_AT, SIGNATURE_LOWER_AT,
  signatureFor, signatureAction, signatureVisual, signatureHits } from '../src/signatures.js';
import { createGame, step, attack } from '../src/simulation.js';
import { animationState, previewActor } from '../src/animation.js';
import { selectSpriteFrame, SpriteBank, villainIdsForGenre } from '../src/sprites.js';
import { DRINK_DATA } from '../src/drink-data.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { decodeRgba } from './png.js';
import { AudioEngine } from '../src/audio.js';
import { effectCue, SFX_CUES } from '../src/sfx-data.js';

const signatureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const signatureHash = (bytes) => createHash('sha256').update(bytes).digest('hex');
function signatureFixture(id = 'denim', partner = null) {
  const game = createGame(id, partner);
  const enemy = game.enemies[0];
  game.enemies = [enemy];
  Object.assign(enemy, { hp: 10000, maxHp: 10000, x: game.player.x + 45, y: game.player.y, speed: 0, cooldown: 100 });
  return game;
}
function signatureAdvance(game, seconds, inputs = {}, dt = 1 / 60) {
  let remaining = seconds;
  while (remaining > 1e-10) {
    const delta = Math.min(remaining, dt);
    step(game, inputs, delta);
    remaining -= delta;
  }
}
const atlasBytes = (data) => (data.cellWidth ?? data.cell) * data.columns * data.cell * data.rows * 4;

test('four signatures centralize distinct shapes, roles, costs and valid authored contacts', () => {
  assert.deepEqual(Object.keys(SIGNATURES), HEROES.map((hero) => hero.id));
  assert.equal(SIGNATURE_COST, 100);
  assert.ok(SIGNATURE_DRINK_SECONDS > SIGNATURE_LOWER_AT && SIGNATURE_LOWER_AT > SIGNATURE_SIP_AT);
  for (const hero of HEROES) {
    const spec = signatureFor(hero.id);
    assert.equal(spec.name, hero.special);
    assert.equal(spec.cost, 100);
    assert.equal(spec.activeAt, SIGNATURE_DRINK_SECONDS + spec.contacts[0].at);
    assert.ok(spec.description.length > 30 && spec.protection < 0.3);
    assert.equal(spec.poses.length, spec.contacts.length);
    spec.contacts.forEach((contact, index) => {
      assert.ok(contact.at > 0 && contact.at < spec.attackDuration);
      assert.ok(contact.damage > 0 && contact.force >= 0 && contact.stun > 0);
      if (index) assert.ok(contact.at > spec.contacts[index - 1].at);
    });
  }
  assert.equal(SIGNATURES.plaid.contacts.length, 3);
  assert.ok(SIGNATURES.bandana.contacts[0].damage > SIGNATURES.denim.contacts[0].damage);
  assert.ok(SIGNATURES.beard.contacts[0].stun > SIGNATURES.denim.contacts[0].stun);
  assert.throws(() => signatureFor('missing'), /Unknown signature/);
  assert.throws(() => signatureFor('__proto__'), /Unknown signature/);
  assert.throws(() => signatureAction(HEROES[0], 0), /positive/);
});

for (const hero of HEROES) {
  test(`${hero.name}: raise/sip/lower precedes every contact; exact timings, damage, frames and no self-Hype`, () => {
    const game = signatureFixture(hero.id), player = game.player, enemy = game.enemies[0];
    player.hype = 100;
    assert.equal(attack(game, 'special'), true);
    const action = player.action;
    assert.equal(player.hype, 0);
    assert.equal(player.invulnerable, 0, 'No blanket windup immunity');
    assert.equal(animationState(player), 'drink');
    assert.equal(selectSpriteFrame(player), 0);
    signatureAdvance(game, SIGNATURE_SIP_AT);
    assert.equal(selectSpriteFrame(player), 1);
    assert.equal(game.events.filter((event) => event.type === 'sip').length, 1);
    assert.equal(enemy.hp, 10000);
    signatureAdvance(game, SIGNATURE_LOWER_AT - SIGNATURE_SIP_AT + 0.001);
    assert.equal(selectSpriteFrame(player), 0);
    let damage = 0;
    for (const [index, contact] of action.contacts.entries()) {
      signatureAdvance(game, contact.at - action.elapsed - 0.0001);
      assert.equal(enemy.hp, 10000 - damage);
      assert.equal(signatureVisual(action).phase, 'anticipation');
      signatureAdvance(game, 0.0001);
      damage += contact.damage;
      assert.equal(enemy.hp, 10000 - damage);
      assert.equal(signatureVisual(action).phase, 'contact');
      assert.equal(selectSpriteFrame(player), { jab: 7, cross: 8, kick: 9, heavy: 11 }[signatureFor(hero.id).poses[index]]);
      assert.equal(player.hype, 0);
      assert.ok(player.invulnerable > 0);
    }
    signatureAdvance(game, action.duration - action.elapsed + 0.1);
    assert.equal(player.action, null);
    assert.equal(enemy.hp, 10000 - damage);
    assert.equal(game.events.filter((event) => event.type === 'special').length, action.contacts.length);
    assert.equal(player.hype, 0);
  });
}

test('facing, range and depth honor fan, narrow lane and radial ellipse boundaries', () => {
  for (const facing of [-1, 1]) {
    for (const id of ['denim', 'plaid', 'bandana']) {
      const spec = signatureFor(id);
      assert.equal(signatureHits(spec, spec.reach * facing, spec.lane, facing), true);
      assert.equal(signatureHits(spec, (spec.reach + 0.001) * facing, 0, facing), false);
      assert.equal(signatureHits(spec, -facing, 0, facing), false);
      assert.equal(signatureHits(spec, 40 * facing, spec.lane + 0.001, facing), false);
    }
    assert.equal(signatureHits(SIGNATURES.denim, 5 * facing, 70, facing), false, 'Fan must not behave like a rectangle');
    assert.equal(signatureHits(SIGNATURES.denim, 200 * facing, 70, facing), true);
    assert.equal(signatureHits(SIGNATURES.beard, -170, 0, facing), true);
    assert.equal(signatureHits(SIGNATURES.beard, 240, 135, facing), false, 'Radial corners are outside the ellipse');
  }
});

test('each real signature hits only its actual geometry and consistently breaks guards', () => {
  for (const hero of HEROES) {
    const game = signatureFixture(hero.id), p = game.player, enemy = game.enemies[0];
    p.y = 400;
    Object.assign(enemy, ENEMIES.guard, { id: 1, kind: 'guard', hp: 1000, maxHp: 1000, speed: 0, cooldown: 100 });
    const rear = { ...enemy, id: 2, x: p.x - 45, y: p.y };
    const outside = { ...enemy, id: 3, x: p.x + 30, y: p.y + signatureFor(hero.id).lane + 1 };
    enemy.x = p.x + 45; enemy.y = p.y;
    game.enemies = [enemy, rear, outside]; p.hype = 100;
    attack(game, 'special');
    signatureAdvance(game, p.action.duration);
    assert.ok(enemy.hp < 1000 && enemy.guardBroken > 0);
    assert.equal(rear.hp < 1000, hero.id === 'beard');
    assert.equal(outside.hp, 1000);
  }
});

test('resource limits, grounded requirement, no healing/refund, first-frame feedback and drink movement lock', () => {
  const game = signatureFixture(), p = game.player;
  p.hype = 99; assert.equal(attack(game, 'special'), false); assert.equal(p.hype, 99);
  p.hype = 100; p.jump = 0.3;
  assert.equal(attack(game, 'special'), false); assert.equal(p.hype, 100);
  p.jump = 0; p.hp -= 20;
  attack(game, 'special');
  assert.equal(game.events.at(-1).type, 'drink');
  const x = p.x, hp = p.hp;
  signatureAdvance(game, 0.3, { right: true, jump: true, special: true });
  assert.equal(p.x, x); assert.equal(p.jump, 0); assert.equal(p.hp, hp);
  assert.equal(p.hype, 0); assert.equal(attack(game, 'special'), false);
  step(game, { dodge: true }, 1 / 60);
  assert.equal(p.action, null); assert.equal(p.hype, 0);
  signatureAdvance(game, 2);
  assert.equal(game.events.filter((event) => event.type === 'special').length, 0);
  assert.equal(game.enemies[0].hp, 10000);
});

test('enemy damage interrupts drinking and cancels all remaining beats after a Sakis contact', () => {
  for (const before of [0.2, SIGNATURES.plaid.activeAt + 0.001]) {
    const game = signatureFixture('plaid'), p = game.player, enemy = game.enemies[0];
    p.hype = 100; attack(game, 'special'); signatureAdvance(game, before);
    p.invulnerable = 0;
    Object.assign(enemy, { stun: 0, recovery: 0, windupLeft: 0.001, windupDuration: 1,
      attackX: p.x - 30, attackY: p.y, attackFacing: 1, pattern: 'jab' });
    step(game, {}, 1 / 60);
    assert.equal(p.action, null); assert.ok(p.hp < p.maxHp);
    const hp = enemy.hp;
    signatureAdvance(game, 2);
    assert.equal(enemy.hp, hp); assert.equal(p.hype, 0);
  }
});

test('Overdrive preserves a readable sip and scales only attack contacts/recovery; coarse steps never duplicate hits', () => {
  for (const dt of [1 / 60, 0.1]) {
    const game = signatureFixture('plaid'), p = game.player;
    p.hype = 100; p.overdrive = 6; attack(game, 'special');
    assert.equal(p.action.contacts[0].at, 0.6 + 0.08 * 0.6);
    assert.equal(p.action.duration, 0.6 + 0.68 * 0.6);
    signatureAdvance(game, 0.59, {}, dt);
    assert.equal(animationState(p), 'drink');
    assert.equal(game.enemies[0].hp, 10000);
    signatureAdvance(game, 1, {}, dt);
    assert.equal(game.enemies[0].hp, 10000 - 3 * Math.round(18 * p.power));
    assert.equal(game.events.filter((event) => event.type === 'special').length, 3);
  }
});

test('signature KOs never recharge, never double-score, and co-op ownership/friendly-fire remain independent', () => {
  const game = signatureFixture('plaid', 'beard'), [p1, p2] = game.players;
  p2.x = p1.x; p2.y = p1.y;
  game.enemies[0].hp = 1;
  p1.hype = 100; const otherHype = p2.hype, hp = p2.hp;
  attack(game, 'special', p1);
  signatureAdvance(game, 1.4, [{}, {}]);
  assert.equal(game.kills, 1); assert.equal(p1.hype, 0);
  assert.equal(p2.hype, otherHype); assert.equal(p2.hp, hp);
  game.enemies.forEach((enemy) => { enemy.cooldown = 100; enemy.speed = 0; });
  p2.hype = 100; attack(game, 'special', p2);
  assert.equal(p1.action, null);
  assert.equal(p2.action.signatureId, 'beard'); assert.equal(p2.hype, 0);
});

test('all four previews expose actual drink and contact phases rather than the old shared blast', () => {
  for (const hero of HEROES) {
    assert.equal(animationState(previewActor(hero, 'special', 0.2)), 'drink');
    assert.equal(selectSpriteFrame(previewActor(hero, 'special', 0.2)), 1);
    const actor = previewActor(hero, 'special', signatureFor(hero.id).activeAt);
    assert.equal(animationState(actor), 'special');
    assert.equal(signatureVisual(actor.action).phase, 'contact');
  }
});

test('drinking atlases preserve accepted identity/provenance, real alpha, distinct frames and the approved generation cap', () => {
  const manifest = JSON.parse(readFileSync(resolve(signatureRoot, 'generated-assets.json'), 'utf8'));
  let bytes = 0;
  for (const [id, data] of Object.entries(DRINK_DATA)) {
    const path = resolve(signatureRoot, data.url), png = decodeRgba(path);
    const provenance = JSON.parse(readFileSync(path.replace('.png', '.provenance.json'), 'utf8'));
    assert.ok(provenance.requestId);
    assert.equal(provenance.sha256, signatureHash(png.file));
    for (const source of [provenance, ...(provenance.additionalSources || [])]) {
      assert.equal(source.sourceSha256, signatureHash(readFileSync(resolve(dirname(path), source.sourceFile))));
    }
    assert.equal(png.width, 256); assert.equal(png.height, 160); bytes += png.pixels.length;
    assert.deepEqual(manifest.assets.find((asset) => asset.id === `${id}-drink`).drinking, provenance.drinking);
    if (id === 'bandana') assert.ok(provenance.input.image_urls.some((url) => url.endsWith('/bandana-concept-v2.png')));
    const hashes = [];
    for (let frame = 0; frame < 2; frame++) {
      let left = 128, top = 160, right = 0, bottom = 0, occupied = 0;
      const hash = createHash('sha256');
      for (let y = 0; y < 160; y++) for (let x = 0; x < 128; x++) {
        const index = (y * 256 + frame * 128 + x) * 4;
        const pixel = png.pixels.subarray(index, index + 4); hash.update(pixel);
        if (x === 0 || x === 127 || y === 0 || y === 159) assert.equal(pixel[3], 0);
        if (pixel[3] > 32) {
          left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1); occupied++;
          assert.ok(!(pixel[0] > 170 && pixel[2] > 170 && pixel[1] < 80), `${id}: magenta spill`);
        }
      }
      assert.ok(occupied > 1000);
      assert.deepEqual([left, top, right, bottom], data.frames[frame].contentBox);
      assert.ok(Math.abs(bottom - data.pivot[1]) <= 2);
      hashes.push(hash.digest('hex'));
    }
    assert.notEqual(hashes[0], hashes[1]);
  }
  assert.equal(bytes, 655360);
  const ledger = JSON.parse(readFileSync(resolve(signatureRoot, 'public/assets/generated/signature-generation.json'), 'utf8'));
  assert.ok(ledger.estimatedTotalUsd <= ledger.budgetUsd && ledger.budgetUsd === 1);
  assert.equal(ledger.estimatedTotalUsd, 0.8);
});

test('all drinking art stays resident through every solo/co-op area without exceeding64MiB, including rival overlaps', () => {
  const fixed = [...Object.values(SPRITE_DATA), ...Object.values(DRINK_DATA)].reduce((sum, data) => sum + atlasBytes(data), 0);
  const guests = Object.values(ASSIST_DATA).reduce((sum, data) => sum + atlasBytes(data), 0);
  const casts = ARENAS.flatMap((arena) => [0, 1, 2].map((area) => villainIdsForGenre(arena.genre, area)));
  for (const [index, cast] of casts.entries()) {
    const rivals = cast.reduce((sum, id) => sum + atlasBytes(VILLAIN_DATA[id]), 0);
    assert.ok(fixed + guests + rivals <= 64 * 1024 * 1024);
    if (index) {
      const overlap = [...new Set([...casts[index - 1], ...cast])].reduce((sum, id) => sum + atlasBytes(VILLAIN_DATA[id]), 0);
      assert.ok(fixed + overlap <= 64 * 1024 * 1024, 'Guests must stay released during rival overlap');
    }
  }
});

test('rectangular drinking atlases validate dimensions and report a missing drink filename explicitly', async () => {
  const images = [];
  const bank = new SpriteBank(() => {
    const image = { naturalWidth: 256, naturalHeight: 160, src: '' };
    images.push(image); return image;
  }, { denim: DRINK_DATA.denim });
  const pending = bank.load();
  images[0].onload();
  await pending;
  assert.equal(bank.get('denim'), images[0]);
  const failed = new SpriteBank(() => {
    const image = { src: '' }; images.push(image); return image;
  }, { denim: DRINK_DATA.denim });
  const failure = failed.load();
  images.at(-1).onerror();
  await assert.rejects(failure, /denim-drink.png/);
});

test('drink/sip and every member-specific contact route to their authored sound, not a shared blast', () => {
  const engine = new AudioEngine(() => {});
  const cues = [];
  engine.context = {}; engine.effects = {};
  engine.sfx = { play: (type, event) => cues.push(effectCue(type, event)) };
  for (const hero of HEROES) {
    engine.play('special', hero.id);
    assert.equal(cues.at(-1), hero.id);
  }
  engine.play('drink'); engine.play('sip');
  assert.notDeepEqual(SFX_CUES[cues.at(-1)].assets, SFX_CUES[cues.at(-2)].assets);
  assert.equal(new Set(HEROES.map(hero => SFX_CUES[hero.id].assets[0])).size, 4);
});
