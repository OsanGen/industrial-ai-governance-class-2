"use strict";

/* The hosted notes are encrypted. The instructor link supplies the browser's key. */
(() => {
  const byId = id => document.getElementById(id);
  const connection = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  for (const [name, value] of fragment) connection.set(name, value);
  const accessStorage = "spc.class2.notes.access";
  const incoming = fragment.get("access");
  let access = incoming || "";
  const session = connection.get("session") || "";
  if (incoming !== null) {
    const url = new URL(location.href);
    fragment.delete("access");
    url.hash = fragment.toString();
    history.replaceState(history.state, "", url);
  }
  try { localStorage.removeItem("spc.class2.notes.browserAccess"); } catch {}
  // Match the requesting presentation. Reusing the named notes tab may
  // require reading a newly unlocked opener instead of its earlier copy.
  function sessionAccess(view) {
    try {
      if (session && view?.location.origin === location.origin &&
          view.sessionStorage.getItem("spc.class2.notes.session") === session) {
        return view.sessionStorage.getItem(accessStorage);
      }
    } catch { /* No shared storage or the opener has navigated away. */ }
    return "";
  }
  if (!access) access = sessionAccess(window.opener) || sessionAccess(window) || "";
  const approved = "c9cd331f2a59c198794651c14139d49f7fded0becafdf58e1f94c98c44ae5bec";
  const revision = "SPC-Class2-slides-v005";
  let source = "";
  let notesByKey = null;
  let expectedKeys = [];
  let latest = null;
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

  const lessonOrder = ["welcome","agenda","SLD-L02-01","SLD-L02-01-p02","SLD-L02-02","SLD-L02-02-p02","SLD-L02-03","SLD-L02-03-p02","SLD-L02-03-p03","SLD-L02-04","SLD-L02-04-p02","SLD-L02-04-p03","SLD-L02-05","SLD-L02-05-p02","SLD-L02-05-p03","SLD-L02-06","SLD-L02-06-p02","SLD-L02-07","SLD-L02-07-p02","SLD-L02-08","SLD-L02-08-p02","SLD-L02-08-p03","SLD-L02-09","SLD-L02-09-p02","SLD-L02-10","SLD-L02-10-p02","SLD-L02-11","SLD-L02-11-p02","SLD-L02-12","SLD-L02-12-p02","SLD-L02-12-p03","SLD-L02-13","SLD-L02-13-p02","SLD-L02-13-p03","SLD-L02-14","SLD-L02-14-p02","SLD-L02-15","SLD-L02-15-p02","VDM-L02-S01","VDM-L02-S02","VDM-L02-S03","VDM-L02-S04","VDM-L02-S05","SLD-L02-16","SLD-L02-16-p02","SLD-L02-16-p03","SLD-L02-17","SLD-L02-17-p02","SLD-L02-18","SLD-L02-18-p02","SLD-L02-18-p03","closing-assignment","closing-assignment-2"];
  const nonSlideKeys = new Set(["VDM-L02-S01","VDM-L02-S02","VDM-L02-S03","VDM-L02-S04","VDM-L02-S05","SLD-L02-17","SLD-L02-17-p02","SLD-L02-18","SLD-L02-18-p02","SLD-L02-18-p03"]);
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
    if (!record || (nonSlideKeys.has(state.navigation_key) && source !== "private")) {
      setText("sync-state", "Outside slide scripts");
      const demo = state.page < 44;
      showMessage(demo ? "Factory walkthrough" : "Group activity",
        "This slide-only copy resumes on page " + (demo ? "44" : "52") + ". Use the original instructor session for this section.");
      return;
    }
    setText("sync-state", source === "private" ? status : status + (source === "local" ? " · local copy" : " · preview"));
    const readAloud = !nonSlideKeys.has(state.navigation_key);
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
      latest = {page: 0, total: 0, navigation_key: ""};
      render(latest);
      return;
    }
    latest = data;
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

  // Only an exact, versioned script may populate the reader. Never read deck copy.
  const itemPages = lessonOrder.flatMap((id,i) => nonSlideKeys.has(id) ? [] : [i+1]);
  const number = n => String(n).padStart(2,"0");
  const recovery = byId("recovery");
  const picker = byId("backup");
  const instructions = {
    access: "Open the private instructor link in this browser, then choose Speaker Notes in that presentation. You can also select the private V5 Markdown below.",
    network: "The encrypted file could not be loaded. Check your connection and retry, or select your private V5 Markdown.",
    unlock: "This instructor session could not unlock the notes. Reopen the correct private presentation link or use your V5 Markdown.",
    revision: "These notes do not match the V5 deck. Reopen the current instructor release, or select the matching private V5 Markdown.",
    file: "That file does not match the complete V5 reading copy. Select the original, unedited V5 Markdown.",
    browser: "This tab cannot verify the script. Open the presentation over HTTPS or the local launcher. The Markdown can also be read separately."
  };
  let attempt = 0;

  async function checksum(text) {
    if (!globalThis.crypto?.subtle) throw Error("browser");
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  }

  function markdown(records) {
    return itemPages.map(n => "## " + number(n) + "\n\n" + records[n-1].say).join("\n\n") + "\n";
  }

  async function validate(data) {
    const arr = data?.pages;
    const intro = data?.slide_opening;
    if (data?.slide_revision !== revision || !Array.isArray(arr) || ![51,61].includes(arr.length) ||
        !Array.isArray(intro) || intro.length !== 2 ||
        !arr.every((p,i) => p?.page === i+1 && typeof p.navigation_key === "string" && typeof p.say === "string" && p.say.trim()) ||
        new Set(arr.map(p => p.navigation_key)).size !== arr.length ||
        (arr.length === 61 && !arr.slice(0,10).every(p => p.navigation_key.startsWith("SPC-L01-CARRY-")))) throw Error("revision");
    const records = [...intro, ...arr.slice(-51)];
    if (records.some((p,i) => p?.navigation_key !== lessonOrder[i] ||
      (!nonSlideKeys.has(p.navigation_key) && (p.path_mode !== "read_aloud" || typeof p.say !== "string" || !p.say.trim())))) {
      throw Error("revision");
    }
    if (await checksum(markdown(records)) !== approved) throw Error("revision");
    return records;
  }

  async function unlock() {
    if (!/^[\da-f]{64}$/i.test(access)) throw Error("access");
    if (!globalThis.crypto?.subtle) throw Error("browser");
    const url = new URL("speaker-notes.enc", location.href);
    url.searchParams.set("v", "read5-" + approved.slice(0,12));
    const request = new AbortController();
    const timer = setTimeout(() => request.abort(), 10000);
    let encrypted;
    try {
      const response = await fetch(url, {cache:"no-store", redirect:"error", signal:request.signal});
      if (!response.ok) throw Error();
      encrypted = new Uint8Array(await response.arrayBuffer());
    } catch { throw Error("network"); }
    finally { clearTimeout(timer); }
    let data;
    try {
      const bytes = Uint8Array.from(access.match(/../g), pair => parseInt(pair,16));
      const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]);
      const body = await crypto.subtle.decrypt({
        name:"AES-GCM", iv:encrypted.subarray(0,12),
        additionalData:new TextEncoder().encode("SPC Class 2 speaker notes v1")
      }, key, encrypted.subarray(12));
      data = JSON.parse(new TextDecoder().decode(body));
    } catch { throw Error("unlock"); }
    const records = await validate(data);
    return {records, kind: data.preview === true ? "preview" : "private"};
  }

  async function importCopy(file) {
    if (!file || file.size > 131072) throw Error("file");
    const text = (await file.text()).replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
    if (await checksum(text) !== approved) throw Error("file");
    const parts = text.trimEnd().split(/\n\n(?=## \d\d\n\n)/);
    if (parts.length !== itemPages.length) throw Error("file");
    const records = lessonOrder.map((navigation_key,i) => {
      const n = i+1;
      const header = "## " + number(n) + "\n\n";
      if (nonSlideKeys.has(navigation_key)) return {navigation_key, title:n<44 ? "Walkthrough" : "Activity"};
      const block = parts[itemPages.indexOf(n)];
      if (!block?.startsWith(header)) throw Error("file");
      return {navigation_key, path_mode:"read_aloud", say:block.slice(header.length), title:"Slide " + number(n)};
    });
    if (markdown(records) !== text) throw Error("file");
    return {records, kind:"local"};
  }

  function block(code) {
    notesByKey = null;
    source = "";
    expectedKeys = [];
    lastRendered = lastRejected = "";
    lastSignal = 0;
    jump.replaceChildren();
    byId("load-hint").hidden = true;
    byId("notes-navigation").hidden = true;
    setText("page-num", "");
    setText("sync-state", "Script unavailable");
    showMessage("Private script unavailable", instructions[code] || instructions.revision);
    recovery.hidden = false;
  }

  function start(records, kind) {
    source = kind;
    notesByKey = new Map(records.map(p => [p.navigation_key,p]));
    expectedKeys = lessonOrder.slice();
    jump.replaceChildren();
    for (const [i,key] of expectedKeys.entries()) {
      jump.append(new Option(number(i+1) + " · " + (notesByKey.get(key).title || "Page"), String(i)));
    }
    lastRendered = lastRejected = "";
    lastSignal = 0;
    byId("load-hint").hidden = true;
    recovery.hidden = true;
    if (latest) render(latest);
    else showLinkedSlide();
    hello();
  }

  async function load(file) {
    const token = ++attempt;
    try {
      if (!file) access = incoming || sessionAccess(window.opener) || sessionAccess(window) || access;
      const result = file ? await importCopy(file) : await unlock();
      if (token !== attempt) return;
      if (result.kind !== "local") {
        try {
          if (session) sessionStorage.setItem("spc.class2.notes.session", session);
          sessionStorage.setItem(accessStorage, access);
        } catch { /* Reading can continue in this tab. */ }
      }
      start(result.records, result.kind);
    } catch (err) {
      if (token !== attempt) return;
      const code = err?.message;
      block(Object.prototype.hasOwnProperty.call(instructions, code) ? code : (file ? "file" : "revision"));
    }
  }

  byId("retry").addEventListener("click", () => load());
  byId("pick").addEventListener("click", () => picker.click());
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) load(file);
  });
  load();
  if (channel) setInterval(hello, 3000);
})();
