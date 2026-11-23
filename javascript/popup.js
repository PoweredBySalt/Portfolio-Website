(() => {
  "use strict";

  const projectPopup = document.getElementById("projectPopup");
  const projectHeader = document.getElementById("projectPopupNav");
  const projectSlider = document.getElementById("slider");
  const projectSliderList = projectSlider.querySelector("ul");
  const projectSliderArrows = projectSlider.querySelectorAll(
    ".sliderNext, .sliderPrev",
  );
  const projectDescription = document.getElementById("projectDescription");
  const descriptionLeft =
    projectDescription.querySelector("#descriptionLeft");
  const descriptionRight =
    projectDescription.querySelector("#descriptionRight");
  const toggleButton = document.getElementById("toggleDescription");

  const MOBILE_LAYOUT = window.matchMedia("(max-width: 1200px)");
  const REDUCE_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

  const PIN_PAGE_WHILE_POPUP_OPEN = !CSS.supports("overflow", "clip");

  let isDescriptionOpen = false;
  let isSliding = false;
  let slideWidth = 0;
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

    isDescriptionOpen = false;
    applyDescriptionState();

    if (popupOpener) {
      popupOpener.focus({ preventScroll: true });
      popupOpener = null;
    }
  }

  function applyDescriptionState() {
    if (MOBILE_LAYOUT.matches) {
      projectDescription.style.height = isDescriptionOpen ? "100%" : "0";
      projectDescription.inert = !isDescriptionOpen;
    } else {
      projectDescription.style.height = "auto";
      projectDescription.inert = false;
    }
    toggleButton.setAttribute("aria-expanded", String(isDescriptionOpen));
  }

  function toggleDescription() {
    isDescriptionOpen = !isDescriptionOpen;
    applyDescriptionState();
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

    projectSliderArrows.forEach((arrow) => {
      arrow.style.display = items.length > 1 ? "block" : "none";
    });
  }

  function createSlide(medium) {
    const li = document.createElement("li");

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

    const width = slides[0].getBoundingClientRect().width;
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

  function updatePopupInformation(popupInformation) {
    projectHeader.querySelector("h2").textContent = popupInformation.name;
    projectHeader.querySelector("span").textContent =
      popupInformation.short_description;

    descriptionLeft.querySelector("p").innerHTML =
      popupInformation.description;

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

  document.querySelectorAll(".projectTile[data-project]").forEach((tile) =>
    tile.addEventListener("click", () => {
      popupOpener = tile;
      openPopup(Number(tile.dataset.project));
    }),
  );
  document.getElementById("closePopup").addEventListener("click", closePopup);
  projectSlider
    .querySelector(".sliderPrev")
    .addEventListener("click", () => slide(-1));
  projectSlider
    .querySelector(".sliderNext")
    .addEventListener("click", () => slide(1));
  toggleButton.addEventListener("click", toggleDescription);

  projectPopup.addEventListener("click", (event) => {
    if (event.target === projectPopup) closePopup();
  });
  projectPopup.addEventListener("close", resetPopup);

  // Pfeiltasten blättern im Slider, außer in Videos (die spulen damit) und
  // Eingabefeldern
  projectPopup.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest("video, input, textarea")) return;
    event.preventDefault();
    slide(event.key === "ArrowLeft" ? -1 : 1);
  });

  MOBILE_LAYOUT.addEventListener("change", () => {
    isDescriptionOpen = false;
    applyDescriptionState();
  });

  new ResizeObserver(layoutSlider).observe(projectSlider);
  applyDescriptionState();
})();
