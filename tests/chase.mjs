import test from "node:test";
import assert from "node:assert/strict";
import { Chase } from "../src/chase.ts";

test("42 m/s buggy advances evenly between physics ticks on high refresh displays", () => {
  for (const hz of [60, 90, 120, 144]) {
    const chase = new Chase();
    for (let frame = 0; frame < hz; frame++) {
      const tick = (frame * 60) / hz;
      const z = (-Math.floor(tick) * 42) / 60;
      chase.capture(0, 0, z, 0);
      const pose = chase.sample(0, 0, z - 42 / 60, 0, tick % 1, 1 / hz);
      assert.ok(Math.abs(pose.z + (frame * 42) / hz) < 1e-8);
    }
  }
});
test("chase aim damps bumps and smoothly lifts and recovers behind obstacles", () => {
  const chase = new Chase();
  chase.sample(0, 0, 0, 0, 1, 1 / 60);
  const pose = chase.sample(0, 1, 0, 0, 1, 1 / 60);
  assert.equal(pose.y, 1);
  assert.ok(pose.aimY > 0 && pose.aimY < 0.2);
  const lift = chase.obstruction(true, 1 / 60);
  assert.ok(lift > 0 && lift < 0.2);
  assert.ok(chase.obstruction(false, 1 / 60) < lift);
  assert.ok(chase.lift > 0);
});
