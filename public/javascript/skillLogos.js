/*
 * Fähigkeiten (index): Spalten mit mehreren Logos (HTML, CSS, JavaScript)
 * stehen übereinander in voller Größe, wenn der Text daneben mindestens so
 * hoch ist; sonst als Pyramide (CSS-Standard, auch ohne JS). Neu geprüft,
 * sobald sich die Texthöhe ändert (Breite, Schriftladen, Zoom).
 */
(() => {
  "use strict";

  const STACKED = "stacked";

  function update(logos, text) {
    // zur Probe übereinander stellen und messen; der Text hängt nicht von
    // den Logos ab (feste Spaltenbreite), es gibt also keine Schleife
    logos.classList.add(STACKED);
    const fits = logos.offsetHeight <= text.offsetHeight;
    logos.classList.toggle(STACKED, fits);
  }

  document.querySelectorAll("#about .skillLogos").forEach((logos) => {
    const text = logos.nextElementSibling;
    if (!text || logos.querySelectorAll("img").length < 3) return;

    new ResizeObserver(() => update(logos, text)).observe(text);
  });
})();
