const $ = (id) => document.getElementById(id);

function fmtReset(iso) {
  if (!iso) return "";
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return "resets now";
  const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), d = Math.floor(h / 24);
  return `resets in ${d >= 1 ? `${d}d ${h % 24}h` : `${h}h ${m}m`} (${uwTime(iso)})`;
}

function fmtPace(it) {
  const p = uwPace(it);
  if (!p) return "";
  if (p.hitAt) return `<div class="pace warn">⚠ At this pace you'll hit the limit at ${uwTime(p.hitAt)}</div>`;
  return `<div class="pace">At this pace: ~${Math.round(p.projected)}% by reset — you're fine</div>`;
}

const color = (left) => (left > 40 ? "#2e7d32" : left > 15 ? "#ef6c00" : "#c62828");

async function render() {
  const { last, history } = await chrome.storage.local.get(["last", "history"]);
  renderChart($("chart"), $("readout"), history);
  const list = $("list");
  list.innerHTML = "";
  $("err").hidden = !last?.error;
  $("err").textContent = last?.error ? `Error: ${last.error}` : "";
  for (const it of last?.items || []) {
    const left = Math.max(0, 100 - it.used);
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div class="top"><span>${uwLabel(it.key)}</span><span class="left">${Math.round(left)}% left</span></div>
      <div class="bar"><div class="fill" style="width:${Math.min(100, it.used)}%;background:${color(left)}"></div></div>
      <div class="sub">${Math.round(it.used)}% used${it.resetsAt ? ` · ${fmtReset(it.resetsAt)}` : ""}</div>
      ${fmtPace(it)}`;
    list.appendChild(row);
  }
  $("updated").textContent = last?.fetchedAt
    ? `Updated: ${new Date(last.fetchedAt).toLocaleTimeString("en-GB")}` : "No data yet";
}

async function loadSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  $("interval").value = settings?.intervalMin ?? 5;
  $("alert").value = settings?.alertAt ?? 80;
}

$("refresh").onclick = async () => {
  $("refresh").textContent = "…";
  await chrome.runtime.sendMessage({ type: "refresh" });
  $("refresh").textContent = "↻";
  render();
};
$("save").onclick = async () => {
  await chrome.storage.local.set({ settings: { intervalMin: +$("interval").value || 5, alertAt: +$("alert").value || 80 } });
  await chrome.runtime.sendMessage({ type: "settings" });
  render();
};

chrome.storage.onChanged.addListener(render);
loadSettings();
render();
chrome.runtime.sendMessage({ type: "refresh" });
