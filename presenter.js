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
  const [roles, activity] = config.activityScreens;
  const totalMinutes = config.rounds.reduce((sum, minutes) => sum + minutes, 0);
  const clockKey = config.run + ".activityDeadline";
  // Explicit tab stops also expose buttons under macOS WebKit's standard keyboard settings.
  for (const control of document.querySelectorAll("button, select")) control.tabIndex = 0;
  let current = slides[0];
  let cueIndex = -1;
  let cues = [];
  let reviewStep = null;
  let deadline = 0;
  let clockInterval;
  let toolsTimeout;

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
    const isActivity = config.activityScreens.includes(current.id);
    const carryover = config.carryoverMinutes[index];
    byId("pacing").hidden = !carryover && !isActivity;
    byId("remaining").hidden = !isActivity;
    byId("restart-clock").hidden = true;
    if (!isActivity) {
      byId("pacing-label").textContent = carryover ? carryover + " min" : "";
      return;
    }
    const minutes = current.id === roles ? totalMinutes : totalMinutes - config.rounds[0];
    const latestEnd = Date.now() + minutes * 60_000;
    if (!deadline || deadline > latestEnd) setDeadline(latestEnd);
    byId("pacing-label").textContent = "Activity remaining";
    drawClock();
    clockInterval = setInterval(drawClock, 500);
  }

  function fitDeck() {
    if (small.matches) return;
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

  function show(slide, focus) {
    clearCues();
    current = slide;
    const index = slides.indexOf(current);
    for (const page of slides) page.hidden = page !== current;
    cues = JSON.parse(current.dataset.cues);
    clearCues();
    const title = current.querySelector("h1");
    document.title = title.textContent + " · Class 2";
    byId("jump").value = current.id;
    byId("position-label").textContent = current.dataset.short;
    byId("position-count").textContent = (index + 1) + " / " + slides.length;
    byId("previous").disabled = index === 0;
    byId("next-label").textContent = current.id === config.demoFrom ? "Review scenario" :
      current.id === activity ? "Return to slide 6" : "Next slide";
    showPacing(index);
    workspace.scrollTop = 0;
    if (focus) title.focus({preventScroll: true});
  }

  function go(id) {
    const target = slides.find(slide => slide.id === id);
    if (!target) return;
    if (dialog.open) dialog.close();
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    show(target, true);
  }

  function syncLocation(focus = true) {
    if (dialog.open) dialog.close();
    const match = slides.find(slide => "#" + slide.id === location.hash);
    show(match || slides[0], focus);
  }

  function openFigure(step = null) {
    reviewStep = step;
    const review = step !== null;
    const id = review && step === 1 ? config.demoReturn : current.id;
    const figure = byId("diagram-" + id).content.cloneNode(true);
    byId("figure").replaceChildren(figure);
    byId("figure-title").textContent = review ? byId("fallback-label").content.textContent : current.querySelector("h1").textContent;
    byId("figure-context").textContent = review
      ? (step === 0 ? "Slide 15 · Factory data streams" : "Slide 15 · Compare the two routes")
      : current.dataset.short + " · Teaching diagram";
    byId("review-controls").hidden = !review;
    byId("observations").hidden = !review;
    byId("review-next").querySelector("span").textContent = step === 0 ? "Compare routes" : "Continue to slide 16";
    byId("review-back").querySelector("span").textContent = step === 0 ? "Slide 15" : "Data streams";
    byId("figure-viewport").classList.remove("actual-size");
    byId("figure-viewport").scrollTo(0, 0);
    byId("zoom-figure").setAttribute("aria-pressed", "false");
    byId("zoom-figure").querySelector("span").textContent = "Actual size";
    if (!dialog.open) dialog.showModal();
    if (review) byId("announcement").textContent = byId("figure-context").textContent;
  }

  function forward() {
    if (current.id === config.demoFrom) return openFigure(0);
    if (current.id === activity) return go(config.closingTarget);
    go(slides[slides.indexOf(current) + 1]?.id);
  }

  function backward() {
    go(slides[slides.indexOf(current) - 1]?.id);
  }

  function reviewForward() {
    if (reviewStep === 0) openFigure(1);
    else go(config.demoReturn);
  }

  function reviewBackward() {
    if (reviewStep === 1) openFigure(0);
    else dialog.close();
  }

  function showTools() {
    if (!root.classList.contains("presenting")) return;
    root.classList.add("tools-visible");
    clearTimeout(toolsTimeout);
    toolsTimeout = setTimeout(() => root.classList.remove("tools-visible"), 1400);
  }

  function presentationMode(on) {
    root.classList.toggle("presenting", on);
    const label = on ? "Exit presentation view" : (document.fullscreenEnabled ? "Enter full screen" : "Enter presentation view");
    byId("full").setAttribute("aria-label", label);
    byId("full").title = label + " (F)";
    fitDeck();
    showTools();
  }

  async function toggleFull() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (root.classList.contains("presenting")) return presentationMode(false);
    if (document.fullscreenEnabled) {
      try { await root.requestFullscreen(); return; } catch { /* Embedded browsers may only allow presentation view. */ }
    }
    presentationMode(true);
  }

  byId("jump").addEventListener("change", event => go(event.target.value));
  byId("next").addEventListener("click", forward);
  byId("previous").addEventListener("click", backward);
  byId("cue").addEventListener("click", advanceCue);
  byId("replay").addEventListener("click", replay);
  byId("diagram").addEventListener("click", () => openFigure());
  byId("full").addEventListener("click", toggleFull);
  byId("close-figure").addEventListener("click", () => dialog.close());
  byId("review-next").addEventListener("click", reviewForward);
  byId("review-back").addEventListener("click", reviewBackward);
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
  document.addEventListener("pointermove", showTools);
  window.addEventListener("hashchange", () => syncLocation());
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
    if (event.target.matches("select, input, textarea, [contenteditable=true]")) return;
    const key = event.key.toLowerCase();
    if (dialog.open) {
      if (key === "d") dialog.close();
      else if (reviewStep !== null && ["arrowright", "pagedown"].includes(key)) reviewForward();
      else if (reviewStep !== null && ["arrowleft", "pageup"].includes(key)) reviewBackward();
      else return;
    } else {
      if (key === " " && event.target.closest("button")) return;
      switch (key) {
        case "arrowright": case "pagedown": forward(); break;
        case "arrowleft": case "pageup": backward(); break;
        case "c": case " ": advanceCue(); break;
        case "r": replay(); break;
        case "d": openFigure(); break;
        case "f": toggleFull(); break;
        case "home": go(slides[0].id); break;
        case "end": go(slides.at(-1).id); break;
        case "escape":
          if (root.classList.contains("presenting") && !document.fullscreenElement) presentationMode(false);
          else clearCues();
          break;
        default: return;
      }
    }
    event.preventDefault();
  });
  root.classList.add("enhanced");
  new ResizeObserver(fitDeck).observe(workspace);
  small.addEventListener("change", fitDeck);
  syncLocation(false);
  presentationMode(false);
})();
