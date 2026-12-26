import { WIDTH, HEIGHT, ARENA_WIDTH, ARENAS, HEROES, ASSISTS, areaIndex, clamp } from './config.js';
import { sampleAnimation, solveLimb, armRig, previewActor, portraitFrame, GUITAR_TILT } from './animation.js';
import { partyPlayers, PARTY_TETHER, REVIVE_SECONDS } from './simulation.js';
import { signatureFor, signatureVisual } from './signatures.js';
import { ImpactFeedback, IMPACT_LIMITS, impactScale } from './impact.js';
import { STAGE_RULES } from './stage.js';
import { ASSIST_DATA } from './assist-data.js';
import { crystalThunderPaths } from './thunder.js';

function drawSignatureShape(ctx, x, y, spec, facing, color, filled = false) {
  if (spec.shape === 'radial') {
    ellipse(ctx, x, y, spec.reach, spec.lane, filled ? color : null, color, 3);
    return;
  }
  const near = spec.shape === 'fan' ? spec.lane / 2 : spec.lane;
  polygon(ctx, [[x, y - near], [x + facing * spec.reach, y - spec.lane],
    [x + facing * spec.reach, y + spec.lane], [x, y + near]], filled ? color : null, color, 3);
}
import { heroSprites, villainSprites, drawHeroSprite, drawVillainSprite, drawAssistSprite, villainSpriteId, VILLAIN_ROLES, VILLAIN_NAMES } from './sprites.js';

function blend(a, b, amount) {
  return `color-mix(in srgb, ${a} ${100 - amount}%, ${b} ${amount}%)`;
}

export function palette() {
  const css = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries(['bg', 'bg-elevated', 'surface', 'surface-soft', 'border', 'border-strong',
    'text', 'text-muted', 'text-soft', 'accent', 'accent-fg', 'success', 'danger', 'warning', 'link',
    'overlay', 'panel', 'highlight'].map((name) => [name, css.getPropertyValue(`--cp-${name}`).trim()]));
  const dark = document.documentElement.dataset.theme === 'dark';
  colors.ink = dark ? colors['accent-fg'] : colors.text;
  colors.paper = dark ? colors.text : colors.surface;
  colors.leather = blend(colors.ink, colors.paper, 8);
  colors.steel = blend(colors.ink, colors.paper, 50);
  colors.skin = blend(colors.paper, colors.warning, 23);
  colors.skinShade = blend(colors.skin, colors.ink, 36);
  return colors;
}

