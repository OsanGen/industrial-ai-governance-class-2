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
  const button = document.createElement("button");
  button.id = "spc-speaker-notes-button";
  button.type = "button";
  button.className = "quiet";

  function showButton(label = "Speaker Notes", title = "Open private speaker notes in a separate tab") {
    button.textContent = label;
    button.title = title;
  }

  let token = "";
  try { token = sessionStorage.getItem(tokenKey) || ""; }
  catch { /* The current tab can still open the companion without storage. */ }
  let notesTab = null;
  let connected = false;
  let timeout;

  function sendCurrent() {
    if (!connected || !notesTab || notesTab.closed) return;
    const position = /^(\d+)\s*\/\s*(\d+)$/.exec(counter.textContent.trim());
    if (!position) return;
    const page = Number(position[1]);
    notesTab.postMessage({
      type: "SPC_NOTES_STATE",
      session: token,
      page,
      total: Number(position[2]),
      navigation_key: navigationKeys[page - 1] || ""
    }, notesOrigin);
  }

  button.addEventListener("click", () => {
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");
      try { sessionStorage.setItem(tokenKey, token); }
      catch { /* The token stays available in this tab for its current session. */ }
    }

    const url = new URL("/speaker-notes.html", notesOrigin);
    url.hash = new URLSearchParams({session: token, origin: location.origin}).toString();
    clearTimeout(timeout);
    connected = false;
    notesTab = window.open(url.href, "spc-class-2-notes-" + token);
    if (!notesTab) {
      showButton("Allow notes popup", "Allow the Speaker Notes popup and click again");
      return;
    }
    showButton();
    notesTab.focus();
    timeout = setTimeout(() => {
      showButton("Notes not connected", "Start the local Class 2 Speaker Notes server and click again");
    }, 4500);
  });

  window.addEventListener("message", event => {
    if (event.origin !== notesOrigin || !token || !event.source) return;
    if (event.data?.type !== "SPC_NOTES_READY" || event.data.session !== token) return;
    if (notesTab && !notesTab.closed && event.source !== notesTab) return;
    notesTab = event.source;
    connected = true;
    clearTimeout(timeout);
    showButton();
    sendCurrent();
  });

  showButton();
  const compact = matchMedia("(max-width: 560px)");
  const placeButton = () => {
    if (compact.matches) menu.prepend(button);
    else tools.before(button);
  };
  placeButton();
  compact.addEventListener("change", placeButton);
  // paint() updates this counter after handling jumps, closing aliases, and view transitions.
  new MutationObserver(sendCurrent).observe(counter, {childList: true, subtree: true, characterData: true});
})();
