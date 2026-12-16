"use strict";

// The teaching sequence is authoritative. Motion follows the visible page and
// never schedules a navigation, changes a worked answer or consumes a key.
(() => {
  const deck = document.getElementById("deck");
  const menu = document.getElementById("tools");
  const diagram = document.getElementById("figure-dialog");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.getElementById("living-toggle");
  const aliases = {vibration: "telemetry", defects: "component", bench: "review"};
  const compact = new Set(["notes", "lidar", "camera", "folder", "storage", "lock"]);
  const positions = new Map();
  let mounted = [];
  let paused = false;
  let printing = false;
  if (!deck || !toggle || !document.documentElement.classList.contains("enhanced")) return;

  function updatePlayback() {
    toggle.textContent = paused ? "Play animation" : "Pause animation";
    for (const {film} of mounted) {
      if (paused || diagram.open || document.hidden) film.pause();
      else if (film.paused && !film.error) {
        film.play().catch(error => {
          if (error.name === "NotAllowedError" && film.isConnected && !paused) {
            paused = true;
            updatePlayback();
          }
        });
      }
    }
  }

  function createFilm(src) {
    const film = document.createElement("video");
    film.className = "living-film";
    film.muted = film.defaultMuted = film.loop = film.playsInline = true;
    film.disablePictureInPicture = film.disableRemotePlayback = true;
    film.setAttribute("aria-hidden", "true");
    film.preload = "auto";
    film.addEventListener("loadeddata", () => { film.dataset.ready = ""; });
    film.addEventListener("error", () => { delete film.dataset.ready; });
    film.src = src;
    const floor = document.querySelector("#agenda video");
    const matchFloor = /\/(inspection|edge|review)\.mp4$/.test(src);
    const resume = positions.get(src) ?? (matchFloor ? floor?.currentTime : 0);
    if (resume) film.currentTime = resume;
    return film;
  }

  // Wrap the existing accessible still in its original layout slot. Reuse a
  // running decoder for adjacent views of the same object in both directions.
  function mount(previous, target, model, small = false, extra = "") {
    const src = "assets/living/" + (small || compact.has(model) ? "small/" : "") + model + ".mp4";
    const index = previous.findIndex(item => item.src === src);
    const film = index < 0 ? createFilm(src) : previous.splice(index, 1)[0].film;
    const frame = document.createElement("span");
    frame.className = "living-object";
    frame.dataset.model = model;
    const original = extra ? null : target;
    if (original) {
      frame.classList.add(...original.classList);
      if (original.dataset.shared) {
        frame.dataset.shared = original.dataset.shared;
        delete original.dataset.shared;
      }
      original.setAttribute("class", "living-still");
      original.replaceWith(frame);
      frame.append(original);
    } else {
      frame.classList.add(extra);
      if (["living-intro", "living-join", "living-boundary"].includes(extra)) {
        frame.style.background = "center / contain no-repeat url(assets/living/still/" + model + ".webp)";
      }
      target.prepend(frame);
    }
    frame.append(film);
    mounted.push({src, film, frame, original});
  }

  function unmount({frame, original}) {
    if (!original) return frame.remove();
    if (frame.dataset.shared) original.dataset.shared = frame.dataset.shared;
    frame.classList.remove("living-object");
    if (frame.className) original.setAttribute("class", frame.className);
    else original.removeAttribute("class");
    frame.replaceWith(original);
  }

  function modelFor(image) {
    const name = image.getAttribute("src").split("/").pop().replace(/^osan-|\.webp$/g, "");
    return aliases[name] || name;
  }

  function illustrate(page, add) {
    const art = page.querySelector(".story-art");
    if (!art) return;
    if (page.classList.contains("glossary-page")) {
      add(page.querySelector(".story-body"), "inspection", false, "living-intro");
    }
    const scene = art.querySelector("img.story-scene");
    if (scene) {
      let model = modelFor(scene);
      if (page.classList.contains("roles-page")) model = "team";
      if (art.classList.contains("visual-outbound")) model = "minimize";
      if (art.classList.contains("visual-comparison")) model = model === "notes" ? "signal" : "minimize";
      add(scene, model);
    }
    for (const [state, model] of Object.entries({local: "edge", conditional: "gate", review: "review", prohibited: "lock"})) {
      const label = art.querySelector(".treatment-" + state + " strong");
      if (label) add(label, model, true, "living-boundary");
    }
    const layers = art.querySelector("svg.layer-model");
    if (layers) add(layers, "layers");
    const clock = art.querySelector(".clock-face strong");
    if (clock) add(clock, page.dataset.visual === "report" ? "report" : "clock", false, "living-dial");
    art.querySelectorAll(".definition").forEach((term, i) => {
      add(term, ["layers", "telemetry", "edge"][i], true, "living-term");
    });

    // The inference rig models both inputs together. The original labels,
    // connector and conclusion remain in the document at all times.
    if (art.querySelector('.merge-inputs use[href="#art-count"]')) {
      add(art, "inference", false, "living-join");
      return;
    }
    for (const image of art.querySelectorAll("img.diagram-art, img.stream-sample, img.gate-model")) {
      const model = modelFor(image);
      add(image, model, model !== "inference");
    }
  }

  function workbench(page, add) {
    const choices = page.dataset.view === "matrix" ? "#factory-panel .factory-matrix" : "#factory-streams";
    const machine = page.querySelector(".cell-scene img");
    if (machine) add(machine, "inspection");
    const picture = page.querySelector(".sample-record img");
    if (picture) {
      const raw = modelFor(picture);
      const minimum = {notes: "signal", telemetry: "signal"};
      const smaller = page.querySelector("#form-minimum:checked") && minimum[raw];
      const model = raw === "camera" ? "minimize" : smaller || raw;
      add(picture, model, model === raw);
    }
    // The routing view already resolves overrides and pending decisions.
    // Only animate the destination the workbench actually chose.
    const destination = page.querySelector(".route-destination img, .retention-model img, .shareback img");
    if (destination) add(destination, modelFor(destination), true);
    for (const image of page.querySelectorAll(choices + " img.stream-model, .camera-paths img")) {
      add(image, modelFor(image), true);
    }
  }

  const panelChanges = new MutationObserver(sync);
  function sync() {
    const page = deck.querySelector(":scope > article:not([hidden])");
    const previous = mounted;
    mounted = [];
    panelChanges.disconnect();
    for (const item of previous) unmount(item);
    toggle.hidden = printing || !page || page.classList.contains("opening-slide") || reduced.matches;
    const panel = page?.querySelector("#factory-panel");
    if (!toggle.hidden) {
      const add = mount.bind(null, previous);
      if (panel) workbench(page, add);
      else illustrate(page, add);
    }
    if (panel) panelChanges.observe(panel, {childList: true});
    for (const {film, src} of previous) {
      if (film.readyState >= 2) positions.set(src, film.currentTime);
      film.pause();
      film.removeAttribute("src");
      film.load();
    }
    if (page?.classList.contains("factory-step")) fitExample();
    updatePlayback();
  }

  // Fit the example, including observation and decision prompts, above the
  // fixed navigation on projectors. Phones retain the single-column layout.
  const workspace = document.getElementById("workspace");
  function fitExample() {
    const page = deck.querySelector(".factory-step:not([hidden]) .factory-page");
    if (!page) return;
    page.style.removeProperty("--walkthrough-scale");
    if (workspace.clientWidth < 1060) return;
    const last = page.querySelector(".case-diagram ul") || page.querySelector(".factory-slot");
    const bottom = last.getBoundingClientRect().bottom - page.getBoundingClientRect().top;
    const reserve = document.documentElement.classList.contains("presenting") ? 56 : 16;
    const available = workspace.clientHeight - reserve;
    const scale = Math.max(.76, Math.min(1.35, workspace.clientWidth / page.offsetWidth, available / bottom));
    page.style.setProperty("--walkthrough-scale", String(scale));
    page.style.setProperty("--diagram-gap", Math.max(48, available / scale - bottom + reserve + 10) + "px");
  }
  new ResizeObserver(fitExample).observe(workspace);
  document.fonts.ready.then(fitExample);

  toggle.addEventListener("click", () => {
    paused = !paused;
    menu.open = false;
    updatePlayback();
  });
  const pages = new MutationObserver(sync);
  for (const page of deck.querySelectorAll(":scope > article")) pages.observe(page, {attributeFilter: ["hidden"]});
  new MutationObserver(updatePlayback).observe(diagram, {attributeFilter: ["open"]});
  document.addEventListener("visibilitychange", updatePlayback);
  window.addEventListener("beforeprint", () => { printing = true; sync(); });
  window.addEventListener("afterprint", () => { printing = false; sync(); });
  reduced.addEventListener("change", sync);
  sync();
})();
