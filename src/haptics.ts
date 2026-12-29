const patterns = {
  control: 12,
  collision: 65,
  landing: 32,
  discovery: [22, 55, 28],
  recover: [35, 45, 15],
};
export class Haptics {
  supported =
    navigator.maxTouchPoints > 0 && typeof navigator.vibrate === "function";
  enabled = true;
  private next = 0;
  constructor() {
    try {
      this.enabled = localStorage.getItem("trail.haptics") !== "off";
    } catch {}
  }
  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem("trail.haptics", this.enabled ? "on" : "off");
    } catch {}
    if (this.enabled) this.pulse("control");
    else if (this.supported) navigator.vibrate(0);
  }
  pulse(event: keyof typeof patterns) {
    const now = performance.now();
    if (!this.supported || !this.enabled || document.hidden || now < this.next)
      return;
    this.next = now + (event === "control" ? 50 : 250);
    navigator.vibrate(patterns[event]);
  }
}
