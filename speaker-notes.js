"use strict";

/* The hosted notes are encrypted. The instructor link supplies the browser's key. */
(() => {
  const byId = id => document.getElementById(id);
  const connection = new URLSearchParams(location.hash.slice(1));
  const accessStorage = "spc.class2.notes.access";
  const browserAccessStorage = "spc.class2.notes.browserAccess";
  const incoming = connection.get("access");
  let access = incoming || "";
  const session = connection.get("session") || "";
  if (incoming !== null) {
    const url = new URL(location.href);
    connection.delete("access");
    url.hash = connection.toString();
    history.replaceState(history.state, "", url);
  }
  try { if (!access) access = sessionStorage.getItem(accessStorage) || ""; }
  catch { /* The presentation link still opens this view. */ }
  if (!access) {
    try {
      const remembered = JSON.parse(localStorage.getItem(browserAccessStorage));
      if (remembered?.until > Date.now()) access = remembered.key;
      else if (remembered) localStorage.removeItem(browserAccessStorage);
    } catch { /* The presentation link still works with storage disabled. */ }
  }
  const opening = new Map([["welcome", "Data Boundaries in Industrial AI"], ["agenda", "Agenda"]]);
  let notesByKey = null;
  let expectedKeys = [];
  let latest = null;
  let lastRendered = "";
  let lastRejected = "";
  let lastSignal = 0;
  let currentIndex = opening.size;
  const jump = byId("notes-slide");

  const setText = (id, value) => { byId(id).textContent = value || ""; };
  const showField = (section, element, value) => {
    byId(section).hidden = !value;
    setText(element, value);
  };
  const showList = (section, element, values) => {
    const list = byId(element);
    list.replaceChildren();
    byId(section).hidden = !Array.isArray(values) || values.length === 0;
    for (const value of values || []) {
      const item = document.createElement("li");
      item.textContent = value;
      list.appendChild(item);
    }
  };

  function showMessage(title, message) {
    setText("page-title", title);
    setText("page-message", message);
    byId("page-message").hidden = false;
    for (const section of ["read-box", "ask-box", "do-box", "after-box", "connect-box",
      "deeper-box", "branches-box", "sources-box", "cautions-box"]) byId(section).hidden = true;
    setText("say", "");
  }

  function render(state, synced = true) {
    if (!notesByKey || !state) return;
    const signature = [state.total, state.page, state.navigation_key].join("/");
    if (state.total !== expectedKeys.length || expectedKeys[state.page - 1] !== state.navigation_key) {
      if (signature === lastRejected) return;
      lastRejected = signature;
      lastRendered = "";
      lastSignal = 0;
      byId("notes-navigation").hidden = false;
      setText("page-num", `Page ${state.page} / ${state.total}`);
      setText("page-kind", "");
      setText("sync-state", "Deck and notes differ");
      showMessage("Choose a slide", "Choose a slide above to read its notes manually.");
      return;
    }
    if (synced) {
      lastSignal = Date.now();
      lastRejected = "";
    }
    const viewKey = signature + (synced ? "/sync" : "/manual");
    if (viewKey === lastRendered) return;
    lastRendered = viewKey;
    currentIndex = state.page - 1;
    jump.value = String(currentIndex);
    byId("notes-previous").disabled = currentIndex === 0;
    byId("notes-next").disabled = currentIndex === expectedKeys.length - 1;
    byId("notes-navigation").hidden = synced;
    document.querySelectorAll("main details").forEach(section => { section.open = false; });
    window.scrollTo(0, 0);
    setText("page-num", `Page ${state.page} / ${expectedKeys.length}`);
    setText("sync-state", synced ? "Synced to presentation" : "Manual notes");
    const entry = notesByKey.get(state.navigation_key);
    if (!entry) {
      setText("page-kind", "Opening");
      showMessage(opening.get(state.navigation_key), "The supplied notes begin on Start where we left off, the first A1 page.");
      return;
    }
    setText("page-kind", entry.kind);
    setText("page-title", entry.title);
    byId("page-message").hidden = true;
    byId("read-box").hidden = false;
    setText("say", entry.say);
    showField("ask-box", "ask", entry.ask);
    showList("do-box", "actions", entry.do);
    showField("after-box", "after", entry.after_response);
    showField("connect-box", "connect", entry.connect);
    setText("deeper", entry.deeper);
    byId("deeper-box").hidden = !entry.deeper;
    showList("cautions-box", "cautions", entry.cautions);
    showList("sources-box", "sources", entry.source_refs);
    setText("artifact-fields", entry.artifact_fields?.length ? "Artifact fields: " + entry.artifact_fields.join(", ") : "");
    byId("sources-box").hidden = !entry.source_refs?.length && !entry.artifact_fields?.length;

    const branchRoot = byId("branches");
    branchRoot.replaceChildren();
    const branches = entry.conditional_guidance || [];
    byId("branches-box").hidden = branches.length === 0;
    for (const branch of branches) {
      const wrapper = document.createElement("div");
      wrapper.className = "branch";
      const heading = document.createElement("strong");
      heading.textContent = branch.condition;
      const narration = document.createElement("p");
      narration.textContent = branch.say;
      wrapper.append(heading, narration);
      if (branch.do?.length) {
        const list = document.createElement("ul");
        for (const action of branch.do) {
          const item = document.createElement("li");
          item.textContent = action;
          list.appendChild(item);
        }
        wrapper.appendChild(list);
      }
      branchRoot.appendChild(wrapper);
    }
  }

  if (!/^[\da-f]{64}$/i.test(access)) {
    setText("sync-state", "Speaker notes unavailable");
    showMessage("Reopen the presentation", "Open the presentation link from your chat and click Speaker Notes.");
    return;
  }

  const channel = /^[\da-f]{48}$/i.test(session) && typeof BroadcastChannel === "function"
    ? new BroadcastChannel("spc.class2.notes." + session) : null;
  channel?.addEventListener("message", event => {
    const data = event.data;
    if (!data || data.type !== "state") return;
    if (!Number.isInteger(data.page) || !Number.isInteger(data.total) || typeof data.navigation_key !== "string") return;
    latest = data;
    render(data);
  });

  function manual(index = currentIndex) {
    if (index < 0 || index >= expectedKeys.length) return;
    render({total:expectedKeys.length, page:index+1, navigation_key:expectedKeys[index]}, false);
  }

  function showLinkedSlide() {
    const link = new URLSearchParams(location.hash.slice(1));
    const index = Number(link.get("page")) - 1;
    if (expectedKeys[index] === link.get("key")) manual(index);
    else manual();
  }

  jump.addEventListener("change", () => manual(Number(jump.value)));
  byId("notes-previous").addEventListener("click", () => manual(currentIndex - 1));
  byId("notes-next").addEventListener("click", () => manual(currentIndex + 1));

  const hello = () => {
    if (lastSignal && Date.now() - lastSignal > 8500) {
      lastSignal = 0;
      manual();
    }
    channel?.postMessage({type: "ready"});
  };
  window.addEventListener("pageshow", hello);
  window.addEventListener("hashchange", () => {
    if (!lastSignal) showLinkedSlide();
    hello();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) hello(); });

  async function unlock() {
    const response = await fetch("speaker-notes.enc", {cache: "no-store"});
    if (!response.ok) throw Error("The hosted notes could not be loaded.");
    const encrypted = new Uint8Array(await response.arrayBuffer());
    const bytes = Uint8Array.from(access.match(/../g), pair => parseInt(pair, 16));
    const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt({
      name: "AES-GCM",
      iv: encrypted.subarray(0, 12),
      additionalData: new TextEncoder().encode("SPC Class 2 speaker notes v1")
    }, key, encrypted.subarray(12));
    return JSON.parse(new TextDecoder().decode(plaintext));
  }

  unlock()
    .then(data => {
      if (!Array.isArray(data.pages) || data.pages.length !== 61 ||
          data.pages.some((p, i) => p.page !== i + 1 || !p.navigation_key || typeof p.say !== "string" || !p.say.trim()) ||
          new Set(data.pages.map(page => page.navigation_key)).size !== 61) {
        throw Error("Invalid or incomplete 61-page notes data");
      }
      try { sessionStorage.setItem(accessStorage, access); }
      catch { /* This tab can still display the notes. */ }
      if (incoming) {
        // A presentation link keeps other notes tabs usable during this session.
        try {
          localStorage.setItem(browserAccessStorage, JSON.stringify({key: access, until: Date.now() + 8 * 60 * 60_000}));
        } catch { /* The session can still use the presentation link. */ }
      }
      notesByKey = new Map(data.pages.map(page => [page.navigation_key, page]));
      expectedKeys = [...opening.keys(), ...notesByKey.keys()];
      for (const [index, key] of expectedKeys.entries()) {
        const title = opening.get(key) || notesByKey.get(key).title;
        jump.append(new Option(`${index + 1} · ${title}`, String(index)));
      }
      if (latest) render(latest);
      else showLinkedSlide();
      hello();
    })
    .catch(() => {
      setText("sync-state", "Could not open speaker notes");
      showMessage("Reopen the presentation", "Open the presentation link from your chat and click Speaker Notes again.");
    });

  // Recover when the presenter tab refreshes but this notes tab remains open.
  if (channel) setInterval(hello, 3000);
})();
