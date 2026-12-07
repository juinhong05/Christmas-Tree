import assert from "node:assert/strict";
import test from "node:test";
import { advanceSpin, clearingArrival, cometPoint, idleSpinSpeed, topperArrival, treeComplete, treeMotion, treeTip } from "../app/starlight-motion.ts";
import { boughRadius, groundSparkle, ribbonPoint, starPoint, topperHeight, treeRadius } from "../app/starlight-shape.ts";

test("the slow spin and drag momentum are independent of frame rate", () => {
  const simulate = (speed, frames) => {
    let angle = 0;
    for (let i = 0; i < frames; i++) {
      const step = advanceSpin(speed, 1 / frames);
      angle += step.angle;
      speed = step.speed;
    }
    return { angle, speed };
  };
  assert.ok(simulate(idleSpinSpeed, 60).angle < 0.13);
  const drag = simulate(1, 60);
  assert.ok(drag.speed > idleSpinSpeed && drag.speed < 0.22);
  assert.ok(Math.abs(drag.angle - simulate(1, 120).angle) < 0.000001);
});

test("the comet transitions smoothly from entry into the spiral", () => {
  const entry = cometPoint(0.93999);
  const spiral = cometPoint(0.94);
  assert.ok(Math.hypot(...entry.map((value, index) => value - spiral[index])) < 0.001);
  const end = cometPoint(3.28);
  assert.ok(Math.hypot(end[0], end[2]) < 0.001);
  assert.ok(Math.abs(end[1] - treeTip) < 0.001);
});

test("the tree gathers upward after the trail, then lights its star", () => {
  assert.equal(treeMotion(2.0).trace, 1);
  assert.equal(treeMotion(2.0).growth, 0);
  assert.ok(treeMotion(4.0).gathering > 0.99);
  assert.ok(treeMotion(6.8).growth > 0 && treeMotion(6.8).growth < 1);
  assert.equal(treeMotion(topperArrival).growth, 1);
  assert.equal(treeMotion(topperArrival).topper, 0);
  assert.equal(treeMotion(treeComplete).topper, 1);
});

test("the ground sparkles remain hidden through the burst", () => {
  for (const time of [0, 3.6, 6.9, topperArrival, treeComplete, clearingArrival - 0.001]) {
    assert.equal(treeMotion(time).clearing, false);
  }
  assert.equal(treeMotion(clearingArrival).burst, 1);
  assert.equal(treeMotion(clearingArrival).clearing, true);
});

test("the ribbon wraps multiple times and tapers to the tree tip", () => {
  const foot = ribbonPoint(0);
  const tip = ribbonPoint(1);
  assert.ok(foot.radius > boughRadius(0, foot.angle));
  assert.equal(tip.radius, 0);
  assert.ok(tip.angle - foot.angle > 10 * Math.PI);
  assert.ok(tip.y < topperHeight);
});

test("the compact star alternates five points and five notches", () => {
  for (let i = 0; i < 10; i++) {
    const radius = Math.hypot(...starPoint(i * Math.PI / 5, 1));
    assert.ok(Math.abs(radius - (i % 2 === 0 ? 0.24 : 0.109)) < 0.000001);
  }
  const [, bottom] = starPoint(4 * Math.PI / 5, 1);
  assert.ok(Math.abs(topperHeight + bottom - treeTip) < 0.08);
});

test("ground sparkles stay low and fade toward the outside", () => {
  const sample = (position) => {
    const draws = [position];
    return groundSparkle(() => draws.shift() ?? 0.5, true);
  };
  const inner = sample(0.35);
  const outer = sample(0.95);
  assert.ok(inner.opacity > outer.opacity);
  assert.ok(Math.hypot(inner.x, inner.z) < Math.hypot(outer.x, outer.z));
  assert.ok(inner.y < 0.08 && outer.y < 0.08);
});

test("loose ground sparkles remain visible beyond the tree and spiral", () => {
  const sample = (radius) => {
    const draws = [0.5, radius];
    return groundSparkle(() => draws.shift() ?? 0.5, false);
  };
  const outside = sample(0.8);
  assert.ok(Math.hypot(outside.x, outside.z) > treeRadius * 2.3);
  assert.ok(outside.opacity > 0.20);
  assert.ok(sample(0.99).opacity < outside.opacity);
});
