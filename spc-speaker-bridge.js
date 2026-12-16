"use strict";

// Old instructor shortcuts still work. Discard their obsolete secret before
// the presenter reads the slide fragment. No credential is needed for notes.
(() => {
  function cleanLaunch() {
    const url = new URL(location.href);
    const launch = new URLSearchParams(url.hash.slice(1));
    if (!/^#present-[a-f0-9]{64}$/i.test(url.hash) && !launch.has("access")) return;
    url.hash = launch.get("slide") || "";
    history.replaceState(history.state, "", url);
  }
  cleanLaunch();
  window.addEventListener("hashchange", cleanLaunch);
  try { sessionStorage.removeItem("spc.class2.notes.access"); } catch {}
  try { localStorage.removeItem("spc.class2.notes.browserAccess"); } catch {}
  const version = new URL(document.currentScript.src).searchParams.get("v");
  document.addEventListener("DOMContentLoaded", () => attachNotes(version), {once: true});
})();

function attachNotes(version) {
  const tokenKey = "spc.class2.notes.session";
  const deck = document.getElementById("deck");
  const counter = document.getElementById("position-count");
  const tools = document.getElementById("tools");
  const menu = tools?.querySelector(".teaching-tools");
  if (!document.documentElement.classList.contains("enhanced") || !deck || !counter || !menu) return;

  const navigation = [...deck.querySelectorAll(":scope > article"), ...deck.querySelectorAll(".closing-anchor")];
  const link = document.createElement("a");
  link.id = "spc-speaker-notes-button";
  link.className = "quiet";
  link.textContent = "Speaker Notes";
  link.title = "Open speaker notes in a separate tab";
  link.referrerPolicy = "no-referrer";

  let token = "";
  try {
    // Reconnect after refresh. A new deck tab gets a separate sync channel.
    if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") {
      token = sessionStorage.getItem(tokenKey) || "";
    }
  }
  catch { /* The current tab can still open the companion without storage. */ }
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");
    try { sessionStorage.setItem(tokenKey, token); }
    catch { /* The token stays available in this tab for its current session. */ }
  }
  link.target = "spc-class-2-notes-v005-" + token;
  const notesUrl = new URL("speaker-notes.html", location.href);
  notesUrl.searchParams.set("v", "public5-" + version);
  notesUrl.searchParams.set("session", token);
  let channel = null;
  try {
    if (typeof BroadcastChannel === "function") channel = new BroadcastChannel("spc.class2.notes.v005." + token);
  } catch { /* No channel. Keep manual private reading available. */ }

  function syncCurrent() {
    const position = /^(\d+)\s*\/\s*(\d+)$/.exec(counter.textContent.trim());
    if (!position) return;
    const page = Number(position[1]);
    const stop = navigation[page - 1];
    if (!stop) return;
    notesUrl.searchParams.set("page", String(page));
    notesUrl.searchParams.set("key", stop.id);
    link.href = notesUrl.href;
    channel?.postMessage({
      type: "state",
      page,
      total: Number(position[2]),
      navigation_key: stop.id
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
  return syncCurrent;
}
