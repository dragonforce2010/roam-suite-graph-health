// Roam Plugin Suite 0.1.0 | graph-health | ca4cf7d8870a91d786026c009efaa778cc8586d3

// packages/core/src/roam.ts
var value = (x, name) => x[name] ?? x[`:${name}`] ?? x[name.split("/").at(-1)];
function normalizeBlock(raw) {
  const page = value(raw, "block/page");
  const parents = value(raw, "block/parents");
  const directParents = value(raw, "block/_children");
  return {
    uid: String(value(raw, "block/uid") ?? ""),
    text: String(value(raw, "block/string") ?? ""),
    pageUid: page ? value(page, "block/uid") : void 0,
    pageTitle: page ? value(page, "node/title") : void 0,
    created: value(raw, "create/time"),
    edited: value(raw, "edit/time"),
    order: value(raw, "block/order"),
    parents: Array.isArray(parents) ? parents.map((p) => value(p, "block/uid")) : [],
    parentUid: Array.isArray(directParents) && directParents[0] ? value(directParents[0], "block/uid") : void 0,
    children: Array.isArray(value(raw, "block/children")) ? value(raw, "block/children").map(normalizeBlock).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : void 0
  };
}
function normalizePage(raw) {
  return {
    uid: value(raw, "block/uid"),
    title: value(raw, "node/title"),
    created: value(raw, "create/time"),
    edited: value(raw, "edit/time")
  };
}
var blockPattern = "[:block/uid :block/string :block/order :create/time :edit/time {:block/page [:block/uid :node/title]} {:block/parents [:block/uid]} {:block/_children [:block/uid]} {:block/children ...}]";
var flatPattern = "[:block/uid :block/string :block/order :create/time :edit/time {:block/page [:block/uid :node/title]} {:block/parents [:block/uid]} {:block/_children [:block/uid]} {:block/children [:block/uid :block/string :block/order]}]";
var pagePattern = "[:block/uid :node/title :create/time :edit/time]";
function currentGraph() {
  const match = globalThis.location?.hash.match(/^#\/(app|offline)\/([^/?#]+)/);
  if (!match) return void 0;
  try {
    return `${match[1]}:${decodeURIComponent(match[2])}`;
  } catch {
    return `${match[1]}:${match[2]}`;
  }
}
function makeRoamClient(api, isActive = () => true) {
  if (!api?.q || !api?.pull) throw new Error("Roam API is unavailable");
  let graph = currentGraph();
  const checkGraph = () => {
    if (!isActive()) throw new Error("Roam extension is no longer active");
    const current = currentGraph();
    if (typeof window !== "undefined" && !current) throw new Error("Roam graph is not ready");
    if (graph === void 0) graph = current;
    else if (current !== graph) throw new Error("Roam graph changed; reopen the extension before continuing");
  };
  const client = {
    async allPages() {
      checkGraph();
      const rows = await api.q(`[:find (pull ?p ${pagePattern}) :where [?p :node/title]]`);
      checkGraph();
      return rows.map(([p]) => normalizePage(p));
    },
    async allBlocks() {
      checkGraph();
      const rows = await api.q(`[:find (pull ?b ${flatPattern}) :where [?b :block/string]]`);
      checkGraph();
      return rows.map(([b]) => normalizeBlock(b));
    },
    async getBlock(uid) {
      checkGraph();
      const b = await api.pull(blockPattern, [":block/uid", uid]);
      checkGraph();
      return b ? normalizeBlock(b) : void 0;
    },
    async getPage(title) {
      checkGraph();
      const p = await api.pull(pagePattern, [":node/title", title]);
      checkGraph();
      return p ? normalizePage(p) : void 0;
    },
    async ensurePage(title) {
      const existing = await client.getPage(title);
      if (existing) return existing;
      const uid = client.uid();
      checkGraph();
      await api.createPage({ page: { title, uid } });
      const actual = await client.getPage(title);
      if (!actual) throw new Error("Page creation was not confirmed");
      return actual;
    },
    async createBlock(parentUid, text, order = "last") {
      checkGraph();
      const uid = client.uid();
      await api.createBlock({ location: { "parent-uid": parentUid, order }, block: { uid, string: text } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.text !== text) throw new Error("Block creation was not confirmed");
      return uid;
    },
    async updateBlock(uid, text) {
      checkGraph();
      await api.updateBlock({ block: { uid, string: text } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.text !== text) throw new Error("Block update was not confirmed");
    },
    async deleteBlock(uid) {
      checkGraph();
      await api.deleteBlock({ block: { uid } });
      if (await client.getBlock(uid)) throw new Error("Block deletion was not confirmed");
    },
    async moveBlock(uid, parentUid, order = "last") {
      checkGraph();
      await api.moveBlock({ location: { "parent-uid": parentUid, order }, block: { uid } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.parentUid !== parentUid || typeof order === "number" && actual.order !== order) throw new Error("Block move was not confirmed");
    },
    async open(uid, sidebar = false) {
      checkGraph();
      if (sidebar) await api.ui.rightSidebar.addWindow({ window: { type: "block", "block-uid": uid } });
      else {
        const page = await api.pull("[:node/title]", [":block/uid", uid]);
        checkGraph();
        if (page && value(page, "node/title")) await api.ui.mainWindow.openPage({ page: { uid } });
        else await api.ui.mainWindow.openBlock({ block: { uid } });
      }
    },
    todayTitle(date = /* @__PURE__ */ new Date()) {
      if (api.util?.dateToPageTitle) return api.util.dateToPageTitle(date);
      const d = date.getDate();
      const suffix = d % 100 >= 11 && d % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[d % 10] ?? "th";
      return `${date.toLocaleString("en-US", { month: "long" })} ${d}${suffix}, ${date.getFullYear()}`;
    },
    uid() {
      return api.util?.generateUID?.() ?? crypto.randomUUID().replaceAll("-", "").slice(0, 9);
    }
  };
  return client;
}

// packages/core/src/index.ts
var baseCss = `
.rr-suite-backdrop{position:fixed;inset:0;background:#0005;z-index:10000;display:grid;place-items:center;padding:24px}
.rr-suite-panel{color:var(--rr-suite-fg,#243333);background:var(--rr-suite-bg,#fff);width:min(1080px,96vw);max-height:90vh;border-radius:12px;box-shadow:0 20px 80px #0004;display:flex;flex-direction:column;border:1px solid #8a9b9b55;font:14px/1.6 system-ui,sans-serif}
.rr-suite-panel header{display:flex;align-items:center;justify-content:space-between;padding:15px 22px;border-bottom:1px solid #8a9b9b55}
.rr-suite-panel h2{font-size:20px;margin:0}.rr-suite-panel h3{font-size:16px;margin:12px 0}
.rr-suite-body{overflow:auto;padding:20px;min-height:100px}.rr-suite-body input,.rr-suite-body textarea,.rr-suite-body select{font:inherit;border:1px solid #8a9b9b99;border-radius:6px;padding:7px 9px;background:inherit;color:inherit;max-width:100%}
.rr-suite-body textarea{width:100%;min-height:100px}.rr-suite-panel button{font:inherit;padding:6px 12px;border:1px solid #8a9b9b88;border-radius:6px;background:transparent;color:inherit;cursor:pointer;margin:3px}.rr-suite-panel button:disabled{opacity:.45;cursor:default}
.rr-suite-panel button:hover{background:#8a9b9b22}.rr-suite-panel :focus-visible{outline:2px solid #3a9779;outline-offset:2px}
.rr-suite-panel table{width:100%;border-collapse:collapse}.rr-suite-panel th,.rr-suite-panel td{text-align:left;border-bottom:1px solid #8a9b9b55;padding:8px;vertical-align:top}
.rr-suite-panel label{display:inline-flex;align-items:center;gap:8px;margin:7px}.rr-suite-panel .error{color:#bd3131}.rr-suite-panel .muted{opacity:.72}.rr-suite-panel .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.rr-suite-notice{position:fixed;bottom:25px;right:25px;max-width:450px;z-index:10010;background:#203c32;color:#fff;padding:12px 18px;border-radius:8px}
@media(prefers-color-scheme:dark){.rr-suite-panel{--rr-suite-bg:#202a2a;--rr-suite-fg:#e5eeee}}`;
function definePlugin(definition) {
  let disposers = /* @__PURE__ */ new Set();
  let alive = false;
  let generation = 0;
  const unload = () => {
    generation++;
    alive = false;
    const previous = disposers;
    disposers = /* @__PURE__ */ new Set();
    for (const fn of [...previous].reverse()) {
      try {
        fn();
      } catch {
      }
    }
    previous.clear();
  };
  return {
    async onload({ extensionAPI }) {
      unload();
      alive = true;
      const loadGeneration = generation, localDisposers = disposers;
      const isActive = () => alive && generation === loadGeneration;
      let currentPanel;
      const api = globalThis.roamAlphaAPI;
      const cleanup = (fn) => {
        if (isActive()) localDisposers.add(fn);
        else {
          try {
            fn();
          } catch {
          }
        }
        return () => {
          localDisposers.delete(fn);
        };
      };
      const storage = {
        get(key, fallback) {
          const v = extensionAPI.settings.get(key);
          return v == null ? fallback : v;
        },
        async set(key, value2) {
          if (!isActive()) throw new Error("Roam extension is no longer active");
          await extensionAPI.settings.set(key, value2);
          if (!isActive()) throw new Error("Roam extension is no longer active");
          if (JSON.stringify(extensionAPI.settings.get(key)) !== JSON.stringify(value2)) throw new Error("Roam settings save was not confirmed");
        }
      };
      const t = (zh, en) => storage.get("language", navigator.language.startsWith("zh") ? "zh" : "en") === "zh" ? zh : en;
      const otherPanel = (event) => {
        if (event.detail !== definition.id) currentPanel?.();
      };
      document.addEventListener("roam-suite:open-panel", otherPanel);
      cleanup(() => document.removeEventListener("roam-suite:open-panel", otherPanel));
      extensionAPI.settings.panel?.create({ tabTitle: definition.title[1], settings: [{ id: "language", name: "\u8BED\u8A00 / Language", action: { type: "select", items: ["zh", "en"], onChange: (value2) => storage.set("language", value2) } }] });
      const style = document.createElement("style");
      style.dataset.roamSuite = definition.id;
      style.textContent = baseCss;
      document.head.append(style);
      cleanup(() => style.remove());
      const ctx = {
        id: definition.id,
        t,
        storage,
        roam: makeRoamClient(api, isActive),
        cleanup,
        command(zh, en, callback) {
          if (!isActive()) return;
          const label = `[Roam Suite] ${t(zh, en)}`;
          const wrapped = async () => {
            if (!isActive()) return;
            try {
              await callback();
            } catch (e) {
              ctx.notice("\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u6216\u8FDE\u63A5\u3002", `Operation failed: ${e instanceof Error ? e.message : "unknown error"}`, true);
            }
          };
          api.ui.commandPalette.addCommand({ label, callback: wrapped });
          cleanup(() => api.ui.commandPalette.removeCommand({ label }));
        },
        openPanel(zh, en, render) {
          if (!isActive()) return () => {
          };
          document.dispatchEvent(new CustomEvent("roam-suite:open-panel", { detail: definition.id }));
          currentPanel?.();
          const overlay = document.createElement("div");
          overlay.className = "rr-suite-backdrop";
          overlay.dataset.rrSuitePanel = definition.id;
          const dialog = document.createElement("section");
          dialog.className = "rr-suite-panel";
          dialog.setAttribute("role", "dialog");
          dialog.setAttribute("aria-modal", "true");
          const headingId = `rr-suite-${definition.id}-heading`;
          dialog.setAttribute("aria-labelledby", headingId);
          const header = document.createElement("header");
          const heading = document.createElement("h2");
          heading.id = headingId;
          heading.textContent = t(zh, en);
          const button = document.createElement("button");
          button.textContent = t("\u5173\u95ED", "Close");
          button.setAttribute("aria-label", t("\u5173\u95ED\u5BF9\u8BDD\u6846", "Close dialog"));
          const body = document.createElement("div");
          body.className = "rr-suite-body";
          header.append(heading, button);
          dialog.append(header, body);
          overlay.append(dialog);
          const prior = document.activeElement;
          let renderCleanup;
          let closed = false;
          let unregisterClose = () => {
          };
          const close = () => {
            if (closed) return;
            closed = true;
            try {
              renderCleanup?.();
            } finally {
              renderCleanup = void 0;
              unregisterClose();
              overlay.remove();
              if (prior?.isConnected) prior.focus();
              if (currentPanel === close) currentPanel = void 0;
            }
          };
          currentPanel = close;
          button.onclick = close;
          overlay.addEventListener("mousedown", (e) => {
            if (e.target === overlay) close();
          });
          overlay.addEventListener("keydown", (e) => {
            if (e.key === "Escape") close();
            if (e.key === "Tab") {
              const nodes = [...dialog.querySelectorAll('button:not(:disabled),input,select,textarea,a[href],[tabindex="0"]')].filter((x) => !x.hidden);
              if (!nodes.length) return;
              const first = nodes[0], last = nodes[nodes.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }
          });
          document.body.append(overlay);
          unregisterClose = cleanup(close);
          renderCleanup = render(body, close);
          if (closed) {
            renderCleanup?.();
            renderCleanup = void 0;
          } else button.focus();
          return close;
        },
        listen(target, event, handler, options) {
          if (!isActive()) return;
          target.addEventListener(event, handler, options);
          cleanup(() => target.removeEventListener(event, handler, options));
        },
        interval(fn, ms) {
          if (!isActive()) return 0;
          const timer = window.setInterval(() => {
            if (isActive()) fn();
          }, ms);
          cleanup(() => clearInterval(timer));
          return timer;
        },
        notice(zh, en, isError = false) {
          if (!isActive()) return;
          const el = document.createElement("div");
          el.className = "rr-suite-notice";
          el.role = isError ? "alert" : "status";
          el.textContent = t(zh, en);
          document.body.append(el);
          let unregister = () => {
          };
          const timer = window.setTimeout(() => {
            el.remove();
            unregister();
          }, 6500);
          unregister = cleanup(() => {
            clearTimeout(timer);
            el.remove();
          });
        }
      };
      try {
        await definition.setup(ctx);
      } catch (error) {
        if (isActive()) unload();
        throw error;
      }
    },
    onunload: unload
  };
}

// packages/knowledge/src/references.ts
function maskNonReferences(text) {
  const out = text.split("");
  const mask = (start, end) => {
    for (let i = start; i < end; i++) if (out[i] !== "\n") out[i] = " ";
  };
  const fences = /(^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n/g;
  let fence;
  while (fence = fences.exec(text)) {
    const start = fence.index + fence[1].length;
    const marker = fence[2];
    const closing = new RegExp(`^\\s*${marker[0]}{${marker.length},}\\s*$`, "gm");
    closing.lastIndex = fences.lastIndex;
    const end = closing.exec(text);
    mask(start, end ? closing.lastIndex : text.length);
    fences.lastIndex = end ? closing.lastIndex : text.length;
  }
  let visible = out.join("");
  const inline = /(`+)([^\n]*?)\1/g;
  let match;
  while (match = inline.exec(visible)) mask(match.index, inline.lastIndex);
  visible = out.join("");
  for (let i = 0; i < visible.length - 1; i++) if (visible[i] === "\\") {
    mask(i, i + 2);
    i++;
  }
  visible = out.join("");
  const targets = /\]\((?:\\.|[^)\n])*\)/g;
  while (match = targets.exec(visible)) mask(match.index + 2, targets.lastIndex - 1);
  return out.join("");
}
function extractReferences(text) {
  const visible = maskNonReferences(text);
  const refs = [];
  for (let i = 0; i < visible.length; ) {
    const hash = visible[i] === "#" && (i === 0 || /[\s([{"',;:]/.test(visible[i - 1]));
    const begin = hash ? i + 1 : i;
    if (visible.startsWith("[[", begin)) {
      let depth = 1, cursor = begin + 2;
      for (; cursor < visible.length && depth; cursor++) {
        if (visible.startsWith("[[", cursor)) {
          depth++;
          cursor++;
        } else if (visible.startsWith("]]", cursor)) {
          depth--;
          cursor++;
        }
      }
      if (depth === 0) {
        const value2 = text.slice(begin + 2, cursor - 2).trim();
        if (value2) refs.push({ kind: hash ? "tag" : "page", value: value2, start: i, end: cursor });
        i = cursor;
        continue;
      }
    }
    if (visible.startsWith("((", i)) {
      const end = visible.indexOf("))", i + 2);
      if (end >= 0) {
        const value2 = visible.slice(i + 2, end).trim();
        if (/^[a-zA-Z0-9_-]{9}$/.test(value2) || /^[0-9a-fA-F-]{36}$/.test(value2)) {
          refs.push({ kind: "block", value: value2, start: i, end: end + 2 });
          i = end + 2;
          continue;
        }
      }
    }
    if (hash) {
      const tag = visible.slice(i + 1).match(/^[^\s#\[\](){}<>"'`,.;:!?，。；：！？]+/u)?.[0];
      if (tag) {
        refs.push({ kind: "tag", value: tag, start: i, end: i + 1 + tag.length });
        i += tag.length + 1;
        continue;
      }
    }
    i++;
  }
  return refs;
}

// packages/graph-health/src/analyze.ts
var defaultOptions = { exclusions: ["roam/js", "roam/css", "roam/templates", "roam/depot", "roam/depot/*"], ignoreJournals: true, includeOrphans: true };
var BUILTIN_PAGES = /* @__PURE__ */ new Set(["TODO", "DONE", "embed", "table", "query", "kanban", "video", "youtube", "iframe", "pdf", "mentions", "word-count", "slider", "encrypt", "diagram", "calc", "POMO", "date", "Anonymous", "roam/comments", "roam/memo"]);
function isJournal(title) {
  return /^\d{4}-\d{2}-\d{2}$/.test(title) || /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(st|nd|rd|th), \d{4}$/.test(title);
}
function excluded(title, rules) {
  return rules.some((raw) => {
    const rule = raw.trim();
    return rule && (rule.endsWith("*") ? title.startsWith(rule.slice(0, -1)) : title === rule);
  });
}
function* analyzeSteps(pages, blocks, options) {
  const byTitle = new Map(pages.map((page) => [page.title, page]));
  const existingIds = /* @__PURE__ */ new Set([...pages.map((page) => page.uid), ...blocks.map((block) => block.uid)]);
  const byUid = new Map(pages.map((page) => [page.uid, page]));
  const blockPage = new Map(blocks.filter((block) => block.pageUid).map((block) => [block.uid, block.pageUid]));
  const ignored = new Set(pages.filter((page) => BUILTIN_PAGES.has(page.title) || excluded(page.title, options.exclusions) || options.ignoreJournals && isJournal(page.title)).map((page) => page.uid));
  const attributePages = /* @__PURE__ */ new Set();
  const content = /* @__PURE__ */ new Set(), inbound = /* @__PURE__ */ new Map(), outbound = /* @__PURE__ */ new Map();
  const findings = [];
  const namespaceParents = new Set(pages.flatMap((page) => {
    const parts = page.title.split("/");
    return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join("/"));
  }));
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const page = block.pageUid ? byUid.get(block.pageUid) : byTitle.get(block.pageTitle ?? "");
    if (page && block.text.trim()) content.add(page.uid);
    {
      const reportSource = !page || !ignored.has(page.uid);
      const seen = /* @__PURE__ */ new Set();
      const attribute = /^\s*([^:\n`]+?)::/.exec(block.text)?.[1]?.trim();
      const attributePage = attribute ? byTitle.get(attribute) : void 0;
      if (attributePage && attributePage.uid !== page?.uid) {
        attributePages.add(attributePage.uid);
        add(inbound, attributePage.uid, block.uid);
        if (page) add(outbound, page.uid, attributePage.uid);
      }
      for (const ref of extractReferences(block.text)) {
        const key = `${ref.kind === "block" ? "block" : "page"}:${ref.value}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (ref.kind === "block") {
          if (!existingIds.has(ref.value) && reportSource) findings.push({ kind: "invalid-block-reference", uid: block.uid, title: block.text, sourceUid: block.uid, sourcePage: page?.title ?? block.pageTitle, target: ref.value, references: 1 });
          const targetBlock = blockPage.get(ref.value);
          if (page && targetBlock && page.uid !== targetBlock) {
            add(inbound, targetBlock, block.uid);
            add(outbound, page.uid, targetBlock);
          }
        } else {
          const target = byTitle.get(ref.value);
          if (!target) {
            if (reportSource) findings.push({ kind: "missing-page-reference", uid: block.uid, title: block.text, sourceUid: block.uid, sourcePage: page?.title ?? block.pageTitle, target: ref.value, references: 1 });
          } else if (target.uid !== page?.uid) {
            add(inbound, target.uid, block.uid);
            if (page) add(outbound, page.uid, target.uid);
          }
        }
      }
    }
    if (i % 400 === 0) yield Math.round(i / Math.max(1, blocks.length + pages.length) * 100);
  }
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (!ignored.has(page.uid)) {
      const count = inbound.get(page.uid)?.size ?? 0;
      if (count && !content.has(page.uid) && !attributePages.has(page.uid)) findings.push({ kind: "empty-referenced-page", uid: page.uid, title: page.title, references: count });
      if (options.includeOrphans && !count && !outbound.get(page.uid)?.size && !namespaceParents.has(page.title)) findings.push({ kind: "orphan-candidate", uid: page.uid, title: page.title, references: 0 });
    }
    if (i % 400 === 0) yield Math.round((blocks.length + i) / Math.max(1, blocks.length + pages.length) * 100);
  }
  return { scannedPages: pages.length, scannedBlocks: blocks.length, excludedPages: ignored.size, findings, generatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  function add(map, key, value2) {
    const set = map.get(key) ?? /* @__PURE__ */ new Set();
    set.add(value2);
    map.set(key, set);
  }
}
async function scanGraph(pages, blocks, options, signal, progress) {
  const iterator = analyzeSteps(pages, blocks, options);
  let result = iterator.next();
  while (!result.done) {
    if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
    progress(result.value);
    await new Promise((resolve) => setTimeout(resolve, 0));
    result = iterator.next();
  }
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  progress(100);
  return result.value;
}

// packages/graph-health/src/index.ts
var index_default = definePlugin({ id: "roam-graph-health", title: ["\u56FE\u8C31\u4F53\u68C0", "Graph health"], setup(ctx) {
  ctx.command("\u56FE\u8C31\u4F53\u68C0\uFF1A\u53EA\u8BFB\u626B\u63CF", "Graph health: read-only scan", () => {
    ctx.openPanel("\u56FE\u8C31\u4F53\u68C0", "Graph health", (body) => {
      const intro = document.createElement("p");
      intro.textContent = ctx.t("\u4EC5\u626B\u63CF\uFF0C\u4E0D\u4FEE\u6539\u56FE\u8C31\u3002\u7A7A\u9875\u548C\u72EC\u7ACB\u9875\u53EA\u662F\u5F85\u68C0\u67E5\u5019\u9009\u3002", "Read-only scan. Empty and isolated pages are review candidates, not errors.");
      body.append(intro);
      const saved = ctx.storage.get("options", defaultOptions);
      const label = document.createElement("label");
      label.textContent = ctx.t("\u5FFD\u7565\u9875\u9762\uFF1A\u6BCF\u884C\u4E00\u4E2A\u7CBE\u786E\u6807\u9898\uFF0C\u6216\u4EE5 * \u7ED3\u5C3E\u7684\u524D\u7F00", "Ignore pages: one exact title or prefix ending in * per line");
      const exclusions = document.createElement("textarea");
      exclusions.value = saved.exclusions.join("\n");
      exclusions.rows = 4;
      exclusions.style.width = "100%";
      label.append(exclusions);
      body.append(label);
      const checks = document.createElement("div");
      const check = (zh, en, value2) => {
        const item = document.createElement("label"), input = document.createElement("input");
        input.type = "checkbox";
        input.checked = value2;
        item.append(input, document.createTextNode(ctx.t(zh, en)));
        checks.append(item);
        return input;
      };
      const journals = check("\u5FFD\u7565\u6BCF\u65E5\u7B14\u8BB0", "Ignore daily notes", saved.ignoreJournals);
      const orphans = check("\u5305\u542B\u5B64\u7ACB\u5019\u9009", "Include isolated candidates", saved.includeOrphans);
      body.append(checks);
      const start = document.createElement("button");
      start.textContent = ctx.t("\u5F00\u59CB\u626B\u63CF", "Start scan");
      const cancel = document.createElement("button");
      cancel.textContent = ctx.t("\u53D6\u6D88", "Cancel");
      cancel.disabled = true;
      const download = document.createElement("button");
      download.textContent = ctx.t("\u4E0B\u8F7D JSON \u62A5\u544A", "Download JSON report");
      download.disabled = true;
      body.append(start, cancel, download);
      const status = document.createElement("p");
      status.setAttribute("role", "status");
      body.append(status);
      const filter = document.createElement("select");
      filter.setAttribute("aria-label", ctx.t("\u7ED3\u679C\u7C7B\u578B", "Finding type"));
      const kinds = [["all", "\u6240\u6709\u7ED3\u679C", "All findings"], ["invalid-block-reference", "\u5931\u6548\u5757\u5F15\u7528", "Invalid block references"], ["missing-page-reference", "\u672A\u627E\u5230\u9875\u9762", "Unresolved pages"], ["empty-referenced-page", "\u7A7A\u88AB\u5F15\u9875\u9762", "Referenced empty pages"], ["orphan-candidate", "\u5B64\u7ACB\u5019\u9009", "Isolated candidates"]];
      for (const [value2, zh, en] of kinds) {
        const option = document.createElement("option");
        option.value = value2;
        option.textContent = ctx.t(zh, en);
        filter.append(option);
      }
      body.append(filter);
      const results = document.createElement("div");
      body.append(results);
      let controller, report, disposed = false;
      const reason = (kind) => ({
        "invalid-block-reference": ctx.t("\u5757 UID \u4E0D\u5728\u5F53\u524D\u53EF\u89C1\u56FE\u8C31\u4E2D\uFF0C\u53EF\u80FD\u5DF2\u5220\u9664\u6216\u65E0\u8BBF\u95EE\u6743\u9650\u3002", "Block UID is absent from the visible graph; it may be deleted or inaccessible."),
        "missing-page-reference": ctx.t("\u5F15\u7528\u6807\u9898\u672A\u5728\u5F53\u524D\u53EF\u89C1\u9875\u9762\u4E2D\u627E\u5230\u3002", "Referenced title is absent from the visible pages."),
        "empty-referenced-page": ctx.t("\u6709\u5916\u90E8\u5F15\u7528\uFF0C\u4F46\u6CA1\u6709\u975E\u7A7A\u5185\u5BB9\uFF1B\u53EF\u80FD\u662F\u6709\u610F\u5EFA\u7ACB\u7684\u7D22\u5F15\u3002", "Has incoming references but no nonempty blocks; it may be an intentional index."),
        "orphan-candidate": ctx.t("\u672A\u53D1\u73B0\u4E0E\u5176\u4ED6\u9875\u9762\u7684\u53EF\u89C1\u94FE\u63A5\uFF1B\u72EC\u7ACB\u9875\u9762\u672C\u8EAB\u4E0D\u662F\u9519\u8BEF\u3002", "No visible links to other pages were found; a standalone page is not inherently wrong.")
      })[kind];
      const render = () => {
        results.replaceChildren();
        if (!report) return;
        const visible = report.findings.filter((item) => filter.value === "all" || item.kind === filter.value);
        status.textContent = ctx.t(`\u5DF2\u626B\u63CF ${report.scannedPages} \u9875\u3001${report.scannedBlocks} \u5757\uFF1B\u5FFD\u7565 ${report.excludedPages} \u9875\uFF1B\u5F53\u524D\u663E\u793A ${visible.length} \u9879\u3002`, `Scanned ${report.scannedPages} pages and ${report.scannedBlocks} blocks; excluded ${report.excludedPages} pages; showing ${visible.length} findings.`);
        if (!visible.length) {
          const empty = document.createElement("p");
          empty.textContent = ctx.t("\u6B64\u7B5B\u9009\u6CA1\u6709\u7ED3\u679C\u3002", "No findings match this filter.");
          results.append(empty);
        }
        const list = document.createElement("ol");
        results.append(list);
        let position = 0;
        const batch = () => {
          if (disposed) return;
          for (const item of visible.slice(position, position + 150)) {
            const li = document.createElement("li"), open = document.createElement("button");
            open.textContent = item.sourcePage ? `${item.sourcePage} \xB7 ${item.target}` : item.title;
            open.onclick = () => {
              void ctx.roam.open(item.sourceUid ?? item.uid).catch((error) => ctx.notice(String(error), String(error), true));
            };
            const detail = document.createElement("p");
            detail.textContent = `${reason(item.kind)} ${item.sourceUid ? item.title.slice(0, 240) : ctx.t(`\u5F15\u7528\u6570\uFF1A${item.references}`, `References: ${item.references}`)}`;
            li.append(open, detail);
            list.append(li);
          }
          position += 150;
          if (position < visible.length && list.isConnected) setTimeout(batch, 0);
        };
        batch();
      };
      filter.onchange = render;
      start.onclick = async () => {
        controller?.abort();
        controller = new AbortController();
        const signal = controller.signal;
        const options = { exclusions: exclusions.value.split("\n").map((value2) => value2.trim()).filter(Boolean), ignoreJournals: journals.checked, includeOrphans: orphans.checked };
        start.disabled = true;
        cancel.disabled = false;
        download.disabled = true;
        report = void 0;
        results.replaceChildren();
        status.textContent = ctx.t("\u6B63\u5728\u8BFB\u53D6\u56FE\u8C31\u2026", "Reading graph\u2026");
        try {
          await ctx.storage.set("options", options);
          const [pages, blocks] = await Promise.all([ctx.roam.allPages(), ctx.roam.allBlocks()]);
          if (signal.aborted) return;
          report = await scanGraph(pages, blocks, options, signal, (percent) => {
            if (!disposed) status.textContent = ctx.t(`\u626B\u63CF\u4E2D ${percent}%`, `Scanning ${percent}%`);
          });
          if (!disposed) {
            render();
            download.disabled = false;
          }
        } catch (error) {
          if (!disposed) status.textContent = signal.aborted ? ctx.t("\u626B\u63CF\u5DF2\u53D6\u6D88\u3002", "Scan cancelled.") : ctx.t(`\u626B\u63CF\u5931\u8D25\uFF1A${String(error)}`, `Scan failed: ${String(error)}`);
        } finally {
          if (!disposed) {
            start.disabled = false;
            cancel.disabled = true;
          }
        }
      };
      cancel.onclick = () => controller?.abort();
      download.onclick = () => {
        if (!report) return;
        const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "roam-graph-health.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1e3);
      };
      return () => {
        disposed = true;
        controller?.abort();
      };
    });
  });
} });
export {
  index_default as default
};
//# sourceMappingURL=extension.js.map
