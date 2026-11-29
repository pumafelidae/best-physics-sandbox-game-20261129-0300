// Tumbleworks — the physics core: verlet points, breakable sticks, balls,
// ground segments, motors, lift and thrust. No DOM here, so Node can run it
// headless for tests. Everything the game builds is points + sticks.

import { WORLD } from './config.js';

let nextId = 1;

/** One verlet point. `radius` > 0 makes it a solid ball; 0 is a bare joint. */
export class Point {
  constructor(x, y, opts = {}) {
    this.id = nextId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.pinned = !!opts.pinned;
    this.radius = opts.radius || 0;
    this.mass = opts.mass || 1;
    this.group = opts.group || 0; // parts of one assembly never collide with each other
    this.lift = 0; // extra upward accel (balloons), px/s^2
    this.thrustX = 0; // rocket accel, px/s^2
    this.thrustY = 0;
    this.grounded = false;
  }
  velocityX() { return this.x - this.px; }
  velocityY() { return this.y - this.py; }
}

/** A distance constraint between two points. Breaks past its strain limit. */
export class Stick {
  constructor(a, b, opts = {}) {
    this.id = nextId++;
    this.a = a;
    this.b = b;
    this.rest = opts.rest ?? Math.hypot(a.x - b.x, a.y - b.y);
    this.material = opts.material || 'wood'; // wood | steel | rope
    this.breakStrain = opts.breakStrain ?? (this.material === 'rope' ? 0.6 : this.material === 'steel' ? 0.2 : 0.16);
    this.width = opts.width ?? (this.material === 'rope' ? 3 : this.material === 'steel' ? 7 : 9);
    this.broken = false;
    this.stress = 0; // 0..1, for the red glow in the renderer
    this.group = opts.group || 0; // same-assembly sticks never collide with their balls
  }
  length() { return Math.hypot(this.a.x - this.b.x, this.a.y - this.b.y); }
  strain() { return Math.abs(this.length() - this.rest) / this.rest; }
}

export class Physics {
  constructor() {
    this.points = [];
    this.sticks = [];
    this.ground = []; // {x1,y1,x2,y2} segments, solid from above
    this.spinners = []; // {hub, rim:[Point], speed} motorised wheels
    this.broken = []; // sticks broken on the last step
    this.impacts = []; // {x,y,power} hard hits on the last step, for sound/dust
    this.kicks = []; // {p, vx, vy} impact velocities, applied after solving
    this.kicked = new Set(); // stick ids already kicked this step
  }

  addPoint(p) { this.points.push(p); return p; }
  addStick(s) { this.sticks.push(s); return s; }
  addGround(x1, y1, x2, y2) { this.ground.push({ x1, y1, x2, y2 }); return this.ground[this.ground.length - 1]; }

  /** Spin a wheel: rim points get a tangential push around the hub. */
  driveSpinner(spinner, dir) {
    const { hub, rim, speed } = spinner;
    for (const p of rim) {
      const dx = p.x - hub.x;
      const dy = p.y - hub.y;
      const len = Math.hypot(dx, dy) || 1;
      const tx = -dy / len;
      const ty = dx / len;
      const push = speed * dir * WORLD.step;
      p.px -= tx * push;
      p.py -= ty * push;
    }
  }

