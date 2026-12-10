(() => {
  "use strict";

  const FALLBACK_MESSAGE =
    "Die Nachricht konnte leider nicht gesendet werden. Bitte versuchen Sie es später erneut.";

  const form = document.getElementById("contactForm");
  const status = document.getElementById("contactStatus");
  if (!form || !status) return;
  const submitButton = form.querySelector('[type="submit"]');
  const buttonText = submitButton.textContent;

  // The hover layer of the button shows a copy of the label (data-text).
  function setLabel(text) {
    submitButton.textContent = text;
    submitButton.dataset.text = text;
  }

  // Shows an error and moves focus to it, so keyboard and screen reader users
  // (and small screens, where it sits below the fold) notice it.
  function showError(message) {
    status.textContent = message;
    status.focus();
  }

  // Thank-you popup instead of the separate /sent page. Native <dialog>:
  // showModal() traps focus, Escape closes it. Browsers without <dialog>
  // still get the page.
  const thanks = document.getElementById("thanksDialog");
  const canShowThanks = thanks && typeof thanks.showModal === "function";

  function showThanks() {
    document.documentElement.classList.add("popupOpen"); // locks scrolling
    thanks.showModal();
    thanks.querySelector("button").focus();
  }

  if (canShowThanks) {
    thanks
      .querySelector("button")
      .addEventListener("click", () => thanks.close());
    // a click on the dimmed area around the window closes it too
    thanks.addEventListener("click", (event) => {
      if (event.target === thanks) thanks.close();
    });
    thanks.addEventListener("close", () => {
      document.documentElement.classList.remove("popupOpen");
      // the send button was disabled while sending, so the browser has
      // nothing to return focus to
      submitButton.focus({ preventScroll: true });
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitButton.disabled = true;
    setLabel("Wird gesendet…");
    status.textContent = "";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      const result = await response.json();
      if (result.status === "gesendet") {
        if (!canShowThanks) {
          window.location.href = "/sent";
          return;
        }
        form.reset();
        submitButton.disabled = false;
        setLabel(buttonText);
        showThanks();
        return;
      }
      showError(result.message || FALLBACK_MESSAGE);
    } catch (error) {
      console.error(error);
      showError(FALLBACK_MESSAGE);
    }
    submitButton.disabled = false;
    setLabel(buttonText);
  });
})();
