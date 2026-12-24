// Usage & Limits for Claude — background service worker
// Source: GET https://claude.ai/api/organizations/{org}/usage, using the browser's existing claude.ai session.
// Nothing is sent anywhere else; results are kept in chrome.storage.local only.

importScripts("pace.js");

const BASE = "https://claude.ai";
const DEFAULT_SETTINGS = { intervalMin: 5, alertAt: 80 };

chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
chrome.alarms.onAlarm.addListener((a) => a.name === "refresh" && refresh());
chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg.type === "refresh") { refresh().then(() => reply({ ok: true })); return true; }
  if (msg.type === "settings") { setup().then(() => reply({ ok: true })); return true; }
});

async function getSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SETTINGS, ...(settings || {}) };
}

async function setup() {
  const s = await getSettings();
  await chrome.alarms.clear("refresh");
  chrome.alarms.create("refresh", { periodInMinutes: Math.max(1, s.intervalMin) });
  refresh();
}

// Active organization: the lastActiveOrg cookie set by claude.ai, else the first chat-capable org.
async function getOrgId(fetcher) {
  try {
    const c = await chrome.cookies.get({ url: BASE, name: "lastActiveOrg" });
    if (c?.value) return c.value;
  } catch (_) {}
  const orgs = await fetcher("/api/organizations");
  const chat = orgs.find((o) => (o.capabilities || []).includes("chat")) || orgs[0];
  if (!chat) throw new Error("No organization found");
  return chat.uuid;
}

// Method 1: direct read-only request (the browser attaches the claude.ai session cookies).
async function directFetch(path) {
  const r = await fetch(BASE + path, { credentials: "include", headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Method 2 (fallback): same-origin read-only request from inside an open claude.ai tab.
async function tabFetchFactory() {
  const tabs = await chrome.tabs.query({ url: "https://claude.ai/*" });
  if (!tabs.length) return null;
  const tabId = tabs[0].id;
  return async (path) => {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      func: async (p) => {
        const r = await fetch(p, { credentials: "include" });
        return r.ok ? { ok: true, data: await r.json() } : { ok: false, status: r.status };
      },
      args: [path],
    });
    if (!res?.result?.ok) throw new Error(`HTTP ${res?.result?.status}`);
    return res.result.data;
  };
}

async function loadUsage() {
  try {
    const org = await getOrgId(directFetch);
    return await directFetch(`/api/organizations/${org}/usage`);
  } catch (e1) {
    const tf = await tabFetchFactory();
    if (!tf) throw new Error(`${e1.message}. Open a claude.ai tab and make sure you are signed in.`);
    const org = await getOrgId(tf);
    return await tf(`/api/organizations/${org}/usage`);
  }
}

// Keep every field shaped like {utilization, resets_at}
function normalize(raw) {
  const items = [];
  for (const [k, v] of Object.entries(raw || {})) {
    if (k === "extra_usage" && !v?.is_enabled) continue;
    if (v && typeof v === "object" && typeof v.utilization === "number") {
      items.push({ key: k, used: v.utilization, resetsAt: v.resets_at || null });
    }
  }
  items.sort((a, b) => (UW_ORDER.indexOf(a.key) + 1 || 99) - (UW_ORDER.indexOf(b.key) + 1 || 99));
  return { items };
}

async function refresh() {
  const s = await getSettings();
  try {
    const raw = await loadUsage();
    const data = normalize(raw);
    const { last } = await chrome.storage.local.get("last");
    await chrome.storage.local.set({ last: { ...data, fetchedAt: Date.now(), error: null } });
    await recordHistory(data);
    updateBadge(data);
    maybeNotify(data, last, s.alertAt);
  } catch (e) {
    const { last } = await chrome.storage.local.get("last");
    await chrome.storage.local.set({ last: { ...(last || {}), error: e.message, fetchedAt: Date.now() } });
    chrome.action.setBadgeText({ text: "!" });
    chrome.action.setBadgeBackgroundColor({ color: "#888" });
    chrome.action.setTitle({ title: `Usage & Limits for Claude: ${e.message}` });
  }
}

// 24-hour history: one point per refresh (at most one per minute), kept locally.
async function recordHistory({ items }) {
  const now = Date.now();
  const get = (k) => items.find((i) => i.key === k)?.used;
  const { history = [] } = await chrome.storage.local.get("history");
  const last = history[history.length - 1];
  if (last && now - last.t < 60e3) return;
  history.push({ t: now, s: get("five_hour") ?? null, w: get("seven_day") ?? null });
  const cutoff = now - 24 * 3600e3;
  await chrome.storage.local.set({ history: history.filter((p) => p.t >= cutoff) });
}

function updateBadge({ items }) {
  const session = items.find((i) => i.key === "five_hour") || items[0];
  if (!session) return chrome.action.setBadgeText({ text: "" });
  const left = Math.max(0, Math.round(100 - session.used));
  chrome.action.setBadgeText({ text: String(left) });
  chrome.action.setBadgeBackgroundColor({ color: left > 40 ? "#2e7d32" : left > 15 ? "#ef6c00" : "#c62828" });
  const lines = [`Claude: ${left}% of session left`];
  const p = uwPace(session);
  if (p?.hitAt) lines.push(`At this pace: limit at ${uwTime(p.hitAt)}`);
  else if (p) lines.push(`At this pace: ~${Math.round(p.projected)}% by reset`);
  const weekly = items.find((i) => i.key === "seven_day");
  if (weekly) lines.push(`Weekly: ${Math.max(0, Math.round(100 - weekly.used))}% left`);
  chrome.action.setTitle({ title: lines.join("\n") });
}

function maybeNotify({ items }, last, alertAt) {
  for (const it of items) {
    const prev = last?.items?.find((p) => p.key === it.key)?.used ?? 0;
    if (it.used >= alertAt && prev < alertAt) {
      chrome.notifications.create(`uw-${it.key}-${Date.now()}`, {
        type: "basic",
        iconUrl: "icons/icon128.png",
        title: "Claude: limit almost reached",
        message: `${uwLabel(it.key)}: ${Math.round(it.used)}% used`,
      });
    }
  }
}
