window.__ModuleLoader__.load({
  id: "@dsh-external/dsh-plugin-control",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const { createElement: h, useEffect, useMemo, useState } = React;

    const css = `
.dpc-root{width:100%;max-width:800px;color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:14px}
.dpc-intro,.dpc-status{margin:0;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px}
.dpc-toolbar{display:flex;align-items:center;gap:10px}
.dpc-search{box-sizing:border-box;min-width:0;flex:1;height:36px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;border-radius:8px;outline:none;padding:0 12px;font-size:13px}
.dpc-search:focus-visible{border-color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent)}
.dpc-button{height:34px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;border-radius:7px;padding:0 12px;cursor:pointer}
.dpc-button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dpc-notice{margin:0;border-radius:8px;padding:9px 12px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-primary);font-size:12px;line-height:18px;display:flex;justify-content:space-between;align-items:center;gap:10px}
.dpc-error{margin:0;border-radius:8px;padding:9px 12px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}
.dpc-heading{display:flex;align-items:baseline;gap:7px;padding:0 2px}.dpc-heading h3{margin:0;font-size:13px;line-height:20px}.dpc-count{color:var(--dsw-alias-label-tertiary);font-size:12px}
.dpc-list{display:flex;flex-direction:column;gap:9px;list-style:none;margin:0;padding:0}
.dpc-card{min-width:0;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:10px;padding:12px 14px;display:flex;align-items:center;gap:14px}
.dpc-card[data-enabled=true]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,var(--dsw-alias-border-l2))}
.dpc-main{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px}.dpc-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:20px}.dpc-module{overflow-wrap:anywhere;color:var(--dsw-alias-label-tertiary);font-family:var(--ds-font-family-code);font-size:11px;line-height:17px}
.dpc-meta{display:flex;align-items:center;gap:7px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px}.dpc-dot{width:7px;height:7px;border-radius:999px;background:var(--dsw-alias-label-tertiary)}.dpc-dot[data-enabled=true]{background:var(--dsw-alias-state-success-primary)}
.dpc-lock{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px;max-width:150px;text-align:right}
.dpc-switch{position:relative;flex:none;width:42px;height:24px;border:0;border-radius:999px;background:var(--dsw-alias-label-tertiary);padding:0;cursor:pointer;transition:background .16s ease}.dpc-switch[aria-checked=true]{background:var(--dsw-alias-state-success-primary)}.dpc-switch:disabled{opacity:.45;cursor:not-allowed}.dpc-knob{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0004;transition:transform .16s ease}.dpc-switch[aria-checked=true] .dpc-knob{transform:translateX(18px)}
@media (max-width:680px){.dpc-card{align-items:flex-start;flex-wrap:wrap}.dpc-lock{max-width:none;text-align:left}.dpc-switch{margin-left:auto}}
`;
    const tagId = "@dsh-external/dsh-plugin-control/client.css";
    if (typeof document !== "undefined" && document.querySelector(`style[data-plugin-css=${JSON.stringify(tagId)}]`) === null) {
      const tag = document.createElement("style");
      tag.dataset.plugin = "@dsh-external/dsh-plugin-control";
      tag.dataset.pluginCss = tagId;
      tag.textContent = css;
      document.head.appendChild(tag);
    }

    const PHASE_KEYS = {
      pending: "pending",
      loading: "loadingPhase",
      active: "active",
      failed: "failed",
      unloading: "unloading",
    };

    function shortName(moduleName) {
      const name = moduleName.startsWith("@")
        ? moduleName.slice(moduleName.indexOf("/") + 1)
        : moduleName;
      return name.replace(/^cordis:/, "").replace(/^cordis-plugin-/, "").replace(/^dsh-(?:host-|client-)?/, "");
    }

    function errorMessage(error, fallback) {
      return error instanceof Error && error.message ? error.message : fallback;
    }

    function PluginControlTab({ list, setEnabled, t }) {
      const [state, setState] = useState({ status: "loading", entries: [] });
      const [query, setQuery] = useState("");
      const [pending, setPending] = useState(null);
      const [notice, setNotice] = useState(null);
      const [failure, setFailure] = useState(null);

      const load = () => {
        setState((current) => ({ ...current, status: "loading" }));
        setFailure(null);
        return list().then(
          (snapshot) => setState({ status: "ready", entries: snapshot.entries }),
          (error) => {
            setState((current) => ({ ...current, status: "error" }));
            setFailure(errorMessage(error, t("loadError")));
          },
        );
      };

      useEffect(() => {
        let current = true;
        list().then(
          (snapshot) => {
            if (current) setState({ status: "ready", entries: snapshot.entries });
          },
          (error) => {
            if (!current) return;
            setState({ status: "error", entries: [] });
            setFailure(errorMessage(error, t("loadError")));
          },
        );
        return () => {
          current = false;
        };
      }, [list, t]);

      const normalized = query.trim().toLocaleLowerCase();
      const filtered = useMemo(() => state.entries
        .filter((entry) => entry.controllable || entry.protectedReason === "controller")
        .filter((entry) => (
          normalized.length === 0
          || entry.entryId.toLocaleLowerCase().includes(normalized)
          || entry.moduleName.toLocaleLowerCase().includes(normalized)
        )), [normalized, state.entries]);

      const toggle = async (entry) => {
        if (!entry.controllable || pending !== null) return;
        setPending(entry.entryId);
        setFailure(null);
        setNotice(null);
        try {
          const result = await setEnabled(entry.entryId, !entry.enabled);
          setState({ status: "ready", entries: result.snapshot.entries });
          setNotice(t(entry.enabled ? "disabledNotice" : "enabledNotice", { name: shortName(entry.moduleName) }));
        } catch (error) {
          setFailure(errorMessage(error, t("saveError")));
        } finally {
          setPending(null);
        }
      };

      const lockReason = (entry) => t(entry.protectedReason === "controller" ? "controllerLock" : "coreLock");
      const phase = (entry) => entry.fiberPhase === null ? t("unobserved") : t(PHASE_KEYS[entry.fiberPhase] || "unobserved");

      return h("div", { className: "dpc-root", "aria-busy": state.status === "loading" },
        h("p", { className: "dpc-intro" }, t("intro")),
        notice ? h("div", { className: "dpc-notice", role: "status" },
          h("span", null, notice),
          h("button", { className: "dpc-button", type: "button", onClick: () => globalThis.location.reload() }, t("reload")),
        ) : null,
        failure ? h("p", { className: "dpc-error", role: "alert" }, failure) : null,
        h("div", { className: "dpc-toolbar" },
          h("input", {
            className: "dpc-search",
            type: "search",
            value: query,
            placeholder: t("search"),
            "aria-label": t("search"),
            onChange: (event) => setQuery(event.currentTarget.value),
          }),
          h("button", { className: "dpc-button", type: "button", onClick: load, disabled: state.status === "loading" }, t("refresh")),
        ),
        state.status === "loading" ? h("p", { className: "dpc-status" }, t("loading")) : null,
        state.status === "ready" ? h(React.Fragment, null,
          h("div", { className: "dpc-heading" },
            h("h3", null, t("catalog")),
            h("span", { className: "dpc-count" }, filtered.length),
          ),
          filtered.length === 0 ? h("p", { className: "dpc-status" }, t(normalized ? "emptySearch" : "empty")) : null,
          filtered.length > 0 ? h("ul", { className: "dpc-list" }, filtered.map((entry) => {
            const busy = pending === entry.entryId;
            const label = shortName(entry.moduleName);
            return h("li", { className: "dpc-card", key: entry.entryId, "data-enabled": String(entry.enabled) },
              h("div", { className: "dpc-main" },
                h("strong", { className: "dpc-title", title: entry.moduleName }, label),
                h("span", { className: "dpc-module" }, entry.entryId),
                h("span", { className: "dpc-meta" },
                  h("span", { className: "dpc-dot", "data-enabled": String(entry.enabled), "aria-hidden": "true" }),
                  t(entry.enabled ? "enabled" : "disabled"),
                  entry.enabled ? ` · ${phase(entry)}` : "",
                ),
              ),
              entry.controllable ? null : h("span", { className: "dpc-lock" }, lockReason(entry)),
              h("button", {
                className: "dpc-switch",
                type: "button",
                role: "switch",
                "aria-checked": entry.enabled,
                "aria-label": t(entry.enabled ? "disableAria" : "enableAria", { name: label }),
                title: entry.controllable ? t(entry.enabled ? "disable" : "enable") : lockReason(entry),
                disabled: !entry.controllable || pending !== null,
                onClick: () => toggle(entry),
              }, h("span", { className: "dpc-knob", "aria-hidden": "true" }), busy ? h("span", { hidden: true }, t("saving")) : null),
            );
          })) : null,
        ) : null,
      );
    }

    const NS = "settings.pluginControl";
    const zh = {
      tab: "启用管理",
      intro: "第三方插件可即时启用或禁用，状态会保存到当前 Web Profile。切换后建议刷新页面。",
      search: "搜索插件",
      refresh: "刷新列表",
      reload: "立即刷新",
      loading: "正在读取插件状态…",
      loadError: "暂时无法读取插件状态。",
      saveError: "插件状态保存失败。",
      catalog: "插件启用状态",
      empty: "当前没有插件。",
      emptySearch: "没有匹配的插件。",
      enabled: "已启用",
      disabled: "已禁用",
      enable: "启用",
      disable: "禁用",
      saving: "正在保存",
      enabledNotice: "已启用 {name}。刷新页面后客户端界面会完整生效。",
      disabledNotice: "已禁用 {name}。刷新页面后客户端界面会完整卸载。",
      coreLock: "系统核心插件受保护",
      controllerLock: "控制插件不能关闭自身",
      enableAria: "启用 {name}",
      disableAria: "禁用 {name}",
      unobserved: "未挂载",
      pending: "等待依赖",
      loadingPhase: "加载中",
      active: "已挂载",
      failed: "挂载失败",
      unloading: "卸载中",
    };
    const en = {
      tab: "Enablement",
      intro: "Third-party plugins can be enabled or disabled immediately. The choice is saved to the current Web profile; refresh after switching.",
      search: "Search plugins",
      refresh: "Refresh list",
      reload: "Reload now",
      loading: "Reading plugin status…",
      loadError: "Plugin status is temporarily unavailable.",
      saveError: "Failed to save plugin status.",
      catalog: "Plugin enablement",
      empty: "No plugins are available.",
      emptySearch: "No matching plugins.",
      enabled: "Enabled",
      disabled: "Disabled",
      enable: "Enable",
      disable: "Disable",
      saving: "Saving",
      enabledNotice: "Enabled {name}. Reload to finish applying the client UI.",
      disabledNotice: "Disabled {name}. Reload to finish unloading the client UI.",
      coreLock: "Protected DSH core plugin",
      controllerLock: "The controller cannot disable itself",
      enableAria: "Enable {name}",
      disableAria: "Disable {name}",
      unobserved: "Not mounted",
      pending: "Waiting for dependencies",
      loadingPhase: "Loading",
      active: "Mounted",
      failed: "Mount failed",
      unloading: "Unloading",
    };

    const inject = ["slots", "locale", "connection"];

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "plugin-control: dictionaries");
      const t = ctx.locale.bind(NS);
      const call = async (endpoint, payload) => {
        const result = await ctx.connection.rpc.call("/plugin-control", endpoint, payload);
        if (!result.ok) throw new Error(result.error.message);
        return result.value;
      };
      const injected = () => ({
        list: () => call("list", {}),
        setEnabled: (entryId, enabled) => call("set-enabled", { entryId, enabled }),
        t,
      });
      ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
        name: "settings.plugins.tab",
        id: "control",
        order: 20,
        label: () => t("tab"),
        locale: NS,
        inject: injected,
      }, PluginControlTab));
    }

    exports.NS = NS;
    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
