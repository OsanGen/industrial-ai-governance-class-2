// Development checks for navigation, the worked case and optional interaction.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");

async function verifyTransitions(browser, entry, behavioral, {beforeIntro, intro, cell, stepIds}) {
  const tab = await browser.newPage({viewport: {width: 1280, height: 800}, reducedMotion: "no-preference"});
  try {
    await tab.addInitScript(({intro, cell}) => {
      const native = document.startViewTransition?.bind(document);
      window.machineFlights = [];
      if (!native) return;
      document.startViewTransition = update => {
        const origin = document.querySelector("#deck > article:not([hidden])");
        const targetId = location.hash.slice(1);
        if (!((origin.id === intro && targetId === cell) || (origin.id === cell && targetId === intro))) return native(update);
        const source = [...origin.querySelectorAll(".scene, .factory-machine")].find(el => el.getClientRects().length);
        const record = {from: origin.id, x: source.getBoundingClientRect().x};
        window.machineFlights.push(record);
        const transition = native(update);
        transition.ready.then(() => {
          const current = document.querySelector("#deck > article:not([hidden])");
          const target = [...current.querySelectorAll(".scene, .factory-machine")].find(el => el.getClientRects().length);
          record.moved = Math.abs(record.x - target.getBoundingClientRect().x) > 20;
          record.named = getComputedStyle(target).viewTransitionName === "inspection-machine";
          record.to = current.id;
        }, () => { record.skipped = true; });
        transition.finished.then(() => { record.finished = true; });
        return transition;
      };
    }, {intro,cell});
    const cellIsNext = stepIds[0] === cell;
    const enterCell = () => cellIsNext ? tab.locator("#next").click() : tab.locator("#jump").selectOption(cell);
    const leaveCell = () => cellIsNext ? tab.locator("#previous").click() : tab.locator("#jump").selectOption(intro);
    await tab.goto(entry + "#SLD-L02-07");
    await tab.locator("#next").click();
    const arrival = await tab.locator("#SLD-L02-07-p02").evaluate(el => [getComputedStyle(el).animationDuration, getComputedStyle(el).getPropertyValue("--entry-x").trim()]);
    await tab.locator("#previous").click();
    const reverse = await tab.locator("#SLD-L02-07").evaluate(el => getComputedStyle(el).getPropertyValue("--entry-x").trim());
    behavioral(arrival.join(" ") === "0.2s 24px" && reverse === "-24px", "Ordinary navigation uses opposite 200 ms directional glides");
    await tab.locator("#jump").selectOption(intro);
    await enterCell();
    await tab.waitForFunction(() => window.machineFlights[0]?.finished);
    await leaveCell();
    await tab.waitForFunction(() => window.machineFlights[1]?.finished);
    behavioral(await tab.evaluate(([cell, intro]) => window.machineFlights.length === 2 && window.machineFlights.every(flight => flight.moved && flight.named) &&
      window.machineFlights[0].to === cell && window.machineFlights[1].to === intro, [cell, intro]), "The native inspection-machine transition completes both ways with distinct source and destination positions");
    await tab.evaluate(() => {
      for (const id of ["next", "previous", "next", "next"]) document.getElementById(id).click();
    });
    await tab.locator("#" + stepIds[1] + ":visible").waitFor();
    await tab.waitForFunction(() => window.machineFlights.every(flight => flight.finished));
    behavioral(await tab.locator("#" + stepIds[1]).isVisible() && await tab.locator("#deck > article:visible").count() === 1, "Rapid inputs cancel stale transitions and arrive at exactly the requested screen");
    await tab.emulateMedia({reducedMotion: "reduce"});
    await tab.locator("#jump").selectOption(intro);
    const count = await tab.evaluate(() => window.machineFlights.length);
    await enterCell();
    behavioral(await tab.evaluate(([before, cell]) => window.machineFlights.length === before &&
      document.getElementById(cell).getAnimations({subtree:true}).length === 0, [count, cell]), "Reduced motion cuts directly into the workbench without animating the machine or streams");
    await tab.emulateMedia({reducedMotion: "no-preference"});
    await tab.evaluate(() => { document.startViewTransition = undefined; });
    await leaveCell(); await enterCell();
    behavioral(await tab.locator("#" + cell).evaluate(el => !el.hidden && el.classList.contains("enter-next")), "Browsers without native shared transitions use the ordinary glide");
  } finally { await tab.close(); }
}

