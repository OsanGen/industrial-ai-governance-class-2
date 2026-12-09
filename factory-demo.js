"use strict";

(function factoryCase() {
  const streams = {
    camera: {
      name: "Production camera", type: "Video", icon: "camera",
      purpose: "Detect occupancy near the inspection cell so workers can be alerted.",
      context: "Camera ID, zone and capture time", output: "Occupancy alert",
      raw: {name: "Continuous video", sample: "Zone B · full frame · worker beside the cell", visible: "Faces, equipment, paths and the surrounding floor plan.", inference: "Repeated footage can reveal shift patterns and individual routines."},
      minimum: {name: "Zone occupancy event", sample: "Zone B · occupied · one event", visible: "A presence event in a defined zone and time interval.", inference: "A sequence of events can still reveal when a shift or workstation is active."},
      owner: "Line safety lead", safeguard: "Keep full frames local and limit any outbound event to the approved zone and time window.",
      evidence: "Can an export, debug log or support session still expose worker-facing frames?", reuse: "Individual worker tracking"
    },
    lidar: {
      name: "LiDAR zones", type: "Spatial data", icon: "lidar",
      purpose: "Recognize when a defined clearance zone is occupied.",
      context: "Zone, sensor position and event time", output: "Zone alert",
      raw: {name: "Spatial point cloud", sample: "Cell perimeter · successive distance scans", visible: "Distances, movement paths and the geometry of the cell.", inference: "Repeated scans can reconstruct the layout and recurring travel routes."},
      minimum: {name: "Zone entry event", sample: "Zone B · entry recorded", visible: "An entry into a named zone.", inference: "Event timing can reveal traffic density and operating hours."},
      owner: "Cell safety engineer", safeguard: "Generate the zone event locally and omit coordinates and trajectories from any proposed transfer.",
      evidence: "Can diagnostics or backups reconstruct the original point cloud?", reuse: "Reconstructing worker trajectories"
    },
    vibration: {
      name: "Vibration telemetry", type: "Time series", icon: "vibration",
      purpose: "Flag changes in spindle condition for maintenance review.",
      context: "Spindle ID, sample time and operating mode", output: "Condition flag",
      raw: {name: "Spindle waveform", sample: "Spindle A · timestamped vibration samples", visible: "The vibration trace across a machine cycle.", inference: "Frequency and timing patterns can disclose operating speeds and proprietary process behavior."},
      minimum: {name: "Health feature", sample: "Spindle A · vibration trend elevated", visible: "A feature summarizing a change in equipment condition.", inference: "A health trend can still reveal downtime or a change in production load."},
      owner: "Maintenance lead", safeguard: "Calculate the feature near the spindle and restrict access to the original waveform.",
      evidence: "Which raw samples, features and diagnostics would the service retain?", reuse: "Profiling production methods"
    },
    notes: {
      name: "Maintenance notes", type: "Text", icon: "notes",
      purpose: "Identify fault categories relevant to the inspection equipment.",
      context: "Machine ID, shift and work-order reference", output: "Fault category",
      raw: {name: "Full work-order note", sample: "Work order · technician name · supplier part · fault narrative", visible: "Names, supplier details and the circumstances of a failure.", inference: "A rare fault or part reference can identify a supplier or a person."},
      minimum: {name: "Redacted fault summary", sample: "Inspection cell · feed fault · adjustment requested", visible: "The fault category and the maintenance action needed.", inference: "An unusual combination of fault and shift can still identify a work order."},
      owner: "Maintenance supervisor", safeguard: "Review the redaction and restrict the original work order to authorized maintenance staff.",
      evidence: "Can support staff or prompt logs retrieve the unredacted note?", reuse: "Personnel performance assessment"
    },
    defects: {
      name: "Defect images", type: "Still image", icon: "defects",
      purpose: "Assess a component surface for a possible defect.",
      context: "Batch, line and capture time", output: "Inspection finding",
      raw: {name: "Original defect image", sample: "Component image · batch ID · line · timestamp", visible: "Product features and quality information tied to a production run.", inference: "Image sequences can disclose defect rates, throughput or product design."},
      minimum: {name: "Cropped defect region", sample: "Surface crop · inspection reference", visible: "The surface region needed to assess the suspected defect.", inference: "A distinctive crop or linked batch reference can still identify the product."},
      owner: "Quality lead", safeguard: "Crop to the inspection region and remove unnecessary batch, line and time metadata.",
      evidence: "Where do crops and support copies reside, who can export them, and how is deletion verified?", reuse: "Product reuse outside the inspection purpose"
    }
  };

  const routes = {
    edge: {name: "Edge-only", help: "Keep this representation inside the factory.", destination: "Factory edge", gate: "Local controls to verify",
      movement: "No outbound transfer is proposed. Any future outbound event needs its own decision.",
      copies: "Local inputs, outputs, device logs and maintenance backups.", control: "Check local access, outbound diagnostics and deletion from the device."},
    cloud: {name: "Controlled cloud", help: "Propose a named remote processing path.", destination: "Proposed cloud service", gate: "Transfer held",
      movement: "The selected representation would leave for a named service only after the purpose and controls are verified.",
      copies: "Potential model inputs, outputs, service logs, support copies and backups.", control: "Request the destination, residency, access roles, permitted use and deletion evidence for secondary copies."},
    restricted: {name: "Restricted", help: "Require additional review before use.", destination: "Location unresolved", gate: "Additional review",
      movement: "Hold use and movement until a reviewer defines the recipient, location and restrictions.",
      copies: "Source records and existing support copies need an inventory.", control: "Name a reviewer and specify redaction, isolation or role-based access."},
    prohibited: {name: "Prohibited", help: "Block this use or movement for the stated purpose.", destination: "No permitted destination", gate: "Use blocked",
      movement: "The proposed workflow may neither use nor transfer this representation for the stated purpose.",
      copies: "Previously captured records may still exist outside this proposed workflow.", control: "Verify the block on integrations, exports and support access. Check existing copies separately."}
  };
  const pending = {name: "Unclassified", destination: "Undecided", gate: "Decision required",
    movement: "Choose a category to define whether this representation may move.",
    copies: "Capture, output and log locations are unresolved.", control: "Identify a processing location, permitted recipient and accountable owner."};
  const steps = [
    {tab: "Production cell", title: "What Leaves the Factory?", brief: "You’re the data steward for a fictional inspection line. Select an input to see why the factory collects it.", next: "Inspect exposure"},
    {tab: "Exposure", title: "What can this stream reveal?", brief: "Compare the original record with a smaller representation. Watch which details disappear and what can still be inferred.", next: "Choose routes"},
    {tab: "Routing", title: "Choose a route for each stream", brief: "Classify the selected representation for quality inspection and worker awareness. Switch streams to build your proposal.", next: "Test retention"},
    {tab: "Retention", title: "How many records could persist?", brief: "Change the retention window for a stream, then check which copies and controls need evidence.", next: "Freeze the matrix"},
    {tab: "Triage matrix", title: "Review the telemetry triage matrix", brief: "Select one row for group discussion. Carry its decision and open evidence question into slide 16 and the activity that follows.", next: "Continue to slide 16"}
  ];
  const ids = steps.map((_, i) => `VDM-L02-S0${i + 1}`);
  const graphics = {
    camera: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10 6-3v10l-6-3"/>',
    lidar: '<circle cx="4" cy="16" r="1.8"/><path d="m6 15 13-10M6 16l15-5M6 17l15 1"/>',
    vibration: '<path d="M2 12h4l2.5-7 4.2 14 3.1-11 2.2 4h4"/>',
    notes: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>',
    defects: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="4"/><path d="m14.8 9.2 2.2-2.1"/>'
  };
  const icon = key => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${graphics[key]}</svg>`;
  const byId = id => document.getElementById(id);
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const keys = Object.keys(streams);
  const storageKey = "meridian.factory-demo.v1";

  function newRun() {
    return {selected: "camera", reviewed: false,
      choices: Object.fromEntries(keys.map(k => [k, {form: "raw", route: "", days: 7}]))};
  }

  function loadRun() {
    const run = newRun();
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (!saved) return run;
      if (typeof saved.selected === "string" && own(streams, saved.selected)) run.selected = saved.selected;
      run.reviewed = saved.reviewed === true;
      for (const key of keys) {
        const value = saved.choices?.[key];
        if (!value) continue;
        const choice = run.choices[key];
        if (value.form === "minimum") choice.form = "minimum";
        if (typeof value.route === "string" && own(routes, value.route)) choice.route = value.route;
        if (Number.isInteger(value.days) && value.days >= 1 && value.days <= 30) choice.days = value.days;
      }
    } catch { /* A new in-memory run also works when browser storage is unavailable. */ }
    return run;
  }

  window.createFactoryDemo = function createFactoryDemo(navigate, config) {
    const lab = byId("factory-demo");
    const panel = byId("factory-panel");
    const run = loadRun();
    let step = 0;
    let origin = config.demoFrom;
    const returnSlides = [config.demoReturn, ...config.activityScreens];
    const routeFor = key => routes[run.choices[key].route] || pending;
    const classified = () => keys.filter(key => run.choices[key].route).length;
    const slideNumber = id => Number(id.split("-").at(-1));
    const save = () => {
      try { sessionStorage.setItem(storageKey, JSON.stringify(run)); } catch { /* Keep the current in-memory run. */ }
    };

    byId("factory-steps").innerHTML = steps.map((s, i) =>
      `<a href="#${ids[i]}"><span class="step-number">${i + 1}</span><span>${s.tab}</span></a>`).join("");
    byId("factory-streams").innerHTML = keys.map(key => {
      const s = streams[key];
      return `<button type="button" id="pick-${key}" data-stream="${key}" tabindex="0">
        <span class="stream-glyph">${icon(s.icon)}</span><span><b>${s.name}</b><small>${s.type}</small></span></button>`;
    }).join("");

    function formChoice(choice) {
      return `<fieldset class="representation"><legend>Representation</legend><div class="segmented">${
        [["raw", "Raw record"], ["minimum", "Minimum data"]].map(([value, label]) =>
          `<label><input type="radio" name="factory-form" id="form-${value}" value="${value}" ${choice.form === value ? "checked" : ""}><span>${label}</span></label>`).join("")
      }</div>${choice.route ? '<small class="representation-note">Changing the record reopens its routing decision.</small>' : ""}</fieldset>`;
    }

    function title(stream) {
      return `<header class="stream-heading"><span class="stream-glyph">${icon(stream.icon)}</span><h2>${stream.name}</h2></header>`;
    }

    function cellView(s) {
      return `<div class="cell-layout">
        <figure class="cell-figure"><figcaption>Inspection cell</figcaption>
          <img src="assets/spc_l02_20261208_r001__stk_002_l02_inspection.png" width="1536" height="1024" alt="Illustrated inspection machine with a component and sensors."></figure>
        <div class="cell-readout">${title(s)}
          <dl class="factory-facts"><dt>Purpose</dt><dd>${s.purpose}</dd>
          <dt>Captured input</dt><dd>${s.raw.name}</dd><dt>Context that travels with it</dt><dd>${s.context}</dd></dl></div></div>`;
    }

    function exposureView(s, choice) {
      const data = s[choice.form];
      return `<div class="factory-panel-inner">${title(s)}${formChoice(choice)}
        <div class="sample-record"><p>Illustrative record</p><h3>${data.name}</h3><samp>${data.sample}</samp></div>
        <div class="fact-pair"><section><h3>Directly visible</h3><p>${data.visible}</p></section>
        <section><h3>Possible inference</h3><p>${data.inference}</p></section></div>
        <p class="factory-footnote"><strong>Possible output.</strong> ${s.output}. Access and support logs can also persist.</p></div>`;
    }

    function routingView(s, choice) {
      const route = routeFor(run.selected);
      const options = Object.entries(routes).map(([key, r]) =>
        `<label class="route-choice"><input type="radio" id="route-${key}" name="factory-route" value="${key}" ${key === choice.route ? "checked" : ""}>
          <span><b>${r.name}</b><small>${r.help}</small></span></label>`).join("");
      const cameraNote = cameraRule(choice);
      return `<div class="factory-panel-inner"><div class="panel-top">${title(s)}<p class="classification-count">${classified()} of 5 classified</p></div>
        ${formChoice(choice)}<fieldset class="route-options"><legend>Processing boundary</legend><div>${options}</div></fieldset>
        <div class="route-path"><div><small>Selected record</small><strong>${s[choice.form].name}</strong></div>
        <span aria-hidden="true">${choice.route === "prohibited" ? "⊣" : "→"}</span>
        <div><small>Proposed destination</small><strong>${route.destination}</strong></div></div>
        <p class="route-result"><strong>${route.gate}.</strong> ${route.movement}</p>${cameraNote}</div>`;
    }

    function cameraRule(choice) {
      return run.selected === "camera" && choice.route === "cloud" && choice.form === "raw"
        ? '<p class="case-rule"><strong>Camera case rule.</strong> This purpose prohibits sending continuous raw worker-facing footage to a general external service. Consider local detection and a bounded event or count.</p>' : "";
    }

    function retentionView(s, choice) {
      const route = routeFor(run.selected);
      return `<div class="factory-panel-inner">${title(s)}
        <div class="retention-model"><div class="retention-top"><label for="retention-days">Modeled retention</label>
          <output id="retention-window" for="retention-days"></output></div>
          <input type="range" id="retention-days" min="1" max="30" step="1" value="${choice.days}">
          <div class="range-ends"><span>1 day</span><span>30 days</span></div>
          <div class="retention-total"><strong id="sample-total"></strong><span>sample records per store</span></div>
          <div class="day-bars" aria-hidden="true">${"<i></i>".repeat(30)}</div>
          <p>Each bar adds one day at one hypothetical sample per hour. A longer history can reveal shift patterns or production changes.</p></div>
        <p class="retention-basis"><strong>${route.name}</strong> · ${s[choice.form].name}</p>
        ${choice.route === "prohibited" ? '<p class="route-result">The workflow is blocked. This window models what an existing store could still hold.</p>' : ""}
        <div class="fact-pair"><section><h3>Copies to account for</h3><p>${route.copies}</p></section>
        <section><h3>Required controls</h3><p>${route.control}</p></section></div>
        <p class="factory-footnote"><strong>Prohibited reuse.</strong> ${s.reuse}.</p></div>`;
    }

    function drawRetention() {
      const days = run.choices[run.selected].days;
      const duration = `${days} ${days === 1 ? "day" : "days"}`;
      byId("retention-window").textContent = duration;
      byId("retention-days").setAttribute("aria-valuetext", `${duration}, ${days * 24} hypothetical sample records per store`);
      byId("sample-total").textContent = (days * 24).toLocaleString("en-US");
      panel.querySelectorAll(".day-bars i").forEach((bar, i) => bar.classList.toggle("filled", i < days));
    }

    function matrixView(s, choice) {
      const data = s[choice.form], route = routeFor(run.selected);
      const rows = keys.map(key => {
        const stream = streams[key], c = run.choices[key], r = routeFor(key);
        return `<tr ${run.selected === key ? 'class="selected-row"' : ""}><th scope="row"><button id="matrix-${key}" data-stream="${key}" aria-controls="factory-group-review" aria-pressed="${key === run.selected}" tabindex="0">${stream.name}</button></th>
          <td data-label="Representation">${stream[c.form].name}</td><td data-label="Boundary">${r.name}</td>
          <td data-label="Modeled window">${c.days} ${c.days === 1 ? "day" : "days"}</td><td data-label="Gate">${r.gate}</td></tr>`;
      }).join("");
      return `<div class="factory-panel-inner matrix-panel"><div class="panel-top"><h2>Edge-vs-Cloud Telemetry Triage Matrix</h2>
        <p class="classification-count">${classified()} of 5 classified</p></div>
        <table class="factory-matrix"><caption class="sr-only">Current routing proposals and modeled retention for five streams</caption>
        <thead><tr><th scope="col">Stream</th><th scope="col">Representation</th><th scope="col">Boundary</th><th scope="col">Modeled window</th><th scope="col">Gate</th></tr></thead><tbody>${rows}</tbody></table>
        <section class="shareback" id="factory-group-review" aria-labelledby="group-review-title" tabindex="-1"><h3 id="group-review-title">${s.name} for group review</h3>
        <dl><dt>Decision</dt><dd>${data.name}. ${route.name}. ${route.gate}.</dd>
        <dt>Risk</dt><dd>${data.inference}</dd><dt>Safeguard</dt><dd>${s.safeguard} The proposed reviewer is the ${s.owner.toLowerCase()}.</dd>
        <dt>Evidence</dt><dd>${s.evidence}</dd></dl>${cameraRule(choice)}
        <button type="button" class="matrix-return">Back to selected row</button></section>
        <p class="factory-footnote">The modeled window is a planning assumption. Access, retention and deletion still need verification.</p></div>`;
    }

    const views = [cellView, exposureView, routingView, retentionView, matrixView];

    function renderPanel(restoreId) {
      const key = run.selected;
      for (const button of byId("factory-streams").querySelectorAll("button")) {
        const currentKey = button.dataset.stream;
        button.setAttribute("aria-pressed", String(currentKey === key));
        button.querySelector("small").textContent = step === 2 || step === 3 ? routeFor(currentKey).name : streams[currentKey].type;
      }
      panel.innerHTML = views[step](streams[key], run.choices[key]);
      if (step === 3) drawRetention();
      if (restoreId) byId(restoreId)?.focus({preventScroll: true});
    }

    function setStep(id, from, focus) {
      step = ids.indexOf(id);
      origin = returnSlides.includes(from) ? from : config.demoFrom;
      const end = step === ids.length - 1;
      const nextSlide = origin === config.demoFrom ? config.demoReturn : origin;
      const definition = steps[step];
      lab.hidden = false;
      lab.dataset.step = id;
      if (end) { run.reviewed = true; save(); }
      byId("factory-picker").hidden = end;
      byId("factory-heading").textContent = definition.title;
      byId("factory-brief").textContent = definition.brief;
      byId("factory-position").textContent = `Step ${step + 1} of ${ids.length}`;
      const exit = byId("factory-exit");
      exit.hash = origin;
      exit.querySelector("span").textContent = `Back to slide ${slideNumber(origin)}`;
      const prev = byId("factory-prev"), next = byId("factory-next");
      prev.hash = step ? ids[step - 1] : origin;
      prev.querySelector("span").textContent = step ? "Previous step" : `Slide ${slideNumber(origin)}`;
      next.hash = end ? nextSlide : ids[step + 1];
      next.querySelector("span").textContent = end && origin !== config.demoFrom ? `Return to slide ${slideNumber(nextSlide)}` : definition.next;
      byId("factory-steps").querySelectorAll("a").forEach((a, i) => {
        if (step === i) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current");
      });
      renderPanel();
      lab.scrollTop = 0;
      if (focus) byId("factory-heading").focus({preventScroll: true});
      document.title = `${definition.tab} · What Leaves the Factory?`;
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
        byId("factory-announcement").textContent = `${streams[run.selected].name} selected.`;
        if (step === 4) byId("factory-group-review").focus();
        return;
      }
      const link = event.target.closest("a[href^='#']");
      if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        navigate(link.hash.slice(1), {factoryOrigin: origin});
      }
    });

    lab.addEventListener("change", event => {
      const input = event.target;
      const choice = run.choices[run.selected];
      if (input.name === "factory-form") {
        choice.form = input.value;
        choice.route = "";
      }
      else if (input.name === "factory-route") choice.route = input.value;
      else return;
      save(); renderPanel(input.id);
      byId("factory-announcement").textContent = `${streams[run.selected][choice.form].name}. ${routeFor(run.selected).gate}.`;
    });
    lab.addEventListener("input", event => {
      if (event.target.id !== "retention-days") return;
      run.choices[run.selected].days = event.target.valueAsNumber;
      drawRetention(); save();
    });

    return {
      ids, setStep,
      get reviewed() { return run.reviewed; },
      move(direction) { byId(direction > 0 ? "factory-next" : "factory-prev").click(); },
      exit() { byId("factory-exit").click(); }
    };
  };
})();
