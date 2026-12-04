import assert from "node:assert/strict";
import test from "node:test";
import { clearingArrival, cometPoint, starArrival, treeComplete, treeMotion, treeTip } from "../app/starlight-motion.ts";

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
  assert.equal(treeMotion(starArrival).growth, 1);
  assert.equal(treeMotion(starArrival).star, 0);
  assert.equal(treeMotion(treeComplete).star, 1);
});

test("the snow clearing remains hidden through the starburst", () => {
  for (const time of [0, 3.6, 6.9, starArrival, treeComplete, clearingArrival - 0.001]) {
    assert.equal(treeMotion(time).clearing, false);
  }
  assert.equal(treeMotion(clearingArrival).burst, 1);
  assert.equal(treeMotion(clearingArrival).clearing, true);
});

test("the aura arrives with the stardust and settles at full strength", () => {
  assert.equal(treeMotion(2.8).aura, 0);
  assert.ok(treeMotion(4.35).aura > 0 && treeMotion(4.35).aura < 1);
  assert.equal(treeMotion(treeComplete).aura, 1);
});
