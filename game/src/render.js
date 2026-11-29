// Tumbleworks — everything you see: sky, hills, river, ground, every part
// with its material texture, stress glow, particles, HUD, toolbar and banners.
// Canvas 2D only, no images, no fonts from the network.

import { PALETTE, TOOLS, CHALLENGES, GROUND_Y, GAP, WATER_Y } from './config.js';
import { toolbarButtonRect, testButtonRect, clearButtonRect, challengeTabRect, TOOLBAR } from './input.js';
import { makeRng } from './random.js';

const rng = makeRng(777);
const CLOUDS = Array.from({ length: 7 }, () => ({ x: rng() * 1280, y: 40 + rng() * 130, s: 0.6 + rng() * 0.9, v: 4 + rng() * 7 }));
const HILLS_FAR = [[-40, 560], [180, 470], [420, 540], [700, 460], [980, 545], [1320, 480]];
const HILLS_NEAR = [[-40, 560], [240, 505], [520, 560], [820, 500], [1100, 560], [1320, 520]];
const SPECKLES = Array.from({ length: 90 }, () => ({ x: rng() * 1280, y: GROUND_Y + 8 + rng() * 120, r: 1 + rng() * 2.5 }));

export function drawWorld(ctx, world, input, time) {
  const cam = world.camera;
  ctx.save();
  ctx.clearRect(0, 0, 1280, 720);
  drawSky(ctx, time);
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-640 - cam.x, -360 - cam.y);
  drawHills(ctx);
  drawRiver(ctx, time);
  drawGround(ctx);
  if (world.challenge.id === 'tower') drawTargetLine(ctx, world);
  drawParts(ctx, world, time);
  drawParticles(ctx, world);
  drawDragPreview(ctx, world, input);
  ctx.restore();
  drawHud(ctx, world, input, time);
  ctx.restore();
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // Sun with a soft halo.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1080, 92, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath();
  ctx.arc(1080, 92, 62, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of CLOUDS) {
    const x = ((c.x + time * c.v) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 28 * c.s, c.y + 4, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 30 * c.s, c.y + 5, 26 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx) {
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(HILLS_FAR[0][0], HILLS_FAR[0][1]);
  for (const [x, y] of HILLS_FAR) ctx.lineTo(x, y);
  ctx.lineTo(1320, 720);
  ctx.lineTo(-40, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(HILLS_NEAR[0][0], HILLS_NEAR[0][1]);
  for (const [x, y] of HILLS_NEAR) ctx.lineTo(x, y);
  ctx.lineTo(1320, 720);
  ctx.lineTo(-40, 720);
  ctx.closePath();
  ctx.fill();
}

function drawRiver(ctx, time) {
  ctx.fillStyle = PALETTE.riverDeep;
  ctx.fillRect(GAP.left, WATER_Y, GAP.right - GAP.left, 720 - WATER_Y);
  ctx.fillStyle = PALETTE.river;
  ctx.beginPath();
  ctx.moveTo(GAP.left, WATER_Y);
  for (let x = GAP.left; x <= GAP.right; x += 16) {
    ctx.lineTo(x, WATER_Y + Math.sin(x * 0.05 + time * 2.4) * 3);
  }
  ctx.lineTo(GAP.right, WATER_Y + 14);
  ctx.lineTo(GAP.left, WATER_Y + 14);
  ctx.closePath();
  ctx.fill();
  // Sparkles on the water.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let x = GAP.left + 20; x < GAP.right - 10; x += 52) {
    const y = WATER_Y + 22 + Math.sin(x * 0.11 + time * 3) * 4;
    ctx.fillRect(x, y, 14, 2);
  }
}

function drawGround(ctx) {
  // Left and right banks.
  for (const [x1, x2] of [[-40, GAP.left], [GAP.right, 1320]]) {
    ctx.fillStyle = PALETTE.groundDirt;
    ctx.fillRect(x1, GROUND_Y, x2 - x1, 720 - GROUND_Y);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(x1, GROUND_Y, x2 - x1, 12);
    ctx.fillStyle = PALETTE.groundDirtDark;
    for (const s of SPECKLES) {
      if (s.x >= x1 && s.x <= x2) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Grass tufts along the top edge.
    ctx.strokeStyle = '#5d8a3c';
    ctx.lineWidth = 2;
    for (let x = x1 + 14; x < x2 - 6; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 3, GROUND_Y - 8);
      ctx.moveTo(x + 4, GROUND_Y);
      ctx.lineTo(x + 6, GROUND_Y - 7);
      ctx.stroke();
    }
  }
  // The gap's cliff faces.
  ctx.fillStyle = PALETTE.groundDirtDark;
  ctx.fillRect(GAP.left - 6, GROUND_Y, 6, 720 - GROUND_Y);
  ctx.fillRect(GAP.right, GROUND_Y, 6, 720 - GROUND_Y);
}

function drawTargetLine(ctx, world) {
  const y = GROUND_Y - world.challenge.targetHeight;
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.moveTo(60, y);
  ctx.lineTo(1220, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▲ BUILD ABOVE THIS LINE — hold 10 s', 72, y - 10);
  ctx.restore();
}

function line(ctx, ax, ay, bx, by) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function drawParts(ctx, world, time) {
  for (const part of world.parts) {
    if (part.kind === 'cart') { drawCart(ctx, part, time); continue; }
    if (part.kind === 'wreck') { drawWreck(ctx, part, time); continue; }
    if (part.kind === 'wheel') { drawWheel(ctx, part, time); continue; }
    if (part.kind === 'balloon') { drawBalloon(ctx, part, time); continue; }
    if (part.kind === 'rocket') { drawRocket(ctx, part, time); continue; }
    if (part.kind === 'ball') { drawBall(ctx, part); continue; }
    if (part.kind === 'anchor') { drawAnchor(ctx, part); continue; }
    for (const s of part.sticks) {
      if (s.material === 'rope') drawRopeStick(ctx, s);
      else if (s.material === 'steel') drawSteelStick(ctx, s);
      else drawWoodStick(ctx, s);
    }
  }
  // Stress glow pass: hot beams read red before they snap.
  for (const part of world.parts) {
    for (const s of part.sticks || []) {
      if (s.stress > 0.45 && !s.broken) {
        ctx.save();
        ctx.strokeStyle = `rgba(226,59,59,${(s.stress - 0.45) * 1.4})`;
        ctx.lineWidth = (s.width || 8) + 5;
        ctx.lineCap = 'round';
        line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
        ctx.restore();
      }
    }
  }
}

function drawWoodStick(ctx, s) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = s.width + 2;
  line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = s.width;
  line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
  // Grain: one lighter line down the middle, offset by the stick's angle.
  const mx = (s.a.x + s.b.x) / 2;
  const my = (s.a.y + s.b.y) / 2;
  const ang = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x);
  const nx = Math.sin(ang) * 2;
  const ny = -Math.cos(ang) * 2;
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.lineWidth = 2;
  line(ctx, s.a.x + nx, s.a.y + ny, s.b.x + nx, s.b.y + ny);
  // Bolt dots at both joints.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.beginPath(); ctx.arc(s.a.x, s.a.y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s.b.x, s.b.y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSteelStick(ctx, s) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.steelDark;
  ctx.lineWidth = s.width + 2;
  line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
  ctx.strokeStyle = PALETTE.steel;
  ctx.lineWidth = s.width;
  line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
  ctx.strokeStyle = PALETTE.steelLight;
  ctx.lineWidth = 2;
  const ang = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x);
  line(ctx, s.a.x + Math.sin(ang) * 1.5, s.a.y - Math.cos(ang) * 1.5, s.b.x + Math.sin(ang) * 1.5, s.b.y - Math.cos(ang) * 1.5);
  ctx.fillStyle = '#e8eef5';
  ctx.beginPath(); ctx.arc(s.a.x, s.a.y, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s.b.x, s.b.y, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRopeStick(ctx, s) {
  ctx.save();
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = s.width;
  ctx.lineCap = 'round';
  line(ctx, s.a.x, s.a.y, s.b.x, s.b.y);
  ctx.restore();
}

function drawWheel(ctx, part, time) {
  const hub = part.hub;
  const r = part.radius || 18;
  ctx.save();
  ctx.fillStyle = PALETTE.tyre;
  ctx.beginPath(); ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d3d47';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, r - 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9c9d4';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + time * 0.5;
    line(ctx, hub.x - Math.cos(a) * (r - 5), hub.y - Math.sin(a) * (r - 5), hub.x + Math.cos(a) * (r - 5), hub.y + Math.sin(a) * (r - 5));
  }
  ctx.fillStyle = PALETTE.hub;
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBalloon(ctx, part, time) {
  const top = part.top;
  const tie = part.tieTo;
  ctx.save();
  // String.
  ctx.strokeStyle = '#7a6a4a';
  ctx.lineWidth = 2;
  line(ctx, top.x, top.y + 26, tie.x, tie.y);
  // Envelope, gently bobbing.
  const wob = Math.sin(time * 2 + top.id) * 2;
  ctx.fillStyle = PALETTE.balloon;
  ctx.beginPath();
  ctx.ellipse(top.x + wob, top.y, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.balloon2;
  ctx.beginPath();
  ctx.ellipse(top.x + wob - 7, top.y - 6, 8, 12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(top.x + wob - 8, top.y - 10, 5, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Basket knot.
  ctx.fillStyle = '#8a5a28';
  ctx.fillRect(top.x + wob - 4, top.y + 24, 8, 6);
  ctx.restore();
}

function drawRocket(ctx, part, time) {
  const b = part.body;
  const a = part.anchor;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(part.angle + Math.PI / 2);
  // Flame when lit, flickering.
  if (part.lit) {
    const fl = 36 + Math.sin(time * 40) * 10 + Math.random() * 8;
    ctx.fillStyle = PALETTE.rocketFlame;
    ctx.beginPath();
    ctx.moveTo(-7, 14);
    ctx.lineTo(0, 14 + fl);
    ctx.lineTo(7, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(0, 14 + fl * 0.55);
    ctx.lineTo(4, 14);
    ctx.closePath();
    ctx.fill();
  }
  // Body: nose cone + tube + fins.
  ctx.fillStyle = PALETTE.rocket;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(8, -6);
  ctx.lineTo(8, 12);
  ctx.lineTo(-8, 12);
  ctx.lineTo(-8, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.balloon;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(8, -6);
  ctx.lineTo(-8, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f9fd8';
  ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.balloon;
  ctx.fillRect(-11, 8, 4, 8);
  ctx.fillRect(7, 8, 4, 8);
  ctx.restore();
  // Strap to its anchor.
  ctx.save();
  ctx.strokeStyle = PALETTE.steelDark;
  ctx.lineWidth = 4;
  line(ctx, b.x, b.y, a.x, a.y);
  ctx.restore();
}

function drawBall(ctx, part) {
  const p = part.ball;
  ctx.save();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ballShine;
  ctx.beginPath(); ctx.arc(p.x - part.radius * 0.35, p.y - part.radius * 0.4, part.radius * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#23262e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius - 1, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawAnchor(ctx, part) {
  const p = part.points[0];
  ctx.save();
  ctx.fillStyle = PALETTE.anchor;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 12);
  ctx.lineTo(p.x + 9, p.y + 8);
  ctx.lineTo(p.x - 9, p.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚓', p.x, p.y + 6);
  ctx.restore();
}

function drawCart(ctx, cart, time) {
  // Wheels first (they are parts of the cart).
  for (const w of cart.wheels) drawWheel(ctx, w, time);
  const { rear, front, driver } = cart;
  ctx.save();
  // Chassis.
  ctx.strokeStyle = PALETTE.cartDark;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  line(ctx, rear.x, rear.y, front.x, front.y);
  ctx.strokeStyle = PALETTE.cart;
  ctx.lineWidth = 7;
  line(ctx, rear.x, rear.y, front.x, front.y);
  // Seat + driver.
  ctx.strokeStyle = PALETTE.cartDark;
  ctx.lineWidth = 5;
  line(ctx, rear.x, rear.y, driver.x, driver.y);
  line(ctx, front.x, front.y, driver.x, driver.y);
  ctx.fillStyle = '#ffcf9e';
  ctx.beginPath(); ctx.arc(driver.x, driver.y - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cart;
  ctx.beginPath(); ctx.arc(driver.x, driver.y - 8, 10, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#3f9fd8';
  ctx.beginPath(); ctx.arc(driver.x, driver.y + 4, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWreck(ctx, wreck, time) {
  const { crane, ball } = wreck;
  ctx.save();
  // Crane mast + jib.
  ctx.strokeStyle = '#4a3b28';
  ctx.lineWidth = 6;
  line(ctx, crane.x, crane.y, crane.x, 0);
  line(ctx, crane.x - 90, crane.y, crane.x + 60, crane.y);
  ctx.fillStyle = '#e84a5f';
  ctx.beginPath();
  ctx.moveTo(crane.x + 60, crane.y);
  ctx.lineTo(crane.x + 78, crane.y - 8);
  ctx.lineTo(crane.x + 60, crane.y - 16);
  ctx.closePath();
  ctx.fill();
  // Rope chain.
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(crane.x, crane.y);
  for (const p of wreck.points) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  // The ball, with a skull-ish glint.
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ballShine;
  ctx.beginPath(); ctx.arc(ball.x - 9, ball.y - 10, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#23262e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius - 1, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles.list) {
    const alpha = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    ctx.restore();
  }
}

function drawDragPreview(ctx, world, input) {
  if (input.dragging !== 'build' || !input.dragStart || !input.dragCurrent) return;
  const a = input.dragStart;
  const b = input.dragCurrent;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(34,48,63,0.85)';
  ctx.lineWidth = 4;
  line(ctx, a.x, a.y, b.x, b.y);
  ctx.setLineDash([]);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.fillStyle = '#22303f';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(len)} px`, b.x + 10, b.y - 10);
  ctx.restore();
  // Snap dot on the nearest joint.
  if (input.hoverJoint) {
    ctx.save();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(input.hoverJoint.x, input.hoverJoint.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHud(ctx, world, input, time) {
  // Top-left: title + challenge.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,248,231,0.92)';
  roundRect(ctx, 12, 10, 450, 66, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 12, 10, 450, 66, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('🛠 TUMBLEWORKS', 24, 36);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`${world.challenge.name} — ${world.challenge.blurb}`, 24, 58);
  ctx.fillText(world.challenge.goal, 24, 72 - 8 + 6);
  // Challenge tabs, top-right.
  CHALLENGES.forEach((c, i) => {
    const r = challengeTabRect(i);
    const active = i === world.challengeIndex;
    ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,248,231,0.92)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = active ? '#fff' : PALETTE.ink;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name, r.x + r.w / 2, r.y + 21);
  });
  // Budget bar under the tabs.
  const spent = world.spent;
  const budget = world.budget;
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`Budget  ${spent} / ${budget}`, 1268, 66);
  ctx.fillStyle = 'rgba(34,48,63,0.25)';
  roundRect(ctx, 968, 74, 300, 10, 5);
  ctx.fill();
  ctx.fillStyle = spent > budget ? PALETTE.danger : spent > budget * 0.85 ? PALETTE.accent : PALETTE.ok;
  roundRect(ctx, 968, 74, 300 * Math.min(1, spent / budget), 10, 5);
  ctx.fill();
  // Mode badge.
  ctx.textAlign = 'left';
  ctx.fillStyle = world.mode === 'test' ? PALETTE.danger : PALETTE.ok;
  roundRect(ctx, 12, 84, world.mode === 'test' ? 132 : 96, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(world.mode === 'test' ? '▶ TESTING…' : '✎ BUILD', 24, 102);
  // Message toast.
  if (world.messageTimer > 0) {
    ctx.fillStyle = 'rgba(34,48,63,0.88)';
    const w = ctx.measureText(world.message).width + 28;
    roundRect(ctx, 640 - w / 2, 118, w, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, 640, 139);
  }
  // Tower hold progress.
  if (world.challenge.id === 'tower' && world.mode === 'test' && world.towerHold > 0) {
    ctx.fillStyle = 'rgba(34,48,63,0.88)';
    roundRect(ctx, 540, 156, 200, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Holding… ${world.towerHold.toFixed(1)} / 10 s`, 640, 175);
  }
  // Wreck swings.
  if (world.challenge.id === 'wreck' && world.mode === 'test') {
    ctx.fillStyle = 'rgba(34,48,63,0.88)';
    roundRect(ctx, 540, 156, 200, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Swings used: ${world.swings} / 3`, 640, 175);
  }
  drawToolbar(ctx, world, input);
  // Result banner.
  if (world.result) {
    ctx.fillStyle = 'rgba(20,28,38,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = world.result.win ? '#fff8e7' : '#ffe7e7';
    roundRect(ctx, 340, 250, 600, 170, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, 340, 250, 600, 170, 16);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.result.win ? '🏆 CHALLENGE CLEAR!' : '💥 SO CLOSE!', 640, 305);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.inkSoft;
    const words = wrapText(ctx, world.result.text, 540);
    words.forEach((ln, i) => ctx.fillText(ln, 640, 340 + i * 22));
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Press T to test again · C to clear · Shift+1/2/3 for another challenge', 640, 395);
  }
  // Help line, bottom-left above the toolbar, on its own pill.
  const help = 'Drag to build · A/D drive · Space rocket · T test · Ctrl+Z undo · wheel zoom · right-drag pan';
  ctx.font = '12px system-ui, sans-serif';
  const helpW = ctx.measureText(help).width + 20;
  ctx.fillStyle = 'rgba(255,248,231,0.85)';
  roundRect(ctx, 12, TOOLBAR.y - 30, helpW, 22, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.textAlign = 'left';
  ctx.fillText(help, 22, TOOLBAR.y - 14);
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawToolbar(ctx, world, input) {
  ctx.save();
  // Bar background.
  ctx.fillStyle = 'rgba(255,248,231,0.95)';
  ctx.fillRect(0, TOOLBAR.y, 1280, TOOLBAR.height);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, TOOLBAR.y, 1280, 2);
  TOOLS.forEach((tool, i) => {
    const r = toolbarButtonRect(i);
    const active = input.tool === tool.id;
    const afford = world.canAfford(tool.id) || tool.cost === 0;
    ctx.fillStyle = active ? PALETTE.accent : '#fff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#7a3d00' : PALETTE.panelEdge;
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = active ? '#fff' : PALETTE.ink;
    ctx.globalAlpha = afford ? 1 : 0.45;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool.icon, r.x + r.w / 2, r.y + 26);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(tool.name, r.x + r.w / 2, r.y + 42);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#fff' : PALETTE.inkSoft;
    ctx.fillText(tool.cost > 0 ? `$${tool.cost}` : tool.key, r.x + r.w / 2, r.y + 53);
    ctx.globalAlpha = 1;
  });
  // Selected tool hint.
  const tool = TOOLS.find((t) => t.id === input.tool);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(tool ? tool.hint : '', 700, TOOLBAR.y + 38);
  // TEST / STOP button.
  const tb = testButtonRect();
  ctx.fillStyle = world.mode === 'test' ? PALETTE.danger : PALETTE.ok;
  roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.mode === 'test' ? '■ STOP' : '▶ TEST (T)', tb.x + tb.w / 2, tb.y + 36);
  // CLEAR button.
  const cb = clearButtonRect();
  ctx.fillStyle = '#fff';
  roundRect(ctx, cb.x, cb.y, cb.w, cb.h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, cb.x, cb.y, cb.w, cb.h, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('🗑 CLEAR', cb.x + cb.w / 2, cb.y + 36);
  ctx.restore();
}
