"use strict";

(() => {
  const byId = id => document.getElementById(id);
  const config = JSON.parse(byId("deck-config").textContent);
  const slides = Array.from(document.querySelectorAll("#deck > .slide"));
  const root = document.documentElement;
  const workspace = byId("workspace");
  const deck = byId("deck");
  const dialog = byId("figure-dialog");
  const small = matchMedia("(max-width: 760px)");
  const menu = byId("tools");
  if (!menu) {
    // A previously cached entrypoint may request the current script.
    if (location.protocol.startsWith("http")) {
      const url = new URL(location.href);
      if (!url.searchParams.has("player")) {
        url.searchParams.set("player", "sequence-1");
        location.replace(url);
      }
    }
    return;
  }
  const [roles] = config.activityScreens;
  const totalMinutes = config.rounds.reduce((sum, minutes) => sum + minutes, 0);
  const clockKey = config.run + ".activityDeadline";
  const pages = Array.from(deck.children).filter(el => el.matches("article"));
  const closingPages = (config.closingPages || [config.closingTarget]).map(byId);
  const sequence = [...pages, ...closingPages];
  const machineStep = pages.find(page => page.dataset.view === "cell") || pages.find(page => page.classList.contains("factory-step"));
  byId(config.demoFrom).setAttribute("data-machine-source", "");
  const last = sequence.length - 1;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const factory = window.createFactoryDemo?.();
  for (const control of document.querySelectorAll("button, select, summary")) control.tabIndex = 0;
  let current = slides[0];
  let position = -1;
  let rendered = -1;
  let flight = null;
  let cueIndex = -1;
  let cues = [];
  let deadline = 0;
  let clockInterval;

  // The deadline survives slide revisits and reloads in this tab.
  try { deadline = Number(sessionStorage.getItem(clockKey)) || 0; } catch { /* Private file views can disable storage. */ }

  function setDeadline(value) {
    deadline = value;
    try { sessionStorage.setItem(clockKey, String(value)); } catch { /* The in-memory clock still runs. */ }
  }

  function drawClock() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const time = byId("remaining");
    time.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    time.dateTime = "PT" + seconds + "S";
    byId("restart-clock").hidden = seconds > 0;
  }

  function showPacing(index) {
    clearInterval(clockInterval);
    const source = current.dataset.source || current.id;
    const isActivity = config.activityScreens.includes(source);
    const phase = Number(current.dataset.learnerPhase);
    const useChatPacing = config.carryoverActivity && phase >= 1 && phase <= 3;
    const minutesOnSlide = useChatPacing ? 0
      : Number(current.dataset.minutes) || config.carryoverMinutes[source] || config.carryoverMinutes[index];
    byId("pacing").hidden = !minutesOnSlide && !isActivity;
    byId("remaining").hidden = !isActivity;
    byId("restart-clock").hidden = true;
    if (!isActivity) {
      byId("pacing-label").textContent = minutesOnSlide ? minutesOnSlide + " min" : "";
      return;
    }
    const minutes = source === roles ? totalMinutes : totalMinutes - config.rounds[0];
    const latestEnd = Date.now() + minutes * 60_000;
    if (!deadline || deadline > latestEnd) setDeadline(latestEnd);
    byId("pacing-label").textContent = "Activity remaining";
    drawClock();
    clockInterval = setInterval(drawClock, 500);
  }

  function fitDeck() {
    if (small.matches || root.classList.contains("in-factory") || !workspace.clientWidth) return;
    const css = getComputedStyle(workspace);
    const width = workspace.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const height = workspace.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const scale = Math.min(width / 1280, height / 720);
    deck.style.setProperty("--scale", scale);
    deck.style.setProperty("--deck-width", (1280 * scale) + "px");
    deck.style.setProperty("--deck-height", (720 * scale) + "px");
  }

  function clearCues() {
    current.classList.remove("cue-active");
    for (const group of current.querySelectorAll(".emphasis")) group.classList.remove("emphasis");
    cueIndex = -1;
    byId("cue-label").textContent = "Cue 1 of " + cues.length;
  }

  function advanceCue() {
    if (cueIndex + 1 === cues.length) {
      clearCues();
      byId("announcement").textContent = "Static slide view.";
      return;
    }
    cueIndex++;
    current.classList.add("cue-active");
    for (const group of current.querySelectorAll("[data-group]")) {
      group.classList.toggle("emphasis", cues[cueIndex].includes(group.id));
    }
    byId("cue-label").textContent = cueIndex + 1 === cues.length ? "Clear cue" : "Cue " + (cueIndex + 2) + " of " + cues.length;
    byId("announcement").textContent = current.dataset.short + ", cue " + (cueIndex + 1) + " of " + cues.length + ".";
  }

  function replay() {
    clearCues();
    // Reset the border's start state even when replaying its current target.
    current.getBoundingClientRect();
    advanceCue();
  }

  function paint(index, focus, direction) {
    const focused = document.activeElement;
    const keepButton = focused === byId("next") || focused === byId("previous");
    if (dialog.open) dialog.close();
    menu.open = false;
    clearCues();
    current.classList.remove("enter-next", "enter-previous", "machine-arrival");
    current = sequence[index];
    root.dataset.learnerPhase = current.dataset.learnerPhase;
    const handout = config.handouts?.find(item => item.phase === Number(current.dataset.learnerPhase));
    const handoutLink = byId("learner-handout");
    handoutLink?.toggleAttribute("hidden", !handout);
    if (handoutLink && handout) {
      handoutLink.href = handout.href;
      handoutLink.title = handout.title;
      handoutLink.textContent = handout.label || "Learner handout";
    }
    const demo = current.classList.contains("factory-step");
    const opening = current.classList.contains("opening-slide");
    const closing = index >= pages.length;
    root.classList.toggle("in-factory", demo);
    for (const page of pages) page.hidden = page !== current;
    cues = JSON.parse(current.dataset.cues || "[]");
    clearCues();
    if (demo) factory?.setStep(current);
    for (const id of ["diagram", "cue", "replay"]) byId(id).hidden = demo || opening;
    const title = current.querySelector("h1");
    document.title = title.textContent + " · Class 2";
    byId("jump").value = closing ? "closing" : current.id;
    byId("position-label").textContent = closing ? "Closing · " + current.dataset.short :
      demo ? "Factory · " + current.dataset.short : current.dataset.short;
    byId("position-count").textContent = (index + 1) + " / " + sequence.length;
    byId("previous").disabled = index === 0;
    byId("next").disabled = index === last;
    showPacing(slides.indexOf(current));
    workspace.scrollTop = 0;
    fitDeck();
    if (direction) current.classList.add(direction > 0 ? "enter-next" : "enter-previous");
    if (focus && (!keepButton || focused.disabled)) title.focus({preventScroll: true});
    byId("announcement").textContent = title.textContent + ". Screen " + (index + 1) + " of " + sequence.length + ".";
    rendered = index;
  }

  function display(index, focus = true) {
    if (index === position) return;
    const previous = rendered;
    position = index;
    const interrupted = flight !== null;
    if (flight) {
      flight.skipTransition();
      flight = null;
    }
    const source = sequence[index].dataset.source || sequence[index].id;
    const emphasisOnly = config.emphasisOnlySources?.includes(source);
    const direction = previous < 0 || reducedMotion.matches || emphasisOnly ? 0 : Math.sign(index - previous);
    const from = sequence[previous]?.id, to = sequence[index].id;
    const sharedFrom = sequence[previous]?.querySelector("[data-shared]");
    const sharedTo = sequence[index].querySelector("[data-shared]");
    const sharedPair = sharedFrom && sharedTo && sharedFrom.dataset.shared === sharedTo.dataset.shared;
    const machinePair = (from === config.demoFrom && to === machineStep.id) || (from === machineStep.id && to === config.demoFrom);
    if (direction && (machinePair || sharedPair) && !interrupted && typeof document.startViewTransition === "function") {
      try {
        const transition = document.startViewTransition(() => {
          if (flight !== transition) return;
          paint(index, focus, 0);
          current.classList.add("machine-arrival");
        });
        flight = transition;
        transition.finished.finally(() => { if (flight === transition) flight = null; }).catch(() => {});
        return;
      } catch { /* If this document cannot start a native transition, use its regular entry animation. */ }
    }
    paint(index, focus, direction);
  }

  function go(index) {
    if (!Number.isInteger(index) || index < 0 || index > last || index === position) return;
    const closingPart = index - pages.length;
    const target = closingPart >= 0 ? "closing-assignment" + (closingPart ? "-" + (closingPart + 1) : "") : sequence[index].id;
    location.hash = target;
    display(index);
  }

  function syncLocation(focus = true) {
    const requested = location.hash.slice(1);
    const id = config.aliases?.[requested] || requested;
    const alias = /^closing-assignment(?:-(\d+))?$/.exec(id);
    const closingIndex = alias ? Number(alias[1] || 1) - 1 : closingPages.findIndex(page => page.id === id);
    const closing = alias || (history.state?.closing && closingIndex >= 0);
    const index = closing ? pages.length + Math.max(0, Math.min(closingIndex, closingPages.length - 1)) : pages.findIndex(page => page.id === id);
    display(Math.max(0, index), focus);
  }

  function openFigure() {
    const template = byId("diagram-" + (current.dataset.source || current.id));
    if (!template) return;
    menu.open = false;
    byId("figure").replaceChildren(template.content.cloneNode(true));
    byId("figure-title").textContent = current.querySelector("h1").textContent;
    byId("figure-context").textContent = current.dataset.short + " · Teaching diagram";
    byId("figure-viewport").classList.remove("actual-size");
    byId("figure-viewport").scrollTo(0, 0);
    byId("zoom-figure").setAttribute("aria-pressed", "false");
    byId("zoom-figure").querySelector("span").textContent = "Actual size";
    if (!dialog.open) dialog.showModal();
  }

  function presentationMode(on) {
    root.classList.toggle("presenting", on);
    const label = on ? "Exit presentation view" : (document.fullscreenEnabled ? "Enter full screen" : "Enter presentation view");
    byId("full").setAttribute("aria-label", label);
    byId("full").title = label + " (F)";
    fitDeck();
  }

  async function toggleFull() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (root.classList.contains("presenting")) return presentationMode(false);
    if (document.fullscreenEnabled) {
      try { await root.requestFullscreen(); return; } catch { /* Embedded browsers may only allow presentation view. */ }
    }
    presentationMode(true);
  }

  byId("jump").addEventListener("change", event => {
    const value = event.target.value;
    go(value === "closing" ? pages.length : pages.findIndex(page => page.id === value));
  });
  byId("next").addEventListener("click", () => go(position + 1));
  byId("previous").addEventListener("click", () => go(position - 1));
  byId("cue").addEventListener("click", advanceCue);
  byId("replay").addEventListener("click", replay);
  byId("diagram").addEventListener("click", () => openFigure());
  byId("full").addEventListener("click", () => { menu.open = false; toggleFull(); });
  byId("close-figure").addEventListener("click", () => dialog.close());
  byId("zoom-figure").addEventListener("click", event => {
    const zoom = byId("figure-viewport").classList.toggle("actual-size");
    event.currentTarget.setAttribute("aria-pressed", String(zoom));
    event.currentTarget.querySelector("span").textContent = zoom ? "Fit diagram" : "Actual size";
    byId("figure-viewport").scrollTo(0, 0);
  });
  byId("restart-clock").addEventListener("click", () => {
    setDeadline(0);
    showPacing(slides.indexOf(current));
  });
  document.addEventListener("fullscreenchange", () => presentationMode(Boolean(document.fullscreenElement)));
  document.addEventListener("click", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  window.addEventListener("popstate", () => syncLocation());
  window.addEventListener("hashchange", () => syncLocation());
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (dialog.open) {
      if (key === "d") { event.preventDefault(); dialog.close(); }
      return;
    }
    if (key === "escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
      return;
    }
    if (event.target.matches("select, input, textarea, [contenteditable=true]")) return;
    if (key === " " && event.target.closest("button, summary, a")) return;
    const demo = current.classList.contains("factory-step");
    switch (key) {
      case "arrowright": case "pagedown": go(position + 1); break;
      case "arrowleft": case "pageup": go(position - 1); break;
      case "home": go(0); break;
      case "end": go(last); break;
      case "f": toggleFull(); break;
      case "c": case " ": if (demo) return; advanceCue(); break;
      case "r": if (demo) return; replay(); break;
      case "d": if (demo) return; openFigure(); break;
      case "escape":
        if (root.classList.contains("presenting") && !document.fullscreenElement) presentationMode(false);
        else clearCues();
        break;
      default: return;
    }
    event.preventDefault();
  });
  root.classList.add("enhanced");
  new ResizeObserver(fitDeck).observe(workspace);
  small.addEventListener("change", fitDeck);
  syncLocation(false);
  presentationMode(false);
})();
