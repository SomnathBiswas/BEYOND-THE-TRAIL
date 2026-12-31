const url = import.meta.env.BASE_URL + "audio/magic-space.mp3";
const key = "rallygon.menuMusic";

// Prepare the join once. The tail blends into the intro, then playback
// continues immediately after that intro on the Web Audio sample clock.
function prepareLoop(buffer: AudioBuffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );
  let start = 0,
    end = buffer.length;
  const quiet = (i: number) =>
    channels.every((data) => Math.abs(data[i]) < 0.001);
  while (start < end && quiet(start)) start++;
  while (end > start && quiet(end - 1)) end--;
  // Magic Space is 128 beats at 140 BPM. Exclude the MP3 encoder tail
  // and keep the crossfade short so the downbeat stays in time.
  const period = Math.round((buffer.sampleRate * 128 * 60) / 140);
  end = Math.min(end, start + period);
  const overlap = Math.round(buffer.sampleRate * 0.004);
  if (end - start < 2 * overlap) throw new Error("No playable music");
  for (const data of channels) {
    for (let i = 0; i < overlap; i++) {
      const mix = 0.5 - 0.5 * Math.cos((Math.PI * i) / (overlap - 1));
      const index = end - overlap + i;
      data[index] = data[index] * (1 - mix) + data[start + i] * mix;
    }
  }
  return {
    start: start / buffer.sampleRate,
    loopStart: (start + overlap) / buffer.sampleRate,
    loopEnd: end / buffer.sampleRate,
  };
}

export class MenuMusic {
  enabled = true;
  volume = 25;
  unavailable = false;
  private menu = false;
  private interacted = false;
  private ctx?: AudioContext;
  private source?: AudioBufferSourceNode;
  private gain?: GainNode;
  private pending?: AbortController;
  private stop?: number;
  private playing = false;

  constructor(private refresh: () => void) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (typeof saved?.enabled === "boolean") this.enabled = saved.enabled;
      if (
        Number.isInteger(saved?.volume) &&
        saved.volume >= 0 &&
        saved.volume <= 100
      )
        this.volume = saved.volume;
    } catch {
      /* Storage may be blocked. */
    }
  }

  get active() {
    return (
      this.enabled &&
      this.volume > 0 &&
      this.ctx?.state === "running" &&
      (this.playing || !!this.pending)
    );
  }

  toggleSpeaker() {
    const start = !this.active;
    this.interacted = true;
    this.unavailable = false;
    this.set(start, this.volume || 25);
  }

  set(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = volume;
    try {
      localStorage.setItem(key, JSON.stringify({ enabled, volume }));
    } catch {}
    this.sync();
    this.refresh();
  }

  enter(menu: boolean) {
    this.menu = menu;
    this.sync();
  }

  listen() {
    const gesture = (event: Event) => {
      // Let the speaker handle its own activation exactly once.
      if (
        event.target instanceof Element &&
        event.target.closest("[data-menu-speaker]")
      )
        return;
      if (!this.menu || (this.ctx?.state === "running" && this.interacted))
        return;
      this.interacted = true;
      this.sync();
    };
    const visibility = () => this.sync();
    const events = ["pointerdown", "touchend", "keydown", "click"];
    for (const e of events) window.addEventListener(e, gesture, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      for (const e of events) window.removeEventListener(e, gesture, true);
      document.removeEventListener("visibilitychange", visibility);
      this.release();
      this.interacted = false;
    };
  }

  private release() {
    clearTimeout(this.stop);
    this.pending?.abort();
    this.pending = undefined;
    this.source?.stop();
    this.source?.disconnect();
    this.gain?.disconnect();
    if (this.ctx) this.ctx.onstatechange = null;
    void this.ctx?.close().catch(() => {});
    this.source = this.gain = this.ctx = undefined;
    this.playing = false;
  }

  private fail() {
    this.release();
    this.unavailable = true;
    this.refresh();
  }

  private async load(ctx: AudioContext) {
    const request = (this.pending = new AbortController());
    try {
      const res = await fetch(url, { signal: request.signal });
      if (!res.ok || res.headers.get("content-type")?.includes("text/html"))
        throw new Error("Missing music");
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      if (request.signal.aborted) return;
      const loop = prepareLoop(buffer);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loop.loopStart;
      source.loopEnd = loop.loopEnd;
      source.connect(this.gain!);
      source.start(0, loop.start);
      this.source = source;
      this.pending = undefined;
      this.sync();
    } catch {
      if (!request.signal.aborted) this.fail();
    }
  }

  private ramp(value: number, seconds: number) {
    const gain = this.gain!.gain,
      now = this.ctx!.currentTime;
    const from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(value, now + seconds);
  }

  private sync() {
    if (!this.interacted || this.unavailable) return;
    clearTimeout(this.stop);
    if (!this.menu || !this.enabled || document.hidden) {
      const ctx = this.ctx;
      if (!ctx) return;
      this.pending?.abort();
      this.pending = undefined;
      this.playing = false;
      const seconds =
        document.hidden || !this.source ? 0 : this.enabled ? 2 : 0.06;
      this.ramp(0, seconds);
      // Browser timers can run ahead of the audio clock by a render quantum.
      const pause = () => {
        const gain = this.gain!.gain;
        gain.cancelScheduledValues(ctx.currentTime);
        gain.value = 0;
        void ctx.suspend().catch(() => {});
      };
      if (seconds) this.stop = window.setTimeout(pause, seconds * 1000);
      else pause();
      return;
    }
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.ctx.onstatechange = this.refresh;
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0;
        this.gain.connect(this.ctx.destination);
      }
      const ctx = this.ctx;
      // Resume synchronously with user activation, before waiting on network I/O.
      void ctx.resume().catch(() => {
        if (this.ctx === ctx) this.interacted = false;
      });
      if (!this.source) {
        if (!this.pending) void this.load(ctx);
        return;
      }
      this.ramp(this.volume / 100, this.playing ? 0.06 : 3);
      this.playing = true;
    } catch {
      this.fail();
    }
  }
}
