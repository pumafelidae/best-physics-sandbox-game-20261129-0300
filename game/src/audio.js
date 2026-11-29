// Tumbleworks — all sound is synthesised with WebAudio: no audio files,
// no network. Created lazily on the first user gesture; silent in ?shot mode.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  /** Play every queued world event, then clear the queue. */
  drain(queue) {
    if (!this.enabled || queue.length === 0) { queue.length = 0; return; }
    this.ensure();
    if (!this.ctx) { queue.length = 0; return; }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    for (const e of queue) this.play(e.type, e.power || 0.5);
    queue.length = 0;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, gain, lowpass) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  play(type, power) {
    const p = Math.min(1, power);
    switch (type) {
      case 'snap': // wood cracking
        this.noise(0.12, 0.25 * p, 1800);
        this.tone(180, 0.1, 'square', 0.08 * p, 60);
        break;
      case 'thud':
        this.tone(90, 0.14, 'sine', 0.3 * p, 45);
        this.noise(0.08, 0.12 * p, 500);
        break;
      case 'place':
        this.tone(520, 0.06, 'triangle', 0.12, 660);
        break;
      case 'deny':
        this.tone(160, 0.16, 'square', 0.1, 110);
        break;
      case 'splash':
        this.noise(0.25, 0.2 * p, 900);
        break;
      case 'swing':
        this.noise(0.3, 0.08, 600);
        break;
      case 'go':
        this.tone(440, 0.09, 'triangle', 0.14, 440);
        this.tone(660, 0.14, 'triangle', 0.14, 660);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.16), i * 110));
        break;
      case 'lose':
        this.tone(300, 0.4, 'sawtooth', 0.08, 120);
        break;
      default:
        break;
    }
  }
}
