// Only a cleared local recording should ever be placed in this directory.
const files = import.meta.glob<string>("./licensed/faster.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
const url = files["./licensed/faster.mp3"];
const key = "rallygon.menuMusic";

export class MenuMusic {
  enabled = true;
  volume = 25;
  unavailable = !url;
  private menu = false;
  private interacted = false;
  private ctx?: AudioContext;
  private audio?: HTMLAudioElement;
  private gain?: GainNode;
  private stop?: number;
  private playing = false;
  private generation = 0;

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
      /* Private browsing or invalid preferences. */
    }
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
    const gesture = () => {
      if (!this.menu || (this.playing && this.ctx?.state === "running")) return;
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
      this.generation++;
      clearTimeout(this.stop);
      if (this.audio) {
        this.audio.onerror = null;
        this.audio.pause();
        this.audio.removeAttribute("src");
        this.audio.load();
      }
      void this.ctx?.close().catch(() => {});
      this.audio = this.ctx = this.gain = undefined;
      this.playing = this.interacted = false;
    };
  }

  private ramp(value: number, seconds: number) {
    const gain = this.gain!.gain;
    const now = this.ctx!.currentTime;
    const from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(value, now + seconds);
  }

  private fail = () => {
    this.generation++;
    this.playing = false;
    this.audio?.pause();
    this.unavailable = true;
    this.refresh();
  };

  private sync() {
    if (!url || !this.interacted || this.unavailable) return;
    if (!this.menu || !this.enabled || document.hidden) {
      if (!this.audio) return;
      this.generation++;
      this.playing = false;
      clearTimeout(this.stop);
      const duration = document.hidden ? 0 : this.enabled ? 2 : 0.06;
      this.ramp(0, duration);
      this.stop = window.setTimeout(() => this.audio?.pause(), duration * 1000);
      return;
    }
    try {
      if (!this.audio) {
        const ctx = (this.ctx = new AudioContext());
        const audio = (this.audio = new Audio());
        audio.loop = true;
        audio.onerror = this.fail;
        this.gain = ctx.createGain();
        this.gain.gain.value = 0;
        ctx
          .createMediaElementSource(audio)
          .connect(this.gain)
          .connect(ctx.destination);
        audio.src = url;
      }
      clearTimeout(this.stop);
      if (this.playing && this.ctx!.state === "running") {
        this.ramp(this.volume / 100, 0.06);
        return;
      }
      const generation = ++this.generation;
      this.playing = true;
      // Both calls must run inside the same gesture on mobile browsers.
      Promise.all([this.ctx!.resume(), this.audio.play()])
        .then(() => {
          if (generation === this.generation) this.ramp(this.volume / 100, 3);
        })
        .catch((error) => {
          if (generation !== this.generation) return;
          if (error.name === "NotAllowedError" || error.name === "AbortError") {
            this.playing = false;
            this.audio?.pause();
          } else this.fail();
        });
    } catch {
      this.fail();
    }
  }
}