function polygon(ctx, points, fill, stroke, width = 1.5) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function line(ctx, points, color, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function text(ctx, value, x, y, size, color, align = 'left', font = 'Impact') {
  ctx.fillStyle = color;
  ctx.font = `${size}px ${font}, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function material(ctx, x, y, width, height, base, light) {
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height * 0.3);
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.35, base);
  gradient.addColorStop(1, light);
  return gradient;
}

function glow(ctx, x, y, radius, color, strength = 0.2) {
  ctx.save();
  ctx.globalAlpha *= strength;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, blend(color, 'transparent', 100));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function speaker(ctx, x, y, scale, c) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  polygon(ctx, [[0, -180], [85, -180], [97, -192], [12, -192]], c.steel, c.ink);
  polygon(ctx, [[85, -180], [97, -192], [97, -12], [85, 0]], c.ink, c.steel);
  ctx.fillStyle = material(ctx, 0, -180, 85, 180, c.leather, c.ink);
  ctx.fillRect(0, -180, 85, 180);
  ctx.strokeStyle = c.steel; ctx.lineWidth = 2; ctx.strokeRect(3, -177, 79, 174);
  for (const cy of [-132, -49]) {
    ellipse(ctx, 42, cy, 33, 33, c.ink, c.steel, 2);
    for (let r = 28; r > 13; r -= 4) ellipse(ctx, 42, cy, r, r, null, blend(c.ink, c.steel, 28));
    ellipse(ctx, 42, cy, 11, 11, material(ctx, 32, cy - 10, 22, 20, c.ink, c.steel));
    ellipse(ctx, 39, cy - 3, 3, 2, c.steel);
  }
  for (const [px, py] of [[8, -172], [76, -172], [8, -8], [76, -8]]) ellipse(ctx, px, py, 1.5, 1.5, c.paper);
  text(ctx, 'D // R', 42, -89, 8, c.steel, 'center', 'Consolas');
  ctx.restore();
}

function guitar(ctx, kind, color, c, shape = 'strat') {
  if (kind === 'sticks') {
    line(ctx, [[-7, 16], [39, -65]], c.ink, 7);
    line(ctx, [[-7, 16], [39, -65]], c.warning, 4);
    line(ctx, [[12, 12], [73, -22]], c.ink, 7);
    line(ctx, [[12, 12], [73, -22]], c.skin, 4);
    ellipse(ctx, 40, -66, 3, 4, c.skin);
    ellipse(ctx, 74, -22, 4, 3, c.skin);
    return;
  }
  ctx.save();
  ctx.rotate(GUITAR_TILT);
  const finish = material(ctx, -30, -10, 60, 55, c.ink, color);
  ctx.beginPath();
  if (shape === 'v') {
    ctx.moveTo(-7, -13); ctx.lineTo(-42, 48); ctx.lineTo(0, 27);
    ctx.lineTo(37, 51); ctx.lineTo(9, -15); ctx.lineTo(6, -3); ctx.lineTo(-5, -3);
  } else if (kind === 'bass') {
    ctx.moveTo(-7, -15); ctx.lineTo(-32, -25); ctx.lineTo(-21, 7);
    ctx.lineTo(-45, 37); ctx.lineTo(-2, 28); ctx.lineTo(29, 45);
    ctx.lineTo(23, 12); ctx.lineTo(12, -22); ctx.lineTo(5, -9);
  } else {
    ctx.moveTo(-8, -8);
    ctx.bezierCurveTo(-22, -31, -30, -17, -23, -5);
    ctx.bezierCurveTo(-54, 13, -31, 49, -10, 38);
    ctx.bezierCurveTo(10, 52, 39, 36, 27, 15);
    ctx.bezierCurveTo(15, 2, 33, -10, 21, -19);
    ctx.bezierCurveTo(14, -25, 16, -3, 5, -8);
  }
  ctx.closePath();
  ctx.fillStyle = finish; ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 3; ctx.stroke();
  line(ctx, [[-24, 4], [-31, 15], [-26, 29]], blend(color, c.paper, 40), 2);
  polygon(ctx, [[-7, 2], [-5, -86], [5, -86], [7, 2]], c.leather, c.steel, 1);
  polygon(ctx, [[-5, -84], [-8, -111], [8, -120], [9, -85]], finish, c.ink, 2);
  for (let y = -90; y < 0; y += 8) line(ctx, [[-5, y], [5, y]], c.steel, 0.8);
  for (let i = 0; i < (kind === 'bass' ? 4 : 6); i++) {
    line(ctx, [[-3 + i * 1.2, 24], [-3 + i * 1.2, -105]], c.paper, 0.45);
  }
  for (let i = 0; i < 3; i++) {
    ellipse(ctx, -10, -94 - i * 7, 3, 2, c.steel);
    ellipse(ctx, 11, -94 - i * 7, 3, 2, c.steel);
  }
  ctx.fillStyle = c.steel; ctx.fillRect(-8, 24, 17, 4);
  ctx.fillStyle = c.ink; ctx.fillRect(-9, 8, 18, 5);
  ellipse(ctx, 17, 26, 3, 3, c.warning, c.ink);
  ellipse(ctx, 20, 17, 2, 2, c.steel);
  ctx.restore();
}

function face(ctx, actor, c, hero, accent) {
  const hair = hero ? actor.hair : actor.genre === 'DISCO' ? 'afro' : actor.genre === 'EDM' ? 'helmet' : 'quiff';
  if (hair === 'afro') {
    for (let i = 0; i < 11; i++) {
      const angle = i / 11 * Math.PI * 2;
      ellipse(ctx, 1 + Math.cos(angle) * 22, -158 + Math.sin(angle) * 22, 14, 14, c.leather, c.steel, 1);
    }
  }
  ellipse(ctx, -16, -146, 4, 7, c.skinShade, c.ink);
  ellipse(ctx, 18, -146, 4, 7, c.skin, c.ink);
  ctx.beginPath();
  ctx.moveTo(-17, -158);
  ctx.bezierCurveTo(-19, -181, 15, -183, 20, -160);
  ctx.lineTo(19, -139);
  ctx.quadraticCurveTo(15, -126, 5, -124);
  ctx.quadraticCurveTo(-9, -124, -16, -139);
  ctx.closePath();
  ctx.fillStyle = material(ctx, -18, -164, 40, 35, c.skin, c.skinShade);
  ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.globalAlpha = 0.4;
  polygon(ctx, [[-13, -146], [-5, -141], [-9, -134], [-14, -139]], c.skinShade);
  ctx.restore();
  if (['short', 'bandana', 'quiff'].includes(hair)) {
    ctx.beginPath();
    ctx.moveTo(-18, -144); ctx.lineTo(-22, -163);
    ctx.bezierCurveTo(-21, -182, 0, -183, 13, -178);
    ctx.lineTo(23, hair === 'quiff' ? -185 : -167);
    ctx.lineTo(19, -153); ctx.lineTo(13, -164);
    ctx.quadraticCurveTo(0, -170, -10, -161); ctx.lineTo(-13, -145);
    ctx.closePath(); ctx.fillStyle = c.leather; ctx.fill(); ctx.strokeStyle = c.ink; ctx.stroke();
    line(ctx, [[-15, -168], [-5, -173], [11, -171]], c.steel, 0.8);
  } else if (hair === 'bald' || hair === 'beard') {
    line(ctx, [[-9, -169], [-3, -172], [6, -171]], blend(c.skin, c.paper, 35), 2);
  }
  line(ctx, [[-12, -155], [-5, -157], [-1, -155]], c.leather, 2.5);
  line(ctx, [[7, -155], [13, -156], [16, -153]], c.leather, 2.5);
  ellipse(ctx, -5, -151, 3.5, 2, c.paper);
  ellipse(ctx, 11, -151, 3, 2, c.paper);
  ellipse(ctx, -3, -151, 1.4, 2, c.ink);
  ellipse(ctx, 12, -151, 1.4, 2, c.ink);
  line(ctx, [[3, -151], [6, -141], [1, -140]], c.skinShade, 1.5);
  line(ctx, [[-3, -133], [8, -133]], c.ink, 1.7);
  if (hair === 'short' || hair === 'bandana' || (!hero && actor.genre === 'GREEK POP')) {
    polygon(ctx, [[-15, -143], [-7, -137], [0, -139], [10, -137], [17, -143],
      [13, -128], [5, -122], [-5, -126]], c.leather);
    line(ctx, [[-1, -133], [8, -132]], c.skin, 1);
    for (let i = 0; i < 5; i++) line(ctx, [[-9 + i * 4, -132], [-7 + i * 3, -126]], c.steel, 0.5);
  }
  if (hair === 'beard') {
    ctx.beginPath();
    ctx.moveTo(-17, -144); ctx.quadraticCurveTo(-10, -137, -1, -141);
    ctx.lineTo(7, -139); ctx.lineTo(18, -145);
    ctx.bezierCurveTo(22, -115, 9, -91, 1, -83);
    ctx.bezierCurveTo(-7, -92, -22, -116, -17, -144);
    ctx.closePath(); ctx.fillStyle = c.leather; ctx.fill(); ctx.strokeStyle = c.ink; ctx.stroke();
    for (let i = 0; i < 9; i++) {
      line(ctx, [[-13 + i * 3.5, -129], [-8 + i * 2, -108], [i - 4, -92]], i % 2 ? c.ink : c.steel, 0.65);
    }
    line(ctx, [[-2, -135], [9, -135]], c.skinShade, 1.3);
  }
  if (hair === 'bandana') {
    polygon(ctx, [[-21, -165], [-8, -172], [17, -166], [21, -157], [-19, -158]], accent, c.ink, 1.5);
    for (let i = 0; i < 6; i++) polygon(ctx, [[-15 + i * 6, -163], [-13 + i * 6, -166], [-11 + i * 6, -163]], c.paper);
    polygon(ctx, [[-20, -161], [-37, -143], [-26, -143], [-24, -127]], accent, c.ink);
    line(ctx, [[-18, -153], [20, -153]], c.ink, 3);
    for (const x of [-10, 8]) {
      polygon(ctx, [[x - 3, -155], [x + 10, -155], [x + 8, -146], [x, -145]], c.ink, c.steel, 1.3);
      line(ctx, [[x, -153], [x + 6, -151]], c.paper, 1);
    }
  }
  if (hair === 'helmet') {
    ctx.beginPath(); ctx.roundRect(-22, -179, 47, 49, 17);
    ctx.fillStyle = material(ctx, -22, -179, 47, 49, c.leather, c.steel); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = 3; ctx.stroke();
    polygon(ctx, [[-22, -160], [23, -163], [22, -144], [-19, -141]], c.ink, accent, 1.5);
    for (let i = 0; i < 7; i++) line(ctx, [[-14 + i * 5, -155], [-14 + i * 5, -148 + i % 2 * 4]], accent, 2);
  }
}

function limb(ctx, points, width, base, highlight, c) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x, y] = points[i], [tx, ty] = points[i + 1];
    const angle = Math.atan2(ty - y, tx - x);
    const nx = Math.sin(angle), ny = -Math.cos(angle);
    const radius = width * (i === 0 ? 0.55 : 0.45);
    const tip = width * (i === 0 ? 0.48 : 0.31);
    polygon(ctx, [[x + nx * radius, y + ny * radius], [tx + nx * tip, ty + ny * tip],
      [tx - nx * tip, ty - ny * tip], [x - nx * radius, y - ny * radius]],
    material(ctx, Math.min(x, tx), Math.min(y, ty), Math.abs(tx - x) + width, Math.abs(ty - y) + width, base, highlight), c.ink, 1.8);
    ellipse(ctx, x, y, radius * 0.8, radius * 0.8, base);
    line(ctx, [[x + nx * radius * 0.6, y + ny * radius * 0.6], [tx + nx * tip * 0.6, ty + ny * tip * 0.6]], highlight, 1.3);
  }
}

function drawHand(ctx, arm, c, grip, relaxed = false) {
  ctx.save();
  ctx.translate(...arm.wrist);
  ctx.rotate(arm.angle);
  ctx.fillStyle = c.leather;
  ctx.fillRect(-6, -4.5, 7, 9);
  line(ctx, [[-5, -4], [-5, 4]], c.steel, 1);
  ctx.beginPath();
  ctx.moveTo(-1, -3.2);
  ctx.quadraticCurveTo(3, -5, 6, -4.6);
  ctx.quadraticCurveTo(10, -5, 11, -2.5);
  ctx.lineTo(relaxed ? 15 : 11, 2.4);
  ctx.quadraticCurveTo(8, 5.2, 4, 4.1);
  ctx.lineTo(-1, 3);
  ctx.closePath();
  ctx.fillStyle = material(ctx, 0, -4, 11, 8, c.skin, c.skinShade);
  ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.1; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const y = -2.8 + i * 2.2;
    line(ctx, [[grip ? 4.8 : 8, y], [grip ? 8.5 : 10.2, y + 0.5]], c.skinShade, 0.7);
  }
  ctx.beginPath(); ctx.moveTo(2, 2);
  ctx.quadraticCurveTo(3.5, 0, 6.5, grip ? 0.5 : 2);
  ctx.quadraticCurveTo(9, grip ? 1.5 : 5, 6, 5.5);
  ctx.quadraticCurveTo(3, 5, 2, 2);
  ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.skinShade; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.restore();
}

function drawShoulder(ctx, arm, base, highlight, c) {
  ctx.save();
  ctx.translate(...arm.shoulder);
  ctx.rotate(Math.atan2(arm.joint[1] - arm.shoulder[1], arm.joint[0] - arm.shoulder[0]));
  ctx.beginPath();
  ctx.moveTo(-4, -7);
  ctx.bezierCurveTo(1, -10, 9, -9, 15, -4);
  ctx.quadraticCurveTo(18, 0, 14, 5);
  ctx.bezierCurveTo(8, 9, 1, 9, -4, 6);
  ctx.fillStyle = material(ctx, -4, -9, 21, 18, base, highlight);
  ctx.fill();
  ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.stroke();
  line(ctx, [[0, -6], [6, -6], [11, -3]], highlight, 1.2);
  ctx.restore();
}

function drawEnemyHealth(ctx, actor, c, scale, accent) {
  if (actor.dead) return;
  const role = VILLAIN_ROLES[actor.kind];
  if (!Object.hasOwn(VILLAIN_ROLES, actor.kind)) throw new Error(`Unknown enemy health-bar role: ${actor.kind}`);
  const leader = actor.kind === 'boss' || actor.kind === 'miniboss';
  const barWidth = leader ? 110 : 52;
  const by = Math.max(145, actor.y - 229 * scale);
  ctx.fillStyle = c.ink; ctx.fillRect(actor.x - barWidth / 2 - 1, by - 1, barWidth + 2, 6);
  ctx.fillStyle = accent; ctx.fillRect(actor.x - barWidth / 2, by, barWidth * Math.max(0, actor.hp / actor.maxHp), 3);
  ctx.fillStyle = c.ink;
  ctx.fillRect(actor.x - role.label.length * 3.2, by - 17, role.label.length * 6.4, 12);
  text(ctx, role.label, actor.x, by - 5, 9, c.paper, 'center', 'Consolas');
  if (leader) {
    text(ctx, VILLAIN_NAMES[villainSpriteId(actor)], actor.x, by - 20, 12, c.warning, 'center');
    text(ctx, `PHASE ${actor.phase || 1} / ${(actor.pattern || 'radial').toUpperCase()}`, actor.x, by + 15, 8, c.warning, 'center', 'Consolas');
  }
  else {
    const name = VILLAIN_NAMES[villainSpriteId(actor)];
    ctx.fillStyle = c.ink;
    ctx.fillRect(actor.x - name.length * 2.7 - 3, by - 32, name.length * 5.4 + 6, 12);
    text(ctx, name, actor.x, by - 22, 8, c.paper, 'center', 'Consolas');
    if (actor.kind === 'guard' && actor.guardBroken <= 0 && actor.stun <= 0) text(ctx, 'GUARD / HEAVY BREAKS', actor.x, by + 15, 8, c.link, 'center');
  }
}

export function drawFighter(ctx, actor, c, time = 0, hero = false, portrait = false, still = false, portraitScale = 1.12) {
  if (actor.downed) actor = { ...actor, dead: true, deathTime: 0.6, jump: 0 };
  const depth = portrait ? 1 : 0.93 + (actor.y - 390) / 235 * 0.12;
  const scale = portrait ? portraitScale : 1.04 * (hero ? 1 : (actor.size || 1)) * depth;
  const pose = sampleAnimation(actor, time, still);
  const breadth = actor.id === 'beard' ? 1.15 : actor.id === 'bandana' ? 1.1 :
    actor.id === 'plaid' || actor.kind === 'rusher' ? 0.9 : actor.kind === 'bruiser' ? 1.12 : 1;
  const accent = c[hero ? actor.color : actor.genre === 'DISCO' ? 'warning' : actor.genre === 'SYNTH-POP' ? 'accent' : actor.genre === 'EDM' ? 'success' : 'warning'];
  if (!portrait) {
    ctx.save(); ctx.globalAlpha = 0.5 * pose.alpha;
    ellipse(ctx, actor.x + 5, actor.y + 3, (pose.fall > 0.5 ? 86 : 34) * scale, 8 * scale, c.ink);
    ctx.restore();
    if (hero && !actor.dead) {
      ellipse(ctx, actor.x, actor.y + 3, 39, 12, null, actor.slot === 1 ? c.link : c.accent, 2);
      if (actor.dodgeCooldown > 0) {
        ctx.beginPath(); ctx.ellipse(actor.x, actor.y + 3, 43, 15, 0, 0, Math.PI * 2 * (1 - actor.dodgeCooldown / 0.95));
        ctx.strokeStyle = c.warning; ctx.lineWidth = 3; ctx.stroke();
      }
      if (actor.invulnerable > 1 || actor.overdrive > 0) glow(ctx, actor.x, actor.y - 90, 130, actor.overdrive > 0 ? c.success : c.link, 0.25);
    }
  }
  if (hero && heroSprites.state === 'ready') {
    drawHeroSprite(ctx, actor, time, scale, portrait);
    if (!portrait && pose.trail > 0.1) {
      ctx.save();
      ctx.translate(actor.x, actor.y);
      ctx.scale(actor.facing || 1, 1);
      ctx.globalAlpha = pose.trail * 0.55;
      const bassSlam = actor.id === 'beard' && (pose.state === 'heavy' || actor.action?.signatureId === 'beard');
      ctx.beginPath();
      ctx.ellipse(bassSlam ? 75 : 40, bassSlam ? -35 : -125, bassSlam ? 65 : 90,
        bassSlam ? 28 : 50, 0, -1.2, 1.2);
      ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    }
    return;
  }
  if (!hero && villainSprites.state === 'ready') {
    drawVillainSprite(ctx, actor, time, scale);
    if (!portrait) drawEnemyHealth(ctx, actor, c, scale, accent);
    return;
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha *= pose.alpha;
  ctx.translate(actor.x, actor.y - pose.jumpHeight);
  ctx.scale(scale * (actor.facing || 1) * breadth, scale);
  ctx.rotate(pose.rootAngle);
  const pants = hero && actor.id === 'denim' ? blend(c.steel, c.link, 22) : c.leather;
  const feet = [];
  for (const [side, hip] of [['back', [-13, -95 + pose.hipY]], ['front', [13, -95 + pose.hipY]]]) {
    const leg = solveLimb(hip, [pose[`${side}FootX`], pose[`${side}FootY`]], 49, 49, -1);
    limb(ctx, [hip, leg.joint, leg.end], side === 'back' ? 20 : 22, pants, blend(pants, c.paper, 20), c);
    line(ctx, [[leg.joint[0] - 6, leg.joint[1] - 4], [leg.joint[0] + 5, leg.joint[1] + 1]], c.ink, 1.5);
    if (!hero && actor.genre === 'DISCO') {
      polygon(ctx, [[leg.joint[0] - 7, leg.joint[1]], [leg.joint[0] + 8, leg.joint[1]],
        [leg.end[0] + 17, leg.end[1]], [leg.end[0] - 15, leg.end[1]]], pants, accent, 0.7);
    }
    feet.push(leg.end);
  }
  for (const [x, y] of feet) {
    ctx.beginPath(); ctx.moveTo(x - 9, y - 10); ctx.lineTo(x + 7, y - 9);
    ctx.quadraticCurveTo(x + 9, y - 1, x + 17, y);
    ctx.lineTo(x + 18, y + 6); ctx.lineTo(x - 11, y + 6); ctx.closePath();
    ctx.fillStyle = c.leather; ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.stroke();
    line(ctx, [[x - 9, y + 4], [x + 16, y + 4]], c.steel, 2);
    for (let i = 0; i < 3; i++) line(ctx, [[x - 3, y - 7 + i * 3], [x + 5, y - 7 + i * 3]], c.steel, 0.8);
  }
  ctx.translate(0, -95 + pose.hipY);
  ctx.rotate(pose.lean);
  ctx.translate(0, 95);
  const sleeved = !hero || actor.id === 'plaid' || actor.id === 'bandana';
  const sleeve = hero && actor.id === 'plaid' ? blend(c.ink, c.accent, 30) :
    !hero && actor.genre === 'DISCO' ? blend(c.paper, c.warning, 23) :
      !hero && actor.genre === 'GREEK POP' ? c.paper : c.leather;
  const arms = armRig(actor, pose);
  const backArm = arms.back;
  const jacket = hero && actor.id === 'denim' ? blend(c.paper, c.steel, 35) :
    hero && actor.id === 'plaid' ? blend(c.ink, c.accent, 30) :
      !hero && actor.genre === 'DISCO' ? blend(c.paper, c.warning, 23) :
        !hero && actor.genre === 'GREEK POP' ? c.paper : c.leather;
  const [backX, backY] = backArm.shoulder, [frontX, frontY] = arms.front.shoulder;
  const fullerJohn = hero && actor.id === 'bandana';
  ctx.beginPath(); ctx.moveTo(-13, -178); ctx.lineTo(backX - 4, backY - 5);
  ctx.bezierCurveTo(backX - 7, backY + 11, fullerJohn ? -39 : -29, -137, fullerJohn ? -36 : -24, -125);
  ctx.lineTo(fullerJohn ? -32 : -23, -95); ctx.quadraticCurveTo(0, -88, fullerJohn ? 34 : 25, -96);
  ctx.lineTo(fullerJohn ? 38 : 23, -125); ctx.bezierCurveTo(fullerJohn ? 43 : 32, -142, frontX + 8, frontY + 5, frontX + 3, frontY - 6);
  ctx.lineTo(12, -178); ctx.closePath();
  ctx.fillStyle = material(ctx, -33, -174, 66, 83, jacket, blend(jacket, c.ink, 40));
  ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5; ctx.stroke();
  if (hero && actor.id === 'plaid') {
    ctx.save(); ctx.clip();
    for (let x = -30; x <= 30; x += 9) line(ctx, [[x, -182], [x + 4, -89]], c.steel, 1.5);
    for (let y = -173; y < -90; y += 10) line(ctx, [[-34, y], [34, y + 3]], c.steel, 1.5);
    for (let y = -173; y < -90; y += 20) line(ctx, [[-34, y + 3], [34, y + 6]], c.ink, 2);
    ctx.restore();
    line(ctx, [[3, -169], [5, -94]], c.leather, 3);
    for (let y = -159; y < -93; y += 12) ellipse(ctx, 5, y, 1.3, 1.3, c.paper);
    polygon(ctx, [[-24, -155], [-9, -155], [-9, -140], [-23, -140]], null, c.steel);
  } else {
    if (fullerJohn) {
      ctx.beginPath(); ctx.moveTo(-8, -174); ctx.lineTo(9, -174);
      ctx.bezierCurveTo(19, -145, 33, -120, 25, -96);
      ctx.quadraticCurveTo(0, -88, -24, -96);
      ctx.bezierCurveTo(-31, -122, -18, -149, -8, -174);
      ctx.fillStyle = c.ink; ctx.fill();
    } else polygon(ctx, [[-8, -174], [9, -174], [14, -96], [-13, -96]], c.ink);
    polygon(ctx, [[-26, -171], [-8, -174], [-15, -141], [-23, -155]], blend(jacket, c.paper, 25), c.ink);
    polygon(ctx, [[25, -171], [9, -174], [16, -142], [25, -156]], blend(jacket, c.paper, 20), c.ink);
    text(ctx, hero ? 'D/R' : actor.genre === 'DISCO' ? '77' : 'VIP', 0, -134, 11, accent, 'center', 'Consolas');
    for (const x of [-22, 21]) {
      line(ctx, [[x, -129], [x + 1, -103]], c.steel, 1);
      ellipse(ctx, x, -162, 1.5, 1.5, c.paper);
    }
    if (hero && actor.id === 'denim') {
      for (const [x, y, w, h] of [[-27, -158, 12, 16], [-23, -128, 11, 12], [15, -147, 11, 18]]) {
        ctx.fillStyle = c.ink; ctx.fillRect(x, y, w, h);
        line(ctx, [[x + 2, y + 3], [x + w - 2, y + 5], [x + 2, y + h - 2]], c.paper, 1);
      }
    }
  }
  line(ctx, [[-17, -118], [-7, -113]], blend(jacket, c.ink, 50), 1.5);
  line(ctx, [[17, -109], [8, -102]], c.steel, 0.8);
  ctx.fillStyle = c.leather; ctx.fillRect(fullerJohn ? -33 : -24, -100, fullerJohn ? 68 : 49, 7);
  ctx.strokeStyle = c.steel; ctx.lineWidth = 2; ctx.strokeRect(-3, -101, 10, 8);
  ctx.beginPath(); ctx.moveTo(20, -96); ctx.bezierCurveTo(42, -78, 35, -64, 18, -76);
  ctx.strokeStyle = c.steel; ctx.lineWidth = 1.5; ctx.stroke();
  limb(ctx, [backArm.shoulder, backArm.joint, backArm.wrist], 16,
    sleeved ? sleeve : c.skinShade, sleeved ? c.steel : c.skin, c);
  drawShoulder(ctx, backArm, sleeved ? sleeve : c.skinShade, sleeved ? c.steel : c.skin, c);
  limb(ctx, [[0, -176], [1, -189]], 13, c.skinShade, c.skin, c);
  ctx.save(); ctx.translate(0, -198); ctx.rotate(pose.headTilt);
  ctx.scale(actor.id === 'plaid' ? 0.9 : actor.id === 'bandana' ? 1.1 : 1, 1);
  ctx.scale(0.65, 0.65); ctx.translate(0, 153);
  face(ctx, actor, c, hero, accent);
  ctx.restore();
  if (hero && actor.id === 'beard') {
    for (let i = 0; i < 5; i++) {
      line(ctx, [[-33 + i, -149], [-29 + i, -142], [-34 + i, -136]], c.leather, 1);
    }
  }
  if (!hero && actor.genre === 'DISCO') {
    for (const [x, y] of [[-24, -162], [23, -149], [-19, -126], [22, -111]]) {
      line(ctx, [[x - 3, y], [x + 3, y]], c.paper, 1);
      line(ctx, [[x, y - 3], [x, y + 3]], c.paper, 1);
    }
    ctx.beginPath(); ctx.arc(1, -170, 12, 0, Math.PI);
    ctx.strokeStyle = c.warning; ctx.lineWidth = 2; ctx.stroke();
    ellipse(ctx, 1, -156, 3, 4, c.warning, c.ink);
  }
  if (hero && actor.instrument !== 'sticks') {
    line(ctx, [[-17, -173], [17, -103]], c.ink, 6);
    line(ctx, [[-17, -173], [17, -103]], c.steel, 1);
    ctx.save(); ctx.translate(pose.guitarX, pose.guitarY); ctx.rotate(pose.guitarAngle);
    ctx.scale(actor.instrument === 'bass' ? 0.9 : 0.8, actor.instrument === 'bass' ? 0.95 : 0.85);
    guitar(ctx, actor.instrument, accent, c, actor.id === 'bandana' ? 'v' : 'strat'); ctx.restore();
  }
  const frontArm = arms.front;
  limb(ctx, [backArm.joint, backArm.wrist], 12, sleeved ? sleeve : c.skinShade, sleeved ? c.steel : c.skin, c);
  limb(ctx, [frontArm.shoulder, frontArm.joint, frontArm.wrist], 17,
    sleeved ? sleeve : c.skin, sleeved ? c.steel : c.skinShade, c);
  drawShoulder(ctx, frontArm, sleeved ? sleeve : c.skin, sleeved ? c.steel : c.skinShade, c);
  for (const arm of [backArm, frontArm]) {
    const [hx, hy] = arm.palm;
    if (hero && actor.instrument === 'sticks') {
      const direction = pose.trail > 0.1 ? 1 : -1;
      line(ctx, [[hx - 8, hy - direction * 8], [hx + 33, hy + direction * 34]], c.ink, 4);
      line(ctx, [[hx - 8, hy - direction * 8], [hx + 33, hy + direction * 34]], c.warning, 2.5);
    }
    drawHand(ctx, arm, c, arm.grip || actor.instrument === 'sticks', pose.state === 'hurt' || pose.state === 'knockdown');
  }
  if (!hero) {
    const [hx, hy] = frontArm.palm;
    line(ctx, [[hx, hy], [hx + 5, hy - 22]], c.steel, 4);
    ellipse(ctx, hx + 5, hy - 27, 6, 8, c.leather, c.paper, 0.7);
    if (actor.genre === 'SYNTH-POP') {
      polygon(ctx, [[-28, -137], [26, -124], [22, -102], [-30, -115]], c.leather, accent);
      for (let i = 0; i < 11; i++) line(ctx, [[-24 + i * 4, -130 + i], [-25 + i * 4, -118 + i]], c.paper, 2);
    }
  }
  if (pose.trail > 0.1) {
    ctx.save();
    ctx.globalAlpha *= pose.trail * 0.65;
    const heavy = pose.state === 'heavy' || pose.state === 'special';
    const ty = pose.state === 'kick' ? -108 : -154;
    ctx.strokeStyle = accent; ctx.lineWidth = heavy ? 9 : 4;
    ctx.beginPath(); ctx.ellipse(23, ty, heavy ? 100 : 76, heavy ? 66 : 22, -0.1, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = c.paper; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(25, ty - 3, heavy ? 94 : 70, heavy ? 60 : 18, -0.1, -1.1, 0.9); ctx.stroke();
    ctx.restore();
  }
  if (actor.flash > 0) {
    ctx.save(); ctx.globalAlpha = actor.flash * 3;
    glow(ctx, 0, -100, 100, c.paper, 1);
    ctx.restore();
  }
  ctx.restore();
  if (!portrait && !hero) drawEnemyHealth(ctx, actor, c, scale, accent);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D is not available in this browser.');
    this.colors = palette();
    this.camera = 0;
    this.effects = [];
    this.shake = 0;
    this.feedback = new ImpactFeedback();
    this.backdrops = new Map();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1,
      3200 / Math.max(1, this.canvas.clientWidth), 1800 / Math.max(1, this.canvas.clientHeight));
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
    }
  }

  event(event, reducedMotion) {
    if (event.type === 'stage-break') {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 30, vy: reducedMotion ? 0 : -30, vx: 0,
        text: 'HEALTH GIFT!', life: 0.8, max: 0.8 });
    } else if (event.type === 'hit' || event.type === 'hurt') {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 70, vy: reducedMotion ? 0 : -60, vx: 0,
        text: event.type === 'hurt' ? 'OUCH!' : event.heavy ? 'KRRANG!' : `${event.damage}`, life: 0.65, max: 0.65 });
    } else if (event.type === 'block') {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 20, vy: reducedMotion ? 0 : -25, vx: 0,
        text: 'GUARD! / USE HEAVY', life: 0.6, max: 0.6 });
    } else if (event.type === 'guard-break') {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 20, vy: reducedMotion ? 0 : -30, vx: 0,
        text: 'GUARD BROKEN', life: 0.6, max: 0.6 });
    } else if (['ko', 'pickup'].includes(event.type)) {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 50, vy: reducedMotion ? 0 : -50, vx: 0,
        text: event.type === 'ko' ? 'K.O.' : '+ HEALTH', life: 0.8, max: 0.8 });
    } else if (event.type === 'land' && !reducedMotion) {
      this.addEffect({ kind: 'dust', x: event.x, y: event.y, vx: 0, vy: 0, life: 0.25, max: 0.25 });
    } else if (event.type === 'special') {
      this.addEffect({ kind: 'signature', x: event.x, y: event.y, signatureId: event.signatureId,
        facing: event.facing, vx: 0, vy: 0, life: 0.23, max: 0.23 });
    }
  }

  addEffect(effect) {
    if (this.effects.length < 100) this.effects.push(effect);
  }

  clearFeedback() {
    this.effects = [];
    this.shake = 0;
    this.feedback.clear();
  }

  setFeedback(level, reducedMotion) {
    if (this.feedback.configure(level, reducedMotion)) this.clearFeedback();
  }

  feedbackContext(key) {
    if (this.feedback.context(key)) this.clearFeedback();
  }

  presentImpacts(impacts) {
    for (const impact of impacts) {
      const effect = this.feedback.consume(impact, this.effects.filter(entry => entry.kind === 'impact').length);
      if (!effect) continue;
      this.shake = Math.min(IMPACT_LIMITS.shake, Math.max(this.shake, effect.shake));
      this.addEffect(effect);
      for (let index = 0; index < effect.particles; index++) {
        const angle = index * Math.PI * 2 / effect.particles;
        this.addEffect({ kind: 'spark', x: effect.x, y: effect.y, vx: Math.cos(angle) * 130,
          vy: Math.sin(angle) * 85 - 30, life: 0.16, max: 0.16 });
      }
    }
  }

  drawSparks(sparks) {
    const ctx = this.ctx, c = this.colors;
    const buckets = [[], [], [], []];
    for (const spark of sparks) {
      if (spark.life > 0) buckets[Math.min(3, Math.floor(spark.life / spark.max * 4))].push(spark);
    }
    for (const bucket of buckets) {
      if (!bucket.length) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, bucket.reduce((sum, spark) => sum + spark.life / spark.max, 0) / bucket.length * 2);
      ctx.strokeStyle = c.warning; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const spark of bucket) {
        ctx.moveTo(spark.x, spark.y);
        ctx.lineTo(spark.x - spark.vx * 0.035, spark.y - spark.vy * 0.035);
      }
      ctx.stroke();
      ctx.fillStyle = c.paper;
      ctx.beginPath();
      for (const spark of bucket) {
        ctx.moveTo(spark.x + 2, spark.y);
        ctx.arc(spark.x, spark.y, 2, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  drawStageHazards(game, reducedMotion) {
    const ctx = this.ctx, c = this.colors;
    for (const hazard of game.stage.hazards) {
      const live = !game.cleared && hazard.phase !== 'cooldown';
      const color = hazard.phase === 'active' ? c.danger : c.warning;
      const left = hazard.x - STAGE_RULES.hazardHalfWidth, top = hazard.y - STAGE_RULES.hazardHalfDepth;
      const width = STAGE_RULES.hazardHalfWidth * 2, height = STAGE_RULES.hazardHalfDepth * 2;
      ctx.save();
      ctx.fillStyle = c.ink; ctx.globalAlpha = live ? 0.7 : 0.2;
      ctx.fillRect(left, top, width, height);
      ctx.globalAlpha = 1; ctx.strokeStyle = live ? color : c.steel; ctx.lineWidth = live ? 4 : 2;
      ctx.strokeRect(left, top, width, height);
      if (live) {
        ctx.beginPath();
        for (let x = left; x < left + width; x += 22) {
          ctx.moveTo(x, top + height); ctx.lineTo(Math.min(left + width, x + 16), top + height - 16);
          ctx.moveTo(x, top); ctx.lineTo(Math.min(left + width, x + 16), top + 16);
        }
        ctx.stroke();
      }
      if (!this.stageArt) {
        speaker(ctx, hazard.x - 25, top - 4, 0.55, c);
        ctx.strokeStyle = color; ctx.lineWidth = 3;
        ctx.strokeRect(hazard.x - 28, top - 106, 60, 103);
      }
      this.stageArt?.drawHazardEnergy(ctx, hazard, reducedMotion);
      text(ctx, 'OVERLOAD', hazard.x, top - 113, 13, c.warning, 'center', 'Consolas');
      const label = game.cleared ? 'SAFE / EXIT OPEN' : hazard.phase === 'active' ? 'LIVE / LEAVE ZONE' :
        hazard.phase === 'warning' ? `DANGER / ${hazard.left.toFixed(1)}s` : 'SPEAKER / SAFE';
      text(ctx, label, hazard.x, hazard.y + 5, 16, live ? color : c.paper, 'center', 'Consolas');
      ctx.restore();
    }
  }

  drawStageProp(prop, time, reducedMotion) {
    const ctx = this.ctx, c = this.colors;
    if (this.stageArt) {
      this.stageArt.drawCase(ctx, prop, time, reducedMotion);
      if (prop.hp > 0) {
        ctx.fillStyle = c.ink; ctx.fillRect(prop.x - 24, prop.y - 78, 48, 4);
        ctx.fillStyle = c.success; ctx.fillRect(prop.x - 24, prop.y - 78, 48 * prop.hp / STAGE_RULES.propHp, 4);
      }
      return;
    }
    const left = prop.x - STAGE_RULES.propHalfWidth;
    ctx.save();
    if (prop.hp <= 0) {
      ctx.fillStyle = c.steel; ctx.fillRect(left, prop.y + 8, 72, 6);
      text(ctx, 'BROKEN', prop.x, prop.y, 10, c['text-muted'], 'center', 'Consolas');
    } else {
      ctx.fillStyle = c.ink;
      ctx.fillRect(left, prop.y - STAGE_RULES.propHalfDepth, 72, STAGE_RULES.propHalfDepth * 2);
      ctx.strokeStyle = c.warning; ctx.lineWidth = 3;
      ctx.strokeRect(left, prop.y - STAGE_RULES.propHalfDepth, 72, STAGE_RULES.propHalfDepth * 2);
      ctx.fillStyle = c.leather; ctx.fillRect(left, prop.y - 48, 72, 60);
      ctx.strokeStyle = c.steel; ctx.lineWidth = 4; ctx.strokeRect(left, prop.y - 48, 72, 60);
      for (const x of [left + 10, left + 62]) {
        ctx.strokeStyle = c.steel; ctx.lineWidth = 5;
        line(ctx, [[x, prop.y - 47], [x, prop.y + 11]], c.steel, 5);
      }
      text(ctx, 'GIFT', prop.x, prop.y - 18, 17, c.warning, 'center', 'Consolas');
      text(ctx, 'BREAK CASE', prop.x, prop.y - 60, 13, c.paper, 'center', 'Consolas');
      ctx.fillStyle = c.ink; ctx.fillRect(left, prop.y - 55, 72, 4);
      ctx.fillStyle = c.success; ctx.fillRect(left, prop.y - 55, 72 * prop.hp / STAGE_RULES.propHp, 4);
    }
    ctx.restore();
  }

  makeBackdrop(arenaIndex, area = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = ARENA_WIDTH; canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d'), c = this.colors, arena = ARENAS[arenaIndex];
    const accent = c[arena.color];
    const wall = ctx.createLinearGradient(0, 80, 0, 430);
    wall.addColorStop(0, c.ink); wall.addColorStop(0.6, blend(c.ink, accent, 8)); wall.addColorStop(1, c.leather);
    ctx.fillStyle = wall; ctx.fillRect(0, 0, ARENA_WIDTH, HEIGHT);
    for (let y = 130; y < 390; y += 23) {
      for (let x = (y % 46 ? -30 : 0); x < ARENA_WIDTH; x += 64) {
        ctx.strokeStyle = blend(c.ink, c.steel, 20);
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, 61, 21);
      }
    }
    if (arenaIndex === 1) {
      for (const windowX of [260, 1000]) {
        ctx.fillStyle = c.ink; ctx.fillRect(windowX, 155, 215, 225);
        for (let i = 0; i < 7; i++) {
          const x = windowX + 8 + i * 30, top = 200 + (i * 47) % 80;
          ctx.fillStyle = blend(c.ink, c.steel, 24); ctx.fillRect(x, top, 24, 180);
          for (let y = top + 8; y < 365; y += 13) {
            ctx.fillStyle = blend(c.ink, i % 2 ? c.accent : c.paper, 35);
            ctx.fillRect(x + 4, y, 4, 4); ctx.fillRect(x + 15, y, 4, 4);
          }
        }
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2; ctx.strokeRect(windowX, 155, 215, 225);
        line(ctx, [[windowX + 108, 155], [windowX + 108, 380]], c.steel, 4);
      }
    }
    if (arenaIndex === 2) {
      for (const panelX of [260, 1040]) {
        ctx.fillStyle = c.ink; ctx.fillRect(panelX, 160, 180, 218);
        for (let i = 0; i < 10; i++) {
          const height = 50 + (i * 47) % 150;
          for (let y = 370; y > 370 - height; y -= 13) {
            ctx.fillStyle = blend(c.ink, c.success, 45 + (i % 3) * 15);
            ctx.fillRect(panelX + i * 17 + 7, y, 10, 7);
          }
        }
      }
      polygon(ctx, [[550, 360], [925, 360], [900, 325], [570, 325]], c.steel, c.ink);
      ctx.fillStyle = c.leather; ctx.fillRect(550, 360, 375, 38);
      for (const x of [640, 830]) {
        ellipse(ctx, x, 342, 40, 10, c.ink, c.paper);
        ellipse(ctx, x, 342, 10, 3, c.success);
      }
      for (let x = 706; x < 770; x += 10) line(ctx, [[x, 329], [x, 354]], c.ink, 3);
    }
    if (arenaIndex === 3) {
      for (let x = 35; x < ARENA_WIDTH; x += 115) {
        const curtain = ctx.createLinearGradient(x, 0, x + 105, 0);
        curtain.addColorStop(0, c.ink); curtain.addColorStop(0.5, blend(c.ink, c.accent, 38)); curtain.addColorStop(1, c.ink);
        ctx.fillStyle = curtain; ctx.fillRect(x, 122, 110, 269);
      }
      for (const x of [260, 1150]) {
        ctx.fillStyle = material(ctx, x, 150, 70, 250, c.leather, c.steel);
        ctx.fillRect(x, 150, 70, 250);
        for (let i = 0; i < 5; i++) line(ctx, [[x + 10 + i * 12, 160], [x + 10 + i * 12, 390]], c.ink, 2);
        ctx.fillStyle = blend(c.ink, c.warning, 60);
        ctx.fillRect(x - 9, 148, 88, 14); ctx.fillRect(x - 9, 387, 88, 14);
      }
    }
    for (const x of [40, 1400]) {
      ctx.fillStyle = c.leather; ctx.fillRect(x, 85, 22, 320);
      for (let y = 90; y < 390; y += 50) line(ctx, [[x, y], [x + 22, y + 45], [x, y + 50]], c.steel, 2);
    }
    line(ctx, [[0, 113], [ARENA_WIDTH, 113]], c.steel, 7);
    line(ctx, [[0, 133], [ARENA_WIDTH, 133]], c.leather, 7);
    for (let x = 0; x < ARENA_WIDTH; x += 80) line(ctx, [[x, 113], [x + 40, 133], [x + 80, 113]], c.steel, 2);
    for (let x = 70; x < ARENA_WIDTH; x += 270) {
      line(ctx, [[x, 0], [x + 20, 110]], c.leather, 3);
      polygon(ctx, [[x + 1, 130], [x + 33, 130], [x + 42, 149], [x + 10, 156]], c.leather, c.steel);
      ellipse(ctx, x + 25, 151, 14, 5, accent);
    }
    ctx.save(); ctx.translate(740, 240); ctx.rotate(-0.015);
    ctx.fillStyle = c.ink; ctx.fillRect(-282, -70, 564, 140);
    ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.strokeRect(-275, -63, 550, 126);
    text(ctx, arena.genre, 0, -33, 12, accent, 'center', 'Consolas');
    ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 12;
    text(ctx, arena.band.replace('THE ', ''), 0, 14, 47, c.paper, 'center');
    ctx.restore();
    text(ctx, 'DRUNKARD WAS NOT ON THE GUEST LIST.', 0, 46, 10, c.steel, 'center', 'Consolas');
    ctx.restore();
    if (arenaIndex === 0) {
      line(ctx, [[740, 110], [740, 144]], c.steel, 2);
      ellipse(ctx, 740, 169, 25, 25, c.steel, c.paper);
      ctx.save();
      ctx.beginPath(); ctx.arc(740, 169, 24, 0, Math.PI * 2); ctx.clip();
      for (let x = 716; x < 765; x += 7) for (let y = 144; y < 194; y += 7) {
        ctx.fillStyle = (x + y) % 3 ? c.paper : c['text-muted']; ctx.fillRect(x, y, 5, 5);
      }
      ctx.restore();
    }
    for (let i = 0; i < 47; i++) {
      const x = i * 33, y = 377 + Math.sin(i * 5) * 9;
      ellipse(ctx, x, y - 16, 8, 10, blend(c.ink, c.steel, 25));
      polygon(ctx, [[x - 8, y - 8], [x + 8, y - 8], [x + 15, y + 16], [x - 13, y + 16]], c.ink);
      if (i % 3 === 0) line(ctx, [[x - 8, y], [x - 17, y - 35], [x - 13, y - 45]], c.ink, 5);
    }
    for (const x of [70, 170, 1225, 1325]) {
      speaker(ctx, x, 402, 0.8, c);
      if (x === 70 || x === 1325) speaker(ctx, x, 263, 0.8, c);
    }
    const floor = ctx.createLinearGradient(0, 400, 0, 720);
    floor.addColorStop(0, blend(c.ink, c.steel, 23)); floor.addColorStop(0.42, blend(c.ink, c.steel, 11)); floor.addColorStop(1, c.ink);
    ctx.fillStyle = floor; ctx.fillRect(0, 401, ARENA_WIDTH, 319);
    line(ctx, [[0, 401], [ARENA_WIDTH, 401]], accent, 2);
    for (let i = 0; i < 420; i++) {
      const x = (i * 197.3) % ARENA_WIDTH, y = 407 + (i * 37.7) % 290;
      ctx.fillStyle = blend(c.ink, c.steel, i % 3 ? 15 : 30);
      ctx.fillRect(x, y, 1 + i % 13, 1);
    }
    for (let y = 415; y < HEIGHT; y += (y - 370) * 0.5) line(ctx, [[0, y], [ARENA_WIDTH, y]], blend(c.ink, c.steel, 24), 1);
    for (let i = -3; i < 14; i++) {
      const x = i * 150;
      line(ctx, [[740 + (x - 740) * 0.5, 401], [x, HEIGHT]], blend(c.ink, c.steel, 18), 1);
    }
    ctx.save(); ctx.globalAlpha = 0.14;
    for (const x of [280, 650, 1040]) {
      ctx.fillStyle = material(ctx, x, 410, 100, 250, c.ink, accent);
      polygon(ctx, [[x, 410], [x + 40, 410], [x + 150, 660], [x - 80, 660]], ctx.fillStyle);
    }
    ctx.restore();
    for (const [x, y] of [[300, 439], [1150, 594]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.2);
      ctx.fillStyle = c.leather; ctx.fillRect(-55, -22, 110, 35);
      polygon(ctx, [[-55, -22], [55, -22], [42, -40], [-40, -40]], c.steel, c.ink);
      for (let i = -40; i < 45; i += 9) line(ctx, [[i, -17], [i + 1, 7]], c.ink, 3);
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(250, 426); ctx.bezierCurveTo(360, 480, 90, 570, 360, 633);
    ctx.strokeStyle = c.ink; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1250, 407); ctx.bezierCurveTo(1050, 490, 1380, 590, 1090, 659);
    ctx.strokeStyle = c.ink; ctx.lineWidth = 4; ctx.stroke();
    for (let x = 0; x < ARENA_WIDTH; x += 45) polygon(ctx, [[x, 662], [x + 20, 662], [x + 1, 677], [x - 20, 677]], blend(c.ink, c.warning, 55));
    text(ctx, 'D R U N K A R D', 740, 627, 42, blend(c.ink, c.steel, 18), 'center');
    this.areaScenery(ctx, arenaIndex, area);
    return canvas;
  }

  areaScenery(ctx, venue, area) {
    const c = this.colors, arena = ARENAS[venue], accent = c[arena.color];
    if (area === 0) {
      ctx.fillStyle = c.ink; ctx.fillRect(0, 100, ARENA_WIDTH, 295);
      for (let i = 0; i < 22; i++) {
        const x = i * 75, top = 140 + i * 37 % 110;
        ctx.fillStyle = blend(c.ink, c.steel, 16 + i % 3 * 5);
        ctx.fillRect(x, top, 68, 395 - top);
        for (let y = top + 15; y < 360; y += 24) {
          ctx.fillStyle = blend(c.ink, accent, 40);
          ctx.fillRect(x + 13, y, 9, 7); ctx.fillRect(x + 42, y, 9, 7);
        }
      }
      ctx.fillStyle = c.leather; ctx.fillRect(440, 145, 600, 255);
      if (venue === 0) {
        ctx.fillStyle = accent; ctx.fillRect(460, 155, 560, 55);
        text(ctx, 'DISCO INFERNO', 740, 191, 32, c.ink, 'center');
        for (let x = 485; x < 1010; x += 38) ellipse(ctx, x, 161, 4, 4, c.paper);
        for (const x of [300, 1120]) {
          line(ctx, [[x, 330], [x, 420]], c.steel, 8);
          ellipse(ctx, x, 320, 13, 13, c.warning);
        }
        line(ctx, [[300, 345], [500, 372]], accent, 7);
      } else if (venue === 1) {
        for (const x of [260, 1040]) {
          polygon(ctx, [[x, 390], [x + 25, 235], [x + 110, 235], [x + 135, 390]], c.leather, c.steel, 3);
          ctx.fillStyle = c.ink; ctx.fillRect(x + 25, 255, 85, 65);
          text(ctx, '+ + +', x + 67, 292, 22, accent, 'center');
        }
        polygon(ctx, [[470, 340], [740, 140], [1010, 340]], null, c.link, 7);
      } else if (venue === 2) {
        for (let x = 60; x < 400; x += 110) {
          ctx.fillStyle = c.leather; ctx.fillRect(x, 285, 96, 110);
          ctx.strokeStyle = c.steel; ctx.strokeRect(x, 285, 96, 110);
          line(ctx, [[x, 285], [x + 96, 395]], c.steel, 2);
        }
        for (let x = 480; x < 1000; x += 24) line(ctx, [[x, 210], [x, 390]], c.steel, 3);
        text(ctx, 'LOAD IN / LIVE', 740, 186, 26, c.success, 'center');
      } else {
        for (const x of [300, 1080]) {
          ctx.fillStyle = c.steel; ctx.fillRect(x, 185, 70, 215);
          ctx.fillStyle = c.warning; ctx.fillRect(x - 10, 178, 90, 15);
        }
        ellipse(ctx, 200, 397, 100, 17, c.steel, c.paper);
        for (let i = 0; i < 6; i++) line(ctx, [[170 + i * 12, 394], [195 + i * 3, 300]], c.link, 2);
        ctx.fillStyle = c.accent; ctx.fillRect(500, 235, 480, 160);
      }
      ctx.fillStyle = c.ink; ctx.fillRect(635, 240, 210, 160);
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.strokeRect(635, 240, 210, 160);
      text(ctx, 'ENTRY', 740, 270, 15, accent, 'center', 'Consolas');
      for (const x of [790, 815]) ellipse(ctx, x, 328, 4, 4, c.paper);
      for (let i = 0; i < 17; i++) {
        ctx.save(); ctx.globalAlpha = 0.14;
        ellipse(ctx, 40 + i * 88, 440 + i % 3 * 55, 55, 3, accent); ctx.restore();
      }
    } else if (area === 1) {
      if (venue === 0) {
        for (let x = 310; x < 1200; x += 90) for (let y = 410; y < 610; y += 52) {
          ctx.fillStyle = blend(c.ink, (x + y) % 4 ? c.warning : c.accent, 15);
          ctx.fillRect(x, y, 84, 45);
        }
        for (const x of [300, 1110]) {
          line(ctx, [[x, 140], [x, 220]], c.steel, 2);
          ellipse(ctx, x, 240, 30, 30, c.steel, c.paper);
        }
      } else if (venue === 1) {
        for (const x of [320, 1080]) {
          polygon(ctx, [[x, 165], [x + 90, 235], [x + 20, 365], [x - 55, 245]], c.ink, c.link, 6);
          polygon(ctx, [[x + 10, 188], [x + 62, 237], [x + 18, 330]], null, c.paper, 2);
        }
      } else if (venue === 2) {
        for (const x of [270, 1040]) {
          ctx.fillStyle = c.leather; ctx.fillRect(x, 165, 165, 225);
          for (let y = 185; y < 370; y += 32) {
            ctx.fillStyle = c.steel; ctx.fillRect(x + 15, y, 135, 22);
            ellipse(ctx, x + 135, y + 11, 5, 5, c.success);
          }
          line(ctx, [[x + 80, 165], [x + 80, 125], [x + 240, 125]], c.steel, 10);
        }
      } else {
        for (const x of [370, 1110]) {
          line(ctx, [[x, 125], [x, 185]], c.warning, 4);
          ellipse(ctx, x, 202, 80, 12, null, c.warning, 5);
          for (let j = -2; j <= 2; j++) {
            line(ctx, [[x + j * 24, 200], [x + j * 24, 235]], c.steel, 2);
            ellipse(ctx, x + j * 24, 240, 4, 6, c.paper);
          }
        }
      }
    } else {
      ctx.fillStyle = blend(c.ink, accent, 12); ctx.fillRect(270, 354, 970, 48);
      for (let x = 290; x < 1220; x += 95) {
        ctx.fillStyle = c.steel; ctx.fillRect(x, 390, 80, 9);
      }
      for (const x of [290, 1110]) {
        speaker(ctx, x, 380, 0.95, c); speaker(ctx, x, 215, 0.95, c);
      }
      if (venue === 1) {
        ctx.fillStyle = c.ink; ctx.fillRect(310, 160, 900, 185);
        for (let i = 0; i < 24; i++) {
          const x = 320 + i * 38, h = 40 + i * 47 % 130;
          ctx.fillStyle = blend(c.ink, c.link, 22); ctx.fillRect(x, 345 - h, 30, h);
          for (let y = 330; y > 345 - h; y -= 18) { ctx.fillStyle = c.warning; ctx.fillRect(x + 5, y, 5, 5); }
        }
      } else if (venue === 2) {
        for (let x = 470; x < 1060; x += 45) {
          ctx.fillStyle = c.success; ctx.fillRect(x, 180, 20, 170 - (x % 60));
          ctx.fillStyle = c.ink; ctx.fillRect(x + 2, 190, 16, 8);
        }
      } else if (venue === 3) {
        for (const x of [370, 1080]) {
          ctx.fillStyle = c.steel; ctx.fillRect(x, 155, 60, 220);
          ctx.fillStyle = c.warning; ctx.fillRect(x - 10, 150, 80, 15);
        }
      }
    }
    ctx.fillStyle = c.ink; ctx.fillRect(430, 298, 620, 48);
    text(ctx, arena.areas[area].name, 740, 329, 27, accent, 'center');
    text(ctx, `${area + 1} / 3`, 1380, 625, 22, accent, 'right', 'Consolas');
  }

  background(time, arenaIndex, reducedMotion, area = 0) {
    const ctx = this.ctx, c = this.colors, accent = c[ARENAS[arenaIndex].color];
    const key = `${arenaIndex}:${area}`;
    if (!this.backgroundArt && !this.backdrops.has(key)) {
      this.backdrops.clear();
      this.backdrops.set(key, this.makeBackdrop(arenaIndex, area));
    }
    const localCamera = clamp(this.camera - arenaIndex * ARENA_WIDTH, 0, ARENA_WIDTH - WIDTH);
    ctx.drawImage(this.backgroundArt ? this.backgroundArt.get(arenaIndex, area) : this.backdrops.get(key), -localCamera, 0);
    if (area === 0) {
      ctx.save(); ctx.globalAlpha = 0.2; ctx.strokeStyle = c.link; ctx.lineWidth = 1;
      for (let i = 0; i < 60; i++) {
        const x = (i * 43 - localCamera * 0.35 + (reducedMotion ? 0 : time * 90)) % 1400;
        const y = 140 + (i * 61 + (reducedMotion ? 0 : time * 250)) % 495;
        line(ctx, [[x, y], [x - 7, y + 20]], c.link, 1);
      }
      ctx.restore();
    } else if (area === 2) {
      ctx.save(); ctx.globalAlpha = this.backgroundArt ? 0.035 : 0.12;
      for (let i = 0; i < 8; i++) {
        const x = i * 190 - localCamera * 0.7;
        polygon(ctx, [[x, 135], [x + 100, 145], [x + 40, 390]], accent);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = this.backgroundArt ? 0.28 : 1;
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
      const x = 100 + i * 270 - localCamera;
      const sway = reducedMotion ? 0 : Math.sin(time * 0.35 + i * 1.7) * 120;
      const beam = ctx.createLinearGradient(x, 145, x + sway, 630);
      beam.addColorStop(0, blend(accent, 'transparent', 88));
      beam.addColorStop(1, blend(accent, 'transparent', 100));
      polygon(ctx, [[x, 145], [x + 20, 145], [x + sway + 155, 640], [x + sway - 155, 640]], beam);
      glow(ctx, x + 10, 150, 35, accent, 0.25);
    }
    ctx.restore();
    for (let i = 0; i < 22; i++) {
      const x = ((i * 137 + (reducedMotion ? 0 : time * 8)) % 1400) - 60;
      const y = 180 + (i * 71) % 290;
      ctx.save(); ctx.globalAlpha = 0.1 + (i % 4) * 0.04;
      ellipse(ctx, x, y, i % 2 + 0.7, i % 2 + 0.7, c.paper);
      ctx.restore();
    }
  }

  draw(game, dt, reducedMotion) {
    const ctx = this.ctx, c = this.colors;
    const time = game ? game.time : performance.now() / 1000;
    const arena = game?.arena || 0;
    const players = game ? partyPlayers(game) : [];
    const focus = players.length === 2 ? (players[0].x + players[1].x) / 2 - WIDTH / 2 : game?.player.x - 420;
    const target = game ? clamp(focus, arena * ARENA_WIDTH, (arena + 1) * ARENA_WIDTH - WIDTH) : 0;
    if (Math.abs(target - this.camera) > 400) this.camera = target;
    else this.camera += (target - this.camera) * Math.min(1, dt * 10);
    ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
    ctx.save();
    if (!reducedMotion && this.shake > 0.1) ctx.translate(Math.round(Math.sin(time * 120) * this.shake), Math.round(Math.cos(time * 90) * this.shake * 0.18));
    this.shake *= Math.exp(-12 * dt);
    this.background(time, arena, reducedMotion, game ? areaIndex(game) : 0);
    if (game) {
      ctx.save(); ctx.translate(-this.camera, 0);
      const end = (arena + 1) * ARENA_WIDTH - 65;
      ctx.fillStyle = c.leather;
      ctx.fillRect(end - 58, 366, 116, 270);
      ctx.strokeStyle = c.steel; ctx.lineWidth = 6;
      ctx.strokeRect(end - 58, 366, 116, 270);
      ctx.fillStyle = c.ink;
      ctx.fillRect(end - 48, 376, 96, 250);
      const nextRoom = ARENAS[arena].areas[areaIndex(game) + 1]?.name;
      text(ctx, nextRoom || 'NEXT VENUE', end - 65, 350, 10, c.paper, 'right', 'Consolas');
      ctx.save(); ctx.globalAlpha = game.cleared ? 0.65 : 0.2;
      const gateColor = game.cleared ? c.success : c.danger;
      line(ctx, [[end, 400], [end, 635]], gateColor, 3);
      for (let y = 410; y < 630; y += 35) text(ctx, game.cleared ? '>>' : '//', end - 32, y, 24, gateColor);
      ctx.restore();
      this.drawStageHazards(game, reducedMotion);
      for (const player of players) {
        if (!player.action?.signatureId) continue;
        const phase = signatureVisual(player.action).phase;
        if (phase === 'drink') {
          text(ctx, 'RETSINA / SIP FIRST', player.x, player.y - 255, 12, c.warning, 'center', 'Consolas');
        } else if (phase === 'anticipation') {
          ctx.save(); ctx.globalAlpha = 0.3;
          drawSignatureShape(ctx, player.x, player.y, signatureFor(player.id), player.action.facing, c[player.color]);
          ctx.restore();
        }
      }
      for (const enemy of game.enemies) {
        if (enemy.windupLeft <= 0) continue;
        const progress = 1 - enemy.windupLeft / (enemy.windupDuration || enemy.windup);
        ctx.save(); ctx.globalAlpha = 0.12 + progress * 0.23;
        if (['radial', 'pulse'].includes(enemy.pattern)) {
          const radius = enemy.pattern === 'pulse' ? 252 : 192;
          ellipse(ctx, enemy.attackX, enemy.attackY, radius, radius / 1.68, c.danger, c.danger, 3);
        } else {
          const reach = enemy.pattern === 'charge' ? 380 : enemy.pattern === 'sweep' ? 230 : 100;
          const lane = enemy.pattern === 'sweep' ? 85 : enemy.pattern === 'charge' ? 42 : 40;
          polygon(ctx, [[enemy.attackX, enemy.attackY - lane], [enemy.attackX + enemy.attackFacing * reach, enemy.attackY - lane],
            [enemy.attackX + enemy.attackFacing * reach, enemy.attackY + lane], [enemy.attackX, enemy.attackY + lane]], c.danger, c.danger, 2);
        }
        ctx.restore();
        text(ctx, '!', enemy.x, enemy.y - enemy.size * 205, 30, c.warning, 'center');
      }
      for (const pickup of game.pickups) {
        const bob = reducedMotion ? 0 : Math.sin(time * 4) * 4;
        glow(ctx, pickup.x, pickup.y - 12, 35, c.success, 0.2);
        ellipse(ctx, pickup.x, pickup.y + 3, 13, 4, c.ink);
        ctx.fillStyle = material(ctx, pickup.x - 8, pickup.y - 29 + bob, 16, 25, c.success, c.paper);
        ctx.beginPath(); ctx.roundRect(pickup.x - 8, pickup.y - 29 + bob, 16, 25, 4); ctx.fill();
        ctx.fillStyle = c.steel; ctx.fillRect(pickup.x - 5, pickup.y - 34 + bob, 10, 6);
        text(ctx, '+', pickup.x, pickup.y - 10 + bob, 16, c.ink, 'center', 'Consolas');
      }
      const stageSpeakers = this.stageArt ? game.stage.hazards.map(hazard => ({
        stageSpeaker: hazard, y: hazard.y - STAGE_RULES.hazardHalfDepth - 4,
      })) : [];
      const actors = [...game.stage.props, ...stageSpeakers, ...game.enemies, ...game.defeated, ...players, ...(game.guest ? [game.guest] : [])].sort((a, b) => a.y - b.y);
      for (const actor of actors) {
        if (actor.stageProp) {
          this.drawStageProp(actor, time, reducedMotion);
        } else if (actor.stageSpeaker) {
          this.stageArt.drawSpeaker(ctx, actor.stageSpeaker, time, reducedMotion);
        } else if (actor === game.guest) {
          const color = c[ASSISTS[actor.index].color];
          ctx.save(); ctx.globalAlpha = 0.45;
          ellipse(ctx, actor.x, actor.y + 3, 38, 10, c.ink);
          ctx.restore();
          ellipse(ctx, actor.x, actor.y + 3, 40, 12, null, color, 2);
          drawAssistSprite(ctx, actor, 1.04, reducedMotion);
          ctx.fillStyle = c.ink;
          ctx.fillRect(actor.x - 55, actor.y - 242, 110, 15);
          text(ctx, ASSISTS[actor.index].name.toUpperCase(), actor.x, actor.y - 231, 10,
            actor.index === 0 ? c.paper : color, 'center', 'Consolas');
        } else {
          const hero = players.includes(actor);
          const flashScale = reducedMotion ? 0 : impactScale(this.feedback.level);
          drawFighter(ctx, flashScale === 1 ? actor : { ...actor, flash: (actor.flash || 0) * flashScale }, c, time, hero);
          if (hero && game.mode === 'coop') {
            const y = actor.y - (actor.downed ? 82 : 235);
            const color = actor.slot === 1 ? c.link : c.accent;
            ctx.fillStyle = c.ink; ctx.fillRect(actor.x - 58, y - 15, 116, 22);
            text(ctx, `P${actor.slot + 1} / ${actor.downed ? 'DOWN' : actor.name}`, actor.x, y, 12, color, 'center', 'Consolas');
            if (actor.downed) {
              ctx.fillStyle = c.ink; ctx.fillRect(actor.x - 58, y + 10, 116, 9);
              ctx.fillStyle = c.success; ctx.fillRect(actor.x - 58, y + 10, 116 * actor.reviveProgress / REVIVE_SECONDS, 9);
            }
          }
        }
      }
      if (game.guest?.index === 0) {
        for (const bolt of crystalThunderPaths(game.guest, time, ASSIST_DATA[game.guest.id], reducedMotion)) {
          ctx.save(); ctx.globalAlpha = bolt.alpha;
          line(ctx, bolt.points, c.link, 4);
          line(ctx, bolt.points, c.paper, 1.2);
          ctx.globalAlpha *= 0.6;
          for (const branch of bolt.branches) line(ctx, branch, c.link, 1.5);
          ctx.restore();
        }
      }
      if (game.mode === 'coop' && Math.abs(players[0].x - players[1].x) >= PARTY_TETHER - 50) {
        const x = (players[0].x + players[1].x) / 2;
        ctx.fillStyle = c.ink; ctx.fillRect(x - 160, 650, 320, 24);
        text(ctx, 'STAY TOGETHER / CHECK YOUR TEAMMATE', x, 667, 12, c.warning, 'center', 'Consolas');
      }
      const sparks = [];
      for (const effect of this.effects) {
        effect.life -= dt; effect.x += effect.vx * dt; effect.y += effect.vy * dt;
        if (effect.life <= 0) continue;
        if (effect.kind === 'spark') { sparks.push(effect); continue; }
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, effect.life / effect.max * 2));
        if (effect.kind === 'impact') {
          const progress = 1 - effect.life / effect.max;
          const radius = effect.radius * (effect.static ? 1 : 0.8 + progress * 0.55);
          ctx.globalAlpha *= effect.static ? 0.55 : 0.8;
          const color = effect.impactKind === 'guard' ? c.link : c.warning;
          ctx.beginPath();
          ctx.ellipse(effect.x, effect.y, radius, radius * 0.65, 0, 0, Math.PI * 2);
          for (let index = 0; index < effect.spokes; index++) {
            const angle = index * Math.PI * 2 / effect.spokes;
            ctx.moveTo(effect.x + Math.cos(angle) * radius * 0.55, effect.y + Math.sin(angle) * radius * 0.55);
            ctx.lineTo(effect.x + Math.cos(angle) * radius * 1.3, effect.y + Math.sin(angle) * radius * 0.9);
          }
          ctx.strokeStyle = color; ctx.lineWidth = effect.static ? 2 : 3; ctx.stroke();
        } else if (effect.kind === 'text') {
          ctx.translate(effect.x, effect.y); if (!reducedMotion) ctx.rotate(-0.08);
          ctx.strokeStyle = c.ink; ctx.lineWidth = 5; ctx.font = 'italic 900 29px Impact'; ctx.textAlign = 'center';
          ctx.strokeText(effect.text, 0, 0); text(ctx, effect.text, 0, 0, 29, c.warning, 'center');
        } else if (effect.kind === 'dust') {
          ellipse(ctx, effect.x, effect.y, 15 + (1 - effect.life / effect.max) * 32, 7, null, c.steel, 2);
        } else if (effect.kind === 'signature') {
          ctx.globalAlpha *= 0.32;
          drawSignatureShape(ctx, effect.x, effect.y, signatureFor(effect.signatureId), effect.facing,
            c[HEROES.find((hero) => hero.id === effect.signatureId).color], true);
        } else {
          const progress = 1 - effect.life / effect.max;
          ellipse(ctx, effect.x, effect.y, 280 * progress, 125 * progress, null, c.accent, 9 * effect.life);
          ellipse(ctx, effect.x, effect.y, 240 * progress, 105 * progress, null, c.paper, 2);
          glow(ctx, effect.x, effect.y - 70, 180, c.accent, effect.life * 0.3);
        }
        ctx.restore();
      }
      this.drawSparks(sparks);
      this.effects = this.effects.filter((effect) => effect.life > 0);
      ctx.restore();
      if (game.cleared && game.status === 'playing') text(ctx, 'GO  >>', 1150, 355, 42, c.success, 'center');
    }
    const vignette = ctx.createRadialGradient(640, 380, 240, 640, 380, 800);
    vignette.addColorStop(0, blend(c.ink, 'transparent', 100));
    vignette.addColorStop(1, blend(c.ink, 'transparent', 25));
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
    this.feedback.advance(dt);
  }

}

export function drawHeroPortrait(canvas, heroId, clip = 'idle', time = 0) {
  const ctx = canvas.getContext('2d'), c = palette();
  const hero = HEROES.find((entry) => entry.id === heroId), accent = c[hero.color];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const backdrop = ctx.createLinearGradient(0, 0, 260, 310);
  backdrop.addColorStop(0, blend(c.ink, accent, 25)); backdrop.addColorStop(0.7, c.ink); backdrop.addColorStop(1, blend(c.ink, accent, 15));
  ctx.fillStyle = backdrop; ctx.fillRect(0, 0, 260, 310);
  ctx.save(); ctx.globalAlpha = 0.17;
  for (let x = -250; x < 450; x += 23) line(ctx, [[x, 0], [x + 200, 310]], accent, x % 2 ? 1 : 4);
  text(ctx, 'D/R', 130, 190, 140, accent, 'center');
  ctx.restore();
  glow(ctx, 130, 80, 160, accent, 0.25);
  const actor = previewActor(hero, clip, time);
  if (heroSprites.state === 'ready') {
    drawHeroSprite(ctx, actor, time, 1, true);
  } else {
    const frame = portraitFrame(actor, clip, time);
    drawFighter(ctx, frame.actor, c, time, true, true, false, frame.scale);
  }

  ctx.fillStyle = c.ink; ctx.fillRect(0, 290, 260, 20);
  const phase = actor.action?.signatureId ? signatureVisual(actor.action).phase.toUpperCase() : '';
  text(ctx, clip === 'special' ? phase === 'DRINK' ? 'RETSINA / RAISE - SIP - LOWER' : `${hero.special} / ${phase || 'READY'}` :
    hero.nickname, 130, 304, 8, accent, 'center', 'Consolas');
}

export function drawLeaderPortrait(canvas, enemy) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas portrait rendering is unavailable');
  const c = palette();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = c.ink; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const actor = { ...enemy, x: canvas.width / 2, y: canvas.height - 18, moving: false, walkPhase: 0,
    windupLeft: 0, recovery: 0, stun: 0, flash: 0, vx: 0, vy: 0, dead: false, deathTime: 0 };
  drawFighter(ctx, actor, c, 0, false, true, true, 1.05);
}
