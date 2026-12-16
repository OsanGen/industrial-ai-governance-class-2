"use strict";

// The notes document carries all 53 active records, including the closing visits.
(() => {
  const byId = id => document.getElementById(id);
  const connection = new URLSearchParams(location.search);
  const session = connection.get("session") || "";
  if (location.hash.includes("access=")) history.replaceState(null, "", location.pathname + location.search);
  try { sessionStorage.removeItem("spc.class2.notes.access"); } catch {}
  const records = JSON.parse(byId("speaker-scripts").textContent);
  const notesByKey = new Map(records.map(record => [record.navigation_key, record]));
  const expectedKeys = [...notesByKey.keys()];
  let lastRendered = "";
  let lastRejected = "";
  let lastSignal = 0;
  let currentIndex = 0;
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

  function setReadAloud(active) {
    for (const id of ["notes-brand", "notes-footer", "page-kind", "page-title", "say-head"]) {
      byId(id).hidden = active;
    }
    setText("say-head", active ? "" : "Read aloud");
  }

  function showMessage(title, message) {
    setReadAloud(false);
    setText("page-title", title);
    setText("page-message", message);
    byId("page-message").hidden = false;
    for (const section of ["read-box", "ask-box", "do-box", "after-box", "connect-box",
      "deeper-box", "branches-box", "sources-box", "cautions-box"]) byId(section).hidden = true;
    for (const id of ["say","ask","after","connect","deeper","artifact-fields","page-kind","say-head"]) setText(id, "");
    for (const id of ["actions","branches","cautions","sources"]) byId(id).replaceChildren();
    byId("notes-footer").hidden = true;
  }

  function render(state, synced = true) {
    if (!notesByKey || !state) return;
    const signature = [state.total, state.page, state.navigation_key].join("/");
    if (state.page < 1 || state.page > expectedKeys.length || state.total !== expectedKeys.length || expectedKeys[state.page - 1] !== state.navigation_key) {
      if (signature === lastRejected) return;
      lastRejected = signature;
      lastRendered = "";
      lastSignal = 0;
      byId("notes-navigation").hidden = false;
      setText("page-num", "Page unavailable");
      setText("page-kind", "");
      setText("sync-state", "Deck and notes differ");
      showMessage("Slide mismatch", "Automatic reading paused. Check the deck version or select the correct page manually.");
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
    const status = synced ? "Synced to presentation" : "Manual notes";
    const record = notesByKey.get(state.navigation_key);
    setText("sync-state", status);
    const readAloud = record.path_mode === "read_aloud";
    setReadAloud(readAloud);
    // The original renderer clears every field and list on each navigation.
    // Give it only the spoken text on slides, including both assignment visits.
    const entry = readAloud ? {say: record.say} : record;
    setText("page-message", "");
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

  let channel = null;
  try {
    if (/^[\da-f]{48}$/i.test(session) && typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel("spc.class2.notes.v005." + session);
    }
  } catch { /* The verified copy is still available with manual navigation. */ }
  channel?.addEventListener("message", event => {
    const data = event.data;
    if (!data || data.type !== "state") return;
    if (!Number.isInteger(data.page) || !Number.isInteger(data.total) || typeof data.navigation_key !== "string") {
      render({page: 0, total: 0, navigation_key: ""});
      return;
    }
    render(data);
  });

  function manual(index = currentIndex) {
    if (index < 0 || index >= expectedKeys.length) return;
    render({total:expectedKeys.length, page:index+1, navigation_key:expectedKeys[index]}, false);
  }

  function showLinkedSlide() {
    const index = expectedKeys.indexOf(connection.get("key"));
    const hint = connection.get("page");
    if ((connection.has("key") && index < 0) || (hint && Number(hint) !== index+1)) {
      render({page:0,total:0,navigation_key:""},false);
      return;
    }
    manual(index < 0 ? currentIndex : index);
  }

  jump.addEventListener("change", () => manual(Number(jump.value)));
  byId("notes-previous").addEventListener("click", () => manual(currentIndex - 1));
  byId("notes-next").addEventListener("click", () => manual(currentIndex + 1));

  const hello = () => {
    if (lastSignal && Date.now() - lastSignal > 8500) {
      lastSignal = 0;
      manual();
    }
    try { channel?.postMessage({type: "ready"}); } catch { channel = null; lastSignal = 0; manual(); }
  };
  window.addEventListener("pageshow", hello);
  window.addEventListener("hashchange", () => {
    if (!lastSignal) showLinkedSlide();
    hello();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) hello(); });

  for (const [index, record] of records.entries()) {
    const number = String(index + 1).padStart(2, "0");
    jump.append(new Option(number + " · " + record.title, String(index)));
  }
  byId("load-hint").hidden = true;
  showLinkedSlide();
  hello();
  if (channel) setInterval(hello, 3000);
})();
