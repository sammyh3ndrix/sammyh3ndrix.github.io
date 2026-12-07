// Activity section: weekly GitHub contributions as a line chart.
// Data comes from data/activity.json, refreshed daily by a GitHub Action.
(() => {
  const svg = document.getElementById("activity-svg");
  const fig = document.getElementById("activity-chart");
  const tip = document.getElementById("chart-tip");
  const stats = document.getElementById("activity-stats");
  const rows = document.getElementById("activity-rows");
  const NS = "http://www.w3.org/2000/svg";
  const fmtDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const fmtShort = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const fmtMonth = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
  const fmtMonthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  let weeks = [];
  let focusIndex = -1;
  let geom = null;

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function niceStep(max) {
    for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if (max / s <= 4) return s;
    return Math.ceil(max / 4);
  }

  function renderStats(data) {
    const peak = weeks.reduce((a, b) => (b.count > a.count ? b : a), weeks[0]);
    const active = weeks.filter(w => w.count > 0).length;
    const items = [
      [data.total.toLocaleString(), "contributions in the last year"],
      [peak.count.toLocaleString(), `in my busiest week (${fmtShort.format(peak.date)})`],
      [active, `active weeks out of ${weeks.length}`],
    ];
    stats.replaceChildren(...items.map(([n, label]) => {
      const div = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = n;
      const span = document.createElement("span");
      span.textContent = label;
      div.append(strong, span);
      return div;
    }));
  }

  function renderTable() {
    const byMonth = new Map();
    weeks.forEach(w => {
      const key = w.start.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) || 0) + w.count);
    });
    rows.replaceChildren(...[...byMonth].map(([key, count]) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = fmtMonthYear.format(new Date(key + "-01T00:00:00Z"));
      const td = document.createElement("td");
      td.textContent = count;
      tr.append(th, td);
      return tr;
    }));
  }

  function draw() {
    if (!weeks.length) return;
    const width = fig.clientWidth;
    const narrow = width < 560;
    const height = narrow ? 230 : 300;
    const m = { top: 30, right: 14, bottom: 30, left: 34 };
    const w = width - m.left - m.right;
    const h = height - m.top - m.bottom;
    const max = Math.max(1, ...weeks.map(d => d.count));
    const step = niceStep(max);
    const yMax = Math.ceil(max / step) * step;
    const x = i => m.left + (i / (weeks.length - 1)) * w;
    const y = v => m.top + h - (v / yMax) * h;
    geom = { x, y, m, w, h, width, height };

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.replaceChildren();

    // Grid and y-axis labels
    const grid = el("g", { class: "ch-grid" }, svg);
    for (let v = 0; v <= yMax; v += step) {
      el("line", { x1: m.left, x2: width - m.right, y1: y(v), y2: y(v), class: v === 0 ? "ch-base" : "" }, grid);
      el("text", { x: m.left - 8, y: y(v) + 4, "text-anchor": "end", class: "ch-label" }, grid).textContent = v;
    }

    // Month labels on the week that contains the 1st
    let shown = 0;
    weeks.forEach((d, i) => {
      const end = new Date(d.date.getTime() + 6 * 864e5);
      if (end.getUTCMonth() !== d.date.getUTCMonth() || d.date.getUTCDate() === 1) {
        const first = d.date.getUTCDate() === 1 ? d.date : new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
        if (!narrow || shown % 2 === 0) {
          const t = el("text", { x: x(i), y: height - 8, "text-anchor": "middle", class: "ch-label" }, grid);
          t.textContent = fmtMonth.format(first);
        }
        shown++;
      }
    });

    // Area and line
    const pts = weeks.map((d, i) => `${x(i).toFixed(1)},${y(d.count).toFixed(1)}`);
    el("path", { d: `M${x(0)},${y(0)} L${pts.join(" L")} L${x(weeks.length - 1)},${y(0)} Z`, class: "ch-area" }, svg);
    el("path", { d: `M${pts.join(" L")}`, class: "ch-line" }, svg);

    // Label the busiest week directly
    const peakI = weeks.reduce((best, d, i) => (d.count > weeks[best].count ? i : best), 0);
    el("circle", { cx: x(peakI), cy: y(weeks[peakI].count), r: 4, class: "ch-dot" }, svg);
    const pl = el("text", { x: x(peakI), y: y(weeks[peakI].count) - 12, "text-anchor": "middle", class: "ch-peak" }, svg);
    pl.textContent = `${weeks[peakI].count} in one week`;

    // Hover layer
    geom.cross = el("line", { y1: m.top, y2: m.top + h, class: "ch-cross", visibility: "hidden" }, svg);
    geom.hover = el("circle", { r: 5, class: "ch-hover", visibility: "hidden" }, svg);
    el("rect", { x: m.left, y: 0, width: w, height: height, fill: "transparent", class: "ch-hit" }, svg);

    if (focusIndex >= 0) showPoint(focusIndex);
  }

  function showPoint(i) {
    if (!geom) return;
    i = Math.max(0, Math.min(weeks.length - 1, i));
    focusIndex = i;
    const d = weeks[i];
    const px = geom.x(i), py = geom.y(d.count);
    geom.cross.setAttribute("x1", px);
    geom.cross.setAttribute("x2", px);
    geom.cross.setAttribute("visibility", "visible");
    geom.hover.setAttribute("cx", px);
    geom.hover.setAttribute("cy", py);
    geom.hover.setAttribute("visibility", "visible");

    tip.replaceChildren();
    const a = document.createElement("span");
    a.textContent = `Week of ${fmtDay.format(d.date)}`;
    const b = document.createElement("strong");
    b.textContent = `${d.count} contribution${d.count === 1 ? "" : "s"}`;
    tip.append(a, b);
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const left = Math.min(Math.max(px - tw / 2, 0), geom.width - tw);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(py - 64, 0)}px`;
  }

  function hidePoint() {
    focusIndex = -1;
    if (!geom) return;
    geom.cross.setAttribute("visibility", "hidden");
    geom.hover.setAttribute("visibility", "hidden");
    tip.hidden = true;
  }

  function indexAt(clientX) {
    const rect = svg.getBoundingClientRect();
    const rel = (clientX - rect.left - geom.m.left) / geom.w;
    return Math.round(rel * (weeks.length - 1));
  }

  svg.addEventListener("pointermove", e => { if (geom) showPoint(indexAt(e.clientX)); });
  svg.addEventListener("pointerleave", hidePoint);
  svg.addEventListener("blur", hidePoint);
  svg.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation(); // don't also move the project carousel
      showPoint((focusIndex < 0 ? weeks.length - 1 : focusIndex) + (e.key === "ArrowRight" ? 1 : -1));
    }
    if (e.key === "Escape") hidePoint();
  });

  let raf = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });

  fetch("data/activity.json", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      weeks = data.weeks.map(w => ({ ...w, date: new Date(w.start + "T00:00:00Z") }));
      renderStats(data);
      renderTable();
      draw();
    })
    .catch(() => {
      stats.textContent = "Activity data couldn't load right now. You can see it on GitHub instead.";
      fig.hidden = true;
    });
})();