  step(dt) {
    this.broken.length = 0;
    this.impacts.length = 0;
    this.kicks.length = 0;
    this.kicked.clear();
    const g = WORLD.gravity * dt * dt;
    // 1. Integrate: verlet with per-point lift / thrust.
    for (const p of this.points) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      let vx = (p.x - p.px) * WORLD.damping;
      let vy = (p.y - p.py) * WORLD.damping;
      // Terminal velocity: nothing outruns the frame, however chaotic it gets.
      const maxV = 24;
      vx = Math.max(-maxV, Math.min(maxV, vx));
      vy = Math.max(-maxV, Math.min(maxV, vy));
      p.px = p.x;
      p.py = p.y;
      p.x += vx + p.thrustX * dt * dt;
      p.y += vy + (g - p.lift * dt * dt) + p.thrustY * dt * dt;
      p.grounded = false;
    }
    // 2. Solve constraints, several passes so towers hold together.
    for (let iter = 0; iter < WORLD.iterations; iter++) {
      this.solveSticks();
      this.solveGround();
      this.solveBalls();
    }
    // 2b. Impact kicks, applied AFTER solving so the same step's own
    // iterations cannot swallow them: a hit joint keeps its shove and the
    // sticks tied to it stretch over the next steps until they snap.
    for (const k of this.kicks) {
      if (k.p.pinned) continue;
      k.p.px -= k.vx;
      k.p.py -= k.vy;
    }
    // 3. Break over-strained sticks; a break is an event the game can hear.
    for (const s of this.sticks) {
      if (s.broken) continue;
      const strain = s.strain();
      s.stress = Math.min(1, strain / s.breakStrain);
      if (strain > s.breakStrain) {
        s.broken = true;
        this.broken.push(s);
        this.impacts.push({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2, power: 0.7 });
      }
    }
    if (this.broken.length > 0) {
      this.sticks = this.sticks.filter((s) => !s.broken);
    }
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - s.rest) / dist;
      const wa = s.a.pinned ? 0 : 1 / s.a.mass;
      const wb = s.b.pinned ? 0 : 1 / s.b.mass;
      const sum = wa + wb;
      if (sum === 0) continue;
      const offX = dx * diff;
      const offY = dy * diff;
      if (!s.a.pinned) { s.a.x += offX * (wa / sum); s.a.y += offY * (wa / sum); }
      if (!s.b.pinned) { s.b.x -= offX * (wb / sum); s.b.y -= offY * (wb / sum); }
    }
  }

  solveGround() {
    for (const p of this.points) {
      if (p.pinned) continue;
      const r = p.radius || 2;
      for (const seg of this.ground) {
        const hit = closestOnSegment(p.x, p.y, seg);
        const dx = p.x - hit.x;
        const dy = p.y - hit.y;
        const dist = Math.hypot(dx, dy);
        if (dist < r) {
          const nx = dist > 0.0001 ? dx / dist : 0;
          const ny = dist > 0.0001 ? dy / dist : -1;
          p.x = hit.x + nx * r;
          p.y = hit.y + ny * r;
          // Friction: kill some tangential velocity when resting on ground.
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            p.px = p.x - (vx - vn * nx) * WORLD.groundFriction - vn * nx * 0.2;
            p.py = p.y - (vy - vn * ny) * WORLD.groundFriction - vn * ny * 0.2;
          }
          p.grounded = true;
          if (vy > 260 * WORLD.step) this.impacts.push({ x: p.x, y: p.y, power: Math.min(1, vy / (500 * WORLD.step)) });
        }
      }
    }
  }

  solveBalls() {
    const balls = this.points.filter((p) => p.radius > 0);
    // Ball vs ball.
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        if (a.group !== 0 && a.group === b.group) continue; // same assembly
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const min = a.radius + b.radius;
        if (dist < min) {
          const push = (min - dist) / dist / 2;
          const wa = a.pinned ? 0 : 1;
          const wb = b.pinned ? 0 : 1;
          const sum = wa + wb || 1;
          a.x -= dx * push * (wa / sum) * 2;
          a.y -= dy * push * (wa / sum) * 2;
          b.x += dx * push * (wb / sum) * 2;
          b.y += dy * push * (wb / sum) * 2;
        }
      }
    }
    // Ball vs stick: a heavy ball resting on a beam pushes the beam down.
    // A fast ball also KICKS the stick's joints: without that momentum the
    // impact is perfectly plastic and a wrecking ball just leans on a tower.
    for (const ball of balls) {
      const bvx = ball.x - ball.px;
      const bvy = ball.y - ball.py;
      for (const s of this.sticks) {
        if (s.broken) continue;
        if (ball.group !== 0 && ball.group === s.group) continue; // own assembly
        if (s.a === ball || s.b === ball) continue; // its own joint
        const hit = closestOnSegment(ball.x, ball.y, { x1: s.a.x, y1: s.a.y, x2: s.b.x, y2: s.b.y });
        const dx = ball.x - hit.x;
        const dy = ball.y - hit.y;
        const dist = Math.hypot(dx, dy);
        if (dist < ball.radius + 2 && dist > 0.0001) {
          const push = (ball.radius + 2 - dist) / dist;
          const nx = dx * push;
          const ny = dy * push;
          if (!ball.pinned) { ball.x += nx * 0.5; ball.y += ny * 0.5; }
          const wa = s.a.pinned ? 0 : 0.45;
          const wb = s.b.pinned ? 0 : 0.45;
          if (wa) { s.a.x -= nx * wa; s.a.y -= ny * wa; }
          if (wb) { s.b.x -= nx * wb; s.b.y -= ny * wb; }
          // Momentum: record ONE shove per stick per step for the joints,
          // away from the ball, plus a small rebound for the ball itself.
          // (Applied after solving — inside the loop the iterations would
          // swallow it in the same step.)
          const nxn = dx / dist;
          const nyn = dy / dist;
          const vn = bvx * nxn + bvy * nyn; // < 0 while closing in
          if (vn < -1 && !this.kicked.has(s.id)) {
            this.kicked.add(s.id);
            const shove = -vn * 0.5;
            if (wa) this.kicks.push({ p: s.a, vx: -nxn * shove, vy: -nyn * shove });
            if (wb) this.kicks.push({ p: s.b, vx: -nxn * shove, vy: -nyn * shove });
            if (!ball.pinned) this.kicks.push({ p: ball, vx: -nxn * vn * 0.15, vy: -nyn * vn * 0.15 });
          }
        }
      }
    }
  }
}

export function closestOnSegment(px, py, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - seg.x1) * dx + (py - seg.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: seg.x1 + dx * t, y: seg.y1 + dy * t, t };
}
