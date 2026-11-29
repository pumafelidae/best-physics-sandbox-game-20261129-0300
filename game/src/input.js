// Tumbleworks — keyboard + mouse: toolbar clicks, drag-to-build, wheel zoom,
// right-drag pan, and the drive / test / undo keys. Reports toolbar geometry
// to render.js so the bar it draws and the bar you click are the same bar.

import { TOOLS } from './config.js';

export const TOOLBAR = { height: 64, y: 720 - 64, button: 56, gap: 8, x0: 12 };

export function toolbarButtonRect(index) {
  return {
    x: TOOLBAR.x0 + index * (TOOLBAR.button + TOOLBAR.gap),
    y: TOOLBAR.y + 4,
    w: TOOLBAR.button,
    h: TOOLBAR.height - 8,
  };
}

export function toolbarHit(x, y) {
  if (y < TOOLBAR.y) return -1;
  for (let i = 0; i < TOOLS.length; i++) {
    const r = toolbarButtonRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

export function testButtonRect() {
  return { x: 1280 - 250, y: TOOLBAR.y + 4, w: 110, h: TOOLBAR.height - 8 };
}

export function clearButtonRect() {
  return { x: 1280 - 128, y: TOOLBAR.y + 4, w: 116, h: TOOLBAR.height - 8 };
}

/** The three challenge tabs across the top-right of the screen. */
export function challengeTabRect(index) {
  return { x: 1280 - 372 + index * 122, y: 10, w: 116, h: 32 };
}

export class Input {
  constructor(world, canvas) {
    this.world = world;
    this.canvas = canvas;
    this.tool = 'beam';
    this.dragging = false;
    this.dragStart = null;
    this.dragCurrent = null;
    this.panning = false;
    this.panStart = null;
    this.mouse = { x: 0, y: 0 };
    this.hoverJoint = null;
    this.onFirstGesture = null;
  }

  /** Canvas pixels -> world coordinates, through the camera. */
  toWorld(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = (cx - rect.left) * (1280 / rect.width);
    const sy = (cy - rect.top) * (720 / rect.height);
    const cam = this.world.camera;
    return { x: (sx - 640) / cam.zoom + 640 + cam.x, y: (sy - 360) / cam.zoom + 360 + cam.y };
  }

  attach() {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => this.pointerDown(e));
    cv.addEventListener('pointermove', (e) => this.pointerMove(e));
    cv.addEventListener('pointerup', (e) => this.pointerUp(e));
    cv.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.keyDown(e));
    window.addEventListener('keyup', (e) => this.keyUp(e));
  }

  gesture() {
    if (this.onFirstGesture) { this.onFirstGesture(); this.onFirstGesture = null; }
  }

  pointerDown(e) {
    this.gesture();
    const w = this.toWorld(e.clientX, e.clientY);
    this.mouse = w;
    // Challenge tabs across the top.
    for (let i = 0; i < 3; i++) {
      const tab = challengeTabRect(i);
      if (w.x >= tab.x && w.x <= tab.x + tab.w && w.y >= tab.y && w.y <= tab.y + tab.h) {
        this.world.setChallenge(i);
        return;
      }
    }
    // Toolbar first: it sits on top of the world.
    const hit = toolbarHit(w.x, w.y);
    if (hit >= 0) {
      this.tool = TOOLS[hit].id;
      return;
    }
    const tb = testButtonRect();
    if (w.x >= tb.x && w.x <= tb.x + tb.w && w.y >= tb.y && w.y <= tb.y + tb.h) {
      if (this.world.mode === 'test') this.world.stopTest();
      else this.world.startTest();
      return;
    }
    const cb = clearButtonRect();
    if (w.x >= cb.x && w.x <= cb.x + cb.w && w.y >= cb.y && w.y <= cb.y + cb.h) {
      this.world.clearAll();
      return;
    }
    if (e.button === 2 || e.button === 1) {
      this.panning = true;
      this.panStart = { x: e.clientX, y: e.clientY, camX: this.world.camera.x, camY: this.world.camera.y };
      return;
    }
    if (this.tool === 'erase') {
      this.world.eraseAt(w.x, w.y);
      return;
    }
    if (this.tool === 'select') {
      this.dragging = 'move';
      this.dragStart = w;
      return;
    }
    if (this.tool === 'beam' || this.tool === 'plank' || this.tool === 'rope') {
      this.dragging = 'build';
      this.dragStart = w;
      this.dragCurrent = w;
      return;
    }
    // Click-to-place tools.
    this.world.placeAt(this.tool, w.x, w.y);
  }

  pointerMove(e) {
    const w = this.toWorld(e.clientX, e.clientY);
    this.mouse = w;
    if (this.panning && this.panStart) {
      const cam = this.world.camera;
      cam.x = this.panStart.camX - (e.clientX - this.panStart.x) / cam.zoom;
      cam.y = this.panStart.camY - (e.clientY - this.panStart.y) / cam.zoom;
      return;
    }
    if (this.dragging === 'build') this.dragCurrent = w;
    this.hoverJoint = this.world.jointNear(w.x, w.y, 20);
  }

  pointerUp(e) {
    if (this.panning) { this.panning = false; return; }
    if (this.dragging === 'build' && this.dragStart && this.dragCurrent) {
      const tool = this.tool;
      if (tool === 'rope') this.world.placeRope(this.dragStart.x, this.dragStart.y, this.dragCurrent.x, this.dragCurrent.y);
      else this.world.placeBeam(this.dragStart.x, this.dragStart.y, this.dragCurrent.x, this.dragCurrent.y, tool === 'plank' ? 'steel' : 'wood');
    }
    this.dragging = false;
    this.dragStart = null;
    this.dragCurrent = null;
  }

  wheel(e) {
    e.preventDefault();
    const cam = this.world.camera;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    cam.zoom = Math.max(0.6, Math.min(1.8, cam.zoom * factor));
  }

  keyDown(e) {
    if (e.repeat) return;
    this.gesture();
    const k = e.key.toLowerCase();
    // Shift+1/2/3 switches challenge; plain digits switch tools.
    if (e.shiftKey && (k === '1' || k === '2' || k === '3')) {
      this.world.setChallenge(Number(k) - 1);
      return;
    }
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) { this.tool = tool.id; return; }
    if (k === ' ' ) { e.preventDefault(); this.world.rocketHeld = true; return; }
    if (k === 'arrowleft' || k === 'a') { this.world.drive = -1; return; }
    if (k === 'arrowright' || k === 'd') { this.world.drive = 1; return; }
    if (k === 't' || k === 'enter') {
      if (this.world.mode === 'test') this.world.stopTest();
      else this.world.startTest();
      return;
    }
    if (k === 'z' && (e.ctrlKey || e.metaKey)) { this.world.undo(); return; }
    if (k === 'c') { this.world.clearAll(); return; }
  }

  keyUp(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') this.world.rocketHeld = false;
    if ((k === 'arrowleft' || k === 'a') && this.world.drive === -1) this.world.drive = 0;
    if ((k === 'arrowright' || k === 'd') && this.world.drive === 1) this.world.drive = 0;
  }
}
