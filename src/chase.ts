// Render between the last two 60 Hz physics poses, in world coordinates.
// This also keeps the subject and camera in sync on 90/120 Hz displays.
export class Chase {
  previous?: { x: number; y: number; z: number; yaw: number };
  height?: number;
  lift = 0;

  capture(x: number, y: number, z: number, yaw: number) {
    this.previous = { x, y, z, yaw };
  }

  sample(
    x: number,
    y: number,
    z: number,
    yaw: number,
    fraction: number,
    dt: number,
  ) {
    const prev = this.previous;
    if (prev) {
      x = prev.x + (x - prev.x) * fraction;
      y = prev.y + (y - prev.y) * fraction;
      z = prev.z + (z - prev.z) * fraction;
      yaw =
        prev.yaw +
        Math.atan2(Math.sin(yaw - prev.yaw), Math.cos(yaw - prev.yaw)) *
          fraction;
    }
    const old = this.height ?? y;
    this.height = y + (old - y) * Math.exp(-10 * dt);
    return { x, y, z, yaw, aimY: this.height };
  }
  obstruction(obstructed: boolean, dt: number) {
    this.lift +=
      (Number(obstructed) - this.lift) *
      (1 - Math.exp(-dt * (obstructed ? 8 : 4)));
    return this.lift;
  }
}
