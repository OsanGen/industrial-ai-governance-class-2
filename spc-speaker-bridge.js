"use strict";

// Share the current navigation stop with the instructor's loopback viewer.
(() => {
  const notesOrigin = "http://127.0.0.1:8765";
  const tokenKey = "spc.class2.notes.session";
  const deck = document.getElementById("deck");
  const counter = document.getElementById("position-count");
  const tools = document.getElementById("tools");
  const menu = tools?.querySelector(".teaching-tools");
  if (!document.documentElement.classList.contains("enhanced") || !deck || !counter || !menu) return;

  const navigationKeys = [...deck.querySelectorAll(":scope > article"), ...deck.querySelectorAll(".closing-anchor")]
    .map(element => element.id);
  const link = document.createElement("a");
  link.id = "spc-speaker-notes-button";
  link.className = "quiet";
  link.rel = "opener";
  link.referrerPolicy = "no-referrer";

  function showLink(label = "Speaker Notes", title = "Open private speaker notes in a separate tab") {
    link.textContent = label;
    link.title = title;
  }

  let token = "";
  try { token = sessionStorage.getItem(tokenKey) || ""; }
  catch { /* The current tab can still open the companion without storage. */ }
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");
    try { sessionStorage.setItem(tokenKey, token); }
    catch { /* The token stays available in this tab for its current session. */ }
  }
  link.target = "spc-class-2-notes-" + token;
  const notesUrl = new URL("/speaker-notes.html", notesOrigin);
  let notesTab = null;
  let timeout;

  function syncCurrent() {
    const position = /^(\d+)\s*\/\s*(\d+)$/.exec(counter.textContent.trim());
    if (!position) return;
    const page = Number(position[1]);
    const navigationKey = navigationKeys[page - 1] || "";
    notesUrl.hash = new URLSearchParams({session: token, origin: location.origin, page: String(page), key: navigationKey}).toString();
    link.href = notesUrl.href;
    if (!notesTab || notesTab.closed) return;
    notesTab.postMessage({
      type: "SPC_NOTES_STATE",
      session: token,
      page,
      total: Number(position[2]),
      navigation_key: navigationKey
    }, notesOrigin);
  }

  link.addEventListener("click", () => {
    clearTimeout(timeout);
    showLink();
    timeout = setTimeout(() => {
      showLink("Speaker Notes · Retry", "Keep the private Class 2 Speaker Notes server running on this computer and try again");
    }, 4500);
  });

  window.addEventListener("message", event => {
    if (event.origin !== notesOrigin || !token || !event.source) return;
    if (event.data?.type !== "SPC_NOTES_READY" || event.data.session !== token) return;
    if (notesTab && !notesTab.closed && event.source !== notesTab) return;
    notesTab = event.source;
    clearTimeout(timeout);
    showLink();
    syncCurrent();
  });

  showLink();
  syncCurrent();
  const compact = matchMedia("(max-width: 560px)");
  const placeButton = () => {
    if (compact.matches) menu.prepend(link);
    else tools.before(link);
  };
  placeButton();
  compact.addEventListener("change", placeButton);
  // paint() updates this counter after handling jumps, closing aliases, and view transitions.
  new MutationObserver(syncCurrent).observe(counter, {childList: true, subtree: true, characterData: true});
})();
