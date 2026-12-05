import assert from "node:assert/strict";
import test from "node:test";
import { clearingArrival, cometPoint, topperArrival, treeComplete, treeMotion, treeTip } from "../app/starlight-motion.ts";
import { boughRadius, heartHeight, heartPoint, ribbonPoint } from "../app/starlight-shape.ts";

test("the comet transitions smoothly from entry into the spiral", () => {
  const entry = cometPoint(0.93999);
  const spiral = cometPoint(0.94);
  assert.ok(Math.hypot(...entry.map((value, index) => value - spiral[index])) < 0.001);
  const end = cometPoint(3.28);
  assert.ok(Math.hypot(end[0], end[2]) < 0.001);
  assert.ok(Math.abs(end[1] - treeTip) < 0.001);
});

test("the tree gathers upward after the trail, then lights its heart", () => {
  assert.equal(treeMotion(2.0).trace, 1);
  assert.equal(treeMotion(2.0).growth, 0);
  assert.ok(treeMotion(4.0).gathering > 0.99);
  assert.ok(treeMotion(6.8).growth > 0 && treeMotion(6.8).growth < 1);
  assert.equal(treeMotion(topperArrival).growth, 1);
  assert.equal(treeMotion(topperArrival).topper, 0);
  assert.equal(treeMotion(treeComplete).topper, 1);
});

test("the snow clearing remains hidden through the burst", () => {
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
  assert.ok(tip.y < heartHeight);
});

test("the heart has mirrored lobes and a pointed base above the tree", () => {
  const [x, y] = heartPoint(Math.PI / 3, 1);
  const [mirrorX, mirrorY] = heartPoint(2 * Math.PI - Math.PI / 3, 1);
  assert.ok(Math.abs(x + mirrorX) < 0.000001);
  assert.ok(Math.abs(y - mirrorY) < 0.000001);
  const [tipX, tipY] = heartPoint(Math.PI, 1);
  assert.ok(Math.abs(tipX) < 0.000001);
  assert.ok(Math.abs(heartHeight + tipY - treeTip) < 0.08);
});
