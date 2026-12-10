(() => {
  "use strict";

  const button = document.querySelector(".toTop");
  if (!button) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const main = document.getElementById("main");
  const footerBar = document.querySelector(".footerBottom");

  // Sichtbar, sobald gut ein Bildschirm weit gescrollt wurde. Am Seitenende
  // rutscht er über die untere Leiste der Fußzeile, statt Impressum und
  // Datenschutz zu verdecken (--toTopLift, in style.css zu "bottom" addiert).
  let ticking = false;
  function update() {
    ticking = false;
    button.classList.toggle("visible", window.scrollY > window.innerHeight * 0.8);
    const lift = footerBar ? window.innerHeight - footerBar.getBoundingClientRect().top : 0;
    button.style.setProperty("--toTopLift", `${Math.max(0, lift)}px`);
  }
  window.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  window.addEventListener("resize", update);
  update();

  button.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "instant" : "smooth" });

    // Auf der Startseite zurück auf "/", wie ein Klick auf "Start" in der Navigation
    const start = document.querySelector('main section[data-path="/"]');
    if (start && (location.pathname !== "/" || location.search || location.hash)) {
      history.pushState(null, "", "/");
    }

    // Der Button verschwindet oben; Tastatur und Screenreader machen am
    // Seitenanfang weiter. tabindex nur dafür, beim Verlassen wieder weg.
    if (main) {
      main.setAttribute("tabindex", "-1");
      main.addEventListener("blur", () => main.removeAttribute("tabindex"), { once: true });
      main.focus({ preventScroll: true });
    }
  });
})();
