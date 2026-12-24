// 24-hour usage chart (inline SVG, no libraries).
// Lines: session (5 h) and weekly. Gaps are drawn where the browser was closed.

const CH = { w: 272, h: 96, padL: 26, padR: 6, padT: 6, padB: 16 };
const SPAN = 24 * 3600e3;

function chartSvg(history, now = Date.now()) {
  const { w, h, padL, padR, padT, padB } = CH;
  const iw = w - padL - padR, ih = h - padT - padB;
  const x = (t) => padL + ((t - (now - SPAN)) / SPAN) * iw;
  const y = (v) => padT + ih - (Math.min(100, Math.max(0, v)) / 100) * ih;

  const path = (key) => {
    let d = "", prev = null;
    for (const p of history) {
      if (p[key] == null) { prev = null; continue; }
      const gap = prev && p.t - prev.t > 20 * 60e3; // >20 min without data = browser was off
      d += `${!prev || gap ? "M" : "L"}${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`;
      prev = p;
    }
    return d;
  };

  let grid = "";
  for (const v of [0, 50, 100]) {
    grid += `<line x1="${padL}" x2="${w - padR}" y1="${y(v)}" y2="${y(v)}" class="g"/>` +
            `<text x="${padL - 4}" y="${y(v) + 3}" text-anchor="end" class="t">${v}%</text>`;
  }
  for (const hAgo of [24, 18, 12, 6, 0]) {
    const tx = x(now - hAgo * 3600e3);
    grid += `<text x="${tx}" y="${h - 3}" text-anchor="${hAgo ? "middle" : "end"}" class="t">${hAgo ? `-${hAgo}h` : "now"}</text>`;
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" id="chartSvg">
    ${grid}
    <path d="${path("w")}" class="lw"/>
    <path d="${path("s")}" class="ls"/>
    <line id="hoverLine" y1="${padT}" y2="${padT + ih}" class="hl" visibility="hidden"/>
  </svg>`;
}

function renderChart(el, readout, history) {
  if (!history || history.length < 2) {
    el.innerHTML = `<div class="sub">The chart fills in as data is collected (one point per refresh).</div>`;
    readout.textContent = "";
    return;
  }
  el.innerHTML = chartSvg(history);
  const svg = el.querySelector("#chartSvg"), hl = el.querySelector("#hoverLine");
  const { w, padL, padR } = CH, now = Date.now();
  svg.onmousemove = (e) => {
    const r = svg.getBoundingClientRect();
    const t = now - SPAN + ((e.clientX - r.left) * (w / r.width) - padL) / (w - padL - padR) * SPAN;
    let best = history[0];
    for (const p of history) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
    const bx = padL + ((best.t - (now - SPAN)) / SPAN) * (w - padL - padR);
    hl.setAttribute("x1", bx); hl.setAttribute("x2", bx); hl.setAttribute("visibility", "visible");
    const fmt = (v) => (v == null ? "–" : `${Math.round(v)}%`);
    readout.textContent = `${new Date(best.t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · session ${fmt(best.s)} · weekly ${fmt(best.w)}`;
  };
  svg.onmouseleave = () => { hl.setAttribute("visibility", "hidden"); readout.textContent = ""; };
}
