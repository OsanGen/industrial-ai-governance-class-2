"use strict";

// Consume the instructor link before the deck interprets its slide fragment.
(() => {
  const accessStorage = "spc.class2.notes.access";
  const version = new URL(document.currentScript.src).searchParams.get("v");
  const launch = new URLSearchParams(location.hash.slice(1));
  const incoming = launch.get("access");
  let access = /^[\da-f]{64}$/i.test(incoming || "") ? incoming : "";
  if (incoming !== null) {
    const url = new URL(location.href);
    url.hash = launch.get("slide") || "";
    history.replaceState(history.state, "", url);
  }
  try {
    if (access) sessionStorage.setItem(accessStorage, access);
    else access = sessionStorage.getItem(accessStorage) || "";
  } catch { /* The opened instructor link still works for this tab. */ }

  document.addEventListener("DOMContentLoaded", () => attachNotes(access, version), { once: true });
})();

function attachNotes(access, version) {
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
  link.textContent = "Speaker Notes";
  link.title = "Open private speaker notes in a separate tab";
  link.target = "_blank";
  link.rel = "noopener";
  link.referrerPolicy = "no-referrer";

  let token = "";
  try { token = sessionStorage.getItem(tokenKey) || ""; }
  catch { /* The current tab can still open the companion without storage. */ }
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");
    try { sessionStorage.setItem(tokenKey, token); }
    catch { /* The token stays available in this tab for its current session. */ }
  }
  const notesUrl = new URL("speaker-notes.html", location.href);
  if (version) notesUrl.searchParams.set("v", version);
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("spc.class2.notes." + token) : null;

  function syncCurrent() {
    const position = /^(\d+)\s*\/\s*(\d+)$/.exec(counter.textContent.trim());
    if (!position) return;
    const page = Number(position[1]);
    const navigationKey = navigationKeys[page - 1] || "";
    const params = new URLSearchParams({page: String(page), key: navigationKey, session: token});
    if (access) params.set("access", access);
    notesUrl.hash = params.toString();
    link.href = notesUrl.href;
    channel?.postMessage({
      type: "state",
      page,
      total: Number(position[2]),
      navigation_key: navigationKey
    });
  }

  channel?.addEventListener("message", event => {
    if (event.data?.type === "ready") syncCurrent();
  });
  syncCurrent();
  const compact = matchMedia("(max-width: 560px)");
  const placeLink = () => {
    if (compact.matches) menu.prepend(link);
    else tools.before(link);
  };
  placeLink();
  compact.addEventListener("change", placeLink);
  // paint() updates this counter after handling jumps, closing aliases, and view transitions.
  new MutationObserver(syncCurrent).observe(counter, {childList: true, subtree: true, characterData: true});
}
