// Tumbleworks — part factories: every thing a player can build is made here
// from physics points + sticks, and tagged so the world can count, price and
// remove it. A "part" is a small group of points/sticks with one job.

import { Point, Stick } from './physics.js';
import { CART, WRECKING_BALL_RADIUS, BALLOON_LIFT, ROCKET_THRUST } from './config.js';

let nextGroup = 1;
function newGroup() { return nextGroup++; }

export function snap(v, grid = 10) {
  return Math.round(v / grid) * grid;
}

/** A beam/plank/rope between two points. Returns the part record. */
export function makeBeam(phys, x1, y1, x2, y2, material) {
  const a = new Point(x1, y1);
  const b = new Point(x2, y2);
  phys.addPoint(a);
  phys.addPoint(b);
  const stick = new Stick(a, b, { material });
  phys.addStick(stick);
  return { kind: material, points: [a, b], sticks: [stick] };
}

/** A rope: a chain of short sticks that sags. */
export function makeRope(phys, x1, y1, x2, y2) {
  const segments = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26));
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Start with a little sag so the rope hangs, it does not snap taut.
    const sag = Math.sin(t * Math.PI) * 14;
    const p = new Point(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag);
    phys.addPoint(p);
    points.push(p);
  }
  const sticks = [];
  for (let i = 0; i < segments; i++) {
    const s = new Stick(points[i], points[i + 1], { material: 'rope' });
    phys.addStick(s);
    sticks.push(s);
  }
  return { kind: 'rope', points, sticks };
}

/** A spoked wheel that can be bolted to a beam end. Pass an existing joint
 *  as `hubPoint` to bolt the wheel straight onto it. Returns part + spinner. */
export function makeWheel(phys, x, y, radius = 18, hubPoint = null, group = 0) {
  const hub = hubPoint || new Point(x, y, { mass: 0.6, group });
  if (!hubPoint) phys.addPoint(hub);
  const rim = [];
  const sticks = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new Point(x + Math.cos(a) * radius, y + Math.sin(a) * radius, { radius: 4, mass: 0.4, group });
    phys.addPoint(p);
    rim.push(p);
    sticks.push(phys.addStick(new Stick(hub, p, { material: 'steel', breakStrain: 0.3, width: 4, group })));
  }
  for (let i = 0; i < 6; i++) {
    sticks.push(phys.addStick(new Stick(rim[i], rim[(i + 1) % 6], { material: 'steel', breakStrain: 0.3, width: 4, group })));
  }
  const spinner = { hub, rim, speed: 220 };
  phys.spinners.push(spinner);
  return { kind: 'wheel', points: [hub, ...rim], sticks, spinner, radius, hub };
}

/** A balloon: lifts whatever point it is tied to. */
export function makeBalloon(phys, x, y, tieTo) {
  const top = new Point(x, y - 46, { mass: 0.4 });
  top.lift = BALLOON_LIFT;
  phys.addPoint(top);
  const sticks = [phys.addStick(new Stick(top, tieTo, { material: 'rope', rest: 46, breakStrain: 0.4, width: 2 }))];
  return { kind: 'balloon', points: [top], sticks, top, tieTo };
}

/** A rocket: pushes its anchor point along its angle while lit. */
export function makeRocket(phys, x, y, angle, anchor) {
  const body = new Point(x, y, { mass: 0.6 });
  phys.addPoint(body);
  const stick = phys.addStick(new Stick(body, anchor, { material: 'steel', rest: 26, breakStrain: 0.3, width: 5 }));
  const rocket = { kind: 'rocket', points: [body], sticks: [stick], body, anchor, angle, lit: false, thrust: ROCKET_THRUST };
  return rocket;
}

/** A heavy iron ball, free to roll and smash. */
export function makeBall(phys, x, y, radius = 20) {
  const p = new Point(x, y, { radius, mass: 3 });
  phys.addPoint(p);
  return { kind: 'ball', points: [p], sticks: [], ball: p, radius };
}

/** The cart: a chassis on two motor wheels, with a driver. Drives with A/D. */
export function makeCart(phys, x, y) {
  const group = newGroup();
  const rear = new Point(x - CART.chassisLength / 2, y, { mass: 0.6, group });
  const front = new Point(x + CART.chassisLength / 2, y, { mass: 0.6, group });
  phys.addPoint(rear);
  phys.addPoint(front);
  const sticks = [phys.addStick(new Stick(rear, front, { material: 'steel', breakStrain: 0.25, width: 8, group }))];
  const wheels = [makeWheel(phys, x - 22, y + CART.wheelRadius, CART.wheelRadius, null, group), makeWheel(phys, x + 22, y + CART.wheelRadius, CART.wheelRadius, null, group)];
  for (const w of wheels) {
    sticks.push(phys.addStick(new Stick(rear, w.hub, { material: 'steel', breakStrain: 0.25, width: 5, group })));
    sticks.push(phys.addStick(new Stick(front, w.hub, { material: 'steel', breakStrain: 0.25, width: 5, group })));
  }
  const driver = new Point(x, y - 18, { mass: 0.5, group });
  phys.addPoint(driver);
  sticks.push(phys.addStick(new Stick(rear, driver, { material: 'steel', breakStrain: 0.25, width: 4, group })));
  sticks.push(phys.addStick(new Stick(front, driver, { material: 'steel', breakStrain: 0.25, width: 4, group })));
  const points = [rear, front, driver, ...wheels.flatMap((w) => w.points)];
  const cart = { kind: 'cart', points, sticks, wheels, rear, front, driver, x0: x, group };
  return cart;
}

/** A wrecking ball on a rope from a crane point high above the scene. */
export function makeWreckingBall(phys, craneX, craneY, ballX, ballY) {
  const group = newGroup();
  const crane = new Point(craneX, craneY, { pinned: true, group });
  phys.addPoint(crane);
  const ball = new Point(ballX, ballY, { radius: WRECKING_BALL_RADIUS, mass: 10, group });
  phys.addPoint(ball);
  // Rope chain from the crane down to the ball, with a little sag at rest.
  // Heavier links than a plain rope, so a heavy ball cannot whip it apart.
  const segments = 8;
  const chain = [crane];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const p = new Point(craneX + (ballX - craneX) * t, craneY + (ballY - craneY) * t + Math.sin(t * Math.PI) * 10, { mass: 2, group });
    phys.addPoint(p);
    chain.push(p);
  }
  chain.push(ball);
  const sticks = [];
  for (let i = 0; i < chain.length - 1; i++) {
    sticks.push(phys.addStick(new Stick(chain[i], chain[i + 1], { material: 'rope', breakStrain: 0.9, width: 3, group })));
  }
  return { kind: 'wreck', points: chain, sticks, ball, crane, group };
}

/** Pin a joint to the world (an anchor). Returns the pinned point. */
export function makeAnchor(phys, x, y) {
  const p = new Point(x, y, { pinned: true });
  phys.addPoint(p);
  return { kind: 'anchor', points: [p], sticks: [], anchor: p };
}
