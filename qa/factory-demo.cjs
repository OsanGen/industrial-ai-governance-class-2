// Browser checks for the five-screen case and its handoff to the lesson.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");

async function verifyFactory({page, browser, entry, root, fallbackLabel, behavioral, shot}) {
  const keys = ["camera", "lidar", "vibration", "notes", "defects"];
  const names = ["Production camera", "LiDAR zones", "Vibration telemetry", "Maintenance notes", "Defect images"];
  const raw = ["Continuous video", "Spatial point cloud", "Spindle waveform", "Full work-order note", "Original defect image"];
  const minimum = ["Zone occupancy event", "Zone entry event", "Health feature", "Redacted fault summary", "Cropped defect region"];
  const categories = ["prohibited", "edge", "cloud", "restricted", "cloud"];
  const labels = ["Prohibited", "Edge-only", "Controlled cloud", "Restricted", "Controlled cloud"];
  const step = n => page.locator(`#factory-demo[data-step="VDM-L02-S0${n}"]:visible`).waitFor();
  const next = () => page.locator("#factory-next").click();
  const pick = key => page.locator("#pick-" + key).click();
  const chooseForm = value => page.locator(`.segmented label:has(#form-${value})`).click();
  const gotoStep = n => page.locator("#factory-steps a").nth(n - 1).click();
  const selected = selector => page.locator(selector).isChecked();

  await page.locator("#jump").selectOption("SLD-L02-15");
  const launchInBounds = await page.locator("#launch-factory").evaluate(el => {
    const box = el.getBoundingClientRect(), slide = el.closest("article");
    return box.top >= slide.querySelector(".scene").getBoundingClientRect().bottom &&
      box.bottom <= slide.querySelector(".decision").getBoundingClientRect().top;
  });
  behavioral(launchInBounds, "Slide 15 launch control fits between the machine and decision prompt");
  await page.locator("#launch-factory").click();
  await step(1);
  behavioral(await page.locator("#factory-streams button").count() === 5 &&
    await page.locator("#factory-steps a").count() === 5 && !await page.locator("#workspace").isVisible(),
    "Slide 15 launches the production cell with five steps and five interactive streams");
  for (const [i, key] of keys.entries()) {
    await pick(key);
    behavioral(await page.locator(".stream-heading h2").innerText() === names[i] &&
      (await page.locator(".factory-facts").innerText()).includes(raw[i]), names[i] + " opens its own collection purpose and input");
  }
  await pick("camera");
  await shot("factory-1-cell");
  await next(); await step(2);
  for (const [i, key] of keys.entries()) {
    await pick(key);
    const rawFacts = await page.locator(".fact-pair p").allTextContents();
    behavioral(await page.locator(".sample-record h3").innerText() === raw[i], names[i] + " shows the original record");
    await chooseForm("minimum");
    const minFacts = await page.locator(".fact-pair p").allTextContents();
    behavioral(await page.locator(".sample-record h3").innerText() === minimum[i] &&
      rawFacts.length === 2 && minFacts.every((p, j) => p && p !== rawFacts[j]), names[i] + " changes both direct exposure and inference when minimized");
  }
  await pick("camera"); await chooseForm("raw");
  await shot("factory-2-exposure");
  await next(); await step(3);
  await page.locator("#route-cloud").check();
  behavioral(await page.locator(".case-rule").isVisible() &&
    (await page.locator(".route-result").innerText()).includes("Transfer held"), "Raw external camera case shows the prohibited general-service rule");
  await page.locator("#route-cloud").press("ArrowRight");
  behavioral(await selected("#route-restricted") && page.url().endsWith("S03"), "Arrow keys change a focused routing radio within its demo step");
  await chooseForm("minimum");
  behavioral(await page.locator("input[name=factory-route]:checked").count() === 0 &&
    !await page.locator(".case-rule").count(), "Changing the representation reopens its routing decision");
  await chooseForm("raw");
  for (const [i, key] of keys.entries()) {
    await pick(key); await page.locator("#route-" + categories[i]).check();
    behavioral(await page.locator(".classification-count").innerText() === `${i + 1} of 5 classified` &&
      await page.locator("#pick-" + key + " small").textContent() === labels[i], names[i] + " records its proposed route independently");
  }
  await pick("vibration");
  behavioral(await selected("#form-minimum") && await selected("#route-cloud") &&
    (await page.locator(".route-result").innerText()).includes("Transfer held"), "The minimized cloud proposal stays held for evidence");
  await shot("factory-3-routes");
  await next(); await step(4);
  const range = page.locator("#retention-days");
  await range.focus(); await range.press("Home");
  behavioral(await page.locator("#sample-total").innerText() === "24", "One day models 24 samples per store");
  await range.press("ArrowRight");
  behavioral(await range.inputValue() === "2" && page.url().endsWith("S04"), "Arrow keys adjust the focused slider without leaving retention");
  await range.press("End");
  behavioral(await page.locator("#sample-total").innerText() === "720" &&
    await page.locator(".day-bars .filled").count() === 30 &&
    (await page.locator(".fact-pair").innerText()).includes("backups"), "Thirty days model 720 samples and identify secondary copies and controls");
  await pick("camera"); await range.focus(); await range.press("Home");
  behavioral((await page.locator(".route-result").innerText()).includes("blocked"), "A blocked route distinguishes existing stores from new capture");
  await pick("notes"); await range.focus(); await range.press("Home"); await range.press("ArrowRight");
  await pick("vibration");
  behavioral(await range.inputValue() === "30", "Retention windows stay independent across streams");
  await page.reload(); await step(4);
  behavioral(await range.inputValue() === "30" && (await page.locator(".retention-basis").innerText()).includes("Controlled cloud"),
    "Reload preserves the representation, route, selected stream and retention window");
  await shot("factory-4-retention");
  await next(); await step(5);
  const rows = page.locator(".factory-matrix tbody tr");
  behavioral(await rows.count() === 5 && await page.locator(".classification-count").innerText() === "5 of 5 classified" &&
    await page.locator("#factory-panel input").count() === 0, "The final matrix freezes all five proposals for discussion");
  for (const [i, key] of keys.entries()) {
    const fields = await rows.nth(i).locator("td").allTextContents();
    const days = ["1 day", "7 days", "30 days", "2 days", "7 days"];
    await page.locator("#matrix-" + key).click();
    behavioral(fields[0] === (i === 0 ? raw[i] : minimum[i]) && fields[1] === labels[i] && fields[2] === days[i] &&
      (await page.locator(".shareback h3").innerText()).includes(names[i]) &&
      (await page.locator(".shareback dt").allTextContents()).join("/") === "Decision/Risk/Safeguard/Evidence",
      names[i] + " matrix row carries its data, route and window into the four-part share-back");
  }
  await page.locator(".matrix-return").click();
  behavioral(await page.evaluate(() => document.activeElement.id) === "matrix-defects", "Reviewers can return keyboard focus to the selected matrix row");
  await shot("factory-5-matrix");
  await next(); await page.locator("#SLD-L02-16").waitFor();
  behavioral(await page.locator("#revisit-matrix").innerText() === "Review matrix", "The matrix continues to slide 16 and can be reopened");
  await page.goBack(); await step(5);
  behavioral(await page.locator("#factory-position").innerText() === "Step 5 of 5", "Browser Back restores the matrix from the slide 16 handoff");
  await page.goForward(); await page.locator("#SLD-L02-16").waitFor();
  await page.locator("#jump").selectOption("SLD-L02-17");
  const deadline = await page.locator("#remaining").getAttribute("datetime");
  await page.locator("#revisit-matrix").click(); await step(5);
  await page.reload(); await step(5);
  behavioral(await page.locator("#factory-next").innerText() === "Return to slide 17", "A matrix reopened during the activity remembers its return slide after reload");
  await next(); await page.locator("#SLD-L02-17").waitFor();
  behavioral(Boolean(deadline) && !await page.locator("#remaining").isHidden(), "The running activity clock is visible again on return");
  await page.locator("#jump").selectOption("SLD-L02-15");
  await page.locator("#next").click(); await step(1); await page.keyboard.press("ArrowRight"); await step(2);
  await page.keyboard.press("ArrowLeft"); await step(1); await page.keyboard.press("Escape");
  behavioral(page.url().endsWith("SLD-L02-15"), "Presenter Next, arrow keys and Escape operate the demo from slide 15");

  for (const width of [390, 320]) {
    await page.setViewportSize({width, height: 844});
    await page.locator("#launch-factory").click();
    for (let i = 1; i <= 5; i++) {
      await gotoStep(i); await step(i);
      const within = await page.locator("#factory-demo").evaluate(el => {
        const footer = document.getElementById("factory-next").getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1 &&
          footer.width > 0 && footer.right <= innerWidth + 1 && footer.bottom <= innerHeight + 1;
      });
      behavioral(within, `Demo step ${i} fits ${width}px and keeps the next action in view`);
      if (width === 390) await shot("factory-phone-" + i);
    }
    await page.locator("#matrix-camera").click();
    behavioral(await page.locator(".shareback").evaluate(el => el === document.activeElement &&
      el.getBoundingClientRect().top < innerHeight), `Selecting a matrix row brings group evidence into view at ${width}px`);
    await page.locator("#factory-exit").click();
    await page.locator("#SLD-L02-15").waitFor();
  }
  await page.setViewportSize({width: 1280, height: 800});

  const fresh = await browser.newPage();
  try {
    await fresh.goto(entry + "#VDM-L02-S05");
    behavioral(await fresh.locator(".classification-count").innerText() === "0 of 5 classified" &&
      await fresh.getByRole("cell", {name: "Unclassified", exact: true}).count() === 5, "A direct matrix link in a new session shows five open decisions");
    await fresh.goto(entry + "#SLD-L02-18");
    await fresh.locator("#revisit-matrix").click();
    await fresh.locator("#factory-next").click();
    behavioral(fresh.url().endsWith("SLD-L02-18"), "A group can return directly to the activity from its reviewed matrix");
  } finally { await fresh.close(); }

  const memoryOnly = await browser.newPage();
  try {
    await memoryOnly.addInitScript(() => {
      const unavailable = () => { throw new DOMException("Storage disabled", "SecurityError"); };
      Storage.prototype.getItem = unavailable;
      Storage.prototype.setItem = unavailable;
    });
    await memoryOnly.goto(entry + "#VDM-L02-S03");
    await memoryOnly.locator("#route-restricted").check();
    await memoryOnly.locator("#factory-steps a").last().click();
    behavioral((await memoryOnly.locator(".factory-matrix tbody tr").first().innerText()).includes("Restricted"),
      "The demo carries a proposal into the matrix when browser storage is unavailable");
  } finally { await memoryOnly.close(); }

  const fallbackDir = fs.mkdtempSync(path.join(os.tmpdir(), "class2-static-"));
  const backupPage = await browser.newPage();
  try {
    for (const f of ["index.html", "presenter.js", "deck.css", "factory-demo.css"]) fs.copyFileSync(path.join(root, f), path.join(fallbackDir, f));
    fs.symlinkSync(path.join(root, "assets"), path.join(fallbackDir, "assets"));
    const fallbackUrl = pathToFileURL(path.join(fallbackDir, "index.html")).href;
    await backupPage.goto(fallbackUrl + "#VDM-L02-S01");
    behavioral(await backupPage.locator("#figure-title").innerText() === fallbackLabel, "A direct demo link displays the labeled static scenario if the interactive asset is missing");
    await backupPage.locator("#review-next").click();
    behavioral((await backupPage.locator("#figure svg").textContent()).includes("Evidence pending"), "The fallback preserves the two evidence states");
    await backupPage.locator("#review-next").click();
    await backupPage.locator("#SLD-L02-16").waitFor();
    await backupPage.locator("#jump").selectOption("SLD-L02-15");
    await backupPage.locator("#next").click();
    behavioral(await backupPage.locator("#figure-dialog").isVisible(), "Slide 15 keeps its static review entry when the interactive asset is missing");
  } finally {
    await backupPage.close();
    fs.rmSync(fallbackDir, {recursive: true, force: true});
  }
}

module.exports = verifyFactory;
