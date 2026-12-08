(() => {
  const section = document.getElementById("projects");
  const carousel = section.querySelector(".carousel");
  const track = document.getElementById("track");
  const dotsEl = document.getElementById("dots");
  const counter = document.getElementById("counter");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const n = PROJECTS.length;
  let active = 0;
  let spinTurns = 0; // grows by one full turn each time you move (when Motion is Spin)

  // ---------- View settings (saved between visits) ----------
  const DEFAULTS = { layout: "horizontal", shape: "square", motion: "spin" };
  const OPTIONS = {
    layout: ["horizontal", "diagonal", "grid"],
    shape: ["square", "circle"],
    motion: ["spin", "slide"],
  };
  let view = { ...DEFAULTS };
  try { Object.assign(view, JSON.parse(localStorage.getItem("projectView") || "{}")); } catch (e) {}
  for (const k in OPTIONS) if (!OPTIONS[k].includes(view[k])) view[k] = DEFAULTS[k];

  // ---------- Build cards and dots ----------
  const cards = PROJECTS.map((p, i) => {
    const a = document.createElement("a");
    a.className = "card";
    if (p.brand) a.classList.add(`brand-${p.brand}`);
    a.href = p.link;
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = `
      <span class="category"></span>
      <h3></h3>
      <p></p>
      <span class="tech"></span>
      <span class="cta"></span>`;
    a.querySelector(".category").textContent = p.category;
    a.querySelector("h3").textContent = p.title;
    a.querySelector("p").textContent = p.description;
    a.querySelector(".tech").textContent = p.tech.join(", ");
    a.querySelector(".cta").textContent = p.cta || (p.link.includes("github.com") ? "Open on GitHub" : "Open project");

    // In a carousel, clicking a side card brings it to the centre instead of opening it.
    a.addEventListener("click", e => {
      if (view.layout !== "grid" && i !== active) { e.preventDefault(); go(i); }
    });
    track.appendChild(a);

    const dot = document.createElement("button");
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", p.title);
    dot.addEventListener("click", () => go(i));
    dotsEl.appendChild(dot);
    return a;
  });
  const dots = [...dotsEl.children];

  function cssNum(el, name) {
    return parseFloat(getComputedStyle(el).getPropertyValue(name));
  }

  // ---------- Where each card goes, by distance d from the selected card ----------
  function horizontal(d, abs, w, h, mobile) {
    const sideScale = Math.min(cssNum(carousel, "--side-w") / w, cssNum(carousel, "--side-h") / h);
    const gap = cssNum(carousel, "--gap");
    const sideW = w * sideScale;
    const x = abs === 0 ? 0 : Math.sign(d) * (w / 2 + gap + sideW / 2 + (abs - 1) * (sideW + gap));
    const visible = abs <= (mobile ? 1 : 2);
    return { x, y: 0, s: abs === 0 ? 1 : sideScale, o: visible ? 1 : 0, visible };
  }

  // Top-left corner -> bottom-right corner. Cards shrink and fade toward the corners.
  function diagonal(d, abs, w, h, mobile) {
    const scales = [1, 0.55, 0.38, 0.28];
    const [kx, ky] = mobile ? [0.22, 0.86] : [0.85, 0.74]; // steeper on phones
    let along = 0;
    for (let k = 1; k <= abs; k++) {
      const a = scales[Math.min(k - 1, 3)], b = scales[Math.min(k, 3)];
      along += (a + b) / 2;
    }
    const sign = Math.sign(d);
    const opacity = [1, 0.95, mobile ? 0 : 0.55][abs] ?? 0;
    return {
      x: sign * along * w * kx,
      y: sign * along * h * ky,
      s: scales[Math.min(abs, 3)],
      o: opacity,
      visible: opacity > 0,
    };
  }

  function layout() {
    const grid = view.layout === "grid";

    if (grid) {
      cards.forEach(card => {
        card.style.transform = card.style.opacity = card.style.pointerEvents = card.style.zIndex = "";
        card.classList.remove("is-active");
        card.tabIndex = 0;
        card.removeAttribute("aria-hidden");
      });
      counter.textContent = "";
      return;
    }

    const w = cards[0].offsetWidth;   // un-transformed size of a card
    const h = cards[0].offsetHeight;
    const mobile = window.innerWidth < 720;
    const place = view.layout === "diagonal" ? diagonal : horizontal;
    const spin = spinTurns * 360;

    cards.forEach((card, i) => {
      // Shortest signed distance around the loop
      let d = (i - active + n) % n;
      if (d > n / 2) d -= n;
      const abs = Math.abs(d);
      const p = place(d, abs, w, h, mobile);
      card.style.transform =
        `perspective(1400px) translate(${p.x}px, ${p.y}px) rotateY(${spin}deg) scale(${p.s})`;
      card.style.opacity = p.o;
      card.style.pointerEvents = p.visible ? "auto" : "none";
      card.style.zIndex = 10 - abs;
      card.classList.toggle("is-active", abs === 0);
      card.tabIndex = abs === 0 ? 0 : -1;
      card.setAttribute("aria-hidden", p.visible ? "false" : "true");
    });
    dots.forEach((dot, i) => dot.setAttribute("aria-selected", i === active ? "true" : "false"));
    counter.textContent = `${active + 1} of ${n}`;
  }

  function go(i) {
    if (view.layout === "grid") return;
    const target = (i + n) % n;
    if (target === active) return;
    let d = (target - active + n) % n;
    if (d > n / 2) d -= n;
    if (view.motion === "spin" && !reduceMotion.matches) spinTurns += Math.sign(d);
    active = target;
    layout();
  }

  // ---------- Apply settings ----------
  function withoutAnimation(fn) {
    track.classList.add("no-anim");
    fn();
    track.offsetHeight; // apply positions before turning animations back on
    track.classList.remove("no-anim");
  }

  function applyView(animate) {
    for (const k in OPTIONS) {
      OPTIONS[k].forEach(v => carousel.classList.toggle(`${k}-${v}`, view[k] === v));
    }
    const grid = view.layout === "grid";
    section.classList.toggle("is-grid", grid);
    section.querySelectorAll("[data-set]").forEach(b => {
      b.setAttribute("aria-pressed", String(view[b.dataset.set] === b.dataset.value));
      if (b.dataset.set === "motion") b.disabled = grid;
    });
    document.getElementById("motion-note").hidden = !grid;
    if (animate) layout(); else withoutAnimation(layout);
  }

  section.querySelectorAll("[data-set]").forEach(b => {
    b.addEventListener("click", () => {
      const key = b.dataset.set;
      if (view[key] === b.dataset.value) return;
      const gridChange = key === "layout" && (view.layout === "grid" || b.dataset.value === "grid");
      view[key] = b.dataset.value;
      try { localStorage.setItem("projectView", JSON.stringify(view)); } catch (e) {}
      // Morph between carousel layouts and shapes; jump when entering or leaving the grid.
      applyView(!gridChange);
    });
  });

  // ---------- Display panel ----------
  const displayBtn = document.getElementById("display-btn");
  const panel = document.getElementById("display-panel");
  function setPanel(open) {
    panel.hidden = !open;
    displayBtn.setAttribute("aria-expanded", String(open));
    if (open) (panel.querySelector('[aria-pressed="true"]') || panel.querySelector("button")).focus();
  }
  displayBtn.addEventListener("click", () => setPanel(panel.hidden));
  document.addEventListener("click", e => {
    if (!panel.hidden && !e.target.closest(".display")) setPanel(false);
  });
  panel.addEventListener("keydown", e => {
    e.stopPropagation(); // keep arrow keys from moving the carousel while choosing
    if (e.key === "Escape") { setPanel(false); displayBtn.focus(); }
  });

  document.getElementById("project-count").textContent = n;

  // ---------- Navigation ----------
  document.querySelector(".prev").addEventListener("click", () => go(active - 1));
  document.querySelector(".next").addEventListener("click", () => go(active + 1));
  document.addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input, textarea, [role=menu]")) return;
    if (e.key === "ArrowLeft" || (view.layout === "diagonal" && e.key === "ArrowUp" && e.target.closest(".carousel"))) go(active - 1);
    if (e.key === "ArrowRight" || (view.layout === "diagonal" && e.key === "ArrowDown" && e.target.closest(".carousel"))) go(active + 1);
  });

  // Swipe on touch screens (sideways, or up/down for the diagonal layout)
  let start = null;
  track.addEventListener("touchstart", e => {
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  track.addEventListener("touchend", e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const delta = view.layout === "diagonal" && Math.abs(dy) > Math.abs(dx) ? dy : dx;
    if (Math.abs(delta) > 40) go(active + (delta < 0 ? 1 : -1));
    start = null;
  });

  window.addEventListener("resize", layout);

  // Place cards instantly on first load; animate only on later moves.
  applyView(false);
})();
