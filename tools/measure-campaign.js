import { ARENAS, HEROES, CAMPAIGN_ENEMIES } from '../src/config.js';
import { createGame, step } from '../src/simulation.js';

const results = [];
for (const hero of HEROES) {
  const game = createGame(hero.id);
  const venues = [];
  let started = 0, lastArena = 0;
  for (let tick = 0; tick < 180000 && game.status === 'playing'; tick++) {
    const p = game.player;
    const target = [...game.enemies].sort((a, b) =>
      Math.hypot(a.x - p.x, (a.y - p.y) * 2) - Math.hypot(b.x - p.x, (b.y - p.y) * 2))[0];
    const input = { heavy: true, jump: tick % 70 === 0, special: p.hype === 100 };
    if (target) {
      const dx = target.x - p.x, dy = target.y - p.y;
      input.right = dx > 65; input.left = dx < -65; input.down = dy > 12; input.up = dy < -12;
      if (Math.abs(dx) <= 65 && Math.sign(dx) !== p.facing) { input.right = dx > 0; input.left = dx < 0; }
    } else input.right = true;
    step(game, input, 1 / 60);
    game.events.length = 0;
    if (game.arena !== lastArena || game.status !== 'playing') {
      venues.push({ venue: ARENAS[lastArena].name, seconds: Math.round((game.time - started) * 10) / 10 });
      lastArena = game.arena;
      started = game.time;
    }
  }
  results.push({ hero: hero.name, status: game.status, kills: game.kills, expectedKills: CAMPAIGN_ENEMIES,
    seconds: Math.round(game.time), health: Math.ceil(game.player.hp), venues });
}
console.log(JSON.stringify({ controller: 'Aggressive deterministic legal-input bot; no ally use, waiting, damage/health cheats or comic reading. A lower-bound benchmark, not human playtime.', results }, null, 2));
if (results.some((result) => result.status !== 'won' || result.kills !== result.expectedKills)) process.exitCode = 1;
