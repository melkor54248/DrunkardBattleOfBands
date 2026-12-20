import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LEADER_STORIES, LEADER_STORY_SETTING, leaderStoryFor, leaderStoryNavigation } from '../src/leader-stories.js';
import { LEADER_STORY_ART } from '../src/leader-story-art.js';
import { INTRO_PANELS } from '../src/intro.js';
import { pendingLeaderIntro, completeLeaderIntro } from '../src/leaders.js';
import { createGame, step } from '../src/simulation.js';

test('eight original entrance stories have24 distinct editable panels in Ladadika, Thessaloniki', () => {
  assert.equal(LEADER_STORY_SETTING.city, 'Thessaloniki');
  assert.equal(LEADER_STORY_SETTING.district, 'Ladadika');
  assert.equal(Object.keys(LEADER_STORIES).length, 8);
  const titles = new Set();
  for (const [key, story] of Object.entries(LEADER_STORIES)) {
    assert.equal(leaderStoryFor(key), story);
    assert.equal(story.panels.length, 3);
    assert.match(story.panels[0].caption, /Thessaloniki/);
    assert.match(story.panels[0].caption, /Ladadika/);
    for (const panel of story.panels) {
      titles.add(panel.title);
      assert.ok(panel.caption.length > 60 && panel.scene.length > 50 && panel.alt.length > 30);
      assert.ok(panel.lines.length >= 1);
      panel.lines.forEach(line => assert.ok(line.speaker && line.text));
    }
    assert.equal(LEADER_STORY_ART[key].length, 3);
  }
  assert.equal(titles.size, 24);
  assert.throws(() => leaderStoryFor('__proto__'), /Unknown/);
  assert.ok(INTRO_PANELS.some(panel => panel.caption.includes('Ladadika, Thessaloniki')));
});

test('Back/Next/last-panel Fight have no timer or early-completion side effect; Skip remains deliberate', () => {
  assert.deepEqual(leaderStoryNavigation(0, 'back'), { index: 0, complete: false });
  assert.deepEqual(leaderStoryNavigation(0, 'next'), { index: 1, complete: false });
  assert.deepEqual(leaderStoryNavigation(1, 'next'), { index: 2, complete: false });
  assert.deepEqual(leaderStoryNavigation(2, 'back'), { index: 1, complete: false });
  assert.deepEqual(leaderStoryNavigation(2, 'next'), { index: 2, complete: true });
  assert.throws(() => leaderStoryNavigation(3, 'next'), /Invalid/);
  assert.throws(() => leaderStoryNavigation(0, 'skip'), /Unknown/);
  const game = createGame(); game.enemies = []; game.wave = 6; step(game, {}, 1 / 60);
  const leader = pendingLeaderIntro(game), frozen = structuredClone(game);
  leaderStoryFor(leader.key);
  leaderStoryNavigation(0, 'next'); leaderStoryNavigation(1, 'back');
  assert.deepEqual(game, frozen);
  assert.equal(completeLeaderIntro(game, leader.key), true);
  assert.equal(completeLeaderIntro(game, leader.key), false);
});

test('all24 runtime panels and eight original pages retain provider/source/crop hashes and fit the approved budget', () => {
  const report = JSON.parse(readFileSync(new URL('../public/assets/generated/leaders/authoring-report.json', import.meta.url)));
  const manifest = JSON.parse(readFileSync(new URL('../generated-assets.json', import.meta.url)));
  const assets = manifest.assets.filter(asset => asset.family === 'leader-story');
  assert.equal(assets.length, 24);
  assert.equal(report.pages.length, 8);
  let total = 0;
  for (const asset of assets) {
    const bytes = readFileSync(new URL(`../${asset.path}`, import.meta.url));
    const metadata = JSON.parse(readFileSync(new URL(`../${asset.provenance}`, import.meta.url)));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, asset.sha256); assert.equal(hash, metadata.sha256);
    assert.equal(bytes.readUInt32BE(16), 640);
    assert.ok(bytes.readUInt32BE(20) >= 300);
    assert.ok(metadata.requestId && metadata.input.image_urls.length >= 5);
    for (const hero of ['orestis', 'sakis', 'savvas', 'john']) {
      assert.ok(metadata.input.image_urls.some(url => url.endsWith(`hero-${hero}-likeness-reference.png`)));
    }
    assert.equal(metadata.setting.city, 'Thessaloniki'); assert.equal(metadata.setting.district, 'Ladadika');
    assert.equal(metadata.input.resolution, '1K');
    assert.equal(metadata.input.enable_web_search, false);
    const source = readFileSync(new URL(`../public/assets/generated/leaders/${metadata.sourceFile}`, import.meta.url));
    assert.equal(createHash('sha256').update(source).digest('hex'), metadata.sourceSha256);
    total += bytes.length;
  }
  assert.equal(total, report.encodedBytes);
  assert.ok(total <= 6 * 1024 * 1024);
  assert.equal(report.cost.approvedCapUsd, 1.6);
  assert.equal(report.cost.attempts.length, 20);
  assert.ok(Math.abs(report.cost.reservedUsd - 1.6) < 1e-10);
  assert.ok(report.cost.reservedUsd <= report.cost.approvedCapUsd + 1e-10);
  assert.equal(report.cost.actualBilledUsd, null);
});

test('story layout and stale image cleanup preserve editable text, fallback and always-available Skip', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("image.onload = () =>"));
  assert.ok(main.includes('request !== leaderStoryRequest'));
  assert.ok(main.includes("removeAttribute('src')"));
  assert.ok(main.includes('createTextNode(line.text)'));
  for (const id of ['leader-story-art', 'leader-story-title', 'leader-story-caption', 'leader-story-dialogue', 'leader-story-back', 'leader-skip']) {
    assert.ok(html.includes(`id="${id}"`));
  }
  assert.ok(main.includes('Illustration unavailable. The story and navigation remain available.'));
  assert.match(html, /All clubs are fictional, in Ladadika, Thessaloniki/);
});
