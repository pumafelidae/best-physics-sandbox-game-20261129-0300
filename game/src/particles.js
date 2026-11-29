// Tumbleworks — particles: dust, splinters, sparks, smoke and confetti.
// Pure data + update; render.js draws them. Seeded so staged scenes repeat.

import { makeRng } from './random.js';

export class Particles {
  constructor() {
    this.list = [];
    this.rng = makeRng(20261129);
  }

  burst(x, y, opts = {}) {
    const count = opts.count || 14;
    const colors = opts.colors || ['#d9c9a8', '#c89a5e', '#8a5a28'];
    const speed = opts.speed || 160;
    const size = opts.size || 4;
    const life = opts.life || 0.9;
    const gravity = opts.gravity ?? 500;
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.3 + this.rng() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        life: life * (0.5 + this.rng() * 0.5),
        age: 0,
        size: size * (0.6 + this.rng() * 0.8),
        color: colors[Math.floor(this.rng() * colors.length)],
        gravity,
        spin: (this.rng() - 0.5) * 12,
        angle: this.rng() * Math.PI,
      });
    }
  }

  dust(x, y, count = 6) {
    this.burst(x, y, { count, colors: ['#d9c9a8', '#e8dcc0'], speed: 60, size: 5, life: 1.2, gravity: 60 });
  }

  splinters(x, y, count = 12) {
    this.burst(x, y, { count, colors: ['#c89a5e', '#8a5a28', '#d29a5b'], speed: 220, size: 5, life: 1.1, gravity: 900 });
  }

  sparks(x, y, count = 10) {
    this.burst(x, y, { count, colors: ['#ffd94d', '#ff7b2f', '#fff3b0'], speed: 320, size: 3, life: 0.5, gravity: 300 });
  }

  smoke(x, y, count = 5) {
    this.burst(x, y, { count, colors: ['#c9c9cf', '#a9a9b2'], speed: 40, size: 8, life: 1.6, gravity: -60 });
  }

  confetti(x, y, count = 40) {
    this.burst(x, y, { count, colors: ['#e84a5f', '#ff9f43', '#3da35d', '#3f9fd8', '#ffc93c'], speed: 260, size: 5, life: 1.8, gravity: 420 });
  }

  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99;
      p.angle += p.spin * dt;
      if (p.y > 700) { p.y = 700; p.vy *= -0.3; }
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }
}
