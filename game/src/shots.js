// Tumbleworks — staged screenshot scenes. Each one builds a real scene with
// the game's own part factories, then plays the real physics forward a fixed
// number of steps (or until a condition is met), so every screenshot is a true
// render of the game and the same seed always gives the same frame.
// ?shot=build | collapse | flight | result

import { GROUND_Y, GAP } from './config.js';
import { makeCart, makeRocket, makeBalloon } from './parts.js';

const STEP = 1 / 60;

function runSteps(world, n) {
  for (let i = 0; i < n; i++) world.step(STEP);
}

function runUntil(world, done, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    world.step(STEP);
    if (done()) return i;
  }
  return maxSteps;
}

/** A Warren truss bridge across the gap. `complete=false` leaves the last
 *  span open, mid-construction, with a rope dangling from the end.
 *  The deck is the TOP chord and the truss hangs below it, so a cart can
 *  roll the deck without climbing over any diagonal. */
function buildTruss(world, complete) {
  const deck = [];
  for (let x = GAP.left; x <= GAP.right; x += 84) deck.push([x, GROUND_Y]);
  const lower = [];
  for (let x = GAP.left + 42; x < GAP.right; x += 84) lower.push([x, GROUND_Y + 48]);
  const lastDeck = complete ? deck.length : deck.length - 1;
  for (let i = 0; i < lastDeck - 1; i++) {
    world.placeBeam(deck[i][0], deck[i][1], deck[i + 1][0], deck[i + 1][1], 'wood');
  }
  for (let i = 0; i < lower.length; i++) {
    if (!complete && i >= lower.length - 1) break;
    world.placeBeam(lower[i][0], lower[i][1], lower[i + 1]?.[0] ?? GAP.right, lower[i + 1]?.[1] ?? GROUND_Y + 48, 'wood');
  }
  for (let i = 0; i < lower.length; i++) {
    if (!complete && i >= lower.length - 1) break;
    world.placeBeam(deck[i][0], deck[i][1], lower[i][0], lower[i][1], 'wood');
    world.placeBeam(lower[i][0], lower[i][1], deck[i + 1][0], deck[i + 1][1], 'wood');
  }
  if (!complete) {
    const tip = deck[deck.length - 2];
    world.placeRope(tip[0], tip[1], tip[0] + 30, tip[1] + 90);
  }
}

/** A ladder tower: horizontals and verticals only, no diagonals at all.
 *  It stands on its own, but it has no shear strength — one tap from the
 *  wrecking ball racks it and it folds over in about a second. */
function buildLadder(world, x0, levels, width = 70) {
  const w = width;
  const h = 62;
  for (let level = 0; level < levels; level++) {
    const y0 = GROUND_Y - level * h;
    const y1 = y0 - h;
    world.placeBeam(x0, y0, x0 + w, y0, 'wood');
    world.placeBeam(x0, y1, x0 + w, y1, 'wood');
    world.placeBeam(x0, y0, x0, y1, 'wood');
    world.placeBeam(x0 + w, y0, x0 + w, y1, 'wood');
  }
}

/**
 * Stage the named scene into `world` and return the toolbar tool to highlight.
 * The world is reset first; the budget is opened up so staging never starves.
 */
export function stageShot(name, world) {
  world.setChallenge(name === 'collapse' ? 2 : 0);
  if (name === 'build') {
    buildTruss(world, false);
    world.cart = makeCart(world.phys, 170, GROUND_Y - 2 * 16);
    world.parts.push(world.cart);
    runSteps(world, 100);
    return { tool: 'beam' };
  }
  if (name === 'collapse') {
    // A tall, thin ladder tower with no diagonals: the ball racks it and
    // it folds over in about a second. Freeze at ~0.8 s, mid-fold, the
    // ball still swinging through. Plus a spare stack of beams beside it.
    buildLadder(world, 1000, 6, 70);
    world.placeBeam(880, GROUND_Y, 950, GROUND_Y - 60, 'wood');
    world.placeBeam(950, GROUND_Y - 60, 1020, GROUND_Y, 'wood');
    world.startTest();
    runSteps(world, 48);
    return { tool: 'ball' };
  }
  if (name === 'flight') {
    // A launch ramp and a broken bridge stub below for context; the cart
    // itself is staged already airborne, arcing over the gap with its
    // rocket lit and a balloon tugging the rear — then physics runs forward
    // and the frame freezes it mid-flight, in view.
    world.placeBeam(300, GROUND_Y, 430, GROUND_Y - 95, 'steel');
    world.placeBeam(360, GROUND_Y, 430, GROUND_Y - 95, 'wood');
    world.placeBeam(300, GROUND_Y, 360, GROUND_Y, 'steel');
    buildTruss(world, false);
    world.cart = makeCart(world.phys, 540, 350);
    for (const p of world.cart.points) { p.px = p.x - 8; p.py = p.y + 3; }
    world.parts.push(world.cart);
    const rocket = makeRocket(world.phys, world.cart.front.x + 16, world.cart.front.y - 6, -0.55, world.cart.front);
    world.rockets.push(rocket);
    world.parts.push(rocket);
    const balloon = makeBalloon(world.phys, world.cart.rear.x, world.cart.rear.y - 10, world.cart.rear);
    world.balloons.push(balloon);
    world.parts.push(balloon);
    world.mode = 'test';
    world.drive = 1;
    world.rocketHeld = true;
    runUntil(world, () => world.cart.front.x > 640, 60);
    runSteps(world, 6);
    return { tool: 'rocket' };
  }
  // result: a finished bridge, the cart crossing mid-span, banner + confetti.
  buildTruss(world, true);
  world.startTest();
  world.drive = 1;
  runUntil(world, () => !!world.result, 60 * 25);
  runSteps(world, 30);
  return { tool: 'beam' };
}
