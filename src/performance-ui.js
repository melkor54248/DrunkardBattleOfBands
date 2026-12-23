import { ARENAS, HEROES } from './config.js';
import { performanceSummary, RANK_RULES_TEXT } from './performance.js';

export function performanceTime(seconds) {
  if (seconds === null) return 'Unavailable';
  const whole = Math.floor(seconds + 1e-8);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function performanceElement(tag, text, className = '') {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function renderPerformance(container, game) {
  container.replaceChildren();
  const summary = performanceSummary(game);
  if (!summary) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  const title = performanceElement('h3', summary.rank ?
    `RANK ${summary.rank.rank} / ${summary.rank.points.toFixed(3)} POINTS` : summary.label);
  container.append(title, performanceElement('p', 'Standard difficulty / no optional gameplay assists. Alliance guests are allowed; calls carry no rank penalty.'),
    performanceElement('p', 'Active time counts gameplay only, including walking to exits. No menus, reading, artwork loading, focus pauses or result screens. Normal combat has no hit-stop.'));
  const grid = performanceElement('div', undefined, 'performance-venues');
  for (const venue of summary.venues) {
    const card = performanceElement('section', undefined, 'performance-venue');
    card.append(performanceElement('h4', `${ARENAS[venue.arena].name} / ${venue.completed ? 'COMPLETE' : 'PARTIAL'}`));
    if (!venue.knownFromStart) card.append(performanceElement('p', 'Earlier statistics unavailable: this tour began before performance tracking. No earlier values have been invented.'));
    const list = performanceElement('dl');
    for (const [label, value] of [
      ['Score earned', venue.score], ['Active time', performanceTime(venue.activeSeconds)],
      ['HP lost', venue.damageTaken === null ? null : Number(venue.damageTaken.toFixed(2))],
      ['Best hit streak', venue.bestStreak], ['Alliance calls', venue.allianceCalls], ['Knockouts', venue.kills],
    ]) list.append(performanceElement('dt', label), performanceElement('dd', value === null ? 'Unavailable' : String(value)));
    card.append(list); grid.append(card);
  }
  container.append(grid);
  container.append(performanceElement('p', `Victory health bonus (separate from venue scores): ${summary.victoryBonus === null ? 'Unavailable' : summary.victoryBonus}.`));
  if (summary.rank) container.append(performanceElement('p',
    `Rank breakdown: damage control ${summary.rank.damagePoints.toFixed(3)}/60 + streak ${summary.rank.streakPoints.toFixed(3)}/40. Thresholds use unrounded points. Max HP: ${game.player.maxHp}.`));
  const details = performanceElement('details'), label = performanceElement('summary', 'HOW THE RANK WORKS');
  details.append(label, performanceElement('p', RANK_RULES_TEXT),
    performanceElement('p', 'Damage is actual HP lost, including hazards and excluding blocked/invulnerable hits. Best streak is consecutive damaging enemy contacts before damage or the existing streak timeout; guests/signatures count. Time is not a speed target. Retries roll back current-area metrics with checkpoint resources. Defeats and tours with unavailable earlier stats are unranked. Accessibility display/audio/input preferences never alter this formula.'));
  container.append(details);
}

export function renderPerformanceHistory(container, history) {
  container.replaceChildren();
  container.append(performanceElement('p', history.message || 'Local solo records only. Best completed result per hero and the last 10 completed, fully tracked tours. No leaderboard, account or telemetry.'));
  const listEntries = (title, entries) => {
    container.append(performanceElement('h3', title));
    if (!entries.length) { container.append(performanceElement('p', 'No completed results recorded yet.')); return; }
    const list = performanceElement('ol');
    for (const entry of entries) {
      const hero = HEROES.find(member => member.id === entry.heroId);
      const summary = performanceSummary({ mode: 'solo', status: 'won', player: hero, performance: entry.performance });
      list.append(performanceElement('li', `${hero.name} / ${summary.rank.rank} (${summary.rank.points.toFixed(3)}) / score ${entry.score} / ${performanceTime(summary.totals.activeSeconds)} / Standard / no optional gameplay assists`));
    }
    container.append(list);
  };
  listEntries('BEST COMPLETED RESULT PER HERO', history.data.bests);
  listEntries('RECENT COMPLETED TOURS / NEWEST FIRST', [...history.data.recent].reverse());
  const rules = performanceElement('details');
  rules.append(performanceElement('summary', 'HOW THE RANK WORKS'), performanceElement('p', RANK_RULES_TEXT));
  container.append(rules);
  container.append(performanceElement('p', 'Best result compares unrounded performance points, then total score; an exact tie keeps the earlier best. Defeats are session-only. Legacy tours with missing statistics do not replace ranked records. Existing score-only bests remain unchanged.'));
}
