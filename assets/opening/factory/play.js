// The close-up ends at the first pose of the 36-second, independently looping shot.
(() => {
  const cover = document.getElementById("welcome");
  const [intro, cycle] = cover.querySelectorAll("video");
  const controls = cover.querySelector(".factory-controls");
  const [toggle, replay] = controls.querySelectorAll("button");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const variant = matchMedia("(max-width: 760px)").matches || navigator.connection?.saveData
    ? "compact" : "wide";
  let current = intro;
  let paused = false;

  function visible() {
    return !cover.hidden && !document.hidden && !reduced.matches;
  }

  function label() {
    const text = paused ? "Play factory animation" : "Pause factory animation";
    toggle.setAttribute("aria-label", text);
    toggle.title = text;
    controls.classList.toggle("paused", paused);
  }

  function sync() {
    for (const clip of [intro, cycle]) {
      if (clip !== current || !visible() || paused) clip.pause();
    }
    controls.hidden = !current || reduced.matches;
    if (!current || !visible() || paused) return;
    const clip = current;
    if (!clip.src) {
      clip.src = "assets/opening/factory/" + (clip === intro ? "reveal" : "cycle") + "-" + variant + ".mp4";
    }
    clip.muted = true;
    clip.play().catch(error => {
      // Autoplay may require a tap on devices in low power mode.
      if (clip !== current || !visible() || error.name === "AbortError" || clip.error) return;
      paused = true;
      label();
    });
  }

  function handoff() {
    current = cycle.error ? null : cycle;
    if (!current) intro.classList.remove("on-air");
    sync();
  }

  for (const clip of [intro, cycle]) {
    clip.addEventListener("playing", () => {
      if (clip !== current || !visible() || paused) return;
      // Keep the previous image painted until the next shot is ready.
      intro.classList.toggle("on-air", clip === intro);
      cycle.classList.toggle("on-air", clip === cycle);
      if (!cycle.src) {
        cycle.preload = "auto";
        cycle.src = "assets/opening/factory/cycle-" + variant + ".mp4";
      }
    });
    clip.addEventListener("error", () => {
      if (clip !== current) return;
      if (clip === intro && !cycle.error) return handoff();
      current = null;
      intro.classList.remove("on-air");
      cycle.classList.remove("on-air");
      sync();
    });
  }

  intro.addEventListener("ended", handoff);
  toggle.addEventListener("click", () => {
    paused = !paused;
    label();
    sync();
  });
  replay.addEventListener("click", () => {
    paused = false;
    label();
    current = intro.error ? cycle : intro;
    for (const clip of [intro, cycle]) {
      if (clip.readyState) clip.currentTime = 0;
    }
    sync();
  });

  new MutationObserver(sync).observe(cover, {attributes: true, attributeFilter: ["hidden"]});
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  sync();
})();
