// One inspection clock across both opening screens. The reveal covers [-4, 0),
// then both views of the cell repeat the same 36 seconds of machinery.
(() => {
  const cover = document.getElementById("welcome");
  const agenda = document.getElementById("agenda");
  const [intro, cycle] = cover.querySelectorAll("video");
  const floor = agenda.querySelector("video");
  if (!intro || !cycle || !floor) return; // A cached deck may still have the static agenda.
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const phone = matchMedia("(max-width: 760px)");
  const controls = [...document.querySelectorAll(".opening-slide .factory-controls")];
  const quality = phone.matches || navigator.connection?.saveData ? "compact" : "wide";
  const period = 36;
  let active, paused = false;
  let phase = 0;
  let opened = false;

  function media(clip) {
    if (clip === floor) return "assets/opening/floor/" + (phone.matches ? "stack" : "panorama") + ".mp4";
    return "assets/opening/factory/" + (clip === intro ? "reveal" : "cycle") + "-" + quality + ".mp4";
  }

  function prepare(clip) {
    if (clip.getAttribute("src") === media(clip)) return;
    clip.classList.remove("on-air");
    clip.preload = "auto";
    clip.muted = true;
    clip.src = media(clip);
  }

  function updateControls() {
    for (const group of controls) {
      group.hidden = motion.matches || !active;
      const button = group.querySelector("button");
      const text = paused ? "Play factory animation" : "Pause factory animation";
      button.setAttribute("aria-label", text);
      button.title = text;
      group.classList.toggle("paused", paused);
    }
  }

  function remember() {
    if (!active || active.readyState < 1) return;
    const t = active.currentTime - (active === intro ? 4 : 0);
    phase = (t + period) % period;
  }

  function showFrame(clip) {
    if (active !== clip || clip.seeking || clip.readyState < 2) return;
    for (const v of [intro, cycle, floor]) v.classList.toggle("on-air", v === clip);
  }

  function sync(next, restart = false) {
    if (active !== next || restart) {
      if (active) {
        remember();
        active.pause();
      }
      active = next;
      if (restart) phase = 0;
      if (active) {
        prepare(active);
        // Assigning before loadedmetadata sets the browser's default start time.
        active.currentTime = active === intro ? 0 : phase;
        showFrame(active);
      }
    }
    updateControls();
    if (!active) return;
    if (document.hidden || paused || motion.matches) {
      active.pause();
      return;
    }
    const clip = active;
    clip.play().catch(error => {
      if (clip !== active || document.hidden || error.name === "AbortError" || clip.error) return;
      paused = true; // Low power mode may require a user gesture.
      updateControls();
    });
  }

  // Keep the cover's framing in slide coordinates, including presenter and phone modes.
  const source = cover.querySelector(".opening-machine");
  const target = agenda.querySelector(".opening-machine");
  const frames = new Map();
  function recordFrame(element) {
    const rect = element.getBoundingClientRect();
    if (!rect.width) return;
    frames.set(element, {x: rect.left + rect.width / 2, y: rect.top, width: rect.width});
  }
  if (typeof ResizeObserver === "function") {
    const size = new ResizeObserver(entries => entries.forEach(entry => recordFrame(entry.target)));
    size.observe(source);
    size.observe(target);
  }

  function frameMove(from, to) {
    recordFrame(to);
    const start = frames.get(from);
    const end = frames.get(to);
    if (!start || !end || !to.closest(".machine-arrival, .opening-agenda.enter-next")) return;
    const scale = end.width / to.offsetWidth;
    const zoom = start.width / end.width;
    const x = (start.x - end.x) / scale;
    const y = (start.y - end.y) / scale;
    // The phone strip puts the cell at mid-height. The cover reserves its bottom 22% for the gate.
    const center = phone.matches ? .43 : 0;
    const anchor = (start.width - end.width) * center;
    const gate = phone.matches ? (to === target ? -start.width : end.width) * .095 : 0;
    function move(offset, ratio) {
      const dy = y + (anchor + offset) / scale;
      return "translate(" + x + "px," + dy + "px) scale(" + zoom * ratio + ")";
    }
    const style = document.documentElement.style;
    style.setProperty("--meridian-from", move(0, 1));
    style.setProperty("--meridian-film", move(gate, phone.matches ? (to === target ? .854 : 1.172) : 1));
  }

  function select() {
    if (motion.matches) return sync(null);
    if (!agenda.hidden) {
      if (active !== floor) frameMove(source, target);
      opened = true;
      sync(floor.error ? null : floor);
    } else if (!cover.hidden) {
      if (active !== intro && active !== cycle) frameMove(target, source);
      if (!opened || active === intro) {
        opened = true;
        sync(intro.error ? cycle : intro);
      } else {
        sync(cycle.error ? null : cycle);
      }
    } else {
      sync(null);
    }
  }

  function resize() {
    if (motion.matches || (agenda.hidden && cover.hidden)) return;
    if (!floor.src || floor.getAttribute("src") === media(floor)) return;
    if (active === floor) sync(null);
    prepare(floor);
    select();
  }

  for (const clip of [intro, cycle, floor]) {
    clip.addEventListener("playing", () => {
      if (active !== clip) return;
      showFrame(clip);
      if (clip === intro) prepare(cycle);
      // Only warm the wide shot after the cover has started playing.
      if (clip !== floor && !navigator.connection?.saveData) prepare(floor);
    });
    for (const event of ["seeked", "loadeddata"]) {
      clip.addEventListener(event, () => showFrame(clip));
    }
    clip.addEventListener("error", () => {
      if (clip !== active) return;
      if (clip === intro && !cycle.error) return sync(cycle, true);
      for (const v of [intro, cycle, floor]) v.classList.remove("on-air");
      sync(null);
    });
  }
  intro.addEventListener("ended", () => {
    if (active !== intro) return;
    if (cycle.error) intro.classList.remove("on-air");
    sync(cycle.error ? null : cycle, true);
  });

  for (const group of controls) {
    const [toggle, replay] = group.querySelectorAll("button");
    toggle.addEventListener("click", () => {
      paused = !paused;
      sync(active);
    });
    replay.addEventListener("click", () => {
      paused = false;
      sync(cover.hidden ? floor : intro.error ? cycle : intro, true);
    });
  }

  const observer = new MutationObserver(select);
  for (const slide of [cover, agenda]) observer.observe(slide, {attributes: true, attributeFilter: ["hidden"]});
  motion.addEventListener("change", select);
  phone.addEventListener("change", resize);
  document.addEventListener("visibilitychange", select);
  window.addEventListener("resize", () => {
    if (!cover.hidden) recordFrame(source);
    if (!agenda.hidden) recordFrame(target);
  });
  window.addEventListener("pageshow", select);
  select();
})();