async function verifyFactory({page, browser, entry, root, factory, player, ids, behavioral, shot}) {
  const {streams, routes, steps} = factory;
  const keys = Object.keys(streams);
  const testRoutes = {camera: "prohibited", lidar: "edge", vibration: "cloud", notes: "restricted", defects: "cloud"};
  const stepIds = steps.map(step => step.id);
  const views = Object.fromEntries(steps.map(step => [step.view, step.id]));
  const sequence = ids.flatMap(id => id === player.demoFrom ? [id, ...stepIds] : [id]).concat(player.closingPages || [player.closingTarget]);
  await verifyTransitions(browser, entry, behavioral, {
    beforeIntro: ids[ids.indexOf(player.demoFrom) - 1], intro: player.demoFrom, cell: views.cell, stepIds
  });
  const visit = view => page.locator("#jump").selectOption(views[view]);
  const visible = id => page.locator("#" + id + ":visible").waitFor();
  const next = () => page.locator("#next").click();
  const previous = () => page.locator("#previous").click();
  const pick = key => page.locator("#pick-" + key).click();
  const chooseForm = form => page.locator(".segmented label:has(#form-" + form + ")").click();
  const matrix = page.locator("#factory-panel .factory-matrix tbody tr");
  const active = () => page.locator("#deck > article:visible").getAttribute("id");
  const controls = () => page.locator(".movement button").evaluateAll(buttons => buttons.map(button => {
    const {x, y, width, height} = button.getBoundingClientRect();
    return [button.textContent.trim(), x, y, width, height];
  }));
  await page.locator("#jump").selectOption(sequence[0]);
  const baseline = JSON.stringify(await controls());
  let forward = true, backward = true, anchored = true, dialogs = false;
  for (const [index, id] of sequence.entries()) {
    if (index) await next();
    await page.locator("#" + id + ":visible").waitFor();
    forward &&= (await active()) === id && await page.locator("#position-count").innerText() === `${index + 1} / ${sequence.length}`;
    anchored &&= JSON.stringify(await controls()) === baseline;
    dialogs ||= await page.locator("dialog[open]").count() > 0;
    if (id === views.matrix) {
      behavioral(await matrix.count() === keys.length && (await matrix.locator(".row-source").allTextContents()).every(s => s === "Worked example") &&
        (await matrix.allInnerTexts()).every(s => !s.includes("Unclassified")), "Next alone produces five explicitly labeled example routes");
    }
  }
  behavioral(await page.locator("#next").isDisabled(), "The closing assignment reminder ends the presentation");
  await page.reload();
  for (let index = sequence.length - 2; index >= 0; index--) {
    await previous(); await page.locator("#" + sequence[index] + ":visible").waitFor();
    backward &&= (await active()) === sequence[index] && await page.locator("#position-count").innerText() === `${index + 1} / ${sequence.length}`;
  }
  behavioral(forward && backward && await page.locator("#previous").isDisabled(), "The two buttons traverse every stop in both directions, including the repeated slide 6 after reload");
  behavioral(anchored && !dialogs, "Both controls stay in identical positions through the lesson and no review dialog opens");
  await page.locator("#jump").selectOption("SLD-L02-06"); await previous();
  behavioral(await active() === ids[ids.indexOf("SLD-L02-06")-1], "The ordinary slide 6 still goes back to slide 5");
  await visit("cell");
  for (const key of keys) {
    await pick(key);
    behavioral(await page.locator(".stream-heading h2").innerText() === streams[key].name &&
      (await page.locator(".factory-facts").innerText()).includes(streams[key].raw.name), streams[key].name + " exposes its collection purpose and input");
  }
  behavioral(await page.locator(".observation-list li:visible").count() === 4 && await page.locator(".case-diagram svg:visible").count() === 1,
    "The production-cell screen contains the four original observations and its teaching diagram");
  await pick("camera"); await shot("factory-1-cell"); await visit("exposure");
  for (const key of keys) {
    await pick(key); await chooseForm("raw");
    const original = await page.locator(".fact-pair p").allTextContents();
    behavioral(await page.locator(".sample-record h3").innerText() === streams[key].raw.name, streams[key].name + " exposes its raw record");
    await chooseForm("minimum");
    const minimized = await page.locator(".fact-pair p").allTextContents();
    behavioral(await page.locator(".sample-record h3").innerText() === streams[key].minimum.name &&
      original.length === 2 && minimized.every((value, j) => value && value !== original[j]), streams[key].name + " exposes the change in direct and inferred information");
  }
  await pick("camera"); await chooseForm("raw");
  await shot("factory-2-exposure"); await visit("routing");
  behavioral((await page.locator(".case-diagram svg:visible").textContent()).includes("Evidence pending"), "The evidence comparison is available inline on the routing screen");
  await page.locator("#route-cloud").check();
  behavioral(await page.locator(".case-rule").isVisible() &&
    (await page.locator(".route-path").innerText()).includes("General external service") &&
    (await page.locator(".route-result").innerText()).includes("Use blocked"),
    "The continuous raw-camera proposal to the general external service is explicitly blocked");
  await next(); await visible(views.retention);
  behavioral(await page.locator(".case-rule").isVisible() &&
    (await page.locator(".retention-basis").innerText()).includes("Prohibited") &&
    (await page.locator(".route-result").innerText()).includes("existing store"),
    "Retention carries the camera block and distinguishes preexisting copies");
  await next(); await visible(views.matrix);
  await page.reload();
  behavioral((await matrix.first().locator("td").allTextContents()).at(-1) === routes.prohibited.gate &&
    (await matrix.first().innerText()).includes(routes.prohibited.name) &&
    (await page.locator(".shareback").innerText()).includes("Continuous video. Prohibited. Use blocked.") &&
    await page.locator(".case-rule").isVisible(), "Matrix decision and persisted gate both retain the camera block");
  await previous(); await previous(); await visible(views.routing);
  await page.locator("#route-cloud").press("ArrowRight");
  behavioral(await page.locator("#route-restricted").isChecked() && page.url().endsWith("#" + views.routing), "Native radio keys keep the current step");
  await chooseForm("minimum");
  behavioral(await page.locator("input[name=factory-route]:checked").count() === 0 &&
    (await page.locator(".route-result").innerText()).includes("Decision required") &&
    await page.locator(".case-rule").count() === 0, "A minimum representation reopens routing without carrying over the raw-camera block");
  await page.locator("#route-cloud").check();
  behavioral((await page.locator(".route-result").innerText()).includes(routes.cloud.gate) &&
    await page.locator(".case-rule").count() === 0, "A minimum camera event can propose controlled cloud and still requires evidence");
  await chooseForm("raw");
  for (const key of keys) {
    await pick(key); await page.locator("#route-" + (testRoutes[key] || "edge")).check();
    behavioral(await page.locator("#pick-" + key + " small").innerText() === routes[testRoutes[key] || "edge"].name, streams[key].name + " preserves its own chosen boundary");
  }
  await pick("vibration"); await shot("factory-3-routes"); await visit("retention");
  const range = page.locator("#retention-days");
  await range.press("Home");
  behavioral(await page.locator("#sample-total").innerText() === "24", "A day models 24 samples per store");
  await range.press("ArrowRight");
  behavioral(await range.inputValue() === "2" && page.url().endsWith("#" + views.retention), "Slider arrow keys adjust the window without changing screens");
  await range.press("End"); await page.reload(); await visible(views.retention);
  behavioral(await range.inputValue() === "30" && await page.locator("#sample-total").innerText() === "720" &&
    await page.locator(".day-bars .filled").count() === 30 && (await page.locator(".fact-pair").innerText()).includes("backups"),
    "The 30-day window, 720 samples and secondary-copy controls survive reload");
  await pick("camera"); behavioral((await page.locator(".route-result").innerText()).includes("blocked"), "A prohibited route distinguishes existing stores from new capture");
  await pick("vibration"); await shot("factory-4-retention"); await visit("matrix");
  for (const [i, key] of keys.entries()) {
    const cells = await matrix.nth(i).locator("td").allTextContents();
    await page.locator("#matrix-" + key).click();
    behavioral(cells[0] === (i ? streams[key].minimum.name : streams[key].raw.name) && cells[1] === routes[testRoutes[key] || "edge"].name &&
      await matrix.nth(i).locator(".row-source").innerText() === "Your edit" &&
      (await page.locator(".shareback h3").innerText()).includes(streams[key].name) &&
      (await page.locator(".shareback dt").allTextContents()).join("/") === "Decision/Risk/Safeguard/Evidence",
      streams[key].name + " carries its edited decision into the four-part group discussion");
  }
  await page.locator(".matrix-return").click();
  behavioral(await page.evaluate(() => document.activeElement.id) === "matrix-defects", "Group discussion returns focus to the selected row");
  await shot("factory-5-matrix"); await next(); await previous(); await visible(views.matrix);
  behavioral((await matrix.nth(2).innerText()).includes("30 days"), "Previous from slide 16 returns to the edited matrix");
  await page.goBack(); await visible(sequence[sequence.indexOf(views.matrix) + 1]);
  await page.goForward(); await visible(views.matrix);
  behavioral(await matrix.count() === keys.length, "Browser Back and Forward restore the corresponding lesson and demo screens");
  for (const width of [390, 320]) {
    await page.setViewportSize({width, height: 844}); await page.locator("#jump").selectOption(player.demoFrom);
    const mobileControls = JSON.stringify(await controls());
    for (let i = 1; i <= steps.length; i++) {
      await next(); await visible(stepIds[i - 1]);
      const fits = await page.evaluate(() => {
        const area = document.getElementById("workspace"), bar = document.getElementById("next").getBoundingClientRect();
        return area.scrollWidth <= area.clientWidth + 1 && bar.right <= innerWidth && bar.bottom <= innerHeight && bar.top >= 0;
      });
      behavioral(fits && JSON.stringify(await controls()) === mobileControls, `At ${width}px, demo ${i} fits and both controls stay anchored`);
      if (width === 390) await shot("factory-phone-" + i);
    }
    await visit("matrix");
    await page.locator("#matrix-camera").click();
    behavioral(await page.locator(".shareback").evaluate(el => el === document.activeElement && el.getBoundingClientRect().top < innerHeight),
      `Selecting a row brings group evidence into view at ${width}px`);
  }
  await page.setViewportSize({width:1280, height:800});
  const cached = await browser.newPage();
  try {
    await cached.addInitScript(() => sessionStorage.setItem("meridian.factory-demo.v1", JSON.stringify({selected:"notes", choices:{
      camera:{form:"raw",route:"",days:7}, notes:{form:"minimum",route:"restricted",days:9}
    }})));
    await cached.goto(entry + "#" + views.matrix);
    behavioral((await cached.locator("#factory-panel .factory-matrix tbody tr").nth(3).innerText()).includes("9 days") &&
      await cached.locator("#factory-panel .row-source").nth(3).innerText() === "Your edit" &&
      await cached.locator("#factory-panel .row-source").first().innerText() === "Worked example", "An earlier session keeps its saved row alongside clearly marked examples");
  } finally { await cached.close(); }
  const memory = await browser.newPage();
  try {
    await memory.addInitScript(() => {
      const unavailable = () => { throw new DOMException("Storage unavailable", "SecurityError"); };
      Storage.prototype.getItem = unavailable; Storage.prototype.setItem = unavailable;
    });
    await memory.goto(entry + "#" + views.routing); await memory.locator("#route-restricted").check();
    await memory.locator("#jump").selectOption(views.matrix);
    behavioral((await memory.locator("#factory-panel .factory-matrix tbody tr").first().innerText()).includes("Restricted"), "In-memory choices work when session storage is unavailable");
  } finally { await memory.close(); }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "class2-case-"));
  const fallback = await browser.newPage({reducedMotion:"reduce"});
  try {
    for (const file of ["index.html", "presenter.js", "spc-speaker-bridge.js", "deck.css", "factory-demo.css", "story.css", "opening.css"]) {
      fs.copyFileSync(path.join(root, file), path.join(dir, file));
    }
    fs.symlinkSync(path.join(root,"assets"), path.join(dir,"assets"));
    await fallback.goto(pathToFileURL(path.join(dir,"index.html")).href + "#" + player.demoFrom);
    for (let i = 1; i <= steps.length; i++) {
      await fallback.locator("#next").click();
      behavioral(await fallback.locator("#" + stepIds[i - 1] + " .factory-static").isVisible() && !await fallback.locator("dialog[open]").count(),
        "Missing interactive script retains readable inline step " + i);
    }
    behavioral(await fallback.locator("#" + views.matrix + " tbody tr").count() === keys.length, "The fallback contains a complete worked matrix");
    await fallback.locator("#next").click(); await fallback.locator("#previous").click();
    behavioral(await fallback.locator("#" + stepIds.at(-1) + ":visible").count() === 1, "Fallback controls return from slide 16 to the matrix");
  } finally {await fallback.close(); fs.rmSync(dir, {recursive:true,force:true});}
}

module.exports = verifyFactory;
