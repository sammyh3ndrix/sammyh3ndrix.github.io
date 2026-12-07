(() => {
  const THEMES = [
    { id: "system",    name: "System",        hint: "Match my device" },
    { id: "light",     name: "Light" },
    { id: "dark",      name: "Dark" },
    { id: "terminal",  name: "Terminal" },
    { id: "contrast",  name: "High contrast" },
    { id: "blueprint", name: "Blueprint" },
  ];

  const root = document.documentElement;
  const btn = document.getElementById("theme-btn");
  const menu = document.getElementById("theme-menu");
  const label = document.getElementById("theme-label");
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");

  let choice = "system";
  try { choice = localStorage.getItem("theme") || "system"; } catch (e) {}
  if (!THEMES.some(t => t.id === choice)) choice = "system";

  // Build the menu
  const items = THEMES.map(t => {
    const li = document.createElement("li");
    li.setAttribute("role", "none");
    const b = document.createElement("button");
    b.setAttribute("role", "menuitemradio");
    b.dataset.value = t.id;
    const sw = document.createElement("span");
    sw.className = `swatch swatch-${t.id}`;
    sw.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = t.name;
    b.append(sw, text);
    b.addEventListener("click", () => { set(t.id); close(); btn.focus(); });
    li.appendChild(b);
    menu.appendChild(li);
    return b;
  });

  function apply() {
    const resolved = choice === "system" ? (darkQuery.matches ? "dark" : "light") : choice;
    root.setAttribute("data-theme", resolved);
    items.forEach(b => b.setAttribute("aria-checked", String(b.dataset.value === choice)));
    const current = THEMES.find(t => t.id === choice);
    label.textContent = current.name;
    btn.setAttribute("aria-label", `Theme: ${current.name}. Change theme`);
  }

  function set(id) {
    choice = id;
    try { localStorage.setItem("theme", id); } catch (e) {}
    apply();
  }

  function open() {
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    (items.find(b => b.dataset.value === choice) || items[0]).focus();
  }
  function close() {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", () => (menu.hidden ? open() : close()));
  document.addEventListener("click", e => {
    if (!menu.hidden && !e.target.closest(".theme-picker")) close();
  });
  menu.addEventListener("keydown", e => {
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === "Escape") { close(); btn.focus(); }
    if (e.key === "Tab") close();
    e.stopPropagation(); // keep arrow keys from also moving the carousel
  });

  // Follow the device setting live when "System" is chosen
  darkQuery.addEventListener("change", () => { if (choice === "system") apply(); });

  apply();
})();
