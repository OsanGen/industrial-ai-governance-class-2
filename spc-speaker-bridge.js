"use strict";

// Consume the instructor link before the deck interprets its slide fragment.
(() => {
  const accessStorage = "spc.class2.notes.access";
  const assetVersion = new URL(document.currentScript.src).searchParams.get("v");
  const release = new URLSearchParams(location.search).get("v");
  const version = [assetVersion, release].filter(Boolean).join("-");
  let access = "";
  let updateNotes;
  let stored = false;
  // Earlier releases cached instructor access across all tabs for eight hours.
  try { localStorage.removeItem("spc.class2.notes.browserAccess"); } catch {}
  try {
    // A new public navigation must not inherit its opener's private session.
    const navigation = performance.getEntriesByType("navigation")[0];
    if (navigation?.type === "navigate") {
      sessionStorage.removeItem(accessStorage);
      sessionStorage.removeItem("spc.class2.notes.session");
    }
    access = sessionStorage.getItem(accessStorage) || "";
    stored = Boolean(access);
  } catch { /* A private launch still works without browser storage. */ }

  function readPresentationLink() {
    const url = new URL(location.href);
    const launch = new URLSearchParams(url.hash.slice(1));
    const compact = /^#present-([\da-f]{64})$/i.exec(url.hash);
    const incoming = compact?.[1] || launch.get("access");
    if (incoming === null) return;
    url.hash = launch.get("slide") || "";
    history.replaceState(history.state, "", url);
    if (!/^[\da-f]{64}$/i.test(incoming)) return;
    access = incoming;
    try {
      sessionStorage.setItem(accessStorage, access);
      stored = true;
    } catch { stored = false; }
    updateNotes?.();
  }

  readPresentationLink();
  window.addEventListener("hashchange", readPresentationLink);
  document.addEventListener("DOMContentLoaded", () => {
    updateNotes = attachNotes(() => stored ? "" : access, version);
  }, { once: true });
})();

function attachNotes(unstoredAccess, version) {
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
  link.title = "Open private speaker notes in a separate tab";
  link.rel = "opener";
  link.referrerPolicy = "no-referrer";

  let token = "";
  try { token = sessionStorage.getItem(tokenKey) || ""; }
  catch { /* The current tab can still open the companion without storage. */ }
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");
    try { sessionStorage.setItem(tokenKey, token); }
    catch { /* The token stays available in this tab for its current session. */ }
  }
  link.target = "spc-class-2-notes-v005-" + token;
  const notesUrl = new URL("speaker-notes.html", location.href);
  notesUrl.searchParams.set("v", "read5-" + version);
  notesUrl.searchParams.set("session", token);
  let channel = null;
  try {
    if (typeof BroadcastChannel === "function") channel = new BroadcastChannel("spc.class2.notes.v005." + token);
  } catch { /* No channel. Keep manual private reading available. */ }

  // Normally the new tab receives a copy of sessionStorage. Keep credentials
  // out of the link, including Copy Link and the browser's hover preview.
  link.addEventListener("click", event => {
    const access = unstoredAccess();
    if (!access) return;
    event.preventDefault();
    const fallback = new URL(link.href);
    fallback.hash = new URLSearchParams({access}).toString();
    window.open(fallback.href, link.target);
  });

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
