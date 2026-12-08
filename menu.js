(() => {
  const btn = document.getElementById("menu-btn");
  const drawer = document.getElementById("drawer");
  const scrim = document.getElementById("scrim");
  const closeBtn = document.getElementById("drawer-close");

  function setOpen(open) {
    document.body.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
    drawer.setAttribute("aria-hidden", String(!open));
    scrim.hidden = !open;
    if (open) drawer.querySelector("a").focus();
    else btn.focus({ preventScroll: true });
  }

  btn.addEventListener("click", () => setOpen(true));
  closeBtn.addEventListener("click", () => setOpen(false));
  scrim.addEventListener("click", () => setOpen(false));
  drawer.querySelectorAll("ul a").forEach(a => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) setOpen(false);
  });

  document.getElementById("year").textContent = new Date().getFullYear();

  // Copy email (for people without a mail app set up)
  const copy = document.getElementById("copy-email");
  if (copy) copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copy.dataset.email);
      copy.textContent = "Copied";
    } catch (e) {
      copy.textContent = copy.dataset.email;
    }
    setTimeout(() => { copy.textContent = "Copy email"; }, 2000);
  });
})();
