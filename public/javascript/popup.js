(() => {
  "use strict";

  const projectPopup = document.getElementById("projectPopup");
  const projectWindow = document.getElementById("projectPopupWindow");
  const projectHeader = document.getElementById("projectPopupNav");
  const projectContent = document.getElementById("projectPopupContent");
  const projectSlider = document.getElementById("slider");
  const projectSliderList = projectSlider.querySelector("ul");
  // Pfeil-Leiste unter dem Bild: ‹ 1 / 3 ›
  const sliderBar = projectPopup.querySelector(".sliderBar");
  const sliderCount = sliderBar.querySelector(".sliderCount");
  const projectDescription = document.getElementById("projectDescription");
  const descriptionLeft =
    projectDescription.querySelector("#descriptionLeft");
  const descriptionRight =
    projectDescription.querySelector("#descriptionRight");

  const REDUCE_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

  const PIN_PAGE_WHILE_POPUP_OPEN = !CSS.supports("overflow", "clip");

  let isSliding = false;
  let slideWidth = 0;
  let mediaCount = 0;
  let openRequest = 0;
  let popupInformationRequest = null;
  let isPageLocked = false;
  let lockedScrollY = 0;
  // Kachel, die das Popup geöffnet hat; bekommt beim Schließen den Fokus
  // zurück (Safari fokussiert angeklickte Buttons nicht, dann landet der
  // Fokus sonst auf <body>)
  let popupOpener = null;

  function loadPopupInformation() {
    if (!popupInformationRequest) {
      popupInformationRequest = fetch(projectPopup.dataset.source)
        .then((response) => {
          if (!response.ok) {
            throw new Error(
              "JSON konnte nicht geladen werden: " + response.status,
            );
          }
          return response.json();
        })
        .catch((error) => {
          popupInformationRequest = null;
          throw error;
        });
    }
    return popupInformationRequest;
  }

  function lockPageScroll() {
    if (isPageLocked) return;
    isPageLocked = true;
    lockedScrollY = window.scrollY;

    document.documentElement.classList.add("popupOpen");
    if (PIN_PAGE_WHILE_POPUP_OPEN) {
      document.body.style.position = "fixed";
      document.body.style.top = -lockedScrollY + "px";
      document.body.style.width = "100%";
    }
  }

  function unlockPageScroll() {
    if (!isPageLocked) return;
    isPageLocked = false;

    document.documentElement.classList.remove("popupOpen");
    if (PIN_PAGE_WHILE_POPUP_OPEN) {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      window.scrollTo({ top: lockedScrollY, left: 0, behavior: "instant" });
    }
  }

  async function openPopup(popupId) {
    const request = ++openRequest;

    let popupInformation;
    try {
      popupInformation = (await loadPopupInformation())[popupId];
    } catch (error) {
      console.error(error);
      return;
    }
    if (!popupInformation) {
      console.error("Kein Eintrag für Popup " + popupId + " gefunden");
      return;
    }

    updatePopupInformation(popupInformation);
    updateSliderInformation(popupInformation);

    await waitForFirstSlide();
    if (request !== openRequest) return;

    lockPageScroll();
    if (!projectPopup.open) projectPopup.showModal();
    // Jedes Projekt beginnt oben (bis 1200px scrollt der Inhalt unter der
    // Kopfzeile, auf dem Desktop die Beschreibung)
    projectContent.scrollTop = 0;
    projectDescription.scrollTop = 0;
    void projectPopup.offsetWidth;
    projectPopup.style.opacity = "1";

    layoutSlider();
    updateActiveSlide();
  }

  function closePopup() {
    projectPopup.close();
  }

  function resetPopup() {
    openRequest++;
    unlockPageScroll();
    projectPopup.style.opacity = "0";

    projectSliderList
      .querySelectorAll("video")
      .forEach((video) => video.pause());
    projectSliderList.style.width = "";
    projectSliderList.style.marginLeft = "";

    if (popupOpener) {
      popupOpener.focus({ preventScroll: true });
      popupOpener = null;
    }
  }

  function updateSliderInformation(popupInformation) {
    projectSliderList
      .getAnimations()
      .forEach((animation) => animation.cancel());
    isSliding = false;

    const media = [
      ...(popupInformation.slider_images ?? []).map((image) => ({
        type: "image",
        src: image.image_path,
        description: image.image_description,
      })),
      ...(popupInformation.slider_videos ?? []).map((video) => ({
        type: "video",
        src: video.video_path,
        description: video.video_description,
      })),
    ];
    // Position für den Zähler; bei zwei Medien wird die Liste unten
    // verdoppelt, der Zähler zählt trotzdem nur die echten
    media.forEach((medium, index) => (medium.index = index));
    mediaCount = media.length;

    const items = media.length === 2 ? [...media, ...media] : media;

    const middle = Math.floor(items.length / 2);
    const ordered = items.map(
      (_, index) => items[(index - middle + items.length) % items.length],
    );

    projectSliderList.style.width = "";
    projectSliderList.style.marginLeft = "";
    projectSliderList.replaceChildren(
      ...ordered.map((medium) => createSlide(medium)),
    );
    updateActiveSlide();

    // Mit nur einem Bild gibt es nichts zu blättern
    sliderBar.hidden = mediaCount < 2;
  }

  function createSlide(medium) {
    const li = document.createElement("li");
    li.dataset.index = medium.index;

    if (medium.type === "video") {
      const video = document.createElement("video");
      video.src = medium.src;
      video.preload = "none";
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.controls = true;
      video.setAttribute("aria-label", medium.description);
      li.appendChild(video);
    } else {
      const img = document.createElement("img");
      img.src = medium.src;
      img.alt = medium.description;
      li.appendChild(img);
    }

    return li;
  }

  function updateActiveSlide() {
    const slides = [...projectSliderList.children];
    const middle = Math.floor(slides.length / 2);

    if (slides[middle]) {
      sliderCount.textContent = `${Number(slides[middle].dataset.index) + 1} / ${mediaCount}`;
    }

    slides.forEach((li, index) => {
      const isActive = index === middle;
      li.inert = !isActive;

      const video = li.querySelector("video");
      if (!video) return;
      // Bei reduzierter Bewegung kein Autoplay, die Steuerung bleibt
      if (isActive && projectPopup.open && !REDUCE_MOTION.matches) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }

  function waitForFirstSlide() {
    const middle = Math.floor(projectSliderList.children.length / 2);
    const img = projectSliderList.children[middle]?.querySelector("img");
    if (!img) return Promise.resolve();

    return Promise.race([
      img.decode().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  }

  function layoutSlider() {
    const slides = projectSliderList.children;
    if (slides.length === 0) return;

    // Ein Slide ist genau so breit wie der Slider (beide 4:5). Den Slider
    // messen, nicht das erste Slide: dessen Breite hängt über die Liste
    // wieder an der Slider-Breite, beim Öffnen blieb so ein zu kleiner Wert
    // stehen. Mit Nachkommastellen, sonst blitzt am Rand das Nachbarbild auf.
    const width = projectSlider.getBoundingClientRect().width;
    if (width === 0) return;

    slideWidth = width;
    projectSliderList.style.width = width * slides.length + "px";
    projectSliderList.style.marginLeft =
      slides.length % 2 === 0 ? -width + "px" : "0px";
  }

  function slide(direction) {
    if (isSliding || projectSliderList.children.length < 2) return;
    isSliding = true;

    const animation = projectSliderList.animate(
      [{ left: "0px" }, { left: -direction * slideWidth + "px" }],
      {
        duration: REDUCE_MOTION.matches ? 0 : 200,
        easing: "cubic-bezier(0.37, 0, 0.63, 1)",
        fill: "forwards",
      },
    );

    animation.finished
      .then(() => {
        if (direction > 0) {
          projectSliderList.append(projectSliderList.firstElementChild);
        } else {
          projectSliderList.prepend(projectSliderList.lastElementChild);
        }
        animation.cancel();
        updateActiveSlide();
      })
      .catch(() => {})
      .finally(() => {
        isSliding = false;
      });
  }

  /* ---------- Code-Beispiele ----------
     code_examples im JSON: { code_title, code_path, code_link (optional) }.
     code_path zeigt auf eine Textdatei mit genau dem gezeigten Code, z. B.
     /code/website/splitter-winkel.js.txt; die Sprache kommt aus der Endung
     vor ".txt". Gezeigt als aufklappbare Blöcke unter der Beschreibung. */

  const codeFiles = new Map();

  function loadCodeFile(path) {
    if (!codeFiles.has(path)) {
      codeFiles.set(
        path,
        fetch(path).then((response) => {
          if (!response.ok) throw new Error(path + ": " + response.status);
          return response.text();
        }),
      );
    }
    return codeFiles.get(path);
  }

  // Zeilen ohne Leerzeilen am Ende und ohne gemeinsame Einrückung
  async function loadCodeLines(path) {
    const lines = (await loadCodeFile(path))
      .replace(/\r\n/g, "\n")
      .replace(/\n+$/, "")
      .split("\n");
    const indent = Math.min(
      ...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length),
    );
    return lines.map((line) => line.slice(indent));
  }

  function codeLanguage(path) {
    const extension = path.replace(/\.txt$/, "").split(".").pop();
    return { js: "js", css: "css", php: "php", gd: "gd", py: "py" }[extension] ?? "js";
  }

  function codeLinkLabel(url) {
    const host = new URL(url).hostname;
    if (host.endsWith("github.com")) return "Auf GitHub ansehen";
    if (host.endsWith("codepen.io")) return "Auf CodePen ausprobieren";
    return "Quelle ansehen";
  }

  const CODE_KEYWORDS = {
    js: "const let var function return if else for of in new await async true false null undefined this class extends try catch finally throw typeof break continue",
    php: "function return if else elseif foreach as new true false null echo require require_once use const public private static fn match throw try catch",
    gd: "if elif else for while match when break continue pass return class class_name extends is in as self signal func static const enum var await breakpoint preload super not and or true false null void",
    py: "if elif else for while match case break continue pass return class def is in as self from import global nonlocal lambda with try except finally raise assert del yield async await not and or True False None",
  };

  // Eingebaute Typen in Kleinbuchstaben (sonst gilt: Großbuchstabe = Typ)
  const CODE_BUILTIN_TYPES = {
    gd: "int float bool",
    py: "int float str bool list dict set tuple bytes object type",
  };

  function escapeHtml(text) {
    return text.replace(
      /[&<>"]/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
    );
  }

  function wrapToken(kind, text) {
    const escaped = escapeHtml(text);
    return kind ? `<span class="tok-${kind}">${escaped}</span>` : escaped;
  }

  // Kleiner Tokenizer für JS, CSS und PHP: Kommentare, Strings, Zahlen,
  // Schlüsselwörter, Funktionsaufrufe; bei CSS Eigenschaften und Variablen
  function highlightCode(code, language) {
    if (language === "gd" || language === "py") {
      return highlightPythonLike(code, language);
    }
    const keywords = new Set((CODE_KEYWORDS[language] ?? "").split(" "));
    const pattern =
      language === "css"
        ? /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|([a-z-]+)(?=\s*:[^:{]*;)|(-?\d+(?:\.\d+)?(?:rem|em|px|%|s|ms|vh|vw|deg)?)|(--[\w-]+)/g
        : language === "php"
          ? /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#(?!\[)[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\$?[A-Za-z_]\w*)(?=\s*\()|(\b\d+(?:\.\d+)?\b)|(\$?[A-Za-z_]\w*)/g
          : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\$?[A-Za-z_]\w*)(?=\s*\()|(\b\d+(?:\.\d+)?\b)|(\$?[A-Za-z_]\w*)/g;

    let html = "";
    let last = 0;
    for (const match of code.matchAll(pattern)) {
      html += escapeHtml(code.slice(last, match.index));
      last = match.index + match[0].length;
      let kind = null;
      if (match[1]) kind = "comment";
      else if (match[2]) kind = "string";
      else if (language === "css") kind = match[3] ? "property" : match[4] ? "number" : "variable";
      else if (match[3]) kind = keywords.has(match[3]) ? "keyword" : "function";
      else if (match[4]) kind = "number";
      else if (match[5]) {
        kind = keywords.has(match[5]) ? "keyword" : match[5].startsWith("$") ? "variable" : null;
      }
      html += wrapToken(kind, match[0]);
    }
    return html + escapeHtml(code.slice(last));
  }

  // GDScript und Python: # Kommentare, Strings mit Präfix (f"", r"") und
  // dreifachen Anführungszeichen, @Annotationen/Dekoratoren, in GDScript
  // Knotenpfade ($Sprite2D, %Hud), Funktionsaufrufe, Zahlen (auch 0x, 1_000),
  // KONSTANTEN und Typen (Großbuchstabe am Anfang: Vector2, Path)
  function highlightPythonLike(code, language) {
    const keywords = new Set(CODE_KEYWORDS[language].split(" "));
    const builtinTypes = new Set(CODE_BUILTIN_TYPES[language].split(" "));
    const pattern =
      /(#[^\n]*)|((?:\b[rRbBfFuU]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(@[A-Za-z_][\w.]*)|([$%][A-Za-z_][\w/]*)|([A-Za-z_]\w*)(?=\s*\()|(\b(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)\b)|([A-Za-z_]\w*)/g;

    let html = "";
    let last = 0;
    for (const match of code.matchAll(pattern)) {
      html += escapeHtml(code.slice(last, match.index));
      last = match.index + match[0].length;
      const word = match[5] ?? match[7];
      let kind = null;
      if (match[1]) kind = "comment";
      else if (match[2]) kind = "string";
      else if (match[3]) kind = "annotation";
      else if (match[4]) kind = language === "gd" ? "variable" : null; // % in Python: Modulo
      else if (match[6]) kind = "number";
      else if (keywords.has(word)) kind = "keyword";
      else if (/^[A-Z][A-Z\d]*_[A-Z\d_]*$|^[A-Z]{2,}\d*$/.test(word)) kind = "number";
      else if (/^[A-Z]/.test(word) || builtinTypes.has(word)) kind = "type";
      else if (match[5]) kind = "function";
      html += wrapToken(kind, match[0]);
    }
    return html + escapeHtml(code.slice(last));
  }

  // <figure> mit Dateiname, Zeilenzahl, Zeilennummern, Code und optionalem
  // Link; der Code wird nachgeladen
  function createCodeBlock(example) {
    const figure = document.createElement("figure");
    figure.className = "codeBlock";

    const head = document.createElement("div");
    head.className = "codeHead";
    const fileName = document.createElement("span");
    fileName.className = "codeFile";
    fileName.textContent = example.code_path.split("/").pop().replace(/\.txt$/, "");
    const lineCount = document.createElement("span");
    lineCount.className = "codeLines";
    head.append(fileName, lineCount);

    const pre = document.createElement("pre");
    pre.tabIndex = 0; // per Tastatur seitlich scrollbar
    pre.setAttribute("aria-label", `Code: ${example.code_title}`);
    const gutter = document.createElement("span");
    gutter.className = "codeGutter";
    gutter.setAttribute("aria-hidden", "true");
    const code = document.createElement("code");
    code.textContent = "Lädt …";
    pre.append(gutter, code);

    figure.append(head, pre);

    if (example.code_link) {
      const link = document.createElement("a");
      link.className = "codeLink";
      link.href = example.code_link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = codeLinkLabel(example.code_link);
      const arrow = document.createElement("span");
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = " ↗";
      link.append(arrow);
      figure.append(link);
    }

    loadCodeLines(example.code_path)
      .then((lines) => {
        code.innerHTML = highlightCode(lines.join("\n"), codeLanguage(example.code_path));
        gutter.textContent = lines.map((_, index) => index + 1).join("\n");
        lineCount.textContent = `${lines.length} Zeilen`;
      })
      .catch((error) => {
        code.textContent = "Code konnte nicht geladen werden.";
        console.error(error);
      });

    return figure;
  }

  // Auf- und Zuklappen weich animieren (Höhe und Deckkraft) statt zu
  // springen; bei reduzierter Bewegung bleibt das normale <details>-Verhalten
  function animateDetails(details, block) {
    const summary = details.querySelector("summary");
    summary.addEventListener("click", (event) => {
      if (REDUCE_MOTION.matches) return;
      event.preventDefault();

      // Zugeklappt meldet Chrome trotzdem die volle Höhe, dann von 0 starten
      const startHeight = details.open ? block.getBoundingClientRect().height : 0;
      block.getAnimations().forEach((animation) => animation.cancel());
      const closing = details.open && !details.classList.contains("isClosing");

      if (closing) {
        details.classList.add("isClosing");
        const animation = block.animate(
          [
            { height: startHeight + "px", opacity: 1 },
            { height: "0px", opacity: 0 },
          ],
          { duration: 220, easing: "ease-in" },
        );
        animation.onfinish = () => {
          details.open = false;
          details.classList.remove("isClosing");
        };
      } else {
        details.classList.remove("isClosing");
        details.open = true;
        const endHeight = block.getBoundingClientRect().height;
        block.animate(
          [
            { height: (startHeight || 0) + "px", opacity: startHeight ? 1 : 0 },
            { height: endHeight + "px", opacity: 1 },
          ],
          { duration: 280, easing: "ease-out" },
        );
      }
    });
  }

  function updateCodeExamples(popupInformation) {
    descriptionLeft.querySelector(".codeExamples")?.remove();
    const examples = popupInformation.code_examples ?? [];
    if (!examples.length) return;

    const wrapper = document.createElement("div");
    wrapper.className = "codeExamples";
    const heading = document.createElement("h3");
    heading.textContent = "Code-Beispiele";
    wrapper.append(
      heading,
      ...examples.map((example, index) => {
        const details = document.createElement("details");
        details.open = index === 0;
        const summary = document.createElement("summary");
        summary.textContent = example.code_title;
        const block = createCodeBlock(example);
        details.append(summary, block);
        animateDetails(details, block);
        return details;
      }),
    );
    descriptionLeft.append(wrapper);
  }

  function updatePopupInformation(popupInformation) {
    projectHeader.querySelector("h2").textContent = popupInformation.name;
    projectHeader.querySelector("span").textContent =
      popupInformation.short_description;

    descriptionLeft.querySelector("p").innerHTML =
      popupInformation.description;
    updateCodeExamples(popupInformation);

    const [workstepsList, softwareList] =
      descriptionRight.querySelectorAll("ul");

    workstepsList.replaceChildren(
      ...popupInformation.worksteps.map((workstep) => {
        const li = document.createElement("li");
        li.textContent = workstep;
        return li;
      }),
    );

    softwareList.replaceChildren(
      ...popupInformation.used_software.map(
        ({
          programm_name: programmName,
          programm_description: programmDescription,
          programm_path: programmPath,
        }) => {
          const li = document.createElement("li");

          const img = document.createElement("img");
          // Seitenverhältnis des Logos (z. B. 1.35 bei CapCut): style.css
          // gleicht damit breite Logos auf dieselbe Fläche wie quadratische aus
          img.addEventListener("load", () => {
            if (img.naturalWidth && img.naturalHeight) {
              img.style.setProperty(
                "--iconRatio",
                (img.naturalWidth / img.naturalHeight).toFixed(3),
              );
            }
          });
          img.src = programmPath;
          img.alt = "";

          const spanContainer = document.createElement("div");
          const spanProgramm = document.createElement("span");
          const spanProgrammDescription = document.createElement("span");
          spanProgramm.textContent = programmName;
          spanProgrammDescription.textContent = programmDescription;

          spanContainer.append(spanProgramm, spanProgrammDescription);
          li.append(img, spanContainer);
          return li;
        },
      ),
    );
  }

  // Kacheln und die Projekt-Links unter "Fähigkeiten" (.projectLink)
  document
    .querySelectorAll(".projectTile[data-project], .projectLink[data-project]")
    .forEach((opener) =>
      opener.addEventListener("click", () => {
        popupOpener = opener;
        openPopup(Number(opener.dataset.project));
      }),
    );
  document.getElementById("closePopup").addEventListener("click", closePopup);
  sliderBar
    .querySelector(".sliderPrev")
    .addEventListener("click", () => slide(-1));
  sliderBar
    .querySelector(".sliderNext")
    .addEventListener("click", () => slide(1));

  // "Mehr Infos ↓" (nur bis 1200px sichtbar): scrollt das Fenster zur
  // Beschreibung, unter die stehende Kopfzeile, und setzt den Fokus dorthin,
  // damit Tastatur und Screenreader dort weitermachen. Nicht scrollIntoView:
  // das würde auch die gesperrte Seite dahinter verschieben.
  const descriptionHeading = document.getElementById("descriptionHeading");
  projectPopup.querySelector(".popupMoreInfo").addEventListener("click", () => {
    const offset =
      descriptionHeading.getBoundingClientRect().top -
      projectContent.getBoundingClientRect().top -
      parseFloat(getComputedStyle(document.documentElement).fontSize); // 1rem Luft
    projectContent.scrollTo({
      top: projectContent.scrollTop + offset,
      behavior: REDUCE_MOTION.matches ? "instant" : "smooth",
    });
    descriptionHeading.focus({ preventScroll: true });
  });

  projectPopup.addEventListener("click", (event) => {
    if (event.target === projectPopup) closePopup();
  });
  projectPopup.addEventListener("close", resetPopup);

  // Pfeiltasten blättern im Slider, außer in Videos (die spulen damit),
  // Eingabefeldern und Code-Blöcken (die scrollen damit seitlich)
  projectPopup.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest("video, input, textarea, pre")) return;
    event.preventDefault();
    slide(event.key === "ArrowLeft" ? -1 : 1);
  });

  // Höhen für style.css: bis 1200px wird das Bild so groß, wie es in den
  // sichtbaren Teil unter der Kopfzeile passt (der Titel bricht je nach Länge
  // und Breite unterschiedlich um), und das Fenster endet genau unter der
  // Bild-Spalte, sodass die Beschreibung erst beim Scrollen erscheint
  const mediaColumn = projectContent.querySelector(":scope > div");
  new ResizeObserver(() => {
    projectWindow.style.setProperty("--popupNavH", projectHeader.offsetHeight + "px");
    projectWindow.style.setProperty("--popupMediaH", mediaColumn.offsetHeight + "px");
  }).observe(projectHeader);
  new ResizeObserver(() => {
    projectWindow.style.setProperty("--popupMediaH", mediaColumn.offsetHeight + "px");
  }).observe(mediaColumn);

  // Einen Frame später messen: layoutSlider ändert die Breite der Liste, und
  // ein Messen im selben Durchgang meldet sonst eine ResizeObserver-Schleife
  new ResizeObserver(() => requestAnimationFrame(layoutSlider)).observe(projectSlider);
})();
