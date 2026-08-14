import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { isMap, isSeq, parseDocument } from "yaml";

const CHANNEL = "/plugin-control";
const SELF_MODULE = "@dsh-external/dsh-plugin-control";

const FIBER_PHASE = {
  0: "pending",
  1: "loading",
  2: "active",
  3: "failed",
  4: null,
  5: "unloading",
};

/** 在插件界面提供可控且可持久化的插件启用与禁用能力。 */
export const inject = ["loader", "connection"];

function ok(value) {
  return { ok: true, value };
}

function badRequest(message) {
  return {
    ok: false,
    error: {
      code: "bad-request",
      message,
      details: { issues: [] },
    },
  };
}

function internalError(error) {
  return {
    ok: false,
    error: {
      code: "internal",
      message: error instanceof Error ? error.message : String(error),
      details: {},
    },
  };
}

function cancelled() {
  return {
    ok: false,
    error: {
      code: "cancelled",
      message: "请求已取消。",
      details: {},
    },
  };
}

function resolveDshHome() {
  const configured = process.env.DSH_HOME?.trim();
  if (!configured) return join(homedir(), ".dsh");
  if (configured === "~") return homedir();
  if (configured.startsWith("~/") || configured.startsWith("~\\")) {
    return resolve(homedir(), configured.slice(2));
  }
  return resolve(configured);
}

export function resolveProfilePatchPath(config = {}) {
  if (typeof config.patchPath === "string" && config.patchPath.trim()) {
    const patchPath = config.patchPath.trim();
    if (!isAbsolute(patchPath)) {
      throw new TypeError("plugin-control: patchPath 必须是绝对路径。");
    }
    return patchPath;
  }

  const profile = typeof config.profile === "string" && config.profile.trim()
    ? config.profile.trim()
    : "web";
  if (!/^[A-Za-z0-9._-]+$/.test(profile)) {
    throw new TypeError("plugin-control: profile 名称不合法。");
  }
  return join(resolveDshHome(), "profiles", profile, "cordis.patch.yml");
}

export function controlPolicy(entry) {
  const moduleName = entry.options.name;
  if (moduleName === SELF_MODULE || entry.id === "plugin-control") {
    return { controllable: false, reason: "controller" };
  }
  if (moduleName.startsWith("@deepseek-ai/") || moduleName.startsWith("cordis:")) {
    return { controllable: false, reason: "core" };
  }
  return { controllable: true, reason: null };
}

function phaseOf(entry) {
  return entry.fiber === undefined ? null : (FIBER_PHASE[entry.fiber.state] ?? null);
}

function projectEntry(entry) {
  const policy = controlPolicy(entry);
  return {
    entryId: entry.id,
    moduleName: entry.options.name,
    enabled: !entry.disabled,
    fiberPhase: phaseOf(entry),
    controllable: policy.controllable,
    protectedReason: policy.reason,
  };
}

export function listEntries(loader) {
  const entries = [];
  for (const entry of loader.entries()) {
    if (entry.options.group) continue;
    entries.push(projectEntry(entry));
  }
  return { entries };
}

function parsePatch(source) {
  const document = parseDocument(source.trim().length === 0 ? "[]\n" : source, {
    prettyErrors: true,
  });
  if (document.errors.length > 0) {
    throw new Error(`无法解析 cordis.patch.yml：${document.errors[0].message}`);
  }
  if (!isSeq(document.contents)) {
    throw new TypeError("cordis.patch.yml 顶层必须是 YAML 数组。");
  }
  return document;
}

export function updatePatchSource(source, entryId, enabled) {
  const document = parsePatch(source);
  let matched = false;

  for (const item of document.contents.items) {
    if (!isMap(item) || item.get("id") !== entryId) continue;
    item.set("disabled", !enabled);
    matched = true;
  }

  if (!matched) {
    document.contents.add(document.createNode({ id: entryId, disabled: !enabled }));
  }

  return document.toString({ lineWidth: 0 });
}

export function profileEntryId(runtimeEntryId) {
  return runtimeEntryId.startsWith("include:")
    ? runtimeEntryId.slice("include:".length)
    : runtimeEntryId;
}

async function replaceFile(path, source) {
  const temporary = join(dirname(path), `.${randomUUID()}.plugin-control.tmp`);
  await writeFile(temporary, source, "utf8");
  try {
    await rename(temporary, path);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}

async function setEntryEnabled(loader, patchPath, entryId, enabled) {
  let entry;
  try {
    entry = loader.resolve(entryId);
  } catch {
    return badRequest(`找不到插件条目：${entryId}`);
  }

  if (entry.options.group) return badRequest("插件组不能在此处直接切换。");
  const policy = controlPolicy(entry);
  if (!policy.controllable) {
    return badRequest(policy.reason === "controller"
      ? "插件控制器不能关闭自身。"
      : "DSH 核心插件受保护，不能在此处关闭。");
  }

  const original = await readFile(patchPath, "utf8");
  const updated = updatePatchSource(original, profileEntryId(entry.id), enabled);
  await replaceFile(patchPath, updated);

  try {
    await entry.update({ disabled: !enabled });
  } catch (error) {
    try {
      await replaceFile(patchPath, original);
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        `插件切换失败，且无法还原 ${patchPath}`,
      );
    }
    throw error;
  }

  return ok({
    snapshot: listEntries(loader),
    reloadRecommended: true,
  });
}

export function apply(ctx, config = {}) {
  const patchPath = resolveProfilePatchPath(config);
  let mutationQueue = Promise.resolve();

  ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal) => {
    if (signal.aborted) return cancelled();

    if (endpoint === "list") return ok(listEntries(ctx.loader));
    if (endpoint !== "set-enabled") return badRequest(`未知操作：${endpoint}`);
    if (!payload || typeof payload !== "object") return badRequest("请求内容不合法。");

    const { entryId, enabled } = payload;
    if (typeof entryId !== "string" || entryId.length === 0 || typeof enabled !== "boolean") {
      return badRequest("entryId 必须是非空字符串，enabled 必须是布尔值。");
    }

    const mutate = async () => {
      if (signal.aborted) return cancelled();
      try {
        return await setEntryEnabled(ctx.loader, patchPath, entryId, enabled);
      } catch (error) {
        return internalError(error);
      }
    };
    const result = mutationQueue.then(mutate, mutate);
    mutationQueue = result.then(() => undefined, () => undefined);
    return result;
  }, { authority: "loopback" });
}
