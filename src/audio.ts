import type { Save } from "./data";
export class Sound {
  ctx?: AudioContext;
  engine?: OscillatorNode;
  motor?: GainNode;
  noise?: GainNode;
  filter?: BiquadFilterNode;
  nextCall = 0;
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    let c = (this.ctx = new AudioContext());
    let o = (this.engine = c.createOscillator()),
      g = (this.motor = c.createGain());
    g.gain.value = 0;
    o.type = "triangle";
    o.connect(g).connect(c.destination);
    o.start();
    let b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    let data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    let source = c.createBufferSource();
    source.buffer = b;
    source.loop = true;
    let filter = (this.filter = c.createBiquadFilter());
    filter.frequency.value = 1300;
    this.noise = c.createGain();
    this.noise.gain.value = 0;
    source.connect(filter).connect(this.noise).connect(c.destination);
    source.start();
  }
  tone(p: Save, f = 340) {
    if (!this.ctx || p.mute) return;
    let c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.value = f;
    o.type = "triangle";
    g.gain.value = p.master * 0.5;
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.45);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.5);
  }
  update(
    p: Save,
    s: number,
    play: boolean,
    region = 0,
    water = 0,
    surface = "dry",
  ) {
    if (!this.ctx) return;
    let t = this.ctx.currentTime,
      m = play && !p.mute ? p.master : 0;
    this.filter!.frequency.setTargetAtTime(
      [1350, 1700, 620, 870, 2250, 1040][region] + water * 1250,
      t,
      0.28,
    );
    if (m && p.ambient && t > this.nextCall) {
      this.nextCall = t + 4 + Math.random() * 6;
      const night = p.hour < 6 || p.hour > 19;
      const pitch = night ? 3600 : [1820, 2160, 510, 1070, 2580, 810][region];
      for (let n = 0; n < (night ? 5 : 2); n++) {
        const osc = this.ctx.createOscillator(),
          gain = this.ctx.createGain(),
          at = t + n * 0.16;
        osc.frequency.setValueAtTime(pitch + n * 48, at);
        osc.frequency.exponentialRampToValueAtTime(
          pitch * (night ? 1.07 : 1.47),
          at + 0.096,
        );
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.045 * m * p.ambient, at + 0.018);
        gain.gain.linearRampToValueAtTime(0, at + 0.115);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(at);
        osc.stop(at + 0.12);
      }
    }
    this.engine!.frequency.setTargetAtTime(
      [51, 109, 82, 44, 70, 92, 34, 39][p.car] *
        (1 + s * 0.063 + (s % 9) * 0.093),
      t,
      0.08,
    );
    this.motor!.gain.setTargetAtTime(m * p.motor * (0.15 + s * 0.009), t, 0.08);
    this.noise!.gain.setTargetAtTime(
      m *
        p.ambient *
        (0.04 * p.wind +
          water * 0.32 +
          (surface === "water" ? s * 0.025 : 0) +
          s * 0.008 +
          (p.sky >= 3 && p.sky <= 5 ? 0.35 * p.intensity : 0)),
      t,
      0.1,
    );
  }
}
