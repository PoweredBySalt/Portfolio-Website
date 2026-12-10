(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const menu = document.getElementById("hamburgerMenu");
  const openButton = document.getElementById("menuOpen");
  const closeButton = document.getElementById("menuClose");

  const mobileLayout = window.matchMedia("(max-width: 1000px)");

  // Elemente, die beim Öffnen des Menüs inert gesetzt wurden
  let inertOutside = [];

  function isMenuOpen() {
    return !menu.inert;
  }

  // Bei offenem Menü ist alles außerhalb inert, damit der Fokus
  // (Tab, Screenreader) nicht hinter das Overlay wandern kann.
  function setOutsideInert(inert) {
    if (!inert) {
      inertOutside.forEach((element) => (element.inert = false));
      inertOutside = [];
      return;
    }
    for (let node = menu; node !== document.body; node = node.parentElement) {
      [...node.parentElement.children].forEach((sibling) => {
        if (sibling === node || sibling.inert) return;
        sibling.inert = true;
        inertOutside.push(sibling);
      });
    }
  }

  function setMenuOpen(open) {
    menu.inert = !open;
    setOutsideInert(open);
    // Sperrt das Scrollen der Seite hinter dem Menü (siehe style.css)
    document.documentElement.classList.toggle("menuOpen", open);
    openButton.setAttribute("aria-expanded", String(open));
    gsap.to(menu, {
      xPercent: open ? -100 : 0,
      duration: reduceMotion.matches ? 0 : 0.3,
    });
  }

  function openMenu() {
    setMenuOpen(true);
    closeButton.focus();
  }

  function closeMenu(restoreFocus) {
    setMenuOpen(false);
    if (restoreFocus) openButton.focus();
  }

  if (menu && openButton && closeButton) {
    openButton.addEventListener("click", openMenu);
    closeButton.addEventListener("click", () => closeMenu(true));
    menu
      .querySelectorAll("a")
      .forEach((link) => link.addEventListener("click", () => closeMenu(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isMenuOpen()) closeMenu(true);
    });
    // Über 1000px ist das Menü ausgeblendet; offen bliebe sonst die Seite inert
    mobileLayout.addEventListener("change", () => {
      if (!mobileLayout.matches && isMenuOpen()) closeMenu(false);
    });
  }

  // Kopfzeile: beim Herunterscrollen gleitet die Leiste weg (die Kante
  // bleibt sichtbar), beim Hochscrollen kommt sie zurück. Sichtbar bleibt
  // sie ganz oben, bei offenem Menü und solange der Fokus in ihr liegt.
  // Mit Maus kommt sie auch zurück, wenn der Zeiger an die Kante oben
  // fährt, und bleibt, solange er über Leiste oder Kante ist.
  const header = document.getElementById("header");
  const nav = header && header.querySelector(".navigation");

  if (nav) {
    const SCROLL_THRESHOLD = 8; // px, kleine Zuckungen ignorieren
    let lastY = window.scrollY;
    let pointerNear = false;
    let shownByPointer = false; // nur dann beim Wegfahren wieder verstecken
    // Nach einem Klick auf einen Abschnittslink (sectionUrls.js) bleibt die
    // Leiste versteckt, bis das Scrollen dorthin vorbei ist, auch nach oben
    let navLocked = false;
    let unlockTimer;
    const unlockSoon = () => {
      clearTimeout(unlockTimer);
      unlockTimer = setTimeout(() => {
        navLocked = false;
        lastY = window.scrollY;
      }, 200);
    };
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

    // Auch ohne Maus (Handy, Tablet): dort holt Hochscrollen die Leiste
    // zurück. Sie nahm auf dem Handy sonst dauerhaft 6rem (Leiste + Kante,
    // ~12% des Bildschirms) weg. Auf Touch verschwindet die Kante mit
    // (style.css, Abschnitt 5), weil sie dort nichts zurückholen kann.
    const setNavHidden = (hidden) =>
      header.classList.toggle("navHidden", hidden);

    window.addEventListener(
      "scroll",
      () => {
        if (navLocked) {
          unlockSoon();
          return;
        }
        const y = window.scrollY;
        const delta = y - lastY;
        if (Math.abs(delta) < SCROLL_THRESHOLD) return;
        lastY = y;
        const keepVisible =
          y < nav.offsetHeight ||
          document.documentElement.classList.contains("menuOpen") ||
          nav.contains(document.activeElement) ||
          pointerNear;
        if (delta < 0) shownByPointer = false;
        setNavHidden(!keepVisible && delta > 0);
      },
      { passive: true },
    );
    nav.addEventListener("focusin", () => setNavHidden(false));

    // Liegt die Maus dabei auf der Leiste (Klick in der Navigation), bleibt
    // sie sichtbar und verschwindet erst, wenn die Maus sie verlässt
    // (shownByPointer). sectionUrls.js liest den Zustand gleich danach und
    // rechnet die Leistenhöhe dann in die Zielposition ein.
    document.addEventListener("sectionnav", () => {
      navLocked = true;
      shownByPointer = pointerNear;
      setNavHidden(!pointerNear);
      unlockSoon();
    });

    // Zone: versteckt nur die sichtbare Kante, sichtbar Leiste plus Kante.
    // Die Kante ist .magneticEdge (magneticEdges.js) oder sonst das
    // ::after mit --edgeHeight (3rem = 48px).
    const edgeHeight = () => {
      const edge = nav.querySelector(":scope > .magneticEdge");
      return edge ? edge.offsetHeight : 48;
    };
    document.addEventListener(
      "mousemove",
      (event) => {
        if (!finePointer.matches) return;
        const hidden = header.classList.contains("navHidden");
        const zone = hidden ? edgeHeight() : nav.offsetHeight + edgeHeight();
        const near = event.clientY <= zone;
        if (near === pointerNear) return;
        pointerNear = near;
        if (near) {
          shownByPointer = hidden;
          setNavHidden(false);
        }
        // weggefahren: wieder verstecken, wenn die Maus sie hervorgeholt hat
        // und die Seite weiter unten steht
        else if (
          shownByPointer &&
          window.scrollY >= nav.offsetHeight &&
          !nav.contains(document.activeElement) &&
          !document.documentElement.classList.contains("menuOpen")
        ) {
          setNavHidden(true);
        }
      },
      { passive: true },
    );
    document.documentElement.addEventListener("mouseleave", () => {
      pointerNear = false;
    });
  }

  function fitUnderline(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
    if (!rects.length) return;

    const left = Math.min(...rects.map((rect) => rect.left));
    const right = Math.max(...rects.map((rect) => rect.right));
    element.style.setProperty("--underlineW", `${right - left}px`);
  }

  const underlineObserver = new ResizeObserver((entries) =>
    entries.forEach((entry) => fitUnderline(entry.target)),
  );

  document.fonts.ready.then(() => {
    document
      .querySelectorAll("h1, h2, .aboutSkillsTitle, .projectTile .tileTitle")
      .forEach((heading) => {
        fitUnderline(heading);
        underlineObserver.observe(heading);
      });
  });
})();
