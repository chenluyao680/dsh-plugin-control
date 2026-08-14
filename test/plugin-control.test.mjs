import assert from "node:assert/strict";
import { test } from "node:test";
import {
  controlPolicy,
  profileEntryId,
  resolveProfilePatchPath,
  updatePatchSource,
} from "../lib/index.js";

test("updatePatchSource preserves comments and changes an existing override", () => {
  const source = "# 用户配置\n- id: demo\n  disabled: true\n";
  const updated = updatePatchSource(source, "demo", true);
  assert.match(updated, /# 用户配置/);
  assert.match(updated, /id: demo\n  disabled: false/);
});

test("updatePatchSource appends a new explicit override", () => {
  const updated = updatePatchSource("[]\n", "third-party", false);
  assert.match(updated, /id: third-party/);
  assert.match(updated, /disabled: true/);
});

test("core and controller entries are protected", () => {
  assert.deepEqual(controlPolicy({ id: "core", options: { name: "@deepseek-ai/core" } }), {
    controllable: false,
    reason: "core",
  });
  assert.deepEqual(controlPolicy({ id: "plugin-control", options: { name: "@dsh-external/dsh-plugin-control" } }), {
    controllable: false,
    reason: "controller",
  });
  assert.deepEqual(controlPolicy({ id: "ads", options: { name: "@dsh-external/dsh-ads" } }), {
    controllable: true,
    reason: null,
  });
});

test("relative patch paths are rejected", () => {
  assert.throws(() => resolveProfilePatchPath({ patchPath: "cordis.patch.yml" }), /绝对路径/);
});

test("runtime include prefix is removed for profile patch targets", () => {
  assert.equal(profileEntryId("include:dsh-ads"), "dsh-ads");
  assert.equal(profileEntryId("standalone"), "standalone");
});
