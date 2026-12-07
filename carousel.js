(() => {
  const track = document.getElementById("track");
  const dotsEl = document.getElementById("dots");
  const counter = document.getElementById("counter");
  const n = PROJECTS.length;
  let active = 0;

  const cards = PROJECTS.map((p, i) => {
    const a = document.createElement("a");
    a.className = "card";
    a.href = p.link;
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = `
      <span class="category"></span>
      <h2></h2>
      <p></p>
      <div class="tech"></div>
      <span class="cta">View on GitHub &rarr;</span>`;
    a.querySelector(".category").textContent = p.category;
    a.querySelector("h2").textContent = p.title;
    a.querySelector("p").textContent = p.description;
    const tech = a.querySelector(".tech");
    p.tech.forEach(t => {
      const s = document.createElement("span");
      s.textContent = t;
      tech.appendChild(s);
    });
    if (!p.link.includes("github.com")) a.querySelector(".cta").innerHTML = "Open project &rarr;";

    // Clicking a side card brings it to the centre instead of opening it.
    a.addEventListener("click", e => {
      if (i !== active) { e.preventDefault(); go(i); }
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

  function cssNum(name) {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  }

  function layout() {
    const mainW = cssNum("--main-w");
    const mainH = cssNum("--main-h");
    const sideW = cssNum("--side-w");
    const gap = cssNum("--gap");
    const sideScale = Math.min(sideW / mainW, cssNum("--side-h") / mainH);
    const step1 = mainW / 2 + gap + (sideW / 2);          // centre -> first side card
    const step = sideW + gap;                             // between side cards
    const maxVisible = window.innerWidth < 720 ? 1 : 2;

    cards.forEach((card, i) => {
      // Shortest signed distance around the loop
      let d = (i - active + n) % n;
      if (d > n / 2) d -= n;
      const abs = Math.abs(d);
      const x = abs === 0 ? 0 : Math.sign(d) * (step1 + (abs - 1) * step);
      const scale = abs === 0 ? 1 : sideScale;
      card.style.transform = `translateX(${x}px) scale(${scale})`;
      card.style.opacity = abs > maxVisible ? 0 : 1;
      card.style.pointerEvents = abs > maxVisible ? "none" : "auto";
      card.style.zIndex = 10 - abs;
      card.classList.toggle("is-active", abs === 0);
      card.tabIndex = abs === 0 ? 0 : -1;
      card.setAttribute("aria-hidden", abs > maxVisible ? "true" : "false");
    });
    dots.forEach((d, i) => d.setAttribute("aria-selected", i === active ? "true" : "false"));
    counter.textContent = `${active + 1} / ${n} — ${PROJECTS[active].title}`;
  }

  function go(i) {
    active = (i + n) % n;
    layout();
  }

  document.querySelector(".prev").addEventListener("click", () => go(active - 1));
  document.querySelector(".next").addEventListener("click", () => go(active + 1));
  document.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") go(active - 1);
    if (e.key === "ArrowRight") go(active + 1);
  });

  // Swipe on touch screens
  let startX = null;
  track.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, { passive: true });
  track.addEventListener("touchend", e => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
    startX = null;
  });

  window.addEventListener("resize", layout);

  // Place cards instantly on first load; animate only on later moves.
  track.classList.add("no-anim");
  layout();
  track.offsetHeight; // apply the positions before turning animations back on
  track.classList.remove("no-anim");
})();
