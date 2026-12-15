"use strict";

(function factoryCase() {
  const data = document.getElementById("factory-case");
  if (!data) return;
  const {streams, routes} = JSON.parse(data.textContent);
  const pending = {name: "Unclassified", destination: "Undecided", gate: "Decision required",
    movement: "Choose a category to define whether this representation may move.",
    copies: "Capture, output and log locations are unresolved.", control: "Identify a processing location, permitted recipient and accountable owner."};
  const graphics = {
    camera: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10 6-3v10l-6-3"/>',
    lidar: '<circle cx="4" cy="16" r="1.8"/><path d="m6 15 13-10M6 16l15-5M6 17l15 1"/>',
    vibration: '<path d="M2 12h4l2.5-7 4.2 14 3.1-11 2.2 4h4"/>',
    notes: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>',
    defects: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="4"/><path d="m14.8 9.2 2.2-2.1"/>'
  };
  const icon = key => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${graphics[key]}</svg>`;
  const specimen = (key, form) => `<svg class="record-specimen" viewBox="0 0 144 88" aria-hidden="true"
    focusable="false"><use href="#art-${key}${form === "minimum" ? "-minimum" : ""}"></use></svg>`;
  const miniature = key => `<img class="stream-model" src="assets/meridian/${key}.webp" alt="">`;
  const byId = id => document.getElementById(id);
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const keys = Object.keys(streams);
  const storageKey = "meridian.factory-demo.v2";

  function loadRun() {
    const run = {selected: "camera", choices: {}};
    try {
      const stored = sessionStorage.getItem(storageKey);
      const saved = JSON.parse(stored ?? sessionStorage.getItem("meridian.factory-demo.v1"));
      if (!saved) return run;
      if (typeof saved.selected === "string" && own(streams, saved.selected)) run.selected = saved.selected;
      for (const key of keys) {
        const choice = saved.choices?.[key];
        if (!choice || !["raw", "minimum"].includes(choice.form) ||
            typeof choice.route !== "string" || (choice.route !== "" && !own(routes, choice.route)) ||
            !Number.isInteger(choice.days) || choice.days < 1 || choice.days > 30) continue;
        // In v1 even untouched rows were stored with these placeholder values.
        if (stored === null && choice.form === "raw" && !choice.route && choice.days === 7) continue;
        run.choices[key] = {form: choice.form, route: choice.route, days: choice.days};
      }
    } catch { /* The example and any edits also work without browser storage. */ }
    return run;
  }

  window.createFactoryDemo = function createFactoryDemo() {
    const lab = byId("factory-workbench-template").content.firstElementChild.cloneNode(true);
    const panel = lab.querySelector("#factory-panel");
    const picker = lab.querySelector("#factory-picker");
    const streamList = lab.querySelector("#factory-streams");
    const run = loadRun();
    let view = "cell";
    const choiceFor = key => run.choices[key] || streams[key].example;
    function routeFor(key) {
      const {form, route} = choiceFor(key);
      const proposal = streams[key][form].blockedProposal;
      if (proposal?.route === route) {
        return {...routes.prohibited, code: "prohibited", destination: proposal.destination, rule: proposal.rule};
      }
      return {...(routes[route] || pending), code: route};
    }
    const caseRule = route => route.rule
      ? '<p class="case-rule"><strong>Camera case rule.</strong> ' + route.rule + '</p>' : "";
    const provenance = key => run.choices[key] ? "Your edit" : "Worked example";
    const edits = () => {
      const count = Object.keys(run.choices).length;
      return count ? `${count} of ${keys.length} rows edited` : `${keys.length} example routes`;
    };
    const save = () => {
      try { sessionStorage.setItem(storageKey, JSON.stringify(run)); } catch { /* Keep the in-memory run. */ }
    };

    streamList.innerHTML = keys.map(key => {
      const s = streams[key];
      return `<button type="button" id="pick-${key}" data-stream="${key}" tabindex="0">
        ${miniature(s.icon)}<span><b>${s.name}</b><small>${s.type}</small></span></button>`;
    }).join("");

    function formChoice(choice, illustrated = false) {
      return `<fieldset class="representation"><legend>Representation</legend><div class="segmented${illustrated ? " illustrated" : ""}">${
        [["raw", "Raw record"], ["minimum", "Minimum data"]].map(([value, label]) =>
          `<label><input type="radio" name="factory-form" id="form-${value}" value="${value}" ${choice.form === value ? "checked" : ""}>
          <span>${illustrated ? specimen(run.selected, value) : ""}${label}</span></label>`).join("")
      }</div>${choice.route ? '<small class="representation-note">Changing the record reopens its routing decision.</small>' : ""}</fieldset>`;
    }

    function title(stream) {
      return `<header class="stream-heading"><span class="stream-glyph">${icon(stream.icon)}</span><h2>${stream.name}</h2></header>`;
    }

    function cellView(s) {
      const image = lab.closest(".factory-step").querySelector(".static-machine").cloneNode(false);
      image.classList.remove("static-machine");
      return `<div class="cell-layout">
        <figure class="cell-figure"><figcaption>Inspection cell</figcaption>
          <div class="cell-scene" data-stream="${s.icon}">
            ${image.outerHTML}<span class="cell-focus" aria-hidden="true"></span></div></figure>
        <div class="cell-readout">${title(s)}
          <dl class="factory-facts"><dt>Purpose</dt><dd>${s.purpose}</dd>
          <dt>Captured input</dt><dd>${s.raw.name}</dd><dt>Context that travels with it</dt><dd>${s.context}</dd></dl></div></div>`;
    }

    function exposureView(s, choice) {
      const data = s[choice.form];
      return `<div class="factory-panel-inner">${title(s)}
        <div class="record-comparison">${formChoice(choice, true)}
        <div class="sample-record">${miniature(s.icon)}<p>Illustrative record</p><h3>${data.name}</h3><samp>${data.sample}</samp></div></div>
        <div class="fact-pair"><section><h3>Directly visible</h3><p>${data.visible}</p></section>
        <section><h3>Possible inference</h3><p>${data.inference}</p></section></div>
        <p class="factory-footnote"><strong>Possible output.</strong> ${s.output}. Access and support logs can also persist.</p></div>`;
    }

    function routingView(s, choice) {
      const route = routeFor(run.selected);
      // Use the effective gate, including a rule that overrides a learner proposal.
      const routeArt = {
        edge: "opening/osan-edge", cloud: "meridian/gate",
        restricted: "opening/osan-review", prohibited: "meridian/lock"
      }[route.code];
      const options = Object.entries(routes).map(([key, r]) =>
        `<label class="route-choice"><input type="radio" id="route-${key}" name="factory-route" value="${key}" ${key === choice.route ? "checked" : ""}>
          <span><b>${r.name}</b><small>${r.help}</small></span></label>`).join("");
      return `<div class="factory-panel-inner"><div class="panel-top">${title(s)}<p class="classification-count">${edits()}</p></div>
        ${formChoice(choice)}<fieldset class="route-options"><legend>Processing boundary</legend><div>${options}</div></fieldset>
        <div class="route-path" data-route="${route.code}">
        <div class="route-record">${specimen(run.selected, choice.form)}
          <div><small>Selected record</small><strong>${s[choice.form].name}</strong></div></div>
        <span class="route-line" aria-hidden="true"></span>
        <div class="route-destination">
          ${routeArt ? `<img src="assets/${routeArt}.webp" alt="">` : ""}
          <div><small>Proposed destination</small><strong>${route.destination}</strong></div></div></div>
        <p class="route-result"><strong>${route.gate}.</strong> ${route.movement}</p>${caseRule(route)}</div>`;
    }

    function retentionView(s, choice) {
      const route = routeFor(run.selected);
      return `<div class="factory-panel-inner">${title(s)}
        <div class="retention-model">
          <img src="assets/meridian/storage.webp" alt="">
          <div class="retention-scale"><div class="retention-top"><label for="retention-days">Modeled retention</label>
          <output id="retention-window" for="retention-days"></output></div>
          <input type="range" id="retention-days" min="1" max="30" step="1" value="${choice.days}">
          <div class="range-ends"><span>1 day</span><span>30 days</span></div>
          <div class="retention-total"><strong id="sample-total"></strong><span>sample records per store</span></div>
          <div class="day-bars" aria-hidden="true">${"<i></i>".repeat(30)}</div>
          <div class="day-detail"><div class="hour-marks" aria-hidden="true">${"<i></i>".repeat(24)}</div>
          <p>Each bar adds one day at one hypothetical sample per hour. A longer history can reveal shift patterns or production changes.</p></div></div></div>
        <p class="retention-basis"><strong>${route.name}</strong> · ${s[choice.form].name} · <span class="row-origin">${provenance(run.selected)}</span></p>
        ${route.code === "prohibited" ? '<p class="route-result">The workflow is blocked. This window models what an existing store could still hold.</p>' : ""}
        ${caseRule(route)}
        <div class="fact-pair"><section><h3>Copies to account for</h3><p>${route.copies}</p></section>
        <section><h3>Required controls</h3><p>${route.control}</p></section></div>
        <p class="factory-footnote"><strong>Prohibited reuse.</strong> ${s.reuse}.</p></div>`;
    }

    function drawRetention() {
      const days = choiceFor(run.selected).days;
      const duration = `${days} ${days === 1 ? "day" : "days"}`;
      byId("retention-window").textContent = duration;
      byId("retention-days").setAttribute("aria-valuetext", `${duration}, ${days * 24} hypothetical sample records per store`);
      byId("sample-total").textContent = (days * 24).toLocaleString("en-US");
      panel.querySelectorAll(".day-bars i").forEach((bar, i) => bar.classList.toggle("filled", i < days));
    }

    function matrixView(s, choice) {
      const data = s[choice.form], route = routeFor(run.selected);
      const rows = keys.map(key => {
        const stream = streams[key], c = choiceFor(key), r = routeFor(key);
        return `<tr ${run.selected === key ? 'class="selected-row"' : ""}><th scope="row"><button id="matrix-${key}" data-stream="${key}" aria-controls="factory-group-review" aria-pressed="${key === run.selected}" tabindex="0">${miniature(stream.icon)}${stream.name}</button><small class="row-source">${provenance(key)}</small></th>
          <td data-label="Representation">${stream[c.form].name}</td><td data-label="Boundary">${r.name}</td>
          <td data-label="Modeled window">${c.days} ${c.days === 1 ? "day" : "days"}</td><td data-label="Gate" data-route="${r.code}">${r.gate}</td></tr>`;
      }).join("");
      return `<div class="factory-panel-inner matrix-panel"><div class="panel-top"><h2>Edge-vs-Cloud Telemetry Triage Matrix</h2>
        <p class="classification-count">${edits()}</p></div>
        <table class="factory-matrix"><caption class="sr-only">Current routing proposals and modeled retention for five streams</caption>
        <thead><tr><th scope="col">Stream</th><th scope="col">Representation</th><th scope="col">Boundary</th><th scope="col">Modeled window</th><th scope="col">Gate</th></tr></thead><tbody>${rows}</tbody></table>
        <section class="shareback" id="factory-group-review" aria-labelledby="group-review-title" tabindex="-1">
        <img src="assets/opening/osan-review.webp" alt=""><h3 id="group-review-title">${s.name} for group review</h3>
        <dl><dt>Decision</dt><dd>${data.name}. ${route.name}. ${route.gate}.</dd>
        <dt>Risk</dt><dd>${data.inference}</dd><dt>Safeguard</dt><dd>${s.safeguard} The proposed reviewer is the ${s.owner.toLowerCase()}.</dd>
        <dt>Evidence</dt><dd>${s.evidence}</dd></dl>${caseRule(route)}
        <button type="button" class="matrix-return">Back to selected row</button></section>
        <p class="factory-footnote">The modeled window is a planning assumption. Access, retention and deletion still need verification.</p></div>`;
    }

    const views = {cell: cellView, exposure: exposureView, routing: routingView, retention: retentionView, matrix: matrixView};

    function renderPanel(restoreId) {
      const key = run.selected;
      for (const button of streamList.querySelectorAll("button")) {
        const currentKey = button.dataset.stream;
        button.setAttribute("aria-pressed", String(currentKey === key));
        button.querySelector("small").textContent = view === "routing" || view === "retention" ? routeFor(currentKey).name : streams[currentKey].type;
      }
      panel.innerHTML = views[view](streams[key], choiceFor(key));
      if (view === "retention") drawRetention();
      if (restoreId) byId(restoreId)?.focus({preventScroll: true});
    }

    function setStep(article) {
      // Earlier published pages identify these views by position.
      view = article.dataset.view || Object.keys(views)[Number(article.dataset.step) - 1];
      article.dataset.view = view;
      article.querySelector(".factory-slot").append(lab);
      picker.hidden = view === "matrix";
      renderPanel();
    }

    lab.addEventListener("click", event => {
      if (event.target.closest(".matrix-return")) {
        byId("matrix-" + run.selected).focus();
        return;
      }
      const button = event.target.closest("button[data-stream]");
      if (button) {
        run.selected = button.dataset.stream;
        save(); renderPanel(button.id);
        byId("announcement").textContent = `${streams[run.selected].name} selected.`;
        if (view === "matrix") byId("factory-group-review").focus();
        return;
      }
    });

    lab.addEventListener("change", event => {
      const input = event.target;
      const choice = {...choiceFor(run.selected)};
      if (input.name === "factory-form") {
        choice.form = input.value;
        choice.route = "";
      } else if (input.name === "factory-route") choice.route = input.value;
      else return;
      run.choices[run.selected] = choice;
      save();
      renderPanel(input.id);
      byId("announcement").textContent = `${streams[run.selected][choice.form].name}. ${routeFor(run.selected).gate}.`;
    });
    lab.addEventListener("input", event => {
      if (event.target.id !== "retention-days") return;
      run.choices[run.selected] = {...choiceFor(run.selected), days: event.target.valueAsNumber};
      drawRetention();
      panel.querySelector(".row-origin").textContent = provenance(run.selected);
      save();
    });

    return {setStep};
  };
})();
