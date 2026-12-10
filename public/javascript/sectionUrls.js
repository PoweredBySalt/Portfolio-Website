(() => {
  "use strict";

  const sections = [...document.querySelectorAll("main section[data-path]")];
  if (!sections.length) return;

  function normalizePath(path) {
    return path.replace(/\/+$/, "") || "/";
  }

  function sectionForPath(path) {
    const normalized = normalizePath(path);
    return sections.find((section) => section.dataset.path === normalized);
  }

  function sectionForUrl(url) {
    if (url.origin !== location.origin) return null;
    if (url.hash.length > 1) {
      return sections.find((section) => section.id === url.hash.slice(1));
    }
    return sectionForPath(url.pathname);
  }

  const nav = document.querySelector("#header .navigation");
  const CONTENT_GAP = 24; // px zwischen Kante und Inhalt (--spaceL)

  // Höhe der gezackten Kante unter der Leiste: .magneticEdge
  // (magneticEdges.js) oder sonst das ::after (--edgeHeight, 3rem)
  function edgeHeight() {
    if (!nav) return 0;
    const edge = nav.querySelector(":scope > .magneticEdge");
    if (edge) return edge.offsetHeight;
    return parseFloat(getComputedStyle(nav, "::after").height) || 48;
  }

  // Scrollt so, dass der Inhalt des Abschnitts (nach seinem Innenabstand)
  // direkt unter der Kante beginnt. Die Leiste wird dafür ausgeblendet
  // (site.js, Ereignis "sectionnav"), sonst wäre oben zu wenig Platz und
  // z. B. "Ebenfalls im Einsatz" auf Laptops abgeschnitten. Start: ganz nach oben.
  function scrollToSection(section, behavior) {
    if (section.dataset.path === "/") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const padding = parseFloat(getComputedStyle(section).paddingTop) || 0;
    document.dispatchEvent(new CustomEvent("sectionnav"));
    // Bleibt die Leiste sichtbar (Maus auf ihr, site.js), kommt ihre Höhe dazu
    const header = document.getElementById("header");
    const barHeight =
      nav && header && !header.classList.contains("navHidden") ? nav.offsetHeight : 0;
    const top =
      section.getBoundingClientRect().top + window.scrollY +
      padding - edgeHeight() - barHeight - CONTENT_GAP;
    window.scrollTo({ top: Math.max(0, top), behavior });
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    // Kleines Extra: der Hero-Titel (data-section-link) verhält sich bei
    // Mausklick wie ein Link, ist aber keiner (kein Tab-Halt, für Screen-
    // reader nur Überschrift)
    const easterEgg = event.target.closest("[data-section-link]");
    const link = easterEgg ? null : event.target.closest("a[href]");
    if (!easterEgg && (!link || link.target)) return;
    const section = easterEgg
      ? sectionForPath(easterEgg.dataset.sectionLink)
      : sectionForUrl(new URL(link.href));
    if (!section) return;

    event.preventDefault();
    if (normalizePath(location.pathname) !== section.dataset.path || location.search || location.hash) {
      history.pushState(null, "", section.dataset.path);
    }
    scrollToSection(section, "auto");
    focusSection(section);
  });

  // Moves keyboard and screen reader focus to the section (otherwise it stays
  // on the link, or on nothing after the mobile menu closed). tabindex is only
  // set for this, so mouse clicks inside the section don't focus it later.
  function focusSection(section) {
    if (!section.hasAttribute("tabindex")) {
      section.setAttribute("tabindex", "-1");
      section.addEventListener(
        "blur",
        () => section.removeAttribute("tabindex"),
        { once: true },
      );
    }
    section.focus({ preventScroll: true });
  }

  const initialSection = sectionForUrl(new URL(location.href));
  if (initialSection && location.hash) {
    history.replaceState(null, "", initialSection.dataset.path);
  }
  if (initialSection && initialSection.dataset.path !== "/") {
    let userScrolled = false;
    const markScrolled = () => (userScrolled = true);
    ["wheel", "touchstart", "keydown"].forEach((type) =>
      window.addEventListener(type, markScrolled, { once: true, passive: true }),
    );

    scrollToSection(initialSection, "instant");
    window.addEventListener("load", () => {
      if (!userScrolled) scrollToSection(initialSection, "instant");
    });
  }
})();
