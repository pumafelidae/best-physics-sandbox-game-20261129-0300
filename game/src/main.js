// Tumbleworks — boot + game loop. In normal play this runs the fixed-step
// loop and wires input to sound; with ?shot=<scene> it stages one
// deterministic scene and draws a single frame for the screenshot maker.

import { World } from './world.js';
import { Input } from './input.js';
import { drawWorld } from './render.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { WORLD } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261129);
const shot = params.get('shot');

const world = new World(seed);
const input = new Input(world, canvas);
const sounds = new SoundBank();
input.onFirstGesture = () => sounds.ensure();
input.attach();

window.__tumbleworks = { world, input };

// Staged screenshot mode: build the scene, draw once, stop.
if (shot) {
  const staged = stageShot(shot, world);
  if (staged && staged.tool) input.tool = staged.tool;
  const time = 4.2; // fixed clock so clouds, water and flames never vary
  drawWorld(ctx, world, input, time);
  document.title = `Tumbleworks — shot ${shot}`;
  window.__shotDone = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= WORLD.step) {
      world.step(WORLD.step);
      acc -= WORLD.step;
    }
    sounds.drain(world.sfx);
    drawWorld(ctx, world, input, world.time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
