// Tumbleworks — the world: terrain, challenges, budget, build actions,
// driving, wrecking swings, water, win and lose. DOM-free; render.js and
// input.js only read what this exposes.

import { Physics, Point } from './physics.js';
import { WORLD, CHALLENGES, TOOLS, GROUND_Y, GAP, WATER_Y, CART } from './config.js';
import { makeBeam, makeRope, makeWheel, makeBalloon, makeRocket, makeBall, makeCart, makeWreckingBall, makeAnchor, snap } from './parts.js';
import { Particles } from './particles.js';
import { makeRng } from './random.js';

export { GROUND_Y, GAP, WATER_Y };

export class World {
  constructor(seed = 20261129) {
    this.rng = makeRng(seed);
    this.phys = new Physics();
    this.particles = new Particles();
    this.challengeIndex = 0;
    this.challenge = CHALLENGES[0];
    this.budget = this.challenge.budget;
    this.spent = 0;
    this.parts = []; // player-built parts (plus cart / wreck, flagged)
    this.undoStack = [];
    this.cart = null;
    this.wreck = null;
    this.rockets = [];
    this.balloons = [];
    this.mode = 'build'; // build | test
    this.time = 0;
    this.testTime = 0;
    this.drive = 0; // -1 | 0 | 1
    this.rocketHeld = false;
    this.result = null; // {win, stars, text} once a challenge ends
    this.resultTimer = 0;
    this.swings = 0;
    this.towerHold = 0;
    this.brokenTotal = 0; // sticks snapped since the run began
    this.sfx = []; // {type, x, y, power} consumed by audio.js
    this.message = '';
    this.messageTimer = 0;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.buildTerrain();
  }

  buildTerrain() {
    const p = this.phys;
    p.addGround(-80, GROUND_Y, GAP.left, GROUND_Y);
    p.addGround(GAP.right, GROUND_Y, WORLD.width + 80, GROUND_Y);
    // River bed, so things that fall in the gap sink instead of falling forever.
    p.addGround(GAP.left, 700, GAP.right, 700);
    p.addGround(GAP.left, GROUND_Y, GAP.left, 700);
    p.addGround(GAP.right, GROUND_Y, GAP.right, 700);
  }

  setChallenge(index) {
    this.challengeIndex = index;
    this.challenge = CHALLENGES[index];
    this.reset();
  }

  reset() {
    this.phys = new Physics();
    this.buildTerrain();
    this.particles = new Particles();
    this.budget = this.challenge.budget;
    this.spent = 0;
    this.parts = [];
    this.undoStack = [];
    this.cart = null;
    this.wreck = null;
    this.rockets = [];
    this.balloons = [];
    this.mode = 'build';
    this.time = 0;
    this.testTime = 0;
    this.drive = 0;
    this.result = null;
    this.swings = 0;
    this.towerHold = 0;
    this.brokenTotal = 0;
    this.sfx.length = 0;
    this.message = '';
  }

  costOf(toolId) {
    const tool = TOOLS.find((t) => t.id === toolId);
    return tool ? tool.cost : 0;
  }

  canAfford(toolId) {
    return this.spent + this.costOf(toolId) <= this.budget;
  }

