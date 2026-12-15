import { WIDTH, HEIGHT, ARENA_WIDTH, ARENAS, HEROES, ASSISTS, clamp } from './config.js';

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

function guitar(ctx, kind, color, c) {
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
  ctx.rotate(0.62);
  const finish = material(ctx, -30, -10, 60, 55, c.ink, color);
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.bezierCurveTo(-22, -31, -30, -17, -23, -5);
  ctx.bezierCurveTo(-54, 13, -31, 49, -10, 38);
  ctx.bezierCurveTo(10, 52, 39, 36, 27, 15);
  ctx.bezierCurveTo(15, 2, 33, -10, 21, -19);
  ctx.bezierCurveTo(14, -25, 16, -3, 5, -8);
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
  line(ctx, points, c.ink, width + 4);
  line(ctx, points, base, width);
  line(ctx, points.map(([x, y]) => [x - 2, y - 1]), highlight, Math.max(2, width * 0.22));
}

export function drawFighter(ctx, actor, c, time = 0, hero = false, portrait = false) {
  const depth = portrait ? 1 : 0.93 + (actor.y - 390) / 235 * 0.12;
  const scale = portrait ? 1.32 : (actor.size || 1.08) * depth;
  const seed = typeof actor.id === 'number' ? actor.id : HEROES.findIndex((entry) => entry.id === actor.id);
  const attacking = hero ? actor.poseTime > 0 : actor.windupLeft > 0;
  const moving = !portrait && !attacking && (hero ? actor.moving || actor.dodge > 0 : actor.cooldown > 0);
  const stride = moving ? Math.sin(time * 11 + seed) * 11 : 0;
  const breathe = portrait ? 0 : Math.sin(time * 3 + seed) * 1.5;
  const jumping = hero && actor.jump > 0 ? Math.sin(actor.jump / 0.7 * Math.PI) * 90 : 0;
  const accent = c[hero ? actor.color : actor.genre === 'DISCO' ? 'warning' : actor.genre === 'SYNTH-POP' ? 'accent' : actor.genre === 'EDM' ? 'success' : 'warning'];
  if (!portrait) {
    ctx.save(); ctx.globalAlpha = 0.55;
    ellipse(ctx, actor.x + 5, actor.y + 3, 35 * scale, 9 * scale, c.ink);
    ctx.restore();
    if (hero) {
      ellipse(ctx, actor.x, actor.y + 3, 39, 12, null, c.accent, 2);
      if (actor.dodgeCooldown > 0) {
        ctx.beginPath(); ctx.ellipse(actor.x, actor.y + 3, 43, 15, 0, 0, Math.PI * 2 * (1 - actor.dodgeCooldown / 0.95));
        ctx.strokeStyle = c.warning; ctx.lineWidth = 3; ctx.stroke();
      }
      if (actor.invulnerable > 1 || actor.overdrive > 0) glow(ctx, actor.x, actor.y - 90, 130, actor.overdrive > 0 ? c.success : c.link, 0.25);
    }
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.translate(actor.x, actor.y - jumping);
  ctx.scale(scale * (actor.facing || 1), scale);
  if (hero && actor.dodge > 0) ctx.transform(1, 0, 0.3, 0.85, 15, 0);
  if (actor.stun > 0) ctx.rotate(-0.09);
  const knee = jumping ? 17 : 0;
  const pants = hero && actor.id === 'denim' ? blend(c.steel, c.link, 22) : c.leather;
  limb(ctx, [[-11, -69], [-19 - stride, -37 + knee], [-25 - stride, -8 - knee]], 19, pants, c.steel, c);
  limb(ctx, [[12, -68], [18 + stride, -38 - knee], [25 + stride, -7]], 20, pants, c.steel, c);
  if (!hero && actor.genre === 'DISCO') {
    for (const [x, bottom] of [[-25 - stride, -8 - knee], [25 + stride, -7]]) {
      polygon(ctx, [[x - 7, -36], [x + 8, -36], [x + 18, bottom], [x - 17, bottom]],
        material(ctx, x - 17, -36, 35, 35, c.leather, c.steel), c.ink);
      line(ctx, [[x, -33], [x + 4, bottom - 2]], accent, 1);
    }
  }
  for (const [x, y] of [[-25 - stride, -8 - knee], [25 + stride, -7]]) {
    ctx.beginPath(); ctx.moveTo(x - 9, y - 10); ctx.lineTo(x + 7, y - 9);
    ctx.quadraticCurveTo(x + 9, y - 1, x + 17, y);
    ctx.lineTo(x + 18, y + 6); ctx.lineTo(x - 11, y + 6); ctx.closePath();
    ctx.fillStyle = c.leather; ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.stroke();
    line(ctx, [[x - 9, y + 4], [x + 16, y + 4]], c.steel, 2);
    for (let i = 0; i < 3; i++) line(ctx, [[x - 3, y - 7 + i * 3], [x + 5, y - 7 + i * 3]], c.steel, 0.8);
  }
  ctx.translate(0, breathe);
  const swing = attacking && hero ? Math.sin(clamp(actor.poseTime / (actor.pose === 'heavy' ? 0.21 : 0.3), 0, 1) * Math.PI) : 0;
  const armEnd = attacking ? 66 + swing * 20 : 24;
  const sleeved = !hero || actor.id === 'plaid' || actor.id === 'bandana';
  const sleeve = hero && actor.id === 'plaid' ? blend(c.ink, c.accent, 30) :
    !hero && actor.genre === 'DISCO' ? blend(c.paper, c.warning, 23) :
      !hero && actor.genre === 'GREEK POP' ? c.paper : c.leather;
  limb(ctx, [[-24, -125], [-36, -103], [-18, -83]], 13, sleeved ? sleeve : c.skinShade, sleeved ? c.steel : c.skin, c);
  const jacket = hero && actor.id === 'denim' ? blend(c.paper, c.steel, 35) :
    hero && actor.id === 'plaid' ? blend(c.ink, c.accent, 30) :
      !hero && actor.genre === 'DISCO' ? blend(c.paper, c.warning, 23) :
        !hero && actor.genre === 'GREEK POP' ? c.paper : c.leather;
  ctx.beginPath(); ctx.moveTo(-20, -133);
  ctx.bezierCurveTo(-35, -127, -32, -98, -23, -75);
  ctx.lineTo(-25, -64); ctx.quadraticCurveTo(0, -56, 27, -65);
  ctx.lineTo(23, -87); ctx.bezierCurveTo(32, -114, 29, -131, 17, -134);
  ctx.closePath(); ctx.fillStyle = material(ctx, -30, -130, 58, 65, jacket, blend(jacket, c.ink, 40));
  ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5; ctx.stroke();
  if (hero && actor.id === 'plaid') {
    ctx.save(); ctx.clip();
    for (let x = -30; x <= 30; x += 10) line(ctx, [[x, -138], [x + 4, -58]], c.steel, 2);
    for (let y = -130; y < -60; y += 11) line(ctx, [[-32, y], [30, y + 3]], c.steel, 2);
    for (let y = -130; y < -60; y += 22) line(ctx, [[-32, y + 3], [30, y + 6]], c.ink, 2);
    ctx.restore();
    line(ctx, [[3, -125], [5, -65]], c.leather, 3);
    for (let y = -117; y < -65; y += 12) ellipse(ctx, 5, y, 1.5, 1.5, c.paper);
    polygon(ctx, [[-23, -115], [-8, -114], [-9, -102], [-22, -102]], null, c.steel);
  } else {
    polygon(ctx, [[-8, -131], [10, -131], [15, -67], [-12, -67]], c.ink);
    polygon(ctx, [[-23, -130], [-9, -128], [-17, -103], [-20, -114]], blend(jacket, c.paper, 25), c.ink);
    polygon(ctx, [[19, -130], [9, -127], [17, -103], [23, -115]], blend(jacket, c.paper, 20), c.ink);
    text(ctx, hero ? 'D/R' : actor.genre === 'DISCO' ? '77' : 'VIP', 0, -91, 10, accent, 'center', 'Consolas');
    for (const x of [-21, 19]) {
      line(ctx, [[x, -95], [x + 1, -72]], c.steel, 1);
      ellipse(ctx, x, -118, 1.5, 1.5, c.paper);
    }
    if (hero && actor.id === 'denim') {
      for (const [x, y, w, h] of [[-24, -113, 10, 14], [-22, -90, 10, 9], [15, -104, 10, 15]]) {
        ctx.fillStyle = c.ink; ctx.fillRect(x, y, w, h);
        line(ctx, [[x + 2, y + 3], [x + w - 2, y + 5], [x + 2, y + h - 2]], c.paper, 1);
      }
    }
  }
  ctx.fillStyle = c.leather; ctx.fillRect(-25, -68, 51, 6);
  ctx.strokeStyle = c.steel; ctx.lineWidth = 2; ctx.strokeRect(-3, -69, 10, 7);
  ctx.beginPath(); ctx.moveTo(20, -64); ctx.bezierCurveTo(42, -44, 38, -35, 18, -45);
  ctx.strokeStyle = c.steel; ctx.lineWidth = 1.5; ctx.stroke();
  limb(ctx, [[0, -132], [1, -142]], 15, c.skinShade, c.skin, c);
  face(ctx, actor, c, hero, accent);
  if (hero && actor.id === 'beard') {
    for (let i = 0; i < 5; i++) {
      line(ctx, [[-31 + i, -114], [-28 + i, -108], [-34 + i, -103]], c.leather, 1);
    }
    if (!hero && actor.genre === 'DISCO') {
      for (const [x, y] of [[-22, -118], [19, -112], [-19, -92], [22, -81]]) {
        line(ctx, [[x - 3, y], [x + 3, y]], c.paper, 1);
        line(ctx, [[x, y - 3], [x, y + 3]], c.paper, 1);
      }
      ctx.beginPath(); ctx.arc(1, -119, 12, 0, Math.PI);
      ctx.strokeStyle = c.warning; ctx.lineWidth = 2; ctx.stroke();
      ellipse(ctx, 1, -105, 3, 4, c.warning, c.ink);
    }
  }
  if (hero) {
    line(ctx, [[-17, -129], [17, -74]], c.ink, 6);
    line(ctx, [[-17, -129], [17, -74]], c.steel, 1);
    ctx.save(); ctx.translate(attacking ? 40 : 2, attacking ? -94 : -86);
    if (attacking) ctx.rotate(actor.pose === 'heavy' ? -1.3 + swing * 1.5 : -0.5 + swing * 0.5);
    guitar(ctx, actor.instrument, accent, c); ctx.restore();
  }
  limb(ctx, [[25, -124], [38, attacking ? -110 : -103], [armEnd, attacking ? -114 + swing * 17 : -88]], 13,
    sleeved ? sleeve : c.skin, sleeved ? c.steel : c.skinShade, c);
  line(ctx, [[armEnd - 6, attacking ? -114 + swing * 17 : -88], [armEnd - 1, attacking ? -111 + swing * 17 : -84]], c.leather, 10);
  ellipse(ctx, armEnd + 3, attacking ? -110 + swing * 17 : -84, 7, 8, c.skin, c.ink, 1.5);
  for (let i = 0; i < 3; i++) line(ctx, [[armEnd + i * 2, attacking ? -109 + swing * 17 : -84],
    [armEnd + i * 2, attacking ? -105 + swing * 17 : -79]], c.skinShade, 0.8);
  if (!hero) {
    const micY = attacking ? -117 : -91;
    line(ctx, [[armEnd + 5, micY], [armEnd + 8, micY - 24]], c.steel, 5);
    ellipse(ctx, armEnd + 8, micY - 28, 7, 9, c.leather, c.paper, 1);
    if (actor.genre === 'SYNTH-POP') {
      polygon(ctx, [[-26, -102], [20, -88], [17, -69], [-28, -81]], c.leather, accent);
      for (let i = 0; i < 9; i++) line(ctx, [[-22 + i * 4, -94 + i], [-23 + i * 4, -83 + i]], c.paper, 2);
    }
  }
  if (attacking && hero) {
    ctx.save();
    ctx.translate(20, -100);
    ctx.strokeStyle = accent; ctx.lineWidth = actor.pose === 'heavy' ? 10 : 5;
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.ellipse(25, 0, 90 + swing * 15, 59, -0.3, -1.2, 1.3); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = c.paper; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(25, -3, 85 + swing * 15, 54, -0.3, -1.1, 0.9); ctx.stroke();
    ctx.restore();
  }
  if (actor.flash > 0) {
    ctx.save(); ctx.globalAlpha = actor.flash * 3;
    glow(ctx, 0, -100, 100, c.paper, 1);
    ctx.restore();
  }
  ctx.restore();
  if (!portrait && !hero) {
    const barWidth = actor.kind === 'boss' ? 110 : 48;
    const by = actor.y - 196 * scale;
    ctx.fillStyle = c.ink; ctx.fillRect(actor.x - barWidth / 2 - 1, by - 1, barWidth + 2, 6);
    ctx.fillStyle = accent; ctx.fillRect(actor.x - barWidth / 2, by, barWidth * Math.max(0, actor.hp / actor.maxHp), 3);
    if (actor.kind === 'boss') text(ctx, 'THE VELVET KING', actor.x, by - 8, 13, c.warning, 'center');
  }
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
    this.backdrops = new Map();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
    }
  }

  event(event, reducedMotion) {
    if (event.type === 'hit' || event.type === 'hurt') {
      if (!reducedMotion) this.shake = event.heavy ? 9 : 4;
      for (let i = 0; i < 12; i++) this.addEffect({ kind: 'spark', x: event.x, y: event.y - 30,
        vx: Math.cos(i * 1.8) * (110 + i * 19), vy: Math.sin(i * 1.8) * 140 - 80, life: 0.28, max: 0.28 });
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 70, vy: -60, vx: 0,
        text: event.type === 'hurt' ? 'OUCH!' : event.heavy ? 'KRRANG!' : `${event.damage}`, life: 0.65, max: 0.65 });
    } else if (['ko', 'pickup'].includes(event.type)) {
      this.addEffect({ kind: 'text', x: event.x, y: event.y - 50, vy: -50, vx: 0,
        text: event.type === 'ko' ? 'K.O.' : '+ HEALTH', life: 0.8, max: 0.8 });
    } else if (event.type === 'special' || event.type === 'assist') {
      if (!reducedMotion) this.shake = event.type === 'special' ? 14 : 8;
      this.addEffect({ kind: event.type === 'assist' ? 'assist' : 'ring', x: event.x, y: event.y,
        index: event.index, facing: event.facing, vx: 0, vy: 0, life: 1, max: 1 });
    }
  }

  addEffect(effect) {
    if (this.effects.length < 100) this.effects.push(effect);
  }

  makeBackdrop(arenaIndex) {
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
    return canvas;
  }

  background(time, arenaIndex, reducedMotion) {
    const ctx = this.ctx, c = this.colors, accent = c[ARENAS[arenaIndex].color];
    if (!this.backdrops.has(arenaIndex)) this.backdrops.set(arenaIndex, this.makeBackdrop(arenaIndex));
    const localCamera = clamp(this.camera - arenaIndex * ARENA_WIDTH, 0, ARENA_WIDTH - WIDTH);
    ctx.drawImage(this.backdrops.get(arenaIndex), -localCamera, 0);
    ctx.save();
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
    const target = game ? clamp(game.player.x - 420, arena * ARENA_WIDTH, (arena + 1) * ARENA_WIDTH - WIDTH) : 0;
    if (Math.abs(target - this.camera) > 400) this.camera = target;
    else this.camera += (target - this.camera) * Math.min(1, dt * 10);
    ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
    ctx.save();
    if (!reducedMotion && this.shake > 0.1) ctx.translate(Math.sin(time * 120) * this.shake, Math.cos(time * 90) * this.shake * 0.4);
    this.shake *= Math.exp(-12 * dt);
    this.background(time, arena, reducedMotion);
    if (game) {
      ctx.save(); ctx.translate(-this.camera, 0);
      const end = (arena + 1) * ARENA_WIDTH - 65;
      ctx.save(); ctx.globalAlpha = game.cleared ? 0.65 : 0.2;
      const gateColor = game.cleared ? c.success : c.danger;
      line(ctx, [[end, 400], [end, 635]], gateColor, 3);
      for (let y = 410; y < 630; y += 35) text(ctx, game.cleared ? '>>' : '//', end - 32, y, 24, gateColor);
      ctx.restore();
      for (const enemy of game.enemies) {
        if (enemy.windupLeft <= 0) continue;
        const progress = 1 - enemy.windupLeft / enemy.windup;
        ctx.save(); ctx.globalAlpha = 0.12 + progress * 0.23;
        if (enemy.kind === 'boss') ellipse(ctx, enemy.attackX, enemy.attackY, 190, 113, c.danger, c.danger, 3);
        else polygon(ctx, [[enemy.attackX, enemy.attackY - 38], [enemy.attackX + enemy.attackFacing * 100, enemy.attackY - 38],
          [enemy.attackX + enemy.attackFacing * 100, enemy.attackY + 38], [enemy.attackX, enemy.attackY + 38]], c.danger, c.danger, 2);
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
      const actors = [...game.enemies, game.player].sort((a, b) => a.y - b.y);
      for (const actor of actors) drawFighter(ctx, actor, c, time, actor === game.player);
      for (const effect of this.effects) {
        effect.life -= dt; effect.x += effect.vx * dt; effect.y += effect.vy * dt;
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, effect.life / effect.max * 2));
        if (effect.kind === 'spark') {
          line(ctx, [[effect.x, effect.y], [effect.x - effect.vx * 0.035, effect.y - effect.vy * 0.035]], c.warning, 3);
          ellipse(ctx, effect.x, effect.y, 2, 2, c.paper);
        } else if (effect.kind === 'text') {
          ctx.translate(effect.x, effect.y); ctx.rotate(-0.08);
          ctx.strokeStyle = c.ink; ctx.lineWidth = 5; ctx.font = 'italic 900 29px Impact'; ctx.textAlign = 'center';
          ctx.strokeText(effect.text, 0, 0); text(ctx, effect.text, 0, 0, 29, c.warning, 'center');
        } else if (effect.kind === 'assist') {
          this.drawAssist(effect);
        } else {
          const progress = 1 - effect.life / effect.max;
          ellipse(ctx, effect.x, effect.y, 280 * progress, 125 * progress, null, c.accent, 9 * effect.life);
          ellipse(ctx, effect.x, effect.y, 240 * progress, 105 * progress, null, c.paper, 2);
          glow(ctx, effect.x, effect.y - 70, 180, c.accent, effect.life * 0.3);
        }
        ctx.restore();
      }
      this.effects = this.effects.filter((effect) => effect.life > 0);
      ctx.restore();
      if (game.cleared && game.status === 'playing') text(ctx, 'GO  >>', 1150, 355, 42, c.success, 'center');
    }
    const vignette = ctx.createRadialGradient(640, 380, 240, 640, 380, 800);
    vignette.addColorStop(0, blend(c.ink, 'transparent', 100));
    vignette.addColorStop(1, blend(c.ink, 'transparent', 25));
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  drawAssist(effect) {
    const ctx = this.ctx, c = this.colors, color = c[ASSISTS[effect.index].color];
    const progress = 1 - effect.life;
    if (effect.index === 0) {
      const direction = effect.facing;
      const points = [];
      for (let i = 0; i < 16; i++) points.push([effect.x + direction * i * 48, effect.y - 85 + Math.sin(i * 8) * 24]);
      line(ctx, points, color, 12); line(ctx, points, c.paper, 3);
    } else if (effect.index === 1) {
      ellipse(ctx, effect.x, effect.y - 95, 70, 108, null, color, 5);
      glow(ctx, effect.x, effect.y - 95, 150, color, 0.35);
    } else if (effect.index === 3) {
      for (let i = 0; i < 7; i++) line(ctx, [[effect.x - 170, effect.y - 30 - i * 22],
        [effect.x + 140, effect.y - 30 - i * 22]], color, 3 - i * 0.3);
    } else {
      for (let i = 0; i < 3; i++) ellipse(ctx, effect.x, effect.y, 70 + progress * 500 + i * 24,
        25 + progress * 150 + i * 10, null, i % 2 ? c.paper : color, 4);
    }
    ctx.save(); ctx.translate(effect.x - 110, effect.y + 5); ctx.globalAlpha *= 0.7;
    drawFighter(ctx, { ...HEROES[(effect.index + 1) % HEROES.length], x: 0, y: 0, facing: effect.facing,
      size: 1.2, pose: 'heavy', poseTime: 0.2, moving: false }, { ...c, accent: color }, 0, true);
    ctx.restore();
    text(ctx, ASSISTS[effect.index].name.toUpperCase(), effect.x, effect.y - 245 - progress * 15, 26, color, 'center');
  }
}

export function drawHeroPortrait(canvas, heroId) {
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
  drawFighter(ctx, { ...hero, x: 120, y: 300, facing: 1 }, c, 0, true, true);
  ctx.fillStyle = c.ink; ctx.fillRect(0, 290, 260, 20);
  text(ctx, hero.nickname, 130, 304, 9, accent, 'center', 'Consolas');
}