  /** Find an existing joint near (x,y) to snap a new beam onto. */
  jointNear(x, y, maxDist = 16) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.phys.points) {
      if (p.radius > 0) continue; // balls are not joints
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  /** A point planted on the ground holds still, like a fence post. */
  groundPin(x, y) {
    if (y > GROUND_Y - 12 && y < GROUND_Y + 12 && (x < GAP.left + 12 || x > GAP.right - 12)) return true;
    return false;
  }

  /** Budget price of a material: beams are wood, planks are steel. */
  materialCost(material) {
    return material === 'steel' ? this.costOf('plank') : this.costOf('beam');
  }

  placeBeam(x1, y1, x2, y2, material) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 24 || len > 320) { this.say(len < 24 ? 'Too short — drag further' : 'Too long — max 320 px'); return null; }
    if (this.spent + this.materialCost(material) > this.budget) { this.say('Not enough budget!'); this.sfx.push({ type: 'deny', x: x1, y: y1, power: 0.5 }); return null; }
    const a = this.jointNear(x1, y1) || new Point(snap(x1), snap(y1));
    const b = this.jointNear(x2, y2) || new Point(snap(x2), snap(y2));
    if (a === b) return null;
    if (!this.phys.points.includes(a)) { if (this.groundPin(a.x, a.y)) a.pinned = true; this.phys.addPoint(a); }
    if (!this.phys.points.includes(b)) { if (this.groundPin(b.x, b.y)) b.pinned = true; this.phys.addPoint(b); }
    const part = makeBeam(this.phys, a.x, a.y, b.x, b.y, material);
    // Reuse the shared joints instead of the fresh points makeBeam made.
    this.phys.points.splice(this.phys.points.indexOf(part.points[0]), 1);
    this.phys.points.splice(this.phys.points.indexOf(part.points[1]), 1);
    part.sticks[0].a = a;
    part.sticks[0].b = b;
    part.points = [a, b];
    part.cost = this.materialCost(material);
    this.commitPart(part);
    return part;
  }

  placeRope(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 30 || len > 400) { this.say(len < 30 ? 'Too short — drag further' : 'Too long — max 400 px'); return null; }
    if (!this.canAfford('rope')) { this.say('Not enough budget!'); return null; }
    const a = this.jointNear(x1, y1) || new Point(snap(x1), snap(y1));
    const b = this.jointNear(x2, y2) || new Point(snap(x2), snap(y2));
    if (a === b) return null;
    if (!this.phys.points.includes(a)) { if (this.groundPin(a.x, a.y)) a.pinned = true; this.phys.addPoint(a); }
    if (!this.phys.points.includes(b)) { if (this.groundPin(b.x, b.y)) b.pinned = true; this.phys.addPoint(b); }
    const part = makeRope(this.phys, a.x, a.y, b.x, b.y);
    // Re-anchor the rope ends onto the shared joints.
    const first = part.points[0];
    const last = part.points[part.points.length - 1];
    this.phys.points.splice(this.phys.points.indexOf(first), 1);
    this.phys.points.splice(this.phys.points.indexOf(last), 1);
    part.sticks[0].a = a;
    part.sticks[part.sticks.length - 1].b = b;
    part.points[0] = a;
    part.points[part.points.length - 1] = b;
    part.cost = this.costOf('rope');
    this.commitPart(part);
    return part;
  }

  placeAt(toolId, x, y) {
    if (!this.canAfford(toolId)) { this.say('Not enough budget!'); this.sfx.push({ type: 'deny', x, y, power: 0.5 }); return null; }
    let part = null;
    if (toolId === 'wheel') {
      const joint = this.jointNear(x, y, 26);
      if (!joint) { this.say('Bolt a wheel onto a joint'); return null; }
      part = makeWheel(this.phys, joint.x, joint.y, 18, joint);
      part.cost = this.costOf('wheel');
    } else if (toolId === 'balloon') {
      const joint = this.jointNear(x, y, 26);
      if (!joint) { this.say('Tie a balloon onto a joint'); return null; }
      part = makeBalloon(this.phys, joint.x, joint.y, joint);
      this.balloons.push(part);
      part.cost = this.costOf('balloon');
    } else if (toolId === 'rocket') {
      const joint = this.jointNear(x, y, 26);
      if (!joint) { this.say('Strap a rocket onto a joint'); return null; }
      const angle = -Math.PI / 2 + (this.rng() - 0.5) * 0.4;
      part = makeRocket(this.phys, joint.x + 18, joint.y, angle, joint);
      this.rockets.push(part);
      part.cost = this.costOf('rocket');
    } else if (toolId === 'ball') {
      part = makeBall(this.phys, snap(x), snap(y));
      part.cost = this.costOf('ball');
    } else if (toolId === 'anchor') {
      const joint = this.jointNear(x, y, 26);
      if (!joint) { this.say('Anchor needs a joint to pin'); return null; }
      joint.pinned = true;
      part = { kind: 'anchor', points: [joint], sticks: [], cost: 0 };
    } else {
      return null;
    }
    this.commitPart(part);
    return part;
  }

  commitPart(part) {
    this.parts.push(part);
    this.undoStack.push(part);
    this.spent += part.cost || 0;
    this.sfx.push({ type: 'place', x: part.points[0]?.x ?? 0, y: part.points[0]?.y ?? 0, power: 0.4 });
  }

  eraseAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const part of this.parts) {
      for (const s of part.sticks) {
        const mx = (s.a.x + s.b.x) / 2;
        const my = (s.a.y + s.b.y) / 2;
        const d = Math.hypot(mx - x, my - y);
        if (d < bestD) { best = part; bestD = d; }
      }
      for (const p of part.points) {
        if (p.radius > 0 && Math.hypot(p.x - x, p.y - y) < p.radius + 8) { best = part; bestD = 0; }
      }
    }
    if (!best) return false;
    this.removePart(best);
    return true;
  }

  removePart(part) {
    this.parts = this.parts.filter((p) => p !== part);
    this.undoStack = this.undoStack.filter((p) => p !== part);
    this.rockets = this.rockets.filter((r) => r !== part);
    this.balloons = this.balloons.filter((b) => b !== part);
    for (const s of part.sticks) s.broken = true;
    this.phys.sticks = this.phys.sticks.filter((s) => !s.broken);
    for (const p of part.points) {
      const used = this.phys.sticks.some((s) => s.a === p || s.b === p);
      if (!used && p !== this.cart?.rear && p !== this.cart?.front && p !== this.cart?.driver) {
        this.phys.points = this.phys.points.filter((q) => q !== p);
      }
    }
    this.spent = Math.max(0, this.spent - (part.cost || 0));
    this.particles.dust(part.points[0]?.x ?? 0, part.points[0]?.y ?? 0, 8);
  }

  undo() {
    const part = this.undoStack.pop();
    if (!part) { this.say('Nothing to undo'); return; }
    this.removePart(part);
  }

  clearAll() {
    while (this.undoStack.length > 0) this.removePart(this.undoStack.pop());
    this.cart = null;
    this.wreck = null;
    this.rockets = [];
    this.balloons = [];
    this.result = null;
    this.swings = 0;
    this.towerHold = 0;
  }

  /** Start a test run: cart for the gap, swings for the wreck, timer for the tower. */
  startTest() {
    if (this.result) this.result = null;
    this.mode = 'test';
    this.testTime = 0;
    if (this.challenge.id === 'gap' && !this.cart) {
      this.cart = makeCart(this.phys, 120, GROUND_Y - 2 * CART.wheelRadius);
      this.parts.push(this.cart);
      this.say('Drive with A / D — reach the far bank!');
    } else if (this.challenge.id === 'wreck' && !this.wreck) {
      this.wreck = makeWreckingBall(this.phys, 1060, 120, 1240, 210);
      this.parts.push(this.wreck);
      this.swingBall();
      this.say('Wrecking ball incoming — hold the fort!');
    } else if (this.challenge.id === 'wreck' && this.wreck) {
      this.swingBall();
    } else if (this.challenge.id === 'tower') {
      this.say('Hold the tower above the line for 10 s!');
    }
    this.sfx.push({ type: 'go', x: 640, y: 300, power: 0.6 });
  }

  swingBall() {
    if (!this.wreck || this.swings >= 3) return;
    this.swings++;
    const ball = this.wreck.ball;
    const crane = this.wreck.crane;
    // A gentle shove along the swing's tangent (down-left), then gravity
    // does the rest — a hard shove would whip the light chain apart.
    const dx = ball.x - crane.x;
    const dy = ball.y - crane.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = -dy / len;
    const ty = dx / len;
    const push = 8;
    ball.px = ball.x - tx * push;
    ball.py = ball.y - ty * push;
    this.sfx.push({ type: 'swing', x: ball.x, y: ball.y, power: 0.5 });
  }

  stopTest() {
    this.mode = 'build';
    this.drive = 0;
    this.rocketHeld = false;
    for (const r of this.rockets) r.lit = false;
  }

  say(text) {
    this.message = text;
    this.messageTimer = 2.5;
  }

  step(dt) {
    this.time += dt;
    if (this.mode === 'test') this.testTime += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;

    // Drive the cart, up to a sane top speed so it does not bounce apart.
    if (this.cart && this.drive !== 0) {
      const hub = this.cart.wheels[0].hub;
      const speed = Math.hypot(hub.x - hub.px, hub.y - hub.py) * 60;
      if (speed < 320) {
        for (const w of this.cart.wheels) this.phys.driveSpinner(w.spinner, this.drive);
      }
    }
    // Rockets burn while Space is held.
    for (const r of this.rockets) {
      r.lit = this.rocketHeld && this.mode === 'test';
      if (r.lit) {
        const tx = Math.cos(r.angle) * r.thrust;
        const ty = Math.sin(r.angle) * r.thrust;
        r.body.thrustX = tx;
        r.body.thrustY = ty;
        r.anchor.thrustX = tx * 0.4;
        r.anchor.thrustY = ty * 0.4;
        if (this.rng() < 0.6) this.particles.smoke(r.body.x - Math.cos(r.angle) * 12, r.body.y - Math.sin(r.angle) * 12, 1);
      } else {
        r.body.thrustX = 0; r.body.thrustY = 0;
        r.anchor.thrustX = 0; r.anchor.thrustY = 0;
      }
    }
    // Water: drag + splash in the river gap.
    for (const p of this.phys.points) {
      if (p.pinned) continue;
      if (p.x > GAP.left && p.x < GAP.right && p.y > WATER_Y) {
        const vx = p.x - p.px;
        const vy = p.y - p.py;
        p.px = p.x - vx * 0.86;
        p.py = p.y - vy * 0.86;
        if (vy > 4 && !p.wet) {
          p.wet = true;
          this.particles.dust(p.x, WATER_Y, 10);
          this.sfx.push({ type: 'splash', x: p.x, y: WATER_Y, power: 0.6 });
        }
        if (p.y > 668) { p.y = 668; p.py = p.y; }
      } else if (p.y < WATER_Y - 4) {
        p.wet = false;
      }
    }

    this.phys.step(dt);
    this.brokenTotal += this.phys.broken.length;
    // Hard frame clamp: nothing ever leaves the scene, however hard it is hit.
    for (const p of this.phys.points) {
      if (p.pinned) continue;
      if (p.x < 4) { p.x = 4; p.px = p.x; }
      if (p.x > WORLD.width - 4) { p.x = WORLD.width - 4; p.px = p.x; }
      if (p.y < -400) { p.y = -400; p.py = p.y; }
      if (p.y > 760) { p.y = 760; p.py = p.y; }
    }

    // Breaks become splinters + sound.
    for (const s of this.phys.broken) {
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (s.material === 'wood') this.particles.splinters(mx, my, 12);
      else if (s.material === 'steel') this.particles.sparks(mx, my, 10);
      else this.particles.dust(mx, my, 6);
      this.sfx.push({ type: 'snap', x: mx, y: my, power: 0.8 });
    }
    for (const hit of this.phys.impacts) {
      if (hit.power > 0.45) {
        this.particles.dust(hit.x, hit.y, 4);
        this.sfx.push({ type: 'thud', x: hit.x, y: hit.y, power: hit.power });
      }
    }
    this.particles.update(dt);
    this.checkGoals(dt);
  }

  highestBuiltY() {
    let top = Infinity;
    for (const part of this.parts) {
      if (part.kind === 'cart' || part.kind === 'wreck' || part.kind === 'anchor') continue;
      for (const p of part.points) if (!p.pinned && p.y < top) top = p.y;
    }
    return top;
  }

  standingBeams() {
    let n = 0;
    for (const part of this.parts) {
      if (part.kind === 'beam' || part.kind === 'plank') n += part.sticks.filter((s) => !s.broken).length;
    }
    return n;
  }

  checkGoals(dt) {
    if (this.result || this.mode !== 'test') return;
    if (this.challenge.id === 'gap' && this.cart) {
      const c = this.cart;
      // The chassis never touches the ground itself; crossed means the
      // cart's front is past the gap and still up on the far bank.
      const crossed = c.front.x > GAP.right + 10 && c.front.y < GROUND_Y + 40;
      const drowned = c.front.y > WATER_Y + 30 || c.rear.y > WATER_Y + 30;
      if (crossed) {
        const left = this.budget - this.spent;
        const stars = left >= 50 ? 3 : left >= 25 ? 2 : 1;
        this.finish(true, stars, `GAP CROSSED!  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
        this.particles.confetti(c.front.x, c.front.y - 40, 60);
      } else if (drowned) {
        this.finish(false, 0, 'The cart sank! Rebuild the bridge and try again.');
      } else if (this.testTime > 30) {
        this.finish(false, 0, 'Out of time — the cart never made it across.');
      }
    }
    if (this.challenge.id === 'tower') {
      const top = this.highestBuiltY();
      if (top < GROUND_Y - this.challenge.targetHeight + 4) {
        this.towerHold += dt;
        if (this.towerHold > 10) {
          this.finish(true, 3, 'SKY TOWER! It stood tall for 10 seconds. ★★★');
          this.particles.confetti(640, 200, 60);
        }
      } else {
        this.towerHold = Math.max(0, this.towerHold - dt * 2);
      }
      if (this.testTime > 40) this.finish(false, 0, 'The tower never reached the line.');
    }
    if (this.challenge.id === 'wreck' && this.wreck) {
      // After the third swing, give the dust 5 s to settle, then judge.
      if (this.swings >= 3 && this.testTime > 12) {
        const standing = this.standingBeams();
        if (standing >= 6) {
          this.finish(true, standing >= 12 ? 3 : 2, `FORT SURVIVED! ${standing} beams still standing. ${'★'.repeat(standing >= 12 ? 3 : 2)}`);
          this.particles.confetti(640, 200, 60);
        } else {
          this.finish(false, 0, `The fort fell — only ${standing} beams left. Build sturdier!`);
        }
      }
    }
  }

  finish(win, stars, text) {
    this.result = { win, stars, text };
    this.resultTimer = 0;
    this.sfx.push({ type: win ? 'win' : 'lose', x: 640, y: 300, power: 1 });
  }
}
